import { describe, expect, test } from "bun:test";
import {
  SELF_SERVICE_MAX_ATTEMPTS,
  VERIFICATION_CODE_ALPHABET,
  VERIFICATION_CODE_LENGTH,
  generateVerificationCode,
  isWellFormedVerificationCode,
  normalizeVerificationCodeInput,
  reissueRetryAfterSeconds,
  attemptsAfterFailure,
  formatSelfServiceToken,
  isAttemptLimitReached,
  isReissueRateLimited,
  isSelfServiceTokenExpired,
  isVerificationCodeMatch,
  parseSelfServiceToken,
} from "./verification-token";

describe("self-service verification token", () => {
  test("formats and parses a token with attempts", () => {
    expect(formatSelfServiceToken("ABC234", 0)).toBe("self-service:ABC234:0");
    expect(formatSelfServiceToken("XYZ987", 3)).toBe("self-service:XYZ987:3");
    expect(parseSelfServiceToken(formatSelfServiceToken("ABC234", 2))).toEqual({
      code: "ABC234",
      attempts: 2,
    });
  });

  test("treats legacy tokens without suffix as zero attempts", () => {
    expect(parseSelfServiceToken("self-service:ABC234")).toEqual({
      code: "ABC234",
      attempts: 0,
    });
  });

  test("rejects null, empty, or foreign tokens", () => {
    expect(parseSelfServiceToken(null)).toBeNull();
    expect(parseSelfServiceToken(undefined)).toBeNull();
    expect(parseSelfServiceToken("")).toBeNull();
    expect(parseSelfServiceToken("self-service:")).toBeNull();
    expect(parseSelfServiceToken("other:ABC234")).toBeNull();
    expect(parseSelfServiceToken("ABC234")).toBeNull();
  });

  test("treats malformed suffix defensively", () => {
    expect(parseSelfServiceToken("self-service:ABC234:abc")).toEqual({
      code: "ABC234:abc",
      attempts: 0,
    });
    expect(parseSelfServiceToken("self-service:ABC234:")).toEqual({
      code: "ABC234:",
      attempts: 0,
    });
  });

  test("increments attempts after a failure", () => {
    expect(attemptsAfterFailure(0)).toBe(1);
    expect(attemptsAfterFailure(4)).toBe(5);
  });

  test("enforces the five attempt limit", () => {
    expect(SELF_SERVICE_MAX_ATTEMPTS).toBe(5);
    expect(isAttemptLimitReached(0)).toBe(false);
    expect(isAttemptLimitReached(4)).toBe(false);
    expect(isAttemptLimitReached(5)).toBe(true);
    expect(isAttemptLimitReached(6)).toBe(true);
    expect(isAttemptLimitReached(attemptsAfterFailure(4))).toBe(true);
  });

  test("compares codes in constant time semantics", () => {
    expect(isVerificationCodeMatch("ABC234", "ABC234")).toBe(true);
    expect(isVerificationCodeMatch("ABC234", "ABC235")).toBe(false);
    expect(isVerificationCodeMatch("ABC234", "ABC23")).toBe(false);
    expect(isVerificationCodeMatch("ABC234", "ABC2345")).toBe(false);
    expect(isVerificationCodeMatch("", "")).toBe(true);
  });

  test("detects token expiry", () => {
    const now = new Date("2026-11-17T12:00:00Z");
    expect(isSelfServiceTokenExpired(null, now)).toBe(false);
    expect(isSelfServiceTokenExpired(new Date("2026-11-17T11:59:00Z"), now)).toBe(true);
    expect(isSelfServiceTokenExpired(new Date("2026-11-17T12:30:00Z"), now)).toBe(false);
    expect(isSelfServiceTokenExpired(new Date("2026-11-17T12:00:00Z"), now)).toBe(false);
  });

  test("rate-limits re-issue to once per sixty seconds", () => {
    const now = new Date("2026-11-17T12:00:00Z");
    expect(isReissueRateLimited(null, now)).toBe(false);
    expect(isReissueRateLimited(new Date("2026-11-17T11:59:30Z"), now)).toBe(true);
    expect(isReissueRateLimited(new Date("2026-11-17T11:59:00Z"), now)).toBe(false);
    expect(isReissueRateLimited(new Date("2026-11-17T11:58:00Z"), now)).toBe(false);
  });

  test("destination tag round-trips and survives attempt increments", () => {
    const token = formatSelfServiceToken("ABC234", 0, "0123456789abcdef");
    expect(token).toBe("self-service:ABC234:0@0123456789abcdef");
    const parsed = parseSelfServiceToken(token);
    expect(parsed).toEqual({ code: "ABC234", attempts: 0, destination: "0123456789abcdef" });
    expect(
      parseSelfServiceToken(formatSelfServiceToken(parsed!.code, 3, parsed!.destination))
    ).toEqual({ code: "ABC234", attempts: 3, destination: "0123456789abcdef" });
  });

  test("tokens without a destination tag parse with no destination", () => {
    expect(parseSelfServiceToken("self-service:ABC234:2")?.destination).toBeUndefined();
  });
});

