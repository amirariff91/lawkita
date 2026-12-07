/**
 * Lawyer profile claim state machine (email-only self-service OTP).
 *
 *   GET   -> the signed-in user's claim state for this lawyer (never the code,
 *            the raw token, or the lawyer's stored Bar number).
 *   POST  -> submit a claim, or resume / re-issue a code on an existing pending
 *            claim (`{ "action": "resend" }`). A code is sent ONLY to the unique
 *            on-record email, and stored ONLY after delivery succeeds.
 *   PATCH -> redeem a 6-char code: CAS attempt reservation, destination binding,
 *            constant-time compare, expiry, then a single transaction that marks
 *            the claim verified and the lawyer claimed.
 */
import type { APIRoute } from "astro";
import { and, desc, eq, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { claims, lawyers } from "@/lib/db/schema";
import { lawyerOwnerCondition } from "@/lib/db/visibility";
import { isUuid, json, jsonError, readJson } from "@/lib/http";
import { isListableLawyer } from "@/lib/lawyers/listable";
import { clientIp, rateLimit, rateLimitAll } from "@/lib/security/rate-limit";
import {
  sendAdminNotification,
  sendClaimSubmittedNotification,
  sendClaimVerificationEmail,
} from "@/lib/integrations/resend";
import {
  SELF_SERVICE_CODE_TTL_MS,
  SELF_SERVICE_MAX_ATTEMPTS,
  SELF_SERVICE_REISSUE_COOLDOWN_MS,
  attemptsAfterFailure,
  decidePendingClaimAction,
  formatSelfServiceToken,
  generateVerificationCode,
  isAttemptLimitReached,
  isReissueRateLimited,
  isSelfServiceTokenExpired,
  isVerificationCodeMatch,
  isWellFormedVerificationCode,
  normalizeVerificationCodeInput,
  parseSelfServiceToken,
  reissueRetryAfterSeconds,
  selfServiceTokenState,
} from "@/lib/claims/verification-token";
import {
  destinationTag,
  maskEmail,
  normalizeBarMembershipNumber,
  type SelfServiceCandidate,
} from "@/lib/claims/self-service-eligibility";
import { resolveSelfServiceContact } from "@/lib/claims/self-service-contact";

// ---------------------------------------------------------------------------
// Pure helpers (exported for unit tests)
// ---------------------------------------------------------------------------

/**
 * POST buckets, applied atomically per request: per account, per target lawyer
 * (so throwaway signups cannot flood one lawyer's on-record email with codes),
 * and per client IP.
 */
export const CLAIM_POST_LIMITS = {
  user: { bucket: "claim-post-user", limit: 10, windowSeconds: 600 },
  lawyer: { bucket: "claim-post-lawyer", limit: 5, windowSeconds: 600 },
  ip: { bucket: "claim-post-ip", limit: 15, windowSeconds: 600 },
} as const;
/** Per-account POST bucket (kept for existing importers). */
export const CLAIM_POST_LIMIT = CLAIM_POST_LIMITS.user;
export const CLAIM_PATCH_LIMIT = { bucket: "claim-patch", limit: 15, windowSeconds: 600 } as const;
/** Manual-review window for a pending claim. */
export const CLAIM_REVIEW_WINDOW_DAYS = 30;

const emailFormat = z.email();

export const claimSubmissionSchema = z
  .object({
    verificationMethod: z.enum(["bar_lookup", "email"], {
      error: "Choose a verification method: Malaysian Bar Directory or firm email",
    }),
    barMembershipNumber: z
      .string({ error: "Bar membership number is required" })
      .trim()
      .min(1, "Bar membership number is required")
      .max(64, "Bar membership number is too long"),
    firmEmail: z.string().trim().max(254, "Firm email is too long").nullish(),
  })
  .superRefine((value, ctx) => {
    const firmEmail = value.firmEmail ?? "";
    if (value.verificationMethod === "email" && !firmEmail) {
      ctx.addIssue({ code: "custom", path: ["firmEmail"], message: "Firm email is required for email verification" });
      return;
    }
    if (firmEmail && !emailFormat.safeParse(firmEmail).success) {
      ctx.addIssue({ code: "custom", path: ["firmEmail"], message: "Enter a valid firm email address" });
    }
  });

export type ClaimSubmission = z.infer<typeof claimSubmissionSchema>;

export type ParsedClaimRequest =
  | { ok: true; kind: "submit"; data: ClaimSubmission }
  | { ok: true; kind: "resend" }
  | { ok: false; error: string };

/** Validate a POST body: either a new submission or `{ action: "resend" }`. */
export function parseClaimRequest(body: unknown): ParsedClaimRequest {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Invalid request body" };
  }
  if ((body as { action?: unknown }).action === "resend") return { ok: true, kind: "resend" };
  const result = claimSubmissionSchema.safeParse(body);
  if (!result.success) {
    return { ok: false, error: result.error.issues[0]?.message ?? "Invalid input" };
  }
  return { ok: true, kind: "submit", data: result.data };
}

