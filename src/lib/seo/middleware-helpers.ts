/**
 * Pure URL redirect, embed-framing, and security-header helpers for Astro middleware.
 * Kept free of `astro:middleware` imports so it can be unit-tested directly under Bun.
 */

const CANONICAL_ORIGIN = "https://lawkita.com";
const WWW_HOST = "www.lawkita.com";
const INSIGHTS_RE = /^\/insights\/?$/i;
const LAWYER_REVIEW_RE = /^\/lawyers\/([^/]+)\/review\/?$/i;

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
