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
});