/** Postgres SQLSTATE from a postgres-js error, unwrapping Drizzle's `cause` chain. */
export function pgErrorCode(error: unknown): string | null {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current && typeof current === "object"; depth++) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
    current = (current as { cause?: unknown }).cause;
  }
  return null;
}

export function isUniqueViolation(error: unknown): boolean {
  return pgErrorCode(error) === "23505";
}

/** Map a unique violation to the user-facing conflict it represents. */
export function uniqueViolationMessage(error: unknown): string {
  const constraint = (() => {
    let current: unknown = error;
    for (let depth = 0; depth < 5 && current && typeof current === "object"; depth++) {
      const name = (current as { constraint_name?: unknown; constraint?: unknown }).constraint_name ??
        (current as { constraint?: unknown }).constraint;
      if (typeof name === "string") return name;
      current = (current as { cause?: unknown }).cause;
    }
    return "";
  })();
  if (constraint.includes("lawyers_user_id")) {
    return "Your account already manages a lawyer profile. Each account can manage only one profile.";
  }
  if (constraint.includes("claims_pending")) {
    return "You already have a pending claim for this profile.";
  }
  return "This claim conflicts with an existing claim or profile. Please refresh and try again.";
}

/** JSON 429 with both a `Retry-After` header and a structured body. */
export function rateLimited(message: string, retryAfterSeconds: number, extra: Record<string, unknown> = {}): Response {
  const seconds = Math.max(1, Math.ceil(retryAfterSeconds));
  return json({ error: message, retryAfterSeconds: seconds, ...extra }, 429, { "Retry-After": String(seconds) });
}

export function claimReviewExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + CLAIM_REVIEW_WINDOW_DAYS * 24 * 60 * 60 * 1000);
}

/** The PATCH grant marks the profile Bar-verified only when a STORED Bar number matched. */
export function isStoredBarNumberMatch(stored: string | null | undefined, claimed: string | null | undefined): boolean {
  const normalizedStored = normalizeBarMembershipNumber(stored);
  return normalizedStored !== null && normalizedStored === normalizeBarMembershipNumber(claimed);
}

/** True when a STORED Bar number exists and the submission does not match it. */
export function isStoredBarNumberMismatch(
  stored: string | null | undefined,
  submitted: string | null | undefined
): boolean {
  const normalizedStored = normalizeBarMembershipNumber(stored);
  return normalizedStored !== null && normalizedStored !== normalizeBarMembershipNumber(submitted);
}

export const CLAIM_INELIGIBLE_ERROR =
  "This profile can't be claimed because the listing is inactive or the lawyer is not in good standing with the Malaysian Bar. Contact support@lawkita.com if this is wrong.";

/**
 * Only listable profiles (active row, Bar status active) can be claimed or
 * redeemed. Returns the 400 to send, or null when the profile is eligible.
 */
export function checkClaimEligibility(lawyer: { isActive: boolean; barStatus: string | null }): Response | null {
  return isListableLawyer(lawyer) ? null : jsonError(CLAIM_INELIGIBLE_ERROR, 400, { ineligible: true });
}

// ---------------------------------------------------------------------------
// DB helpers
// ---------------------------------------------------------------------------

class AlreadyClaimedError extends Error {
  constructor() {
    super("already claimed");
    this.name = "AlreadyClaimedError";
  }
}

class ClaimStateChangedError extends Error {
  constructor() {
    super("claim state changed");
    this.name = "ClaimStateChangedError";
  }
}

const PENDING_CLAIM_COLUMNS = {
  id: claims.id,
  barMembershipNumber: claims.barMembershipNumber,
  verificationMethod: claims.verificationMethod,
  emailVerificationToken: claims.emailVerificationToken,
  emailVerificationExpires: claims.emailVerificationExpires,
  updatedAt: claims.updatedAt,
} as const;

