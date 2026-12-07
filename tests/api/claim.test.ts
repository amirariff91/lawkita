import { describe, expect, test } from "bun:test";
import type { APIContext } from "astro";
import {
  CLAIM_PATCH_LIMIT,
  CLAIM_POST_LIMIT,
  CLAIM_REVIEW_WINDOW_DAYS,
  GET,
  PATCH,
  POST,
  claimReviewExpiry,
  isStoredBarNumberMatch,
  isStoredBarNumberMismatch,
  isUniqueViolation,
  parseClaimRequest,
  pgErrorCode,
  rateLimited,
  uniqueViolationMessage,
} from "@/pages/api/lawyers/[id]/claim";
import {
  decidePendingClaimAction,
  formatSelfServiceToken,
  selfServiceTokenState,
} from "@/lib/claims/verification-token";
import { destinationTag, maskEmail } from "@/lib/claims/self-service-eligibility";
import { resetRateLimits } from "@/lib/security/rate-limit";

const LAWYER_ID = "3f0c1a8e-5b2d-4c7e-9a10-2b3c4d5e6f70";

function ctx(opts: { id?: string; user?: { id: string } | null; body?: string; method?: string }): APIContext {
  const request = new Request(`https://lawkita.com/api/lawyers/${opts.id ?? LAWYER_ID}/claim`, {
    method: opts.method ?? "POST",
    headers: { "content-type": "application/json" },
    body: opts.method === "GET" ? undefined : opts.body,
  });
  return {
    params: { id: opts.id ?? LAWYER_ID },
    request,
    locals: { user: opts.user ?? null, session: null },
  } as unknown as APIContext;
}

describe("parseClaimRequest (zod validation)", () => {
  test("accepts a bar_lookup submission and trims the Bar number", () => {
    expect(parseClaimRequest({ verificationMethod: "bar_lookup", barMembershipNumber: "  BC/1234/2001 " })).toEqual({
      ok: true,
      kind: "submit",
      data: { verificationMethod: "bar_lookup", barMembershipNumber: "BC/1234/2001" },
    });
  });

  test("accepts an email submission with a valid firm email", () => {
    const parsed = parseClaimRequest({
      verificationMethod: "email",
      barMembershipNumber: "BC1",
      firmEmail: " aisyah@firm.example ",
    });
    expect(parsed).toEqual({
      ok: true,
      kind: "submit",
      data: { verificationMethod: "email", barMembershipNumber: "BC1", firmEmail: "aisyah@firm.example" },
    });
  });

  test("requires a Bar membership number", () => {
    for (const barMembershipNumber of [undefined, "", "   "]) {
      const parsed = parseClaimRequest({ verificationMethod: "bar_lookup", barMembershipNumber });
      expect(parsed.ok).toBe(false);
      if (!parsed.ok) expect(parsed.error).toBe("Bar membership number is required");
    }
  });

  test("rejects overly long Bar numbers", () => {
    const parsed = parseClaimRequest({ verificationMethod: "bar_lookup", barMembershipNumber: "x".repeat(65) });
    expect(parsed.ok).toBe(false);
  });

  test("rejects removed / unknown verification methods (document upload, whatsapp)", () => {
    for (const verificationMethod of ["document", "whatsapp", "", undefined]) {
      const parsed = parseClaimRequest({ verificationMethod, barMembershipNumber: "BC1" });
      expect(parsed.ok).toBe(false);
    }
  });

  test("firm email is required and must be valid for the email method", () => {
    const missing = parseClaimRequest({ verificationMethod: "email", barMembershipNumber: "BC1" });
    expect(missing).toEqual({ ok: false, error: "Firm email is required for email verification" });
    const blank = parseClaimRequest({ verificationMethod: "email", barMembershipNumber: "BC1", firmEmail: "  " });
    expect(blank.ok).toBe(false);
    const invalid = parseClaimRequest({ verificationMethod: "email", barMembershipNumber: "BC1", firmEmail: "nope" });
    expect(invalid).toEqual({ ok: false, error: "Enter a valid firm email address" });
  });

  test("an optional firm email on bar_lookup is still validated when present", () => {
    expect(parseClaimRequest({ verificationMethod: "bar_lookup", barMembershipNumber: "BC1", firmEmail: "" }).ok).toBe(
      true
    );
    expect(parseClaimRequest({ verificationMethod: "bar_lookup", barMembershipNumber: "BC1", firmEmail: null }).ok).toBe(
      true
    );
    expect(
      parseClaimRequest({ verificationMethod: "bar_lookup", barMembershipNumber: "BC1", firmEmail: "bad@" }).ok
    ).toBe(false);
  });

  test("recognises the resend action and rejects non-object bodies", () => {
    expect(parseClaimRequest({ action: "resend" })).toEqual({ ok: true, kind: "resend" });
    expect(parseClaimRequest(null).ok).toBe(false);
    expect(parseClaimRequest([]).ok).toBe(false);
    expect(parseClaimRequest("x").ok).toBe(false);
    expect(parseClaimRequest({ action: "other" }).ok).toBe(false);
  });
});

