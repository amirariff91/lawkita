import { describe, expect, test } from "bun:test";
import {
  DEFAULT_LIST_LIMIT,
  MAX_LIST_LIMIT,
  assertConfirmDb,
  evaluateApproval,
  evaluateRejection,
  parseClaimsCliArgs,
  parseDatabaseTarget,
  type ApprovalSnapshot,
} from "./claims-cli";

const CLAIM_ID = "8d3f6c2a-1b4e-4f7a-9c0d-5e6f7a8b9c0d";
const CONFIRM = "localhost:5432/lawkita_dev";

describe("parseClaimsCliArgs: list", () => {
  test("defaults to pending, limit 50", () => {
    expect(parseClaimsCliArgs(["list"])).toEqual({ command: "list", status: "pending", limit: DEFAULT_LIST_LIMIT });
    expect(DEFAULT_LIST_LIMIT).toBe(50);
  });

  test("accepts every status and a custom limit", () => {
    for (const status of ["pending", "verified", "rejected", "all"]) {
      expect(parseClaimsCliArgs(["list", "--status", status, "--limit", "10"])).toEqual({
        command: "list",
        status: status as "pending",
        limit: 10,
      });
    }
  });

  test("rejects bad status, bad limits and write flags", () => {
    expect(() => parseClaimsCliArgs(["list", "--status", "approved"])).toThrow("--status must be one of");
    expect(() => parseClaimsCliArgs(["list", "--limit", "0"])).toThrow("positive integer");
    expect(() => parseClaimsCliArgs(["list", "--limit", "-5"])).toThrow();
    expect(() => parseClaimsCliArgs(["list", "--limit", "1.5"])).toThrow("positive integer");
    expect(() => parseClaimsCliArgs(["list", "--limit", String(MAX_LIST_LIMIT + 1)])).toThrow("between 1");
    expect(() => parseClaimsCliArgs(["list", "--confirm-db", CONFIRM])).toThrow("not valid for list");
    expect(() => parseClaimsCliArgs(["list", "extra"])).toThrow("no positional");
  });
});

describe("parseClaimsCliArgs: approve", () => {
  test("parses a full approve command", () => {
    expect(parseClaimsCliArgs(["approve", CLAIM_ID, "--confirm-db", CONFIRM, "--notes", "  checked Bar site "])).toEqual({
      command: "approve",
      claimId: CLAIM_ID,
      confirmDb: CONFIRM,
      notes: "checked Bar site",
      dryRun: false,
    });
  });

  test("notes are optional; --dry-run is honoured", () => {
    expect(parseClaimsCliArgs(["approve", CLAIM_ID, "--confirm-db", CONFIRM, "--dry-run"])).toEqual({
      command: "approve",
      claimId: CLAIM_ID,
      confirmDb: CONFIRM,
      notes: null,
      dryRun: true,
    });
  });

  test("writes strictly require --confirm-db", () => {
    expect(() => parseClaimsCliArgs(["approve", CLAIM_ID])).toThrow("requires --confirm-db");
    expect(() => parseClaimsCliArgs(["approve", CLAIM_ID, "--notes", "ok"])).toThrow("requires --confirm-db");
    expect(() => parseClaimsCliArgs(["approve", CLAIM_ID, "--confirm-db", ""])).toThrow("--confirm-db cannot be empty");
  });

  test("--dry-run may omit --confirm-db to inspect the target first", () => {
    expect(parseClaimsCliArgs(["approve", CLAIM_ID, "--dry-run"])).toEqual({
      command: "approve",
      claimId: CLAIM_ID,
      confirmDb: null,
      notes: null,
      dryRun: true,
    });
  });

  test("--confirm-db passed with --dry-run is kept (and validated later), but never empty", () => {
    expect(parseClaimsCliArgs(["approve", CLAIM_ID, "--dry-run", "--confirm-db", "wrong/db"])).toMatchObject({
      confirmDb: "wrong/db",
      dryRun: true,
    });
    expect(() => parseClaimsCliArgs(["approve", CLAIM_ID, "--dry-run", "--confirm-db", ""])).toThrow(
      "--confirm-db cannot be empty"
    );
  });

  test("rejects invalid or missing UUIDs", () => {
    expect(() => parseClaimsCliArgs(["approve", "--confirm-db", CONFIRM])).toThrow("exactly one <claimId>");
    expect(() => parseClaimsCliArgs(["approve", "123", "--confirm-db", CONFIRM])).toThrow("expected a UUID");
    expect(() => parseClaimsCliArgs(["approve", "'; DROP TABLE claims;--", "--confirm-db", CONFIRM])).toThrow(
      "expected a UUID"
    );
    expect(() => parseClaimsCliArgs(["approve", CLAIM_ID, CLAIM_ID, "--confirm-db", CONFIRM])).toThrow(
      "exactly one"
    );
  });

  test("rejects --reason on approve and list flags", () => {
    expect(() => parseClaimsCliArgs(["approve", CLAIM_ID, "--confirm-db", CONFIRM, "--reason", "x"])).toThrow(
      "--reason is only valid for reject"
    );
    expect(() => parseClaimsCliArgs(["approve", CLAIM_ID, "--confirm-db", CONFIRM, "--limit", "5"])).toThrow(
      "only valid for list"
    );
  });

  test("caps note length", () => {
    expect(() =>
      parseClaimsCliArgs(["approve", CLAIM_ID, "--confirm-db", CONFIRM, "--notes", "x".repeat(2001)])
    ).toThrow("at most");
  });
});

