import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { hasSessionCookie } from "@/lib/auth";

const ROOT = join(import.meta.dir, "..");

describe("Anonymous public GET edge-caching & zero-auth contract", () => {
  test("hasSessionCookie returns false for absent or unrelated cookies", () => {
    expect(hasSessionCookie(null)).toBe(false);
    expect(hasSessionCookie("")).toBe(false);
    expect(hasSessionCookie("_ga=GA1.1.12345; theme=dark")).toBe(false);
  });

  test("hasSessionCookie detects better-auth session cookies", () => {
    expect(hasSessionCookie("better-auth.session_token=abc123")).toBe(true);
    expect(hasSessionCookie("__Secure-better-auth.session_token=abc123")).toBe(true);
  });

  test("middleware gates getSession behind hasSessionCookie and sets public edge caching on anonymous 200 GETs", () => {
    const src = readFileSync(join(ROOT, "src/middleware.ts"), "utf8");
    expect(src).toMatch(/if\s*\(\s*hasSessionCookie\(/);
    expect(src).toContain("public, max-age=60, s-maxage=3600");
    expect(src).toContain('response.headers.set("Cache-Control", "private, no-store")');
    expect(src).toContain('response.headers.set("Cache-Control", PUBLIC_CACHE_CONTROL)');
  });

  test("cross-origin API mutations are rejected before any session lookup, using the app origin from env", () => {
    const src = readFileSync(join(ROOT, "src/middleware.ts"), "utf8");
    const guard = src.indexOf("isForbiddenApiOrigin({");
    expect(guard).toBeGreaterThan(-1);
    expect(src.slice(guard, guard + 300)).toContain('origin: request.headers.get("origin")');
    expect(src.slice(guard, guard + 300)).toContain("appUrl: getAppUrl()");
    expect(src).toContain("return forbiddenOriginResponse();");
    // Runs after the canonical redirect but before the session lookup and next().
    expect(guard).toBeGreaterThan(src.indexOf("resolveCanonicalRedirect("));
    expect(guard).toBeLessThan(src.indexOf("auth.api.getSession("));
    expect(guard).toBeLessThan(src.indexOf("await next()"));
  });
});