describe("Postgres error mapping", () => {
  test("reads SQLSTATE directly or through Drizzle's cause chain", () => {
    expect(pgErrorCode({ code: "23505" })).toBe("23505");
    expect(pgErrorCode({ message: "Failed query", cause: { code: "23505" } })).toBe("23505");
    expect(pgErrorCode(new Error("boom"))).toBeNull();
    expect(pgErrorCode({ code: "ECONNREFUSED" })).toBeNull();
    expect(pgErrorCode(null)).toBeNull();
  });

  test("isUniqueViolation only matches 23505", () => {
    expect(isUniqueViolation({ cause: { code: "23505" } })).toBe(true);
    expect(isUniqueViolation({ cause: { code: "23514" } })).toBe(false);
    expect(isUniqueViolation(undefined)).toBe(false);
  });

  test("maps known constraints to user-facing conflicts", () => {
    expect(uniqueViolationMessage({ cause: { code: "23505", constraint_name: "lawyers_user_id_unique_idx" } })).toMatch(
      /only one profile/
    );
    expect(
      uniqueViolationMessage({ code: "23505", constraint_name: "claims_pending_lawyer_user_unique_idx" })
    ).toMatch(/pending claim/);
    expect(uniqueViolationMessage({ code: "23505" })).toMatch(/conflicts/);
  });
});

describe("Bar number comparison", () => {
  test("mismatch only when a stored number exists and differs", () => {
    expect(isStoredBarNumberMismatch("BC1", "bc1 ")).toBe(false);
    expect(isStoredBarNumberMismatch("BC1", "BC2")).toBe(true);
    expect(isStoredBarNumberMismatch(null, "BC2")).toBe(false);
    expect(isStoredBarNumberMismatch("  ", "BC2")).toBe(false);
  });

  test("Bar-verified grant requires a stored, matching number", () => {
    expect(isStoredBarNumberMatch("BC1", " bc1")).toBe(true);
    expect(isStoredBarNumberMatch("BC1", "BC2")).toBe(false);
    expect(isStoredBarNumberMatch(null, "BC1")).toBe(false);
    expect(isStoredBarNumberMatch(null, null)).toBe(false);
  });
});

describe("rate-limit & cooldown responses", () => {
  test("buckets match the documented limits", () => {
    expect(CLAIM_POST_LIMIT).toEqual({ bucket: "claim-post", limit: 10, windowSeconds: 600 });
    expect(CLAIM_PATCH_LIMIT).toEqual({ bucket: "claim-patch", limit: 15, windowSeconds: 600 });
  });

  test("rateLimited sets Retry-After and a structured body", async () => {
    const res = rateLimited("wait", 42.2, { cooldown: true });
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("43");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ error: "wait", retryAfterSeconds: 43, cooldown: true });
    expect(rateLimited("x", 0).headers.get("Retry-After")).toBe("1");
  });

  test("manual-review window is 30 days", () => {
    const now = new Date("2026-12-01T00:00:00Z");
    expect(CLAIM_REVIEW_WINDOW_DAYS).toBe(30);
    expect(claimReviewExpiry(now).toISOString()).toBe("2026-12-31T00:00:00.000Z");
  });
});

