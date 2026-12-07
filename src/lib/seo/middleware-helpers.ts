/**
 * Pure URL redirect, embed-framing, and security-header helpers for Astro middleware.
 * Kept free of `astro:middleware` imports so it can be unit-tested directly under Bun.
 */

const CANONICAL_ORIGIN = "https://lawkita.com";
const WWW_HOST = "www.lawkita.com";
const INSIGHTS_RE = /^\/insights\/?$/i;
const LAWYER_REVIEW_RE = /^\/lawyers\/([^/]+)\/review\/?$/i;

/** Per-user / secret-bearing areas: never edge-cached, including their redirects. */
export const PRIVATE_PREFIXES = ["/dashboard", "/claim", "/auth", "/api"] as const;

export function isPrivatePath(pathname: string): boolean {
  return PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * Cache-Control for a canonical 301. Private paths (e.g. a `www.` password
 * reset link carrying a token in its query) must never be stored at the edge.
 */
export function canonicalRedirectCacheControl(pathname: string): string {
  return isPrivatePath(pathname) ? "private, no-store" : "public, max-age=3600, s-maxage=86400";
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Normalised `scheme://host[:port]` of a URL string, or null when unparsable / opaque. */
function originOf(value: string): string | null {
  try {
    const origin = new URL(value).origin;
    return origin && origin !== "null" ? origin.toLowerCase() : null;
  } catch {
    return null;
  }
}

/**
 * Defence in depth for JSON mutation routes (Astro's `checkOrigin` only covers
 * form content types): returns true when a non-safe request under `/api/`
 * carries an `Origin` that is neither the request's own origin nor the
 * configured app origin. An absent `Origin` is allowed (same-origin fetches
 * may omit it, and non-browser clients send none); `Origin: null` or a
 * malformed value is rejected. `/api/auth` is excluded: better-auth enforces
 * its own `trustedOrigins`.
 */
export function isForbiddenApiOrigin(input: {
  method: string;
  pathname: string;
  origin: string | null;
  requestUrl: string | URL;
  appUrl: string;
}): boolean {
  if (SAFE_METHODS.has(input.method.toUpperCase())) return false;
  const path = input.pathname.toLowerCase();
  if (path !== "/api" && !path.startsWith("/api/")) return false;
  if (path === "/api/auth" || path.startsWith("/api/auth/")) return false;
  if (input.origin === null) return false;

  const claimed = originOf(input.origin.trim());
  if (!claimed) return true;
  const allowed = [originOf(String(input.requestUrl)), originOf(input.appUrl)].filter((o): o is string => o !== null);
  return !allowed.includes(claimed);
}

/** The 403 sent for a forbidden cross-origin API mutation (never cached). */
export function forbiddenOriginResponse(): Response {
  return new Response(JSON.stringify({ error: "Forbidden origin" }), {
    status: 403,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/**
 * Extract the effective request hostname from forwarded/Host headers or URL,
 * lowercased and without port.
 */
export function extractHostname(url: URL, hostHeader?: string | null, forwardedHost?: string | null): string {
  const raw = forwardedHost?.split(",")[0]?.trim() || hostHeader?.trim() || url.hostname;
  return raw.replace(/:\d+$/, "").toLowerCase();
}

/**
 * Returns the 301 redirect target URL/path when a request matches a canonical
 * redirect rule, or `null` when no redirect applies.
 *
 * Combining host + path rewrites here ensures `www.lawkita.com/insights`
 * redirects in a single 301 hop directly to `https://lawkita.com/reports/malaysian-bar-2026`.
 */
export function resolveCanonicalRedirect(
  url: URL,
  hostHeader?: string | null,
  forwardedHost?: string | null
): string | null {
  const hostname = extractHostname(url, hostHeader, forwardedHost);
  const isWww = hostname === WWW_HOST;

  let rewrittenPath: string | null = null;
  if (INSIGHTS_RE.test(url.pathname)) {
    rewrittenPath = "/reports/malaysian-bar-2026";
  } else {
    const reviewMatch = LAWYER_REVIEW_RE.exec(url.pathname);
    if (reviewMatch) {
      rewrittenPath = `/lawyers/${reviewMatch[1]}`;
    }
  }

  if (isWww) {
    const targetPath = rewrittenPath ?? url.pathname;
    const query = rewrittenPath ? "" : url.search;
    return `${CANONICAL_ORIGIN}${targetPath}${query}`;
  }

  return rewrittenPath;
}

/**
 * Embeddable calculator widgets under `/embed/tools/*` are designed to be
 * embedded inside third-party iframes and must omit `X-Frame-Options: DENY`.
 */
export function isEmbedPath(pathname: string): boolean {
  return pathname === "/embed/tools" || pathname.startsWith("/embed/tools/");
}
