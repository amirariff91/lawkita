import { afterEach, describe, expect, test } from "bun:test";
import {
  apiErrorMessage,
  authLinkWithCallback,
  fieldErrorsFrom,
  postJson,
  sanitizeCallbackUrl,
  validateEmail,
  validateNewPassword,
  validatePasswordConfirmation,
} from "./auth-helpers";

describe("sanitizeCallbackUrl", () => {
  test.each([
    ["/dashboard", "/dashboard"],
    ["/lawyers/john-doe", "/lawyers/john-doe"],
    ["/claim/123?step=2#otp", "/claim/123?step=2#otp"],
    ["/author", "/author"],
    ["/authority/guide", "/authority/guide"],
    ["/lawyers?auth=1", "/lawyers?auth=1"],
    ["/lawyers#/auth", "/lawyers#/auth"],
    ["/", "/"],
    ["  /firms/abc  ", "/firms/abc"],
  ])("accepts same-origin path %p", (input, expected) => {
    expect(sanitizeCallbackUrl(input)).toBe(expected);
  });

  test.each([null, undefined, "", "   "])("returns fallback for empty input %p", (input) => {
    expect(sanitizeCallbackUrl(input)).toBe("/dashboard");
  });

  test.each([
    "https://evil.com",
    "http://evil.com/dashboard",
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "evil.com",
    "dashboard",
    "//evil.com",
    "///evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "/ok\\path",
    "/ok\r\nSet-Cookie: x",
    "/ok\u0000",
    "/ok\u007f",
    "/ok\tbad",
    "/%2F%2Fevil.com",
    "/%2f/evil.com",
    "/%5Cevil.com",
    "/ok%0d%0aSet-Cookie:x",
    "/%E0%A4%A",
  ])("rejects unsafe value %p", (input) => {
    expect(sanitizeCallbackUrl(input)).toBe("/dashboard");
  });

  test.each([
    "/auth",
    "/auth/",
    "/auth/signin",
    "/auth/signup?callbackUrl=/dashboard",
    "/auth?x=1",
    "/auth#top",
    "/AUTH/signin",
    "/./auth/signin",
    "/lawyers/../auth/signin",
    "/%61uth/signin",
  ])("rejects /auth redirect loop %p", (input) => {
    expect(sanitizeCallbackUrl(input)).toBe("/dashboard");
  });

  test("uses a custom fallback", () => {
    expect(sanitizeCallbackUrl("https://evil.com", "/claim")).toBe("/claim");
    expect(sanitizeCallbackUrl(null, "/")).toBe("/");
  });

  test("rejects overlong values", () => {
    expect(sanitizeCallbackUrl(`/${"a".repeat(3000)}`)).toBe("/dashboard");
  });

  test("rejects dot-segment paths that normalise into protocol-relative URLs", () => {
    // URL parsing removes "." / ".." segments AFTER the leading-"//" check, so
    // these used to come back as "//evil.com" (an off-origin Location header).
    for (const input of [
      "/.//evil.com",
      "/a/..//evil.com",
      "/%2e//evil.com",
      "/%2E%2E//evil.com",
      "/a/b/../..//evil.com",
      "/.//evil.com/path?x=1#h",
      "/./%2f/evil.com",
    ]) {
      expect(sanitizeCallbackUrl(input)).toBe("/dashboard");
    }
  });

  test("still accepts harmless dot segments that stay same-origin", () => {
    expect(sanitizeCallbackUrl("/./dashboard/profile")).toBe("/dashboard/profile");
    expect(sanitizeCallbackUrl("/claim/../dashboard")).toBe("/dashboard");
    expect(sanitizeCallbackUrl("/a/../claim/11111111-1111-4111-8111-111111111111")).toBe(
      "/claim/11111111-1111-4111-8111-111111111111"
    );
  });

  test("never returns something a browser would treat as off-origin", () => {
    const inputs = [
      "/x",
      "//y",
      "/\\z",
      "https://a",
      "/\t/evil",
      "/ /evil",
      "/.//evil.com",
      "/a/..//evil.com",
      "/%2e//evil.com",
    ];
    for (const input of inputs) {
      const out = sanitizeCallbackUrl(input);
      expect(new URL(out, "https://lawkita.com").origin).toBe("https://lawkita.com");
    }
  });
});

