import { randomInt, timingSafeEqual } from "node:crypto";

export const SELF_SERVICE_VERIFICATION_TOKEN_PREFIX = "self-service:";
export const SELF_SERVICE_MAX_ATTEMPTS = 5;
export const SELF_SERVICE_CODE_TTL_MS = 30 * 60 * 1000;
export const SELF_SERVICE_REISSUE_COOLDOWN_MS = 60 * 1000;

/** 32 unambiguous characters (no 0/O, 1/I/L) so codes survive being read aloud or retyped. */
export const VERIFICATION_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const VERIFICATION_CODE_LENGTH = 6;

/**
 * CSPRNG one-time code: 6 characters drawn uniformly (rejection-sampled by
 * `crypto.randomInt`, so no modulo bias) from a 32-char alphabet = 30 bits.
 */
export function generateVerificationCode(): string {
  let code = "";
  for (let i = 0; i < VERIFICATION_CODE_LENGTH; i++) {
    code += VERIFICATION_CODE_ALPHABET[randomInt(VERIFICATION_CODE_ALPHABET.length)];
  }
  return code;
}

/** Trim + uppercase user input so pasted/lowercase codes still compare equal. */
export function normalizeVerificationCodeInput(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, "").toUpperCase() : "";
}

/** True for a string shaped like a code this module generates. */
export function isWellFormedVerificationCode(value: string): boolean {
  if (value.length !== VERIFICATION_CODE_LENGTH) return false;
  for (const ch of value) {
    if (!VERIFICATION_CODE_ALPHABET.includes(ch)) return false;
  }
  return true;
}

/**
 * `destination` is an opaque tag for the contact the code was sent to. A
 * token can only be redeemed while that same contact is still the one the
 * claim gate resolves, so a code sent to a phone cannot be redeemed against
 * an email (or after the record's contact changed).
 */
export function formatSelfServiceToken(
  code: string,
  attempts: number,
  destination?: string | null
): string {
  const base = `${SELF_SERVICE_VERIFICATION_TOKEN_PREFIX}${code}:${attempts}`;
  return destination ? `${base}@${destination}` : base;
}

export function parseSelfServiceToken(
  token: string | null | undefined
): { code: string; attempts: number; destination?: string } | null {
  if (!token || !token.startsWith(SELF_SERVICE_VERIFICATION_TOKEN_PREFIX)) {
    return null;
  }
  const full = token.slice(SELF_SERVICE_VERIFICATION_TOKEN_PREFIX.length);
  const at = full.lastIndexOf("@");
  const tag = at === -1 ? "" : full.slice(at + 1);
  if (at !== -1 && /^[0-9a-f]{16}$/.test(tag)) {
    const parsed = parseSelfServiceToken(
      SELF_SERVICE_VERIFICATION_TOKEN_PREFIX + full.slice(0, at)
    );
    return parsed ? { ...parsed, destination: tag } : null;
  }
  const rest = full;
  if (!rest) {
    return null;
  }
  const separatorIndex = rest.lastIndexOf(":");
  if (separatorIndex === -1) {
    return { code: rest, attempts: 0 };
  }
  const code = rest.slice(0, separatorIndex);
  const suffix = rest.slice(separatorIndex + 1);
  if (!code) {
    return null;
  }
  if (!/^\d+$/.test(suffix)) {
    return { code: rest, attempts: 0 };
  }
  const attempts = Number.parseInt(suffix, 10);
  if (!Number.isSafeInteger(attempts) || attempts < 0) {
    return null;
  }
  return { code, attempts };
}

export function attemptsAfterFailure(attempts: number): number {
  return attempts + 1;
}

export function isAttemptLimitReached(attempts: number): boolean {
  return attempts >= SELF_SERVICE_MAX_ATTEMPTS;
}

export function isVerificationCodeMatch(provided: string, stored: string): boolean {
  const providedBuffer = Buffer.from(provided);
  const storedBuffer = Buffer.from(stored);
  if (providedBuffer.length !== storedBuffer.length) {
    return false;
  }
  return timingSafeEqual(providedBuffer, storedBuffer);
}

export function isSelfServiceTokenExpired(
  expiresAt: Date | string | null | undefined,
  now: Date = new Date()
): boolean {
  if (!expiresAt) {
    return false;
  }
  const expires = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  if (Number.isNaN(expires.getTime())) {
    return false;
  }
  return now.getTime() > expires.getTime();
}

export function isReissueRateLimited(
  updatedAt: Date | string | null | undefined,
  now: Date = new Date()
): boolean {
  if (!updatedAt) {
    return false;
  }
  const updated = updatedAt instanceof Date ? updatedAt : new Date(updatedAt);
  if (Number.isNaN(updated.getTime())) {
    return false;
  }
  return now.getTime() - updated.getTime() < SELF_SERVICE_REISSUE_COOLDOWN_MS;
}


/** Whole seconds until a re-issue is allowed again (0 when not rate-limited). */
export function reissueRetryAfterSeconds(
  updatedAt: Date | string | null | undefined,
  now: Date = new Date()
): number {
  if (!updatedAt || !isReissueRateLimited(updatedAt, now)) return 0;
  const updated = updatedAt instanceof Date ? updatedAt : new Date(updatedAt);
  const remaining = SELF_SERVICE_REISSUE_COOLDOWN_MS - (now.getTime() - updated.getTime());
  return Math.max(1, Math.ceil(remaining / 1000));
}

export interface SelfServiceTokenState {
  /** True when the raw token is a self-service token this module can parse. */
  selfService: boolean;
  /** A usable code is outstanding: parsed, not expired, attempts left. */
  outstanding: boolean;
  attemptsRemaining: number;
  destination: string | null;
}

/** Summarise a stored token WITHOUT exposing the code itself. */
export function selfServiceTokenState(
  token: string | null | undefined,
  expiresAt: Date | string | null | undefined,
  now: Date = new Date()
): SelfServiceTokenState {
  const parsed = parseSelfServiceToken(token);
  if (!parsed) {
    return { selfService: false, outstanding: false, attemptsRemaining: 0, destination: null };
  }
  const attemptsRemaining = Math.max(0, SELF_SERVICE_MAX_ATTEMPTS - parsed.attempts);
  const outstanding = Boolean(expiresAt) && !isSelfServiceTokenExpired(expiresAt, now) && attemptsRemaining > 0;
  return { selfService: true, outstanding, attemptsRemaining, destination: parsed.destination ?? null };
}

export type PendingClaimAction = "resume" | "reissue" | "manual_review";

/**
 * What to do with an existing PENDING claim when the claimant comes back:
 * - `manual_review`: no self-service path (no eligible unique on-record email,
 *   claim's Bar number no longer qualifies, or a foreign/admin token is set).
 * - `resume`: a valid code bound to the current destination is outstanding.
 * - `reissue`: send a fresh code (none outstanding, expired, exhausted, bound
 *   to a stale destination, or the claimant explicitly asked for a new one).
 */
export function decidePendingClaimAction(input: {
  token: string | null | undefined;
  expiresAt: Date | string | null | undefined;
  currentDestination: string | null;
  claimBarNumberEligible: boolean;
  forceReissue?: boolean;
  now?: Date;
}): PendingClaimAction {
  if (!input.currentDestination || !input.claimBarNumberEligible) return "manual_review";
  const state = selfServiceTokenState(input.token, input.expiresAt, input.now);
  if (input.token && !state.selfService) return "manual_review";
  if (state.outstanding && state.destination === input.currentDestination && !input.forceReissue) {
    return "resume";
  }
  return "reissue";
}
