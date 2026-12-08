/** Shared helpers for Astro API endpoints. */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a syntactically valid UUID. Route params are checked before they reach a uuid column. */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store", ...headers },
  });
}

export function jsonError(message: string, status: number, extra: Record<string, unknown> = {}): Response {
  return json({ error: message, ...extra }, status);
}

export function tooManyRequests(retryAfterSeconds: number): Response {
  return jsonError("Too many requests. Please try again later.", 429, { retryAfterSeconds });
}

/** Parse a JSON body, returning null instead of throwing on bad input. */
export async function readJson(request: Request, maxBytes = 64 * 1024): Promise<unknown | null> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > maxBytes) return null;
  try {
    const text = await request.text();
    if (text.length > maxBytes) return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Escape text for HTML element and attribute contexts. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Sets HTTP 404 status before rewriting to `/404` so pages never serve a soft-404 200. */
export function notFound(astro: {
  response: { status: number };
  rewrite: (path: string) => Promise<Response>;
}): Promise<Response> {
  astro.response.status = 404;
  return astro.rewrite("/404");
}

/**
 * Endpoint version of `notFound`: endpoints have no `Astro.response`, and an
 * explicit `new Response(null, { status: 404 })` is not rerouted to the 404
 * page. Renders the site's 404 page and forces HTTP 404 on it.
 */
export async function endpointNotFound(context: { rewrite: (path: string) => Promise<Response> }): Promise<Response> {
  const page = await context.rewrite("/404");
  return new Response(page.body, { status: 404, statusText: "Not Found", headers: page.headers });
}
