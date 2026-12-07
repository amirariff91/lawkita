import { createHash } from "node:crypto";

/**
 * Self-service claim verification is EMAIL-ONLY in the lean core: WhatsApp
 * delivery and document uploads were removed. The code only ever goes to the
 * email already on the lawyer's record, never to an address the claimant types.
 */
export type SelfServiceChannel = "email";

export type SelfServiceEligibility =
  | { eligible: true; channel: SelfServiceChannel; value: string }
  | { eligible: false };

export interface SelfServiceEligibilityInput {
  storedBarMembershipNumber: string | null | undefined;
  submittedBarMembershipNumber: string | null | undefined;
  /** On-record email from the lawyer row (NEVER claimant-supplied input). */
  email: string | null | undefined;
  /**
   * Whether a record with NO stored Bar number may self-serve at all.
   * Off by default: scraped contacts are usually firm inboxes, so control of
   * the inbox proves "someone at the firm", not the individual lawyer.
   */
  allowWithoutStoredNumber?: boolean;
}

export interface SelfServiceCandidate {
  channel: SelfServiceChannel;
  value: string;
}

/** Deployment switch for the no-stored-number path (default off). */
export function isSelfServiceWithoutBarNumberEnabled(
  environment: Record<string, string | undefined> = process.env
): boolean {
  return environment.CLAIM_SELF_SERVICE_WITHOUT_BAR_NUMBER === "true";
}

/**
 * Email with ASCII whitespace removed and case folded. The SQL side in
 * self-service-contact.ts strips the exact same character class.
 */
export function canonicalEmail(email: string | null | undefined): string | null {
  return (email ?? "").replace(/[ \t\n\r\f\v]/g, "").toLowerCase() || null;
}

/** Canonical delivery form of a candidate (email-only). */
export function canonicalDestination(candidate: SelfServiceCandidate): string | null {
  return canonicalEmail(candidate.value);
}

/** Opaque 16-hex tag binding a code to the contact it was sent to. */
export function destinationTag(candidate: SelfServiceCandidate): string {
  return createHash("sha256")
    .update(`${candidate.channel}:${canonicalDestination(candidate) ?? ""}`)
    .digest("hex")
    .slice(0, 16);
}

export function normalizeBarMembershipNumber(value: string | null | undefined): string | null {
  return value?.trim().toLowerCase() || null;
}

/**
 * Pure self-service eligibility decision for the lawyer claim flow.
 *
 * - Every claim must carry a Bar number; an empty submission never qualifies.
 * - A stored Bar membership number must match the submitted number (after
 *   trimming and case folding).
 * - With no stored number, self-service is only allowed when the deployment
 *   switch `allowWithoutStoredNumber` is on.
 * - The only candidate is the on-record email.
 */
export function getSelfServiceCandidates(input: SelfServiceEligibilityInput): SelfServiceCandidate[] {
  const stored = normalizeBarMembershipNumber(input.storedBarMembershipNumber);
  const submitted = normalizeBarMembershipNumber(input.submittedBarMembershipNumber);

  if (!submitted) return [];
  if (stored && stored !== submitted) return [];
  if (!stored && !input.allowWithoutStoredNumber) return [];

  const onRecordEmail = input.email?.trim() || null;
  if (!onRecordEmail || !canonicalEmail(onRecordEmail)) return [];
  return [{ channel: "email", value: onRecordEmail }];
}

export function getSelfServiceEligibility(input: SelfServiceEligibilityInput): SelfServiceEligibility {
  const [first] = getSelfServiceCandidates(input);
  return first ? { eligible: true, ...first } : { eligible: false };
}

/**
 * Mask an email for display ("lawyer@firm.example" -> "l****r@firm.example").
 * The domain stays visible so the claimant knows which inbox to check.
 */
export function maskEmail(email: string | null | undefined): string | null {
  const canonical = canonicalEmail(email);
  if (!canonical) return null;
  const at = canonical.lastIndexOf("@");
  if (at <= 0 || at === canonical.length - 1) return "****";
  const local = canonical.slice(0, at);
  const domain = canonical.slice(at + 1);
  const maskedLocal = local.length <= 2 ? `${local[0]}***` : `${local[0]}****${local[local.length - 1]}`;
  return `${maskedLocal}@${domain}`;
}
