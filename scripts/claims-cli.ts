/**
 * Admin CLI for reviewing lawyer profile claims (manual-review queue).
 *
 * Usage:
 *   bun run claim:list    [--status pending|verified|rejected|all] [--limit 50]
 *   bun run claim:approve <claimId> --dry-run [--confirm-db <host:port>/<dbname>] [--notes "..."]
 *   bun run claim:approve <claimId> --confirm-db <host:port>/<dbname> [--notes "..."]
 *   bun run claim:reject  <claimId> --reason "..." --dry-run [--confirm-db <host:port>/<dbname>]
 *   bun run claim:reject  <claimId> --reason "..." --confirm-db <host:port>/<dbname>
 *
 * Safety (same convention as scripts/import-directory and
 * scripts/backfill-practice-areas): every approve/reject WRITE requires
 * --confirm-db to equal the host:port parsed from the exported DATABASE_URL
 * plus the connected `current_database()`. Two servers often share a database
 * name, so the host is part of the confirmation. --dry-run validates
 * everything inside a READ ONLY transaction, writes nothing, and prints the
 * connected target so it can be inspected first; --confirm-db is optional
 * with --dry-run but is still enforced whenever it is passed.
 * Notification emails are sent only AFTER the transaction commits.
 *
 * The `claim:*` package scripts run with `bun --no-env-file`, so a stray repo
 * `.env` can never silently choose the database: export DATABASE_URL (and
 * RESEND_API_KEY / APP_URL for notifications) in the shell first.
 */
import { parseArgs } from "node:util";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { closeDb, db } from "@/lib/db";
import { claims, lawyers, user } from "@/lib/db/schema";
import { isUuid } from "@/lib/http";
import { sendClaimStatusNotification } from "@/lib/integrations/resend";
import { selfServiceTokenState } from "@/lib/claims/verification-token";

export const USAGE = `LawKita claims CLI
  list    [--status pending|verified|rejected|all] [--limit 50]
  approve <claimId> (--confirm-db <host:port>/<dbname> | --dry-run) [--notes "..."]
  reject  <claimId> --reason "..." (--confirm-db <host:port>/<dbname> | --dry-run)

  --confirm-db is required for writes and must match the DATABASE_URL host:port and the
  connected database name exactly. It is optional with --dry-run (checked if passed).
  --dry-run validates everything, prints the connected database, and writes nothing.
`;

export const LIST_STATUSES = ["pending", "verified", "rejected", "all"] as const;
export type ListStatus = (typeof LIST_STATUSES)[number];
export const DEFAULT_LIST_LIMIT = 50;
export const MAX_LIST_LIMIT = 500;
export const MAX_TEXT_LENGTH = 2000;

export type ClaimsCliCommand =
  | { command: "help" }
  | { command: "list"; status: ListStatus; limit: number }
  | { command: "approve"; claimId: string; confirmDb: string | null; notes: string | null; dryRun: boolean }
  | { command: "reject"; claimId: string; confirmDb: string | null; reason: string; dryRun: boolean };

function parsePositiveLimit(raw: string | undefined): number {
  if (raw === undefined) return DEFAULT_LIST_LIMIT;
  if (!/^[1-9]\d*$/.test(raw)) throw new Error("--limit must be a positive integer");
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value > MAX_LIST_LIMIT) {
    throw new Error(`--limit must be between 1 and ${MAX_LIST_LIMIT}`);
  }
  return value;
}

function cleanText(raw: string | undefined, flag: string): string | null {
  if (raw === undefined) return null;
  const value = raw.trim();
  if (value.length > MAX_TEXT_LENGTH) throw new Error(`${flag} must be at most ${MAX_TEXT_LENGTH} characters`);
  return value || null;
}