describe("generateVerificationCode (CSPRNG)", () => {
  test("alphabet is the 32-char unambiguous set", () => {
    expect(VERIFICATION_CODE_ALPHABET).toBe("ABCDEFGHJKLMNPQRSTUVWXYZ23456789");
    expect(VERIFICATION_CODE_ALPHABET.length).toBe(32);
    expect(new Set(VERIFICATION_CODE_ALPHABET).size).toBe(32);
    for (const ambiguous of ["0", "O", "1", "I"]) {
      expect(VERIFICATION_CODE_ALPHABET).not.toContain(ambiguous);
    }
  });

  test("codes are always 6 characters from the unambiguous alphabet", () => {
    expect(VERIFICATION_CODE_LENGTH).toBe(6);
    for (let i = 0; i < 2000; i++) {
      const code = generateVerificationCode();
      expect(code).toHaveLength(6);
      expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
      expect(isWellFormedVerificationCode(code)).toBe(true);
    }
  });

  test("codes are effectively unique across many draws", () => {
    const draws = 5000;
    const seen = new Set<string>();
    for (let i = 0; i < draws; i++) seen.add(generateVerificationCode());
    // 32^6 ≈ 1.07e9 space: birthday collisions in 5k draws are ~1%; allow a couple.
    expect(seen.size).toBeGreaterThanOrEqual(draws - 2);
  });

  test("every alphabet symbol appears at every position with roughly uniform frequency", () => {
    const draws = 32_000;
    const counts = Array.from({ length: VERIFICATION_CODE_LENGTH }, () => new Map<string, number>());
    for (let i = 0; i < draws; i++) {
      const code = generateVerificationCode();
      for (let p = 0; p < code.length; p++) {
        counts[p].set(code[p], (counts[p].get(code[p]) ?? 0) + 1);
      }
    }
    const expected = draws / VERIFICATION_CODE_ALPHABET.length; // 1000 per symbol per position
    for (const position of counts) {
      expect(position.size).toBe(32);
      for (const count of position.values()) {
        // ~±7 sigma bounds: never flaky, still catches gross bias.
        expect(count).toBeGreaterThan(expected * 0.75);
        expect(count).toBeLessThan(expected * 1.25);
      }
    }
  });

  test("normalizes user input and rejects malformed codes", () => {
    expect(normalizeVerificationCodeInput(" ab c234 ")).toBe("ABC234");
    expect(normalizeVerificationCodeInput(123456)).toBe("");
    expect(normalizeVerificationCodeInput(null)).toBe("");
    expect(isWellFormedVerificationCode("ABC234")).toBe(true);
    expect(isWellFormedVerificationCode("ABC23")).toBe(false);
    expect(isWellFormedVerificationCode("ABC2345")).toBe(false);
    expect(isWellFormedVerificationCode("ABC0O1")).toBe(false);
    expect(isWellFormedVerificationCode("abc234")).toBe(false);
  });
});

describe("reissueRetryAfterSeconds", () => {
  test("reports remaining cooldown seconds, rounded up, minimum 1", () => {
    const now = new Date("2026-11-17T12:00:00Z");
    expect(reissueRetryAfterSeconds(null, now)).toBe(0);
    expect(reissueRetryAfterSeconds(new Date("2026-11-17T11:58:00Z"), now)).toBe(0);
    expect(reissueRetryAfterSeconds(new Date("2026-11-17T11:59:00Z"), now)).toBe(0);
    expect(reissueRetryAfterSeconds(new Date("2026-11-17T11:59:30Z"), now)).toBe(30);
    expect(reissueRetryAfterSeconds(new Date("2026-11-17T11:59:00.500Z"), now)).toBe(1);
    expect(reissueRetryAfterSeconds(now, now)).toBe(60);
    expect(reissueRetryAfterSeconds("not a date", now)).toBe(0);
  });
});