type PendingClaimRow = {
  id: string;
  barMembershipNumber: string;
  verificationMethod: "bar_lookup" | "email" | "document" | null;
  emailVerificationToken: string | null;
  emailVerificationExpires: Date | null;
  updatedAt: Date;
};

type ClaimLawyer = {
  id: string;
  name: string;
  isClaimed: boolean;
  isActive: boolean;
  barStatus: string | null;
  barMembershipNumber: string | null;
  email: string | null;
};

async function findClaimLawyer(lawyerId: string): Promise<ClaimLawyer | null> {
  const [row] = await db
    .select({
      id: lawyers.id,
      name: lawyers.name,
      isClaimed: lawyers.isClaimed,
      isActive: lawyers.isActive,
      barStatus: lawyers.barStatus,
      barMembershipNumber: lawyers.barMembershipNumber,
      email: lawyers.email,
    })
    .from(lawyers)
    .where(eq(lawyers.id, lawyerId))
    .limit(1);
  return row ?? null;
}

async function findOwnedLawyerId(userId: string): Promise<string | null> {
  const [row] = await db.select({ id: lawyers.id }).from(lawyers).where(lawyerOwnerCondition(userId)).limit(1);
  return row?.id ?? null;
}

async function findPendingClaim(lawyerId: string, userId: string): Promise<PendingClaimRow | null> {
  const [row] = await db
    .select(PENDING_CLAIM_COLUMNS)
    .from(claims)
    .where(and(eq(claims.lawyerId, lawyerId), eq(claims.userId, userId), eq(claims.status, "pending")))
    .orderBy(desc(claims.createdAt))
    .limit(1);
  return row ?? null;
}

async function deliverCode(
  contact: SelfServiceCandidate,
  lawyerName: string,
  code: string,
  claimId: string
): Promise<boolean> {
  try {
    const result = await sendClaimVerificationEmail(contact.value, {
      lawyerName,
      verificationCode: code,
      claimId,
    });
    return result.success;
  } catch (error) {
    console.error("Error sending claim verification email:", error);
    return false;
  }
}

function ownedProfileConflict(ownedLawyerId: string, lawyerId: string): Response {
  return ownedLawyerId === lawyerId
    ? jsonError("You already manage this profile.", 409, { owned: true })
    : jsonError(
        "Your account already manages a lawyer profile. Each account can manage only one profile.",
        409,
        { ownsOtherProfile: true }
      );
}

function codeSentResponse(claimId: string, contact: SelfServiceCandidate, resumed: boolean, resendIn: number) {
  return json({
    success: true,
    claimId,
    verificationSent: true,
    resumed,
    destinationHint: maskEmail(contact.value),
    resendAvailableInSeconds: resendIn,
    message: resumed ? "A verification code was already sent" : "Verification code sent",
    nextSteps:
      "A 6-character verification code has been sent to the email on record for this profile. Enter it to complete verification.",
  });
}

function manualReviewResponse(claimId: string, existing: boolean) {
  return json({
    success: true,
    claimId,
    verificationSent: false,
    pendingReview: true,
    existing,
    message: existing ? "Your claim is already under review" : "Claim submitted for review",
    nextSteps:
      "Your claim requires manual review. Our team will verify your details against Malaysian Bar records and email you once it has been reviewed.",
  });
}