/** Pure argv parser/validator. Throws with a user-facing message on bad input. */
export function parseClaimsCliArgs(argv: readonly string[]): ClaimsCliCommand {
  const { values, positionals } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    strict: true,
    options: {
      status: { type: "string" },
      limit: { type: "string" },
      "confirm-db": { type: "string" },
      notes: { type: "string" },
      reason: { type: "string" },
      "dry-run": { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
  });

  const [command, ...rest] = positionals;
  if (values.help || !command || command === "help") return { command: "help" };

  if (command === "list") {
    if (rest.length > 0) throw new Error("list takes no positional arguments");
    for (const flag of ["confirm-db", "notes", "reason"] as const) {
      if (values[flag] !== undefined) throw new Error(`--${flag} is not valid for list`);
    }
    const status = (values.status ?? "pending") as ListStatus;
    if (!LIST_STATUSES.includes(status)) {
      throw new Error(`--status must be one of: ${LIST_STATUSES.join(", ")}`);
    }
    return { command: "list", status, limit: parsePositiveLimit(values.limit) };
  }

  if (command !== "approve" && command !== "reject") {
    throw new Error(`Unknown command "${command}". Expected list, approve or reject.`);
  }
  if (values.status !== undefined || values.limit !== undefined) {
    throw new Error(`--status/--limit are only valid for list`);
  }
  if (rest.length !== 1) throw new Error(`${command} requires exactly one <claimId>`);
  const claimId = rest[0].trim();
  if (!isUuid(claimId)) throw new Error(`Invalid claim id "${rest[0]}": expected a UUID`);

  const dryRun = Boolean(values["dry-run"]);
  const rawConfirmDb = values["confirm-db"];
  if (rawConfirmDb !== undefined && !rawConfirmDb) throw new Error("--confirm-db cannot be empty");
  // Writes always need confirmation; a dry run may omit it to inspect the target first.
  if (!dryRun && !rawConfirmDb) {
    throw new Error(`${command} requires --confirm-db <host:port>/<dbname> (or --dry-run to inspect the target)`);
  }
  const confirmDb = rawConfirmDb ?? null;

  if (command === "approve") {
    if (values.reason !== undefined) throw new Error("--reason is only valid for reject (use --notes for approve)");
    return { command, claimId, confirmDb, notes: cleanText(values.notes, "--notes"), dryRun };
  }

  if (values.notes !== undefined) throw new Error("--notes is only valid for approve (use --reason for reject)");
  const reason = cleanText(values.reason, "--reason");
  if (!reason) throw new Error('reject requires a non-empty --reason "..."');
  return { command, claimId, confirmDb, reason, dryRun };
}

export interface DatabaseTarget {
  /** host[:port] exactly as in DATABASE_URL. */
  host: string;
  /** Database name parsed from the DATABASE_URL path. */
  database: string;
  /** `${host}/${database}` — what --confirm-db must equal. */
  target: string;
}

/** Parse host:port and database name from a PostgreSQL URL (never echoes credentials). */
export function parseDatabaseTarget(connectionString: string | undefined): DatabaseTarget {
  if (!connectionString) throw new Error("DATABASE_URL must be exported in the environment");
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL URL with a host and database name");
  }
  if (!/^postgres(?:ql)?:$/.test(url.protocol) || !url.hostname) {
    throw new Error("DATABASE_URL must be a valid PostgreSQL URL with a host and database name");
  }
  let database: string;
  try {
    database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  } catch {
    throw new Error("DATABASE_URL has an invalid database name");
  }
  if (!database || database.includes("/")) {
    throw new Error("DATABASE_URL must include a database name (postgres://host:port/<dbname>)");
  }
  return { host: url.host, database, target: `${url.host}/${database}` };
}

/** Exact, case-sensitive match only: no trimming, no partial or host-less matches. */
export function assertConfirmDb(confirmDb: string, target: DatabaseTarget, connectedDatabase?: string): void {
  if (connectedDatabase !== undefined && connectedDatabase !== target.database) {
    throw new Error(
      `Connected database "${connectedDatabase}" differs from DATABASE_URL database "${target.database}"; refusing to write`
    );
  }
  if (confirmDb !== target.target) {
    throw new Error(`--confirm-db does not match the connection (${target.target})`);
  }
}

// ---------------------------------------------------------------------------
// Pure review decisions
// ---------------------------------------------------------------------------

export interface ApprovalSnapshot {
  claim: { id: string; status: string; userId: string; lawyerId: string; barMembershipNumber: string } | null;
  lawyer: { id: string; isClaimed: boolean; userId: string | null; barMembershipNumber: string | null } | null;
  /** A lawyer row (other than this one) already linked to the claimant. */
  claimantOwnedLawyerId: string | null;
  /** Another lawyer already holding the claim's Bar number (unique column). */
  barNumberHeldByLawyerId: string | null;
}

export type ApprovalDecision =
  | { ok: true; backfillBarMembershipNumber: string | null; warnings: string[] }
  | { ok: false; error: string };

