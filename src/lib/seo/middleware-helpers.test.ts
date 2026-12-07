import { describe, expect, test } from "bun:test";
import {
  extractHostname,
  forbiddenOriginResponse,
  isEmbedPath,
  isForbiddenApiOrigin,
  resolveCanonicalRedirect,
} from "./middleware-helpers";

describe("resolveCanonicalRedirect", () => {
  test("redirects www.lawkita.com to https://lawkita.com preserving path and query", () => {
    expect(
      resolveCanonicalRedirect(new URL("https://www.lawkita.com/lawyers/tan-wei-ming?page=2"))
    ).toBe("https://lawkita.com/lawyers/tan-wei-ming?page=2");

    expect(
      resolveCanonicalRedirect(
        new URL("http://localhost:3000/firms/skrine?ref=1"),
        "www.lawkita.com"
      )
    ).toBe("https://lawkita.com/firms/skrine?ref=1");

    expect(
      resolveCanonicalRedirect(
        new URL("http://localhost:3000/tools"),
        "localhost:3000",
        "www.lawkita.com, proxy.internal"
      )
    ).toBe("https://lawkita.com/tools");
  });

  test("redirects /insights to /reports/malaysian-bar-2026 in a single hop", () => {
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/insights"))).toBe(
      "/reports/malaysian-bar-2026"
    );
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/insights/"))).toBe(
      "/reports/malaysian-bar-2026"
    );
    expect(resolveCanonicalRedirect(new URL("https://www.lawkita.com/insights"))).toBe(
      "https://lawkita.com/reports/malaysian-bar-2026"
    );
  });

  test("redirects /lawyers/[slug]/review to /lawyers/[slug] in a single hop", () => {
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/lawyers/tan-wei-ming/review"))).toBe(
      "/lawyers/tan-wei-ming"
    );
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/lawyers/tan-wei-ming/review/"))).toBe(
      "/lawyers/tan-wei-ming"
    );
    expect(resolveCanonicalRedirect(new URL("https://www.lawkita.com/lawyers/tan-wei-ming/review"))).toBe(
      "https://lawkita.com/lawyers/tan-wei-ming"
    );
  });

  test("returns null for canonical apex paths", () => {
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/"))).toBeNull();
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/lawyers/tan-wei-ming"))).toBeNull();
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/reports/malaysian-bar-2026"))).toBeNull();
  });
});

describe("isEmbedPath & extractHostname", () => {
  test("allows iframe embedding only on /embed/tools/*", () => {
    expect(isEmbedPath("/embed/tools/stamp-duty")).toBe(true);
    expect(isEmbedPath("/embed/tools/legal-fees")).toBe(true);
    expect(isEmbedPath("/embed/tools")).toBe(true);
    expect(isEmbedPath("/tools/stamp-duty-calculator")).toBe(false);
    expect(isEmbedPath("/embed/other")).toBe(false);
    expect(isEmbedPath("/")).toBe(false);
  });

  test("extracts normalized hostname without port", () => {
    expect(extractHostname(new URL("http://localhost:4321/"), "WWW.LawKita.com:443")).toBe(
      "www.lawkita.com"
    );
  });
});

describe("isForbiddenApiOrigin (cross-origin JSON mutation guard)", () => {
  const APP = "https://lawkita.com";
  const check = (overrides: Partial<Parameters<typeof isForbiddenApiOrigin>[0]> = {}) =>
    isForbiddenApiOrigin({
      method: "POST",
      pathname: "/api/contact",
      origin: "https://evil.example",
      requestUrl: "https://lawkita.com/api/contact",
      appUrl: APP,
      ...overrides,
    });

  test("rejects a foreign Origin on every mutating method under /api/", () => {
    for (const method of ["POST", "PATCH", "PUT", "DELETE", "post"]) {
      for (const pathname of ["/api/contact", "/api/lawyers/x/claim", "/api/enquiries/x", "/api/lawyers/x", "/API/contact"]) {
        expect(check({ method, pathname })).toBe(true);
      }
    }
  });

  test("allows the request's own origin and the configured app origin (case/port-normalised)", () => {
    expect(check({ origin: "https://lawkita.com" })).toBe(false);
    expect(check({ origin: "https://LAWKITA.com" })).toBe(false);
    expect(check({ origin: "https://lawkita.com:443" })).toBe(false);
    // Behind the proxy Astro may see an internal origin; APP_URL still matches.
    expect(check({ origin: "https://lawkita.com", requestUrl: "http://10.0.0.5:4321/api/contact" })).toBe(false);
    // Local dev: request origin matches even when APP_URL is production.
    expect(check({ origin: "http://localhost:4321", requestUrl: "http://localhost:4321/api/contact" })).toBe(false);
  });

  test("rejects look-alike, scheme-downgraded and port-shifted origins", () => {
    for (const origin of [
      "https://lawkita.com.evil.example",
      "https://evil-lawkita.com",
      "http://lawkita.com",
      "https://lawkita.com:8443",
      "https://www.lawkita.com",
    ]) {
      expect(check({ origin })).toBe(true);
    }
  });

  test('treats Origin "null" and malformed values as forbidden', () => {
    for (const origin of ["null", "", "   ", "not a url", "lawkita.com", "file:///etc/passwd", "data:text/html,x"]) {
      expect(check({ origin })).toBe(true);
    }
  });

  test("allows requests without an Origin header", () => {
    expect(check({ origin: null })).toBe(false);
  });

  test("never applies to safe methods, non-API paths, or better-auth routes", () => {
    for (const method of ["GET", "HEAD", "OPTIONS", "get"]) expect(check({ method })).toBe(false);
    for (const pathname of ["/contact", "/apiary", "/dashboard/profile", "/api-docs"]) expect(check({ pathname })).toBe(false);
    for (const pathname of ["/api/auth", "/api/auth/sign-in/email", "/api/auth/sign-out"]) expect(check({ pathname })).toBe(false);
    // ...but a look-alike prefix is not exempt.
    expect(check({ pathname: "/api/authx" })).toBe(true);
    expect(check({ pathname: "/api/auth-bypass/x" })).toBe(true);
  });

  test("forbiddenOriginResponse is a non-cacheable 403 JSON error", async () => {
    const res = forbiddenOriginResponse();
    expect(res.status).toBe(403);
    expect(res.headers.get("Content-Type")).toBe("application/json");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ error: "Forbidden origin" });
  });
});
