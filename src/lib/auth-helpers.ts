/**
 * Auth + public-form helpers shared by server frontmatter and small vanilla
 * <script> islands. Isomorphic: no server-only imports and no DOM access at
 * module scope, so it is safe to bundle for the browser and to unit test.
 */

export const DEFAULT_CALLBACK_URL = "/dashboard";

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const PARSE_BASE = "http://callback.invalid";

function isAuthPath(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  return lower === "/auth" || lower.startsWith("/auth/");
}

/**
 * Accept only same-origin, single-leading-slash relative paths for
 * post-auth redirects. Anything else (schemes, protocol-relative URLs,
 * backslashes, control characters, encoded tricks, `/auth` loops) returns
 * `fallback`. The result is normalised (`pathname + search + hash`).
 */
export function sanitizeCallbackUrl(raw: string | null | undefined, fallback = DEFAULT_CALLBACK_URL): string {
  if (typeof raw !== "string") return fallback;
  if (CONTROL_CHARS.test(raw)) return fallback;

  const value = raw.trim();
  if (!value || value.length > 2048) return fallback;
  if (value.includes("\\")) return fallback;
  if (value[0] !== "/" || value[1] === "/") return fallback;

  // Percent-encoded variants of the same tricks (%2F%2F, %5C, %0D%0A, ...).
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return fallback;
  }
  if (CONTROL_CHARS.test(decoded) || decoded.includes("\\") || decoded.startsWith("//")) return fallback;

  let url: URL;
  try {
    url = new URL(value, PARSE_BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== PARSE_BASE) return fallback;

  // Check both the normalised path ("/./auth" -> "/auth") and its decoded form ("/%61uth").
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(url.pathname);
  } catch {
    return fallback;
  }
  if (isAuthPath(url.pathname) || isAuthPath(decodedPath)) return fallback;

  // Dot-segment removal can MANUFACTURE a protocol-relative path after the
  // checks above ("/.//evil.com" and "/a/..//evil.com" normalise to
  // "//evil.com"), so re-validate the exact string that becomes `Location`.
  const result = `${url.pathname}${url.search}${url.hash}`;
  if (result[0] !== "/" || result[1] === "/" || result.includes("\\")) return fallback;
  if (decodedPath.startsWith("//") || decodedPath.includes("\\")) return fallback;
  return result;
}

/**
 * Build an auth page link that carries `callbackUrl` forward, but only when
 * it differs from the default (keeps `/auth/signin` URLs clean).
 */