export function evaluateApproval(snapshot: ApprovalSnapshot): ApprovalDecision {
  const { claim, lawyer } = snapshot;
  if (!claim) return { ok: false, error: "Claim not found" };
  if (claim.status !== "pending") return { ok: false, error: `Claim is ${claim.status}, not pending` };
  if (!lawyer) return { ok: false, error: "Lawyer for this claim no longer exists" };
  if (lawyer.isClaimed || lawyer.userId !== null) return { ok: false, error: "Lawyer profile is already claimed" };
  if (snapshot.claimantOwnedLawyerId && snapshot.claimantOwnedLawyerId !== lawyer.id) {
    return {
      ok: false,
      error: `Claimant already owns another lawyer profile (${snapshot.claimantOwnedLawyerId}); one profile per account`,
    };
  }

  const warnings: string[] = [];
  let backfillBarMembershipNumber: string | null = null;
  const claimNumber = claim.barMembershipNumber.trim();
  if (!lawyer.barMembershipNumber?.trim() && claimNumber) {
    if (snapshot.barNumberHeldByLawyerId) {
      warnings.push(
        `Not backfilling Bar number: already held by lawyer ${snapshot.barNumberHeldByLawyerId} (unique column)`
      );
    } else {
      backfillBarMembershipNumber = claimNumber;
    }
  } else if (
    lawyer.barMembershipNumber &&
    lawyer.barMembershipNumber.trim().toLowerCase() !== claimNumber.toLowerCase()
  ) {
    warnings.push("Claim Bar number differs from the stored Bar number; verify against Bar records before approving");
  }
  return { ok: true, backfillBarMembershipNumber, warnings };
}

export function evaluateRejection(claim: { status: string } | null): { ok: true } | { ok: false; error: string } {
  if (!claim) return { ok: false, error: "Claim not found" };
  if (claim.status !== "pending") return { ok: false, error: `Claim is ${claim.status}, not pending` };
  return { ok: true };
}

// ---------------------------------------------------------------------------
// DB commands
// ---------------------------------------------------------------------------

class ReviewError extends Error {}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function verifyConnection(
  tx: Tx,
  confirmDb: string | null,
  target: DatabaseTarget,
  dryRun: boolean
): Promise<void> {
  if (dryRun) await tx.execute(sql`SET TRANSACTION READ ONLY`);
  const [{ name }] = await tx.execute<{ name: string }>(sql`SELECT current_database() AS name`);
  console.log(`Connected database: ${target.host}/${name}`);
  // Defence in depth: the parser already refuses writes without --confirm-db.
  if (!dryRun && confirmDb === null) throw new ReviewError("Refusing to write without --confirm-db");
  if (confirmDb !== null) assertConfirmDb(confirmDb, target, name);
}

/**
 * Row-lock for real writes only. A --dry-run runs in a READ ONLY transaction,
 * where PostgreSQL rejects SELECT ... FOR SHARE/UPDATE outright, so dry runs
 * use a plain consistent read instead.
 */
export function lockForWrite<Q extends { for(strength: "update"): Q }>(query: Q, dryRun: boolean): Q {
  return dryRun ? query : query.for("update");
}

async function loadClaimant(userId: string): Promise<{ email: string; name: string } | null> {
  const [row] = await db.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, userId)).limit(1);
  return row ?? null;
}

async function listClaims(status: ListStatus, limit: number): Promise<void> {
  const rows = await db
    .select({
      id: claims.id,
      status: claims.status,
      createdAt: claims.createdAt,
      verificationMethod: claims.verificationMethod,
      barMembershipNumber: claims.barMembershipNumber,
      firmEmail: claims.firmEmail,
      emailVerificationToken: claims.emailVerificationToken,
      emailVerificationExpires: claims.emailVerificationExpires,
      lawyerId: claims.lawyerId,
      lawyerName: lawyers.name,
      lawyerSlug: lawyers.slug,
      storedBarMembershipNumber: lawyers.barMembershipNumber,
      lawyerIsClaimed: lawyers.isClaimed,
      claimantEmail: user.email,
    })
    .from(claims)
    .innerJoin(lawyers, eq(lawyers.id, claims.lawyerId))
    .leftJoin(user, eq(user.id, claims.userId))
    .where(status === "all" ? undefined : eq(claims.status, status))
    .orderBy(desc(claims.createdAt))
    .limit(limit);

  const now = new Date();
  const output = rows.map(({ emailVerificationToken, emailVerificationExpires, ...row }) => ({
    ...row,
    barNumberMatchesRecord:
      row.storedBarMembershipNumber === null
        ? null
        : row.storedBarMembershipNumber.trim().toLowerCase() === row.barMembershipNumber.trim().toLowerCase(),
    selfServiceCodeOutstanding: selfServiceTokenState(emailVerificationToken, emailVerificationExpires, now).outstanding,
  }));
  console.log(JSON.stringify({ status, limit, count: output.length, claims: output }, null, 2));
}