/** Resume, re-issue (atomic 60s cooldown) or report manual review for an existing pending claim. */
async function handleExistingPendingClaim(
  lawyer: ClaimLawyer,
  claim: PendingClaimRow,
  forceReissue: boolean
): Promise<Response> {
  const now = new Date();
  // PATCH re-validates the CLAIM's Bar number at grant time, so the gate is
  // always evaluated against it (not whatever the claimant typed this time).
  const contact = await resolveSelfServiceContact(lawyer, claim.barMembershipNumber);
  const currentDestination = contact ? destinationTag(contact) : null;
  const action = decidePendingClaimAction({
    token: claim.emailVerificationToken,
    expiresAt: claim.emailVerificationExpires,
    currentDestination,
    claimBarNumberEligible: contact !== null,
    forceReissue,
    now,
  });

  if (action === "manual_review" || !contact) return manualReviewResponse(claim.id, true);
  if (action === "resume") {
    return codeSentResponse(claim.id, contact, true, reissueRetryAfterSeconds(claim.updatedAt, now));
  }

  if (isReissueRateLimited(claim.updatedAt, now)) {
    return rateLimited("Please wait a moment before requesting a new code.", reissueRetryAfterSeconds(claim.updatedAt, now), {
      cooldown: true,
    });
  }

  // Take the cooldown atomically BEFORE sending, so parallel POSTs cannot all
  // pass the check above and each send an email.
  const cooldownTaken = await db
    .update(claims)
    .set({ updatedAt: now })
    .where(
      and(
        eq(claims.id, claim.id),
        eq(claims.status, "pending"),
        lt(claims.updatedAt, new Date(now.getTime() - SELF_SERVICE_REISSUE_COOLDOWN_MS))
      )
    )
    .returning({ id: claims.id });
  if (cooldownTaken.length === 0) {
    return rateLimited("Please wait a moment before requesting a new code.", SELF_SERVICE_REISSUE_COOLDOWN_MS / 1000, {
      cooldown: true,
    });
  }

  const code = generateVerificationCode();
  const sent = await deliverCode(contact, lawyer.name, code, claim.id);
  let stored = false;
  if (sent) {
    // Store only if nothing touched the claim since we took the cooldown
    // (same updatedAt stamp): an admin action in between wins.
    const rows = await db
      .update(claims)
      .set({
        emailVerificationToken: formatSelfServiceToken(code, 0, destinationTag(contact)),
        emailVerificationExpires: new Date(now.getTime() + SELF_SERVICE_CODE_TTL_MS),
        updatedAt: now,
      })
      .where(and(eq(claims.id, claim.id), eq(claims.status, "pending"), eq(claims.updatedAt, now)))
      .returning({ id: claims.id });
    stored = rows.length > 0;
  }

  if (!stored) {
    return json(
      {
        success: false,
        claimId: claim.id,
        verificationSent: false,
        error: "We couldn't send a verification code right now. Please try again in a minute.",
        retryAfterSeconds: SELF_SERVICE_REISSUE_COOLDOWN_MS / 1000,
      },
      502
    );
  }
  return codeSentResponse(claim.id, contact, false, SELF_SERVICE_REISSUE_COOLDOWN_MS / 1000);
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

export const GET: APIRoute = async ({ params, locals }) => {
  const user = locals.user;
  if (!user) return jsonError("Unauthorized", 401);
  const lawyerId = params.id;
  if (!isUuid(lawyerId)) return jsonError("Invalid lawyer id", 400);

  try {
    const [claim] = await db
      .select({
        id: claims.id,
        status: claims.status,
        verificationMethod: claims.verificationMethod,
        rejectionReason: claims.rejectionReason,
        emailVerificationToken: claims.emailVerificationToken,
        emailVerificationExpires: claims.emailVerificationExpires,
        createdAt: claims.createdAt,
        updatedAt: claims.updatedAt,
        expiresAt: claims.expiresAt,
      })
      .from(claims)
      .where(and(eq(claims.lawyerId, lawyerId), eq(claims.userId, user.id)))
      .orderBy(desc(claims.createdAt))
      .limit(1);

    if (!claim) return json({ claim: null });

    const now = new Date();
    const token = selfServiceTokenState(claim.emailVerificationToken, claim.emailVerificationExpires, now);
    const codeOutstanding = claim.status === "pending" && token.outstanding;
    return json({
      claim: {
        id: claim.id,
        status: claim.status,
        verificationMethod: claim.verificationMethod,
        rejectionReason: claim.rejectionReason,
        createdAt: claim.createdAt,
        expiresAt: claim.expiresAt,
        codeOutstanding,
        codeExpiresAt: codeOutstanding ? claim.emailVerificationExpires : null,
        attemptsRemaining: codeOutstanding ? token.attemptsRemaining : null,
        resendAvailableInSeconds: claim.status === "pending" ? reissueRetryAfterSeconds(claim.updatedAt, now) : null,
      },
    });
  } catch (error) {
    console.error("Error fetching claim:", error);
    return jsonError("Failed to fetch claim status", 500);
  }
};

export const POST: APIRoute = async ({ params, request, locals, clientAddress }) => {
  const user = locals.user;
  if (!user) return jsonError("You must be signed in to claim a profile", 401);
  const lawyerId = params.id;
  if (!isUuid(lawyerId)) return jsonError("Invalid lawyer id", 400);

  const limited = rateLimitAll([
    { ...CLAIM_POST_LIMITS.user, key: user.id },
    { ...CLAIM_POST_LIMITS.lawyer, key: lawyerId },
    { ...CLAIM_POST_LIMITS.ip, key: clientIp(request, clientAddress) },
  ]);
  if (!limited.ok) {
    return rateLimited(
      limited.bucket === CLAIM_POST_LIMITS.lawyer.bucket
        ? "This profile has received too many claim requests. Please try again later."
        : "Too many claim requests. Please try again later.",
      limited.retryAfterSeconds
    );
  }

  const body = await readJson(request);
  if (body === null) return jsonError("Invalid JSON body", 400);
  const parsed = parseClaimRequest(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);

  try {
    const lawyer = await findClaimLawyer(lawyerId);
    if (!lawyer) return jsonError("Lawyer not found", 404);

    const ownedLawyerId = await findOwnedLawyerId(user.id);
    if (ownedLawyerId) return ownedProfileConflict(ownedLawyerId, lawyerId);
    if (lawyer.isClaimed) return jsonError("This profile has already been claimed", 409, { alreadyClaimed: true });
    const ineligible = checkClaimEligibility(lawyer);
    if (ineligible) return ineligible;

    if (parsed.kind === "resend") {
      const pending = await findPendingClaim(lawyerId, user.id);
      if (!pending) return jsonError("No pending claim found for this profile", 404);
      return await handleExistingPendingClaim(lawyer, pending, true);
    }

    const data = parsed.data;
    // Never reveal the stored number: a mismatch is a generic 400.
    if (isStoredBarNumberMismatch(lawyer.barMembershipNumber, data.barMembershipNumber)) {
      return jsonError("Bar membership number does not match our records for this profile", 400);
    }

    const existing = await findPendingClaim(lawyerId, user.id);
    if (existing) return await handleExistingPendingClaim(lawyer, existing, false);

    const contact = await resolveSelfServiceContact(lawyer, data.barMembershipNumber);

    // Serialise creation per (lawyer, user) with a transaction-scoped advisory
    // lock and re-check; the partial unique index is the backstop.
    let claimId: string | null;
    try {
      claimId = await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lawyer.id}), hashtext(${user.id}))`);
        const [concurrent] = await tx
          .select({ id: claims.id })
          .from(claims)
          .where(and(eq(claims.lawyerId, lawyerId), eq(claims.userId, user.id), eq(claims.status, "pending")))
          .limit(1);
        if (concurrent) return null;
        const [inserted] = await tx
          .insert(claims)
          .values({
            lawyerId,
            userId: user.id,
            barMembershipNumber: data.barMembershipNumber,
            firmEmail: data.firmEmail || null,
            verificationMethod: data.verificationMethod,
            status: "pending",
            emailVerificationToken: null,
            emailVerificationExpires: null,
            expiresAt: claimReviewExpiry(),
          })
          .returning({ id: claims.id });
        return inserted?.id ?? null;
      });
    } catch (error) {
      if (isUniqueViolation(error)) return jsonError(uniqueViolationMessage(error), 409);
      throw error;
    }

    if (!claimId) {
      return rateLimited("A claim for this profile is already being processed. Please try again shortly.", 5);
    }

    let verificationSent = false;
    /** undefined = outcome unknown (token write failed); drives neutral receipt copy. */
    let receiptCodeSent: boolean | undefined = false;
    /** The claim was approved/rejected between insert and token write: suppress stale "pending" emails. */
    let claimLeftPending = false;
    if (contact) {
      const code = generateVerificationCode();
      const delivered = await deliverCode(contact, lawyer.name, code, claimId);
      // Store a usable token only after delivery succeeds, and report a sent
      // code only if it was persisted (the claim may have left "pending").
      if (delivered) {
        try {
          const now = new Date();
          const rows = await db
            .update(claims)
            .set({
              emailVerificationToken: formatSelfServiceToken(code, 0, destinationTag(contact)),
              emailVerificationExpires: new Date(now.getTime() + SELF_SERVICE_CODE_TTL_MS),
              updatedAt: now,
            })
            .where(and(eq(claims.id, claimId), eq(claims.status, "pending")))
            .returning({ id: claims.id });
          verificationSent = rows.length > 0;
          claimLeftPending = rows.length === 0;
          receiptCodeSent = verificationSent;
        } catch (error) {
          // The claim row is already committed: never turn this into a 500 (a
          // retry would take the existing-claim branch and skip the receipt).
          // The claim page offers "send a new code" for a pending claim.
          console.error("Error storing claim verification token:", error);
          receiptCodeSent = undefined;
        }
      }
    }

    // Sent AFTER delivery so the copy reflects what actually happened (a code
    // to the on-record email vs manual review), not the method the user picked.
    if (user.email && !claimLeftPending) {
      try {
        await sendClaimSubmittedNotification({
          lawyerName: lawyer.name,
          userEmail: user.email,
          userName: user.name || "there",
          claimId,
          verificationMethod: data.verificationMethod,
          selfServiceCodeSent: receiptCodeSent,
          lawyerId: lawyer.id,
        });
      } catch (error) {
        console.error("Error sending claim submitted notification:", error);
      }
    }

    if (!claimLeftPending) {
      try {
        await sendAdminNotification({
          type: "claim",
          entityId: claimId,
          summary:
            `New claim for ${lawyer.name} by user ${user.id}. Method: ${data.verificationMethod}. ` +
            (verificationSent ? "Self-service code sent to on-record email." : "Requires manual review."),
        });
      } catch (error) {
        console.error("Error sending admin claim notification:", error);
      }
    }

    return contact && verificationSent
      ? codeSentResponse(claimId, contact, false, SELF_SERVICE_REISSUE_COOLDOWN_MS / 1000)
      : manualReviewResponse(claimId, false);
  } catch (error) {
    console.error("Error creating claim:", error);
    return jsonError("Failed to submit claim", 500);
  }
};

export const PATCH: APIRoute = async ({ params, request, locals }) => {
  const user = locals.user;
  if (!user) return jsonError("Unauthorized", 401);
  const lawyerId = params.id;
  if (!isUuid(lawyerId)) return jsonError("Invalid lawyer id", 400);

  const limited = rateLimit(CLAIM_PATCH_LIMIT.bucket, user.id, CLAIM_PATCH_LIMIT.limit, CLAIM_PATCH_LIMIT.windowSeconds);
  if (!limited.ok) return rateLimited("Too many verification attempts. Please try again later.", limited.retryAfterSeconds);

  const body = await readJson(request);
  if (body === null || typeof body !== "object") return jsonError("Invalid JSON body", 400);
  const verificationCode = normalizeVerificationCodeInput((body as { verificationCode?: unknown }).verificationCode);
  if (!verificationCode) return jsonError("Verification code is required", 400);
  if (!isWellFormedVerificationCode(verificationCode)) {
    return jsonError("Enter the 6-character code from your email", 400);
  }

  try {
    const ownedLawyerId = await findOwnedLawyerId(user.id);
    if (ownedLawyerId) return ownedProfileConflict(ownedLawyerId, lawyerId);

    const claim = await findPendingClaim(lawyerId, user.id);
    if (!claim) return jsonError("No pending claim found", 404);

    const lawyer = await findClaimLawyer(lawyerId);
    if (!lawyer) return jsonError("Lawyer not found", 404);
    // Re-checked at redemption: a profile deactivated or struck off after the
    // code was issued must not be granted.
    const ineligible = checkClaimEligibility(lawyer);
    if (ineligible) return ineligible;

    const barNumberVerified = isStoredBarNumberMatch(lawyer.barMembershipNumber, claim.barMembershipNumber);

    // Re-run the full gate at grant time (incl. uniqueness) so a code issued
    // under conditions that no longer hold cannot be redeemed.
    const contact = await resolveSelfServiceContact(lawyer, claim.barMembershipNumber);
    if (!contact) return jsonError("This claim requires admin approval", 403, { pendingReview: true });

    const parsedToken = parseSelfServiceToken(claim.emailVerificationToken);
    if (!parsedToken) return jsonError("No active verification code. Please request a new code.", 400);

    const tooManyAttempts = () =>
      jsonError("Too many incorrect attempts. Please request a new code.", 429, { attemptsExhausted: true });

    // Reserve one attempt BEFORE comparing, by compare-and-swap on the token
    // string: every guess (incl. parallel ones) must win its own swap.
    let currentToken = claim.emailVerificationToken ?? "";
    let currentExpires = claim.emailVerificationExpires;
    let current = parsedToken;
    let reserved = false;

    for (let i = 0; i < SELF_SERVICE_MAX_ATTEMPTS && !reserved; i++) {
      if (isAttemptLimitReached(current.attempts)) break;
      const nextAttempts = attemptsAfterFailure(current.attempts);
      const nextToken = formatSelfServiceToken(current.code, nextAttempts, current.destination);
      const swapped = await db
        .update(claims)
        .set({ emailVerificationToken: nextToken })
        .where(and(eq(claims.id, claim.id), eq(claims.status, "pending"), eq(claims.emailVerificationToken, currentToken)))
        .returning({ id: claims.id });

      if (swapped.length > 0) {
        reserved = true;
        currentToken = nextToken;
        current = { ...current, attempts: nextAttempts };
        break;
      }

      // Lost the race: re-read the latest token and try again.
      const [latest] = await db
        .select({
          status: claims.status,
          emailVerificationToken: claims.emailVerificationToken,
          emailVerificationExpires: claims.emailVerificationExpires,
        })
        .from(claims)
        .where(eq(claims.id, claim.id))
        .limit(1);
      const latestParsed = latest?.status === "pending" ? parseSelfServiceToken(latest.emailVerificationToken) : null;
      if (!latest?.emailVerificationToken || !latestParsed) return tooManyAttempts();
      currentToken = latest.emailVerificationToken;
      currentExpires = latest.emailVerificationExpires;
      current = latestParsed;
    }

    const burnToken = () =>
      db
        .update(claims)
        .set({ emailVerificationToken: null, emailVerificationExpires: null, updatedAt: new Date() })
        .where(and(eq(claims.id, claim.id), eq(claims.emailVerificationToken, currentToken)));

    if (!reserved) {
      if (isAttemptLimitReached(current.attempts)) {
        await burnToken();
        return tooManyAttempts();
      }
      return rateLimited("Please try again in a moment.", 1);
    }

    // The code must have been sent to the destination the gate resolves NOW.
    if (current.destination !== destinationTag(contact)) {
      return jsonError("This code is no longer valid. Please request a new code.", 403, { codeStale: true });
    }

    if (!isVerificationCodeMatch(verificationCode, current.code)) {
      if (isAttemptLimitReached(current.attempts)) {
        await burnToken();
        return tooManyAttempts();
      }
      return jsonError("Invalid verification code", 400, {
        attemptsRemaining: SELF_SERVICE_MAX_ATTEMPTS - current.attempts,
      });
    }

    if (!currentExpires || isSelfServiceTokenExpired(currentExpires)) {
      return jsonError("Verification code has expired. Please request a new code.", 400, { codeExpired: true });
    }

    if (lawyer.isClaimed) return jsonError("This profile has already been claimed", 409, { alreadyClaimed: true });

    try {
      await db.transaction(async (tx) => {
        const now = new Date();
        const updatedClaims = await tx
          .update(claims)
          .set({
            status: "verified",
            // Consume the code so it can never be replayed.
            emailVerificationToken: null,
            emailVerificationExpires: null,
            reviewedAt: now,
            updatedAt: now,
          })
          .where(
            and(
              eq(claims.id, claim.id),
              eq(claims.userId, user.id),
              eq(claims.status, "pending"),
              // Grant only for the exact code generation verified above.
              eq(claims.emailVerificationToken, currentToken)
            )
          )
          .returning({ id: claims.id });
        if (updatedClaims.length === 0) throw new ClaimStateChangedError();

        const updatedLawyers = await tx
          .update(lawyers)
          .set({
            isClaimed: true,
            userId: user.id,
            claimedAt: now,
            // "Verified" = identity confirmed against a STORED Bar number.
            ...(barNumberVerified ? { isVerified: true, verifiedAt: now } : {}),
            updatedAt: now,
          })
          .where(and(eq(lawyers.id, lawyerId), eq(lawyers.isClaimed, false)))
          .returning({ id: lawyers.id });
        if (updatedLawyers.length === 0) throw new AlreadyClaimedError();
      });
    } catch (error) {
      if (error instanceof AlreadyClaimedError) {
        return jsonError("This profile has already been claimed", 409, { alreadyClaimed: true });
      }
      if (error instanceof ClaimStateChangedError) return jsonError("Claim is no longer pending", 409);
      if (isUniqueViolation(error)) return jsonError(uniqueViolationMessage(error), 409);
      throw error;
    }

    return json({
      success: true,
      verified: barNumberVerified,
      redirectTo: "/dashboard?claimed=1",
      message: "Profile claimed successfully",
    });
  } catch (error) {
    console.error("Error verifying claim:", error);
    return jsonError("Failed to verify claim", 500);
  }
};