export function authLinkWithCallback(
  path: string,
  callbackUrl?: string | null,
  defaultFallback = DEFAULT_CALLBACK_URL
): string {
  const safe = sanitizeCallbackUrl(callbackUrl, defaultFallback);
  if (safe === defaultFallback) return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}callbackUrl=${encodeURIComponent(safe)}`;
}

// ============================================================================
// API response parsing
// ============================================================================

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Incorrect email or password.",
  INVALID_EMAIL: "Enter a valid email address.",
  INVALID_PASSWORD: "Incorrect email or password.",
  USER_ALREADY_EXISTS: "An account with this email already exists. Try signing in instead.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "An account with this email already exists. Try signing in instead.",
  PASSWORD_TOO_SHORT: "Password must be at least 8 characters.",
  PASSWORD_TOO_LONG: "Password is too long.",
  INVALID_TOKEN: "This reset link is invalid or has expired. Please request a new one.",
  EMAIL_NOT_VERIFIED: "Please verify your email address before signing in.",
  PROVIDER_NOT_FOUND: "That sign-in method is not available right now.",
  BANNED_USER: "This account has been suspended. Contact support@lawkita.com for help.",
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/** Human-friendly message from a better-auth (`{ code, message }`) or LawKita (`{ error }`) error body. */
export function apiErrorMessage(body: unknown, status: number, fallback = "Something went wrong. Please try again."): string {
  if (status === 429) return "Too many attempts. Please wait a few minutes and try again.";
  const data = asRecord(body);
  if (data) {
    if (typeof data.code === "string" && AUTH_ERROR_MESSAGES[data.code]) return AUTH_ERROR_MESSAGES[data.code];
    for (const key of ["error", "message"] as const) {
      const value = data[key];
      if (typeof value === "string" && value.trim()) return value.trim();
      const nested = asRecord(value);
      if (nested && typeof nested.message === "string" && nested.message.trim()) return nested.message.trim();
    }
  }
  if (status >= 500) return "Our server ran into a problem. Please try again shortly.";
  return fallback;
}

/** First message per field from a `{ fieldErrors: { field: string[] } }` body. */
export function fieldErrorsFrom(body: unknown): Record<string, string> {
  const raw = asRecord(asRecord(body)?.fieldErrors);
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const [field, messages] of Object.entries(raw)) {
    if (Array.isArray(messages) && typeof messages[0] === "string") out[field] = messages[0];
  }
  return out;
}

export interface JsonResult {
  ok: boolean;
  status: number;
  data: unknown;
}

/** POST JSON and parse the reply without ever throwing. Network failures come back as status 0. */
export async function postJson(url: string, body: unknown): Promise<JsonResult> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(body),
    });
    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "Network error. Check your connection and try again." } };
  }
}

// ============================================================================
// Client-side validation rules (shared by forms and mirrored by the APIs)
// ============================================================================

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: string): string | null {
  const v = value.trim();
  if (!v) return "Enter your email address.";
  if (v.length > 254 || !EMAIL_RE.test(v)) return "Enter a valid email address, like name@example.com.";
  return null;
}

export function validateNewPassword(value: string): string | null {
  if (!value) return "Enter a password.";
  if (value.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (value.length > MAX_PASSWORD_LENGTH) return `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`;
  return null;
}

export function validatePasswordConfirmation(password: string, confirmation: string): string | null {
  if (!confirmation) return "Confirm your password.";
  if (password !== confirmation) return "Passwords do not match.";
  return null;
}

// ============================================================================
// DOM helpers for vanilla <script> islands (only called in the browser)
// ============================================================================

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
export type FieldValidator = (value: string, form: HTMLFormElement) => string | null;

function errorElementFor(field: Field): HTMLElement | null {
  return field.id ? document.getElementById(`${field.id}-error`) : null;
}

export function setFieldError(field: Field, message: string): void {
  const errorEl = errorElementFor(field);
  field.setAttribute("aria-invalid", "true");
  if (!errorEl) return;
  errorEl.textContent = message;
  errorEl.hidden = false;
  const ids = new Set((field.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean));
  ids.add(errorEl.id);
  field.setAttribute("aria-describedby", [...ids].join(" "));
}

export function clearFieldError(field: Field): void {
  const errorEl = errorElementFor(field);
  field.removeAttribute("aria-invalid");
  if (!errorEl) return;
  errorEl.textContent = "";
  errorEl.hidden = true;
  const ids = (field.getAttribute("aria-describedby") ?? "").split(/\s+/).filter((id) => id && id !== errorEl.id);
  if (ids.length) field.setAttribute("aria-describedby", ids.join(" "));
  else field.removeAttribute("aria-describedby");
}

/**
 * Post-interaction validation: a field is checked on blur once touched,
 * re-checked on every input after it has shown an error, and all fields are
 * checked by the returned `validateAll()` (which focuses the first invalid one).
 */
export function wireFormValidation(
  form: HTMLFormElement,
  validators: Record<string, FieldValidator>
): { validateAll: () => boolean; validateField: (name: string) => boolean } {
  const fieldFor = (name: string) => form.elements.namedItem(name) as Field | null;

  const validateField = (name: string): boolean => {
    const field = fieldFor(name);
    const validator = validators[name];
    if (!field || !validator) return true;
    const message = validator(field.value, form);
    if (message) setFieldError(field, message);
    else clearFieldError(field);
    return !message;
  };

  for (const name of Object.keys(validators)) {
    const field = fieldFor(name);
    if (!field) continue;
    field.addEventListener("blur", () => {
      if (field.value !== "" || field.dataset.touched === "true") validateField(name);
      field.dataset.touched = "true";
    });
    const recheck = () => {
      if (field.getAttribute("aria-invalid") === "true") validateField(name);
    };
    field.addEventListener("input", recheck);
    field.addEventListener("change", recheck);
  }

  const validateAll = (): boolean => {
    let firstInvalid: Field | null = null;
    for (const name of Object.keys(validators)) {
      if (!validateField(name) && !firstInvalid) firstInvalid = fieldFor(name);
    }
    firstInvalid?.focus();
    return firstInvalid === null;
  };

  return { validateAll, validateField };
}

/** Show (or hide with `null`) a `role="alert"` region. */
export function setAlert(el: HTMLElement | null, message: string | null): void {
  if (!el) return;
  const text = el.querySelector<HTMLElement>("[data-alert-text]") ?? el;
  text.textContent = message ?? "";
  el.hidden = !message;
}

/** Toggle a submit button's loading state (`[data-spinner]` + `[data-label]` children). */
export function setBusy(form: HTMLFormElement, button: HTMLButtonElement | null, busy: boolean, busyLabel?: string): void {
  form.setAttribute("aria-busy", String(busy));
  if (!button) return;
  button.disabled = busy;
  const spinner = button.querySelector<HTMLElement>("[data-spinner]");
  const label = button.querySelector<HTMLElement>("[data-label]");
  if (spinner) spinner.hidden = !busy;
  if (label) {
    label.dataset.idleLabel ??= label.textContent ?? "";
    label.textContent = busy && busyLabel ? busyLabel : label.dataset.idleLabel;
  }
}

/** Wire every `[data-password-toggle][aria-controls]` button under `root`. */
export function wirePasswordToggles(root: ParentNode = document): void {
  for (const button of root.querySelectorAll<HTMLButtonElement>("button[data-password-toggle]")) {
    if (button.dataset.wired === "true") continue;
    button.dataset.wired = "true";
    const input = document.getElementById(button.getAttribute("aria-controls") ?? "") as HTMLInputElement | null;
    if (!input) continue;
    button.addEventListener("click", () => {
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      button.setAttribute("aria-pressed", String(show));
      button.setAttribute("aria-label", show ? "Hide password" : "Show password");
      button.querySelector<HTMLElement>("[data-icon-show]")?.toggleAttribute("hidden", show);
      button.querySelector<HTMLElement>("[data-icon-hide]")?.toggleAttribute("hidden", !show);
    });
  }
}

/**
 * Wire a `[data-google-signin][data-callback-url]` button to better-auth's
 * social sign-in endpoint and follow the provider URL it returns.
 */
export function wireGoogleSignIn(button: HTMLButtonElement | null, alert: HTMLElement | null): void {
  if (!button) return;
  const spinner = button.querySelector<HTMLElement>("[data-spinner]");
  const logo = button.querySelector<SVGElement>("[data-google-logo]");
  const setLoading = (loading: boolean) => {
    button.disabled = loading;
    if (loading) button.setAttribute("aria-busy", "true");
    else button.removeAttribute("aria-busy");
    if (spinner) spinner.hidden = !loading;
    logo?.toggleAttribute("hidden", loading);
  };

  button.addEventListener("click", async () => {
    setAlert(alert, null);
    setLoading(true);
    const result = await postJson("/api/auth/sign-in/social", {
      provider: "google",
      callbackURL: sanitizeCallbackUrl(button.dataset.callbackUrl),
    });
    const url = asRecord(result.data)?.url;
    if (result.ok && typeof url === "string" && url) {
      window.location.assign(url);
      return;
    }
    setLoading(false);
    setAlert(alert, apiErrorMessage(result.data, result.status, "Google sign-in is unavailable right now. Please use email instead."));
  });
}

/** Push a zero-PII analytics event only when GTM has initialised `dataLayer`. */
export function pushDataLayerEvent(event: Record<string, string>): void {
  const w = window as unknown as { dataLayer?: unknown };
  if (Array.isArray(w.dataLayer)) w.dataLayer.push(event);
}