async function approveClaim(
  cmd: Extract<ClaimsCliCommand, { command: "approve" }>,
  target: DatabaseTarget
): Promise<void> {
  const result = await db.transaction(async (tx) => {
    await verifyConnection(tx, cmd.confirmDb, target, cmd.dryRun);

    const [claim] = await lockForWrite(
      tx
        .select({
          id: claims.id,
          status: claims.status,
          userId: claims.userId,
          lawyerId: claims.lawyerId,
          barMembershipNumber: claims.barMembershipNumber,
        })
        .from(claims)
        .where(eq(claims.id, cmd.claimId))
        .limit(1)
        .$dynamic(),
      cmd.dryRun
    );

    const lawyerRows = claim
      ? await lockForWrite(
          tx
            .select({
              id: lawyers.id,
              name: lawyers.name,
              isClaimed: lawyers.isClaimed,
              userId: lawyers.userId,
              barMembershipNumber: lawyers.barMembershipNumber,
            })
            .from(lawyers)
            .where(eq(lawyers.id, claim.lawyerId))
            .limit(1)
            .$dynamic(),
          cmd.dryRun
        )
      : [];
    const lawyer = lawyerRows[0] ?? null;

    const [owned] = claim
      ? await tx.select({ id: lawyers.id }).from(lawyers).where(eq(lawyers.userId, claim.userId)).limit(1)
      : [];

    const claimNumber = claim?.barMembershipNumber.trim() ?? "";
    const [holder] =
      claim && lawyer && !lawyer.barMembershipNumber?.trim() && claimNumber
        ? await tx
            .select({ id: lawyers.id })
            .from(lawyers)
            .where(and(eq(lawyers.barMembershipNumber, claimNumber), ne(lawyers.id, lawyer.id)))
            .limit(1)
        : [];

    const decision = evaluateApproval({
      claim: claim ?? null,
      lawyer,
      claimantOwnedLawyerId: owned?.id ?? null,
      barNumberHeldByLawyerId: holder?.id ?? null,
    });
    if (!decision.ok) throw new ReviewError(decision.error);
    // Narrowed by evaluateApproval.
    const okClaim = claim!;
    const okLawyer = lawyer!;

    if (!cmd.dryRun) {
      const now = new Date();
      const updatedClaims = await tx
        .update(claims)
        .set({
          status: "verified",
          reviewedAt: now,
          adminNotes: cmd.notes,
          emailVerificationToken: null,
          emailVerificationExpires: null,
          updatedAt: now,
        })
        .where(and(eq(claims.id, okClaim.id), eq(claims.status, "pending")))
        .returning({ id: claims.id });
      if (updatedClaims.length === 0) throw new ReviewError("Claim changed during review; nothing written");

      const updatedLawyers = await tx
        .update(lawyers)
        .set({
          isClaimed: true,
          userId: okClaim.userId,
          claimedAt: now,
          isVerified: true,
          verifiedAt: now,
          ...(decision.backfillBarMembershipNumber ? { barMembershipNumber: decision.backfillBarMembershipNumber } : {}),
          updatedAt: now,
        })
        .where(and(eq(lawyers.id, okLawyer.id), eq(lawyers.isClaimed, false)))
        .returning({ id: lawyers.id });
      if (updatedLawyers.length === 0) throw new ReviewError("Lawyer was claimed during review; nothing written");
    }

    return {
      claimId: okClaim.id,
      userId: okClaim.userId,
      lawyerId: okLawyer.id,
      lawyerName: okLawyer.name,
      backfillBarMembershipNumber: decision.backfillBarMembershipNumber,
      warnings: decision.warnings,
    };
  });

  console.log(
    JSON.stringify(
      {
        mode: cmd.dryRun ? "dry-run" : "apply",
        action: "approve",
        target: target.target,
        claimId: result.claimId,
        lawyerId: result.lawyerId,
        wouldBackfillBarNumber: Boolean(result.backfillBarMembershipNumber),
        warnings: result.warnings,
        written: !cmd.dryRun,
      },
      null,
      2
    )
  );

  if (cmd.dryRun) {
    console.log("Dry run: no changes written; no notification sent.");
    return;
  }

  // AFTER commit: a failed email never rolls back an approval.
  const claimant = await loadClaimant(result.userId);
  if (!claimant?.email) {
    console.warn("Claimant has no email on file; no notification sent.");
    return;
  }
  const sent = await sendClaimStatusNotification({
    lawyerName: result.lawyerName,
    userEmail: claimant.email,
    userName: claimant.name || "there",
    status: "verified",
  }).catch(() => ({ success: false }));
  console.log(sent.success ? "Approval notification sent." : "Approval committed, but the notification email failed.");
}

