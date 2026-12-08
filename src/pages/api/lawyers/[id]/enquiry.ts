import type { APIRoute } from "astro";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { enquiries, lawyers, messages } from "@/lib/db/schema";
import { isUuid, json, jsonError, readJson, tooManyRequests } from "@/lib/http";
import { sendEnquiryNotification, type EmailResult } from "@/lib/integrations/resend";
import { isListableLawyer } from "@/lib/lawyers/listable";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import {
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  ENQUIRY_BUDGET_RANGES,
  ENQUIRY_CASE_TYPES,
  ENQUIRY_TIMELINES,
  ENQUIRY_URGENCY_LEVELS,
  optionLabel,
  values,
} from "@/lib/enquiries/options";

// Re-exported for existing importers; the options live in @/lib/enquiries/options.
export {
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  ENQUIRY_BUDGET_RANGES,
  ENQUIRY_CASE_TYPES,
  ENQUIRY_TIMELINES,
  ENQUIRY_URGENCY_LEVELS,
  optionLabel,
};

export const ENQUIRY_RATE_LIMIT = { limit: 5, windowSeconds: 600 } as const;

/** Treat "" / whitespace from optional form controls as "not provided". */
const emptyToUndefined = (value: unknown) => (typeof value === "string" && value.trim() === "" ? undefined : value);

export const enquirySchema = z.object({
  senderName: z
    .string({ error: "Enter your name." })
    .trim()
    .min(1, "Enter your name.")
    .max(100, "Name must be 100 characters or fewer."),
  senderEmail: z
    .string({ error: "Enter your email address." })
    .trim()
    .min(1, "Enter your email address.")
    .max(254, "Email address is too long.")
    .pipe(z.email("Enter a valid email address.")),
  senderPhone: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .regex(/^\+?[0-9][0-9\s().-]{5,19}$/, "Enter a valid phone number, like +60 12-345 6789.")
      .optional()
  ),
  caseType: z.enum(values(ENQUIRY_CASE_TYPES), { error: "Choose a case type." }),
  urgency: z.enum(values(ENQUIRY_URGENCY_LEVELS), { error: "Choose how urgent this is." }).default("medium"),
  budgetRange: z.preprocess(emptyToUndefined, z.enum(values(ENQUIRY_BUDGET_RANGES), { error: "Choose a budget range." }).optional()),
  timeline: z.preprocess(emptyToUndefined, z.enum(values(ENQUIRY_TIMELINES), { error: "Choose a timeline." }).optional()),
  description: z
    .string({ error: "Describe your legal matter." })
    .trim()
    .min(DESCRIPTION_MIN, `Description must be at least ${DESCRIPTION_MIN} characters.`)
    .max(DESCRIPTION_MAX, `Description must be ${DESCRIPTION_MAX} characters or fewer.`),
  website: z.string().optional(),
});

export type EnquiryInput = z.infer<typeof enquirySchema>;

// ============================================================================
// Pure helpers
// ============================================================================

export interface EnquiryLawyer {
  id: string;
  name: string;
  email: string | null;
  isActive: boolean;
  barStatus: string | null;
  isClaimed: boolean;
}

export type EligibilityResult = { ok: true; lawyer: EnquiryLawyer } | { ok: false; response: Response };

/** Guard order: missing -> 404, not listable -> 400, unclaimed -> 400 + showAlternatives. */
export function checkEnquiryEligibility(lawyer: EnquiryLawyer | null | undefined): EligibilityResult {
  if (!lawyer) return { ok: false, response: jsonError("Lawyer not found.", 404) };
  if (!isListableLawyer(lawyer)) {
    return { ok: false, response: jsonError("This lawyer is not currently accepting enquiries.", 400) };
  }
  if (!lawyer.isClaimed) {
    return {
      ok: false,
      response: jsonError("This lawyer has not claimed their profile yet and cannot receive direct enquiries.", 400, {
        showAlternatives: true,
      }),
    };
  }
  return { ok: true, lawyer };
}