describe("parseClaimsCliArgs: reject", () => {
  test("parses a full reject command", () => {
    expect(
      parseClaimsCliArgs(["reject", CLAIM_ID, "--reason", "Bar number mismatch", "--confirm-db", CONFIRM, "--dry-run"])
    ).toEqual({ command: "reject", claimId: CLAIM_ID, confirmDb: CONFIRM, reason: "Bar number mismatch", dryRun: true });
  });

  test("requires a non-empty --reason", () => {
    expect(() => parseClaimsCliArgs(["reject", CLAIM_ID, "--confirm-db", CONFIRM])).toThrow("--reason");
    expect(() => parseClaimsCliArgs(["reject", CLAIM_ID, "--confirm-db", CONFIRM, "--reason", "   "])).toThrow(
      "--reason"
    );
  });

  test("--dry-run reject works without --confirm-db; --reason is still required", () => {
    expect(parseClaimsCliArgs(["reject", CLAIM_ID, "--reason", "Duplicate", "--dry-run"])).toEqual({
      command: "reject",
      claimId: CLAIM_ID,
      confirmDb: null,
      reason: "Duplicate",
      dryRun: true,
    });
    expect(() => parseClaimsCliArgs(["reject", CLAIM_ID, "--dry-run"])).toThrow("--reason");
    expect(() => parseClaimsCliArgs(["reject", "abc", "--reason", "x", "--dry-run"])).toThrow("UUID");
  });

  test("requires --confirm-db for writes and a valid UUID; rejects --notes", () => {
    expect(() => parseClaimsCliArgs(["reject", CLAIM_ID, "--reason", "x"])).toThrow("requires --confirm-db");
    expect(() => parseClaimsCliArgs(["reject", "abc", "--reason", "x", "--confirm-db", CONFIRM])).toThrow("UUID");
    expect(() =>
      parseClaimsCliArgs(["reject", CLAIM_ID, "--reason", "x", "--notes", "y", "--confirm-db", CONFIRM])
    ).toThrow("--notes is only valid for approve");
  });
});

describe("parseClaimsCliArgs: misc", () => {
  test("help and unknown commands", () => {
    expect(parseClaimsCliArgs([])).toEqual({ command: "help" });
    expect(parseClaimsCliArgs(["--help"])).toEqual({ command: "help" });
    expect(parseClaimsCliArgs(["approve", "--help"])).toEqual({ command: "help" });
    expect(() => parseClaimsCliArgs(["delete", CLAIM_ID])).toThrow("Unknown command");
  });

  test("unknown flags are rejected (strict parsing)", () => {
    expect(() => parseClaimsCliArgs(["list", "--force"])).toThrow();
    expect(() => parseClaimsCliArgs(["approve", CLAIM_ID, "--confirm-db", CONFIRM, "--yes"])).toThrow();
  });
});