async function rejectClaim(
  cmd: Extract<ClaimsCliCommand, { command: "reject" }>,
  target: DatabaseTarget
): Promise<void> {
  const result = await db.transaction(async (tx) => {
    await verifyConnection(tx, cmd.confirmDb, target, cmd.dryRun);

    const [claim] = await lockForWrite(
      tx
        .select({ id: claims.id, status: claims.status, userId: claims.userId, lawyerId: claims.lawyerId })
        .from(claims)
        .where(eq(claims.id, cmd.claimId))
        .limit(1)
        .$dynamic(),
      cmd.dryRun
    );
    const decision = evaluateRejection(claim ?? null);
    if (!decision.ok) throw new ReviewError(decision.error);
    const okClaim = claim!;

    const [lawyer] = await tx
      .select({ name: lawyers.name })
      .from(lawyers)
      .where(eq(lawyers.id, okClaim.lawyerId))
      .limit(1);

    if (!cmd.dryRun) {
      const now = new Date();
      const updated = await tx
        .update(claims)
        .set({
          status: "rejected",
          rejectionReason: cmd.reason,
          reviewedAt: now,
          emailVerificationToken: null,
          emailVerificationExpires: null,
          updatedAt: now,
        })
        .where(and(eq(claims.id, okClaim.id), eq(claims.status, "pending")))
        .returning({ id: claims.id });
      if (updated.length === 0) throw new ReviewError("Claim changed during review; nothing written");
    }

    return { claimId: okClaim.id, userId: okClaim.userId, lawyerName: lawyer?.name ?? "your profile" };
  });

  console.log(
    JSON.stringify(
      { mode: cmd.dryRun ? "dry-run" : "apply", action: "reject", target: target.target, claimId: result.claimId, written: !cmd.dryRun },
      null,
      2
    )
  );

  if (cmd.dryRun) {
    console.log("Dry run: no changes written; no notification sent.");
    return;
  }

  const claimant = await loadClaimant(result.userId);
  if (!claimant?.email) {
    console.warn("Claimant has no email on file; no notification sent.");
    return;
  }
  const sent = await sendClaimStatusNotification({
    lawyerName: result.lawyerName,
    userEmail: claimant.email,
    userName: claimant.name || "there",
    status: "rejected",
    reason: cmd.reason,
  }).catch(() => ({ success: false }));
  console.log(sent.success ? "Rejection notification sent." : "Rejection committed, but the notification email failed.");
}

export async function main(argv: readonly string[] = Bun.argv.slice(2)): Promise<void> {
  const cmd = parseClaimsCliArgs(argv);
  if (cmd.command === "help") {
    console.log(USAGE);
    return;
  }

  const target = parseDatabaseTarget(process.env.DATABASE_URL);
  console.log(`Database host: ${target.host}`);

  if (cmd.command === "list") {
    await listClaims(cmd.status, cmd.limit);
    return;
  }
  // Fail fast before connecting whenever --confirm-db is passed (even with
  // --dry-run); re-checked against current_database() in the transaction.
  if (cmd.confirmDb !== null) assertConfirmDb(cmd.confirmDb, target);
  else if (!cmd.dryRun) throw new Error("Refusing to write without --confirm-db");
  if (cmd.command === "approve") await approveClaim(cmd, target);
  else await rejectClaim(cmd, target);
}

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    // Drizzle errors contain SQL parameter data; Postgres connection errors can contain credentials.
    const failure = error as Error & { code?: string; cause?: { code?: string } };
    console.error(
      error instanceof ReviewError
        ? failure.message
        : failure.cause?.code || failure.code
          ? `Claims CLI failed (${failure.cause?.code ?? failure.code})`
          : failure.cause
            ? "Claims CLI failed during database work"
            : failure.message
    );
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}