describe("pending-claim state logic", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const future = new Date("2026-12-01T12:20:00Z");
  const past = new Date("2026-12-01T11:00:00Z");
  const dest = destinationTag({ channel: "email", value: "lawyer@firm.example" });
  const otherDest = destinationTag({ channel: "email", value: "other@firm.example" });

  test("token state never exposes the code", () => {
    const state = selfServiceTokenState(formatSelfServiceToken("ABC234", 2, dest), future, now);
    expect(state).toEqual({ selfService: true, outstanding: true, attemptsRemaining: 3, destination: dest });
    expect(JSON.stringify(state)).not.toContain("ABC234");
  });

  test("expired, exhausted, or expiry-less tokens are not outstanding", () => {
    expect(selfServiceTokenState(formatSelfServiceToken("ABC234", 0, dest), past, now).outstanding).toBe(false);
    expect(selfServiceTokenState(formatSelfServiceToken("ABC234", 5, dest), future, now).outstanding).toBe(false);
    expect(selfServiceTokenState(formatSelfServiceToken("ABC234", 0, dest), null, now).outstanding).toBe(false);
    expect(selfServiceTokenState(null, future, now)).toEqual({
      selfService: false,
      outstanding: false,
      attemptsRemaining: 0,
      destination: null,
    });
  });

  test("resume when a valid code for the current destination is outstanding", () => {
    expect(
      decidePendingClaimAction({
        token: formatSelfServiceToken("ABC234", 1, dest),
        expiresAt: future,
        currentDestination: dest,
        claimBarNumberEligible: true,
        now,
      })
    ).toBe("resume");
  });

  test("explicit resend forces a re-issue even with an outstanding code", () => {
    expect(
      decidePendingClaimAction({
        token: formatSelfServiceToken("ABC234", 1, dest),
        expiresAt: future,
        currentDestination: dest,
        claimBarNumberEligible: true,
        forceReissue: true,
        now,
      })
    ).toBe("reissue");
  });

  test("re-issue when no code, expired, exhausted, unbound, or bound to a stale destination", () => {
    const base = { currentDestination: dest, claimBarNumberEligible: true, now };
    expect(decidePendingClaimAction({ ...base, token: null, expiresAt: null })).toBe("reissue");
    expect(decidePendingClaimAction({ ...base, token: formatSelfServiceToken("ABC234", 0, dest), expiresAt: past })).toBe(
      "reissue"
    );
    expect(
      decidePendingClaimAction({ ...base, token: formatSelfServiceToken("ABC234", 5, dest), expiresAt: future })
    ).toBe("reissue");
    expect(decidePendingClaimAction({ ...base, token: formatSelfServiceToken("ABC234", 0), expiresAt: future })).toBe(
      "reissue"
    );
    expect(
      decidePendingClaimAction({ ...base, token: formatSelfServiceToken("ABC234", 0, otherDest), expiresAt: future })
    ).toBe("reissue");
  });

  test("manual review when no eligible contact, ineligible Bar number, or a foreign token", () => {
    const token = formatSelfServiceToken("ABC234", 0, dest);
    expect(
      decidePendingClaimAction({ token, expiresAt: future, currentDestination: null, claimBarNumberEligible: false, now })
    ).toBe("manual_review");
    expect(
      decidePendingClaimAction({ token, expiresAt: future, currentDestination: dest, claimBarNumberEligible: false, now })
    ).toBe("manual_review");
    expect(
      decidePendingClaimAction({
        token: "admin-sent:XYZ",
        expiresAt: future,
        currentDestination: dest,
        claimBarNumberEligible: true,
        now,
      })
    ).toBe("manual_review");
  });

  test("destination hints are masked", () => {
    expect(maskEmail("Aisyah.Rahman@Firm.Example")).toBe("a****n@firm.example");
    expect(maskEmail("ab@firm.example")).toBe("a***@firm.example");
    expect(maskEmail("noatsign")).toBe("****");
    expect(maskEmail("")).toBeNull();
  });
});

describe("handler guards (no DB access)", () => {
  test("unauthenticated requests get 401", async () => {
    const body = JSON.stringify({ verificationMethod: "bar_lookup", barMembershipNumber: "BC1" });
    expect((await POST(ctx({ body }))).status).toBe(401);
    expect((await PATCH(ctx({ method: "PATCH", body: '{"verificationCode":"ABC234"}' }))).status).toBe(401);
    expect((await GET(ctx({ method: "GET" }))).status).toBe(401);
  });

  test("invalid lawyer ids get 400", async () => {
    const user = { id: "user-invalid-id" };
    expect((await POST(ctx({ id: "not-a-uuid", user, body: "{}" }))).status).toBe(400);
    expect((await PATCH(ctx({ id: "1; drop", user, method: "PATCH", body: "{}" }))).status).toBe(400);
    expect((await GET(ctx({ id: "nope", user, method: "GET" }))).status).toBe(400);
  });

  test("malformed JSON and invalid payloads get 400 before touching the DB", async () => {
    resetRateLimits();
    const user = { id: "user-bad-json" };
    const badJson = await POST(ctx({ user, body: "{not json" }));
    expect(badJson.status).toBe(400);
    const badPayload = await POST(ctx({ user, body: JSON.stringify({ verificationMethod: "document" }) }));
    expect(badPayload.status).toBe(400);
    const noCode = await PATCH(ctx({ user, method: "PATCH", body: JSON.stringify({}) }));
    expect(noCode.status).toBe(400);
    expect(await noCode.json()).toEqual({ error: "Verification code is required" });
    const shortCode = await PATCH(ctx({ user, method: "PATCH", body: JSON.stringify({ verificationCode: "abc" }) }));
    expect(shortCode.status).toBe(400);
  });

  test("POST is rate-limited to 10 per window with Retry-After", async () => {
    resetRateLimits();
    const user = { id: "user-post-flood" };
    for (let i = 0; i < 10; i++) {
      expect((await POST(ctx({ user, body: "{bad" }))).status).toBe(400);
    }
    const limited = await POST(ctx({ user, body: "{bad" }));
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  test("PATCH is rate-limited to 15 per window with Retry-After", async () => {
    resetRateLimits();
    const user = { id: "user-patch-flood" };
    for (let i = 0; i < 15; i++) {
      expect((await PATCH(ctx({ user, method: "PATCH", body: "{}" }))).status).toBe(400);
    }
    const limited = await PATCH(ctx({ user, method: "PATCH", body: "{}" }));
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
    resetRateLimits();
  });
});
