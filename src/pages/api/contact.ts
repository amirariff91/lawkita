import type { APIRoute } from "astro";
import { z } from "zod";
import { json, jsonError, readJson, tooManyRequests } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import {
  EMAIL_NOT_CONFIGURED_ERROR,
  sendContactFormConfirmation,
  sendContactFormNotification,
  type EmailResult,
} from "@/lib/integrations/resend";

/** Contact subjects shown in ContactForm.astro; values are what the API accepts. */
export const CONTACT_SUBJECTS = [
  { value: "general", label: "General enquiry" },
  { value: "profile_correction", label: "Profile correction / data update" },
  { value: "claim_help", label: "Lawyer profile claim assistance" },
  { value: "partnership_media", label: "Partnership / media" },
  { value: "technical", label: "Technical issue" },
  { value: "other", label: "Other" },
] as const;

export type ContactSubject = (typeof CONTACT_SUBJECTS)[number]["value"];
const SUBJECT_VALUES = CONTACT_SUBJECTS.map((s) => s.value) as [ContactSubject, ...ContactSubject[]];

export const CONTACT_MESSAGE_MIN = 10;
export const CONTACT_MESSAGE_MAX = 5000;
export const CONTACT_RATE_LIMIT = { limit: 5, windowSeconds: 600 } as const;

export const contactSchema = z.object({
  name: z.string({ error: "Enter your name." }).trim().min(1, "Enter your name.").max(100, "Name must be 100 characters or fewer."),
  email: z
    .string({ error: "Enter your email address." })
    .trim()
    .min(1, "Enter your email address.")
    .max(254, "Email address is too long.")
    .pipe(z.email("Enter a valid email address.")),
  subject: z.enum(SUBJECT_VALUES, { error: "Choose a subject." }),
  message: z
    .string({ error: "Enter a message." })
    .trim()
    .min(CONTACT_MESSAGE_MIN, `Message must be at least ${CONTACT_MESSAGE_MIN} characters.`)
    .max(CONTACT_MESSAGE_MAX, `Message must be ${CONTACT_MESSAGE_MAX} characters or fewer.`),
  website: z.string().optional(),
});

export type ContactInput = z.infer<typeof contactSchema>;

export function contactSubjectLabel(value: string): string {
  return CONTACT_SUBJECTS.find((s) => s.value === value)?.label ?? value;
}

/** Bots fill every field; humans never see `website`. */
export function isHoneypotFilled(body: Record<string, unknown>): boolean {
  return typeof body.website === "string" && body.website.trim() !== "";
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** 400 response with the first message plus per-field details for the form. */
export function validationErrorResponse(error: z.ZodError): Response {
  const { fieldErrors } = z.flattenError(error);
  return jsonError(error.issues[0]?.message ?? "Invalid input.", 400, { fieldErrors });
}

export function rateLimitedResponse(retryAfterSeconds: number): Response {
  const response = tooManyRequests(retryAfterSeconds);
  response.headers.set("Retry-After", String(retryAfterSeconds));
  return response;
}

interface ContactEmailPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface ContactDeps {
  sendNotification: (data: ContactEmailPayload) => Promise<EmailResult>;
  sendConfirmation: (data: ContactEmailPayload) => Promise<EmailResult>;
  isProduction: () => boolean;
}

const defaultDeps: ContactDeps = {
  sendNotification: sendContactFormNotification,
  sendConfirmation: sendContactFormConfirmation,
  isProduction: () => process.env.NODE_ENV === "production",
};

/**
 * The team notification is the point of the form, so its failure is a 502
 * (the visitor is told to email us). The visitor's own confirmation is
 * best-effort. In development with no RESEND_API_KEY, both are skipped and
 * the form still succeeds so the flow can be exercised locally.
 */
export function createContactHandler(deps: ContactDeps = defaultDeps): APIRoute {
  return async ({ request, clientAddress }) => {
    const body = await readJson(request);
    if (!isPlainObject(body)) return jsonError("Invalid JSON body.", 400);

    if (isHoneypotFilled(body)) return json({ ok: true }, 200);

    const limit = rateLimit("contact", clientIp(request, clientAddress), CONTACT_RATE_LIMIT.limit, CONTACT_RATE_LIMIT.windowSeconds);
    if (!limit.ok) return rateLimitedResponse(limit.retryAfterSeconds);

    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const payload: ContactEmailPayload = {
      name: parsed.data.name,
      email: parsed.data.email,
      subject: contactSubjectLabel(parsed.data.subject),
      message: parsed.data.message,
    };

    const [notification, confirmation] = await Promise.allSettled([
      deps.sendNotification(payload),
      deps.sendConfirmation(payload),
    ]);

    const notificationResult: EmailResult =
      notification.status === "fulfilled" ? notification.value : { success: false, error: String(notification.reason) };
    if (confirmation.status === "rejected" || !confirmation.value.success) {
      console.error(
        "Contact form confirmation email failed:",
        confirmation.status === "rejected" ? confirmation.reason : confirmation.value.error
      );
    }

    if (!notificationResult.success) {
      const unconfigured = notificationResult.error === EMAIL_NOT_CONFIGURED_ERROR;
      if (unconfigured && !deps.isProduction()) {
        console.warn("Contact form accepted without email delivery (RESEND_API_KEY unset in development).");
        return json({ ok: true }, 200);
      }
      console.error("Contact form notification email failed:", notificationResult.error);
      return jsonError(
        "We couldn't send your message right now. Please try again later or email support@lawkita.com.",
        502
      );
    }

    return json({ ok: true }, 200);
  };
}

export const POST: APIRoute = createContactHandler();