export function isHoneypotFilled(body: Record<string, unknown>): boolean {
  return typeof body.website === "string" && body.website.trim() !== "";
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Row values for `enquiries` (DB defaults fill the rest). */
export function buildEnquiryValues(lawyerId: string, data: EnquiryInput) {
  return {
    lawyerId,
    senderName: data.senderName,
    senderEmail: data.senderEmail,
    senderPhone: data.senderPhone ?? null,
    caseType: data.caseType,
    urgency: data.urgency,
    description: data.description,
    budgetRange: data.budgetRange ?? "not_specified",
    timeline: data.timeline ?? "not_specified",
    status: "pending" as const,
  };
}

// ============================================================================
// Handler (dependencies injectable for tests; defaults hit Postgres + Resend)
// ============================================================================

export interface EnquiryDeps {
  findLawyer: (id: string) => Promise<EnquiryLawyer | null>;
  createEnquiry: (lawyerId: string, data: EnquiryInput) => Promise<string>;
  sendNotification: typeof sendEnquiryNotification;
}

async function findLawyer(id: string): Promise<EnquiryLawyer | null> {
  const [row] = await db
    .select({
      id: lawyers.id,
      name: lawyers.name,
      email: lawyers.email,
      isActive: lawyers.isActive,
      barStatus: lawyers.barStatus,
      isClaimed: lawyers.isClaimed,
    })
    .from(lawyers)
    .where(eq(lawyers.id, id))
    .limit(1);
  return row ?? null;
}

/** Enquiry + initial visitor message commit together or not at all. */
async function createEnquiry(lawyerId: string, data: EnquiryInput): Promise<string> {
  return db.transaction(async (tx) => {
    const [enquiry] = await tx
      .insert(enquiries)
      .values(buildEnquiryValues(lawyerId, data))
      .returning({ id: enquiries.id });
    await tx.insert(messages).values({
      enquiryId: enquiry.id,
      senderId: null,
      senderType: "visitor",
      content: data.description,
    });
    return enquiry.id;
  });
}

const defaultDeps: EnquiryDeps = {
  findLawyer,
  createEnquiry,
  sendNotification: sendEnquiryNotification,
};

export function createEnquiryHandler(deps: EnquiryDeps = defaultDeps): APIRoute {
  return async ({ params, request, clientAddress }) => {
    if (!isUuid(params.id)) return jsonError("Invalid lawyer ID.", 400);
    const lawyerId = params.id;

    const body = await readJson(request);
    if (!isPlainObject(body)) return jsonError("Invalid JSON body.", 400);

    if (isHoneypotFilled(body)) return json({ ok: true }, 201);

    const limit = rateLimit("enquiry", clientIp(request, clientAddress), ENQUIRY_RATE_LIMIT.limit, ENQUIRY_RATE_LIMIT.windowSeconds);
    if (!limit.ok) {
      const response = tooManyRequests(limit.retryAfterSeconds);
      response.headers.set("Retry-After", String(limit.retryAfterSeconds));
      return response;
    }

    const parsed = enquirySchema.safeParse(body);
    if (!parsed.success) {
      const { fieldErrors } = z.flattenError(parsed.error);
      return jsonError(parsed.error.issues[0]?.message ?? "Invalid input.", 400, { fieldErrors });
    }
    const data = parsed.data;

    let enquiryId: string;
    let lawyer: EnquiryLawyer;
    try {
      const eligibility = checkEnquiryEligibility(await deps.findLawyer(lawyerId));
      if (!eligibility.ok) return eligibility.response;
      lawyer = eligibility.lawyer;
      enquiryId = await deps.createEnquiry(lawyer.id, data);
    } catch (error) {
      console.error("Failed to create enquiry:", error);
      return jsonError("We couldn't send your enquiry right now. Please try again shortly.", 500);
    }

    // The enquiry is committed; email delivery problems must not turn it into an error.
    if (lawyer.email) {
      try {
        const result: EmailResult = await deps.sendNotification(lawyer.email, {
          lawyerName: lawyer.name,
          senderName: data.senderName,
          senderEmail: data.senderEmail,
          senderPhone: data.senderPhone ?? null,
          caseType: optionLabel(ENQUIRY_CASE_TYPES, data.caseType) ?? data.caseType,
          urgency: data.urgency,
          description: data.description,
          enquiryId,
          budgetRange: optionLabel(ENQUIRY_BUDGET_RANGES, data.budgetRange),
          timeline: optionLabel(ENQUIRY_TIMELINES, data.timeline),
        });
        if (!result.success) console.error("Enquiry notification email failed:", result.error);
      } catch (error) {
        console.error("Enquiry notification email threw:", error);
      }
    }

    return json({ ok: true, enquiryId }, 201);
  };
}

export const POST: APIRoute = createEnquiryHandler();