describe("authLinkWithCallback", () => {
  test("omits callbackUrl when it is the default or missing", () => {
    expect(authLinkWithCallback("/auth/signup")).toBe("/auth/signup");
    expect(authLinkWithCallback("/auth/signup", null)).toBe("/auth/signup");
    expect(authLinkWithCallback("/auth/signup", "/dashboard")).toBe("/auth/signup");
  });

  test("omits callbackUrl when the value is unsafe (falls back to the default)", () => {
    expect(authLinkWithCallback("/auth/signin", "//evil.com")).toBe("/auth/signin");
    expect(authLinkWithCallback("/auth/signin", "/auth/signup")).toBe("/auth/signin");
  });

  test("preserves a non-default callback, encoded", () => {
    expect(authLinkWithCallback("/auth/signin", "/claim/123?step=2#otp")).toBe(
      "/auth/signin?callbackUrl=%2Fclaim%2F123%3Fstep%3D2%23otp"
    );
  });

  test("appends with & when the path already has a query", () => {
    expect(authLinkWithCallback("/auth/signin?ref=nav", "/claim")).toBe("/auth/signin?ref=nav&callbackUrl=%2Fclaim");
  });

  test("respects a custom default fallback", () => {
    expect(authLinkWithCallback("/auth/signin", "/claim", "/claim")).toBe("/auth/signin");
    expect(authLinkWithCallback("/auth/signin", "/dashboard", "/claim")).toBe("/auth/signin?callbackUrl=%2Fdashboard");
  });

  test("round-trips through URLSearchParams + sanitizeCallbackUrl", () => {
    const link = authLinkWithCallback("/auth/signup", "/lawyers/a-b?x=1&y=2");
    const parsed = new URL(link, "https://lawkita.com").searchParams.get("callbackUrl");
    expect(sanitizeCallbackUrl(parsed)).toBe("/lawyers/a-b?x=1&y=2");
  });
});

describe("apiErrorMessage", () => {
  test("maps better-auth error codes to friendly copy", () => {
    expect(apiErrorMessage({ code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" }, 401)).toBe(
      "Incorrect email or password."
    );
    expect(apiErrorMessage({ code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" }, 422)).toMatch(/already exists/);
    expect(apiErrorMessage({ code: "INVALID_TOKEN" }, 400)).toMatch(/invalid or has expired/);
  });

  test("falls back to message / error strings", () => {
    expect(apiErrorMessage({ code: "SOMETHING_NEW", message: "Custom message" }, 400)).toBe("Custom message");
    expect(apiErrorMessage({ error: "Invalid lawyer ID." }, 400)).toBe("Invalid lawyer ID.");
    expect(apiErrorMessage({ error: { message: "Nested" } }, 400)).toBe("Nested");
  });

  test("handles 429, 5xx, and garbage bodies", () => {
    expect(apiErrorMessage({ error: "x" }, 429)).toMatch(/Too many attempts/);
    expect(apiErrorMessage(null, 500)).toMatch(/server/);
    expect(apiErrorMessage("nope", 400, "Fallback")).toBe("Fallback");
    expect(apiErrorMessage([], 400, "Fallback")).toBe("Fallback");
  });
});

describe("fieldErrorsFrom", () => {
  test("extracts the first message per field", () => {
    expect(fieldErrorsFrom({ fieldErrors: { email: ["Bad", "Worse"], name: [] } })).toEqual({ email: "Bad" });
    expect(fieldErrorsFrom({})).toEqual({});
    expect(fieldErrorsFrom(null)).toEqual({});
  });
});

describe("validators", () => {
  test("validateEmail", () => {
    expect(validateEmail("")).toMatch(/Enter your email/);
    expect(validateEmail("nope")).toMatch(/valid email/);
    expect(validateEmail(" a@b.co ")).toBeNull();
  });

  test("validateNewPassword enforces 8..128 chars", () => {
    expect(validateNewPassword("")).toMatch(/Enter a password/);
    expect(validateNewPassword("1234567")).toMatch(/at least 8/);
    expect(validateNewPassword("12345678")).toBeNull();
    expect(validateNewPassword("x".repeat(129))).toMatch(/128/);
  });

  test("validatePasswordConfirmation", () => {
    expect(validatePasswordConfirmation("abcdefgh", "")).toMatch(/Confirm/);
    expect(validatePasswordConfirmation("abcdefgh", "abcdefgx")).toMatch(/do not match/);
    expect(validatePasswordConfirmation("abcdefgh", "abcdefgh")).toBeNull();
  });
});

describe("postJson", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test("returns parsed JSON and status", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: true }), { status: 201 })) as unknown as typeof fetch;
    expect(await postJson("/api/x", { a: 1 })).toEqual({ ok: true, status: 201, data: { ok: true } });
  });

  test("tolerates non-JSON bodies", async () => {
    globalThis.fetch = (async () => new Response("<html>", { status: 502 })) as unknown as typeof fetch;
    expect(await postJson("/api/x", {})).toEqual({ ok: false, status: 502, data: null });
  });

  test("maps network failures to status 0", async () => {
    globalThis.fetch = (async () => {
      throw new TypeError("offline");
    }) as unknown as typeof fetch;
    const result = await postJson("/api/x", {});
    expect(result.ok).toBe(false);
    expect(result.status).toBe(0);
    expect(apiErrorMessage(result.data, result.status)).toMatch(/Network error/);
  });
});
