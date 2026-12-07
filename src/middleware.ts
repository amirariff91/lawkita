import { defineMiddleware } from "astro:middleware";
import { auth, hasSessionCookie } from "@/lib/auth";
import { isEmbedPath, resolveCanonicalRedirect } from "@/lib/seo/middleware-helpers";

const PRIVATE_PREFIXES = ["/dashboard", "/claim", "/auth", "/api"];

const SECURITY_HEADERS: Record<string, string> = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
};

/** Edge + browser policy for anonymous public pages: 1 min browser, 1 h edge, serve stale for a day. */
export const PUBLIC_CACHE_CONTROL = "public, max-age=60, s-maxage=3600, stale-while-revalidate=86400";

function isPrivatePath(pathname: string): boolean {
  return PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { request, url } = context;

  // Canonical host & legacy URL 301 redirects run before any session/DB work.
  const redirectTarget = resolveCanonicalRedirect(
    url,
    request.headers.get("host"),
    request.headers.get("x-forwarded-host")
  );
  if (redirectTarget) {
    return new Response(null, {
      status: 301,
      headers: {
        Location: redirectTarget,
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        "X-Content-Type-Options": "nosniff",
        "Strict-Transport-Security": SECURITY_HEADERS["Strict-Transport-Security"],
      },
    });
  }

  context.locals.user = null;
  context.locals.session = null;

  // Anonymous visitors never touch the auth tables: public pages stay cacheable
  // and cost zero session queries.
  if (hasSessionCookie(request.headers.get("cookie"))) {
    try {
      const result = await auth.api.getSession({ headers: request.headers });
      context.locals.user = result?.user ?? null;
      context.locals.session = result?.session ?? null;
    } catch (error) {
      console.error("Session lookup failed:", error);
    }
  }

  const response = await next();
  const embedAllowed = isEmbedPath(url.pathname);

  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (embedAllowed && name === "X-Frame-Options") continue;
    if (!response.headers.has(name)) response.headers.set(name, value);
  }
  response.headers.delete("X-Powered-By");

  const privatePath = isPrivatePath(url.pathname);
  const personalised = context.locals.user !== null;
  const cacheable = request.method === "GET" && response.status === 200 && !privatePath && !personalised;

  if (!cacheable) {
    // Anything user-specific, private, or an error must never be stored at the edge.
    if (!response.headers.has("Cache-Control") || personalised || privatePath) {
      response.headers.set("Cache-Control", "private, no-store");
    }
  } else if (!response.headers.has("Cache-Control")) {
    response.headers.set("Cache-Control", PUBLIC_CACHE_CONTROL);
  }

  return response;
});
