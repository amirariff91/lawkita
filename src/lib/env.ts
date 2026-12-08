/**
 * Runtime configuration. Read from process.env on every call (not inlined at
 * build time), so Coolify env changes apply on restart without a rebuild.
 * NEXT_PUBLIC_* names are accepted as fallbacks for the existing Coolify env.
 */

function env(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : undefined;
}

/** Canonical origin without a trailing slash. */
export function getAppUrl(): string {
  const raw = env("APP_URL") ?? env("NEXT_PUBLIC_APP_URL") ?? "https://lawkita.com";
  return raw.replace(/\/+$/, "");
}

/** Absolute URL for a site path ("/lawyers" -> "https://lawkita.com/lawyers"). */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${getAppUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

/** GTM container id, only when it looks like one (never injects arbitrary text). */
export function getGtmId(): string | undefined {
  const id = env("GTM_ID") ?? env("NEXT_PUBLIC_GTM_ID");
  return id && /^GTM-[A-Z0-9]{4,12}$/.test(id) ? id : undefined;
}

/** IndexNow key format: 8 to 128 characters of a-z, A-Z, 0-9 and "-". */
export const INDEXNOW_KEY_PATTERN = /^[A-Za-z0-9-]{8,128}$/;

/** IndexNow key, only when INDEXNOW_KEY is set and well formed (otherwise IndexNow stays off). */
export function getIndexNowKey(): string | undefined {
  const key = env("INDEXNOW_KEY");
  return key && INDEXNOW_KEY_PATTERN.test(key) ? key : undefined;
}

export function isFlagOn(name: string): boolean {
  return env(name) === "true";
}

export { env as readEnv };
