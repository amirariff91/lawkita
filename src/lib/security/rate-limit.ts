/**
 * Sliding-window rate limiter kept in memory (single app container).
 * Keyed by bucket + client IP, so contact/enquiry/claim endpoints cannot be
 * used as an email relay or brute-forced.
 */

const hits = new Map<string, number[]>();
let lastSweep = 0;

export interface RateLimitResult {
  ok: boolean;
  retryAfterSeconds: number;
}

export function rateLimit(
  bucket: string,
  key: string,
  limit: number,
  windowSeconds: number,
  now = Date.now()
): RateLimitResult {
  const windowMs = windowSeconds * 1000;
  const id = `${bucket}:${key}`;
  const recent = (hits.get(id) ?? []).filter((t) => now - t < windowMs);

  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [k, list] of hits) {
      if (list.every((t) => now - t >= windowMs)) hits.delete(k);
    }
  }

  if (recent.length >= limit) {
    hits.set(id, recent);
    const retryAfterSeconds = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
    return { ok: false, retryAfterSeconds };
  }

  recent.push(now);
  hits.set(id, recent);
  return { ok: true, retryAfterSeconds: 0 };
}

export function resetRateLimits(): void {
  hits.clear();
}

/** Best client IP behind Cloudflare -> Coolify proxy. */
export function clientIp(request: Request, fallback?: string): string {
  const cf = request.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return fallback ?? "unknown";
}