describe("database target & --confirm-db enforcement", () => {
  test("parses host:port and database name without exposing credentials", () => {
    const target = parseDatabaseTarget("postgres://admin:s3cret@db.internal:5433/lawkita_prod?sslmode=require");
    expect(target).toEqual({ host: "db.internal:5433", database: "lawkita_prod", target: "db.internal:5433/lawkita_prod" });
    expect(JSON.stringify(target)).not.toContain("s3cret");
    expect(parseDatabaseTarget("postgresql://localhost/lawkita_dev").target).toBe("localhost/lawkita_dev");
  });

  test("rejects missing, malformed, non-postgres or db-less URLs", () => {
    expect(() => parseDatabaseTarget(undefined)).toThrow("DATABASE_URL must be exported");
    expect(() => parseDatabaseTarget("")).toThrow("DATABASE_URL must be exported");
    expect(() => parseDatabaseTarget("not a url")).toThrow("valid PostgreSQL URL");
    expect(() => parseDatabaseTarget("mysql://localhost:3306/lawkita")).toThrow("valid PostgreSQL URL");
    expect(() => parseDatabaseTarget("postgres://localhost:5432")).toThrow("database name");
    expect(() => parseDatabaseTarget("postgres://localhost:5432/")).toThrow("database name");
    try {
      parseDatabaseTarget("mysql://user:topsecret@host/db");
    } catch (error) {
      expect((error as Error).message).not.toContain("topsecret");
    }
  });

  test("--confirm-db must match host:port/dbname exactly", () => {
    const target = parseDatabaseTarget("postgres://u:p@localhost:5432/lawkita_dev");
    expect(() => assertConfirmDb("localhost:5432/lawkita_dev", target)).not.toThrow();
    expect(() => assertConfirmDb("lawkita_dev", target)).toThrow("does not match");
    expect(() => assertConfirmDb("localhost/lawkita_dev", target)).toThrow("does not match");
    expect(() => assertConfirmDb("localhost:5432/lawkita_prod", target)).toThrow("does not match");
    expect(() => assertConfirmDb("LOCALHOST:5432/LAWKITA_DEV", target)).toThrow("does not match");
    expect(() => assertConfirmDb(" localhost:5432/lawkita_dev", target)).toThrow("does not match");
  });

  test("the connected current_database() must equal the URL database", () => {
    const target = parseDatabaseTarget("postgres://u:p@localhost:5432/lawkita_dev");
    expect(() => assertConfirmDb(CONFIRM, target, "lawkita_dev")).not.toThrow();
    expect(() => assertConfirmDb(CONFIRM, target, "postgres")).toThrow("refusing to write");
  });
});

describe("review decisions", () => {
  const base: ApprovalSnapshot = {
    claim: { id: CLAIM_ID, status: "pending", userId: "user-1", lawyerId: "lawyer-1", barMembershipNumber: "BC/1/2001" },
    lawyer: { id: "lawyer-1", isClaimed: false, userId: null, barMembershipNumber: "BC/1/2001" },
    claimantOwnedLawyerId: null,
    barNumberHeldByLawyerId: null,
  };

  test("approves a clean pending claim without backfill when a number is stored", () => {
    expect(evaluateApproval(base)).toEqual({ ok: true, backfillBarMembershipNumber: null, warnings: [] });
  });

  test("backfills the Bar number when the lawyer has none", () => {
    const decision = evaluateApproval({ ...base, lawyer: { ...base.lawyer!, barMembershipNumber: null } });
    expect(decision).toEqual({ ok: true, backfillBarMembershipNumber: "BC/1/2001", warnings: [] });
  });

  test("skips the backfill (with a warning) when another lawyer holds that number", () => {
    const decision = evaluateApproval({
      ...base,
      lawyer: { ...base.lawyer!, barMembershipNumber: "  " },
      barNumberHeldByLawyerId: "lawyer-9",
    });
    expect(decision.ok).toBe(true);
    if (decision.ok) {
      expect(decision.backfillBarMembershipNumber).toBeNull();
      expect(decision.warnings[0]).toContain("lawyer-9");
    }
  });

  test("warns when the claimed number differs from the stored one", () => {
    const decision = evaluateApproval({ ...base, claim: { ...base.claim!, barMembershipNumber: "BC/2/2002" } });
    expect(decision.ok && decision.warnings.length).toBe(1);
  });

  test("blocks missing, non-pending, already-claimed and multi-profile approvals", () => {
    expect(evaluateApproval({ ...base, claim: null })).toEqual({ ok: false, error: "Claim not found" });
    expect(evaluateApproval({ ...base, claim: { ...base.claim!, status: "verified" } })).toEqual({
      ok: false,
      error: "Claim is verified, not pending",
    });
    expect(evaluateApproval({ ...base, lawyer: null }).ok).toBe(false);
    expect(evaluateApproval({ ...base, lawyer: { ...base.lawyer!, isClaimed: true, userId: "user-2" } })).toEqual({
      ok: false,
      error: "Lawyer profile is already claimed",
    });
    expect(evaluateApproval({ ...base, lawyer: { ...base.lawyer!, userId: "user-2" } }).ok).toBe(false);
    const multi = evaluateApproval({ ...base, claimantOwnedLawyerId: "lawyer-7" });
    expect(multi.ok).toBe(false);
    if (!multi.ok) expect(multi.error).toContain("one profile per account");
  });

  test("rejection requires an existing pending claim", () => {
    expect(evaluateRejection({ status: "pending" })).toEqual({ ok: true });
    expect(evaluateRejection(null)).toEqual({ ok: false, error: "Claim not found" });
    expect(evaluateRejection({ status: "rejected" })).toEqual({ ok: false, error: "Claim is rejected, not pending" });
  });
});
