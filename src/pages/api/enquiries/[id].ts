/**
 * GET   /api/enquiries/[id]  -> owner-scoped enquiry + chronological message thread.
 * PATCH /api/enquiries/[id]  -> mark_viewed | respond | close.
 *
 * Enquiries are fully unlocked for every claimed lawyer (free, premium, featured):
 * there is deliberately no subscription-tier gate here.
 *
 * Handlers are built by `createEnquiryRouteHandlers(deps)` so unit tests can inject
 * fakes without global `mock.module()` overrides of `@/lib/db`.
 */

import type { APIContext, APIRoute } from "astro";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { enquiryCaseTypeLabel } from "@/lib/enquiries/options";
import { sendEnquiryReplyEmail, type EnquiryReplyEmailInput } from "@/lib/dashboard/enquiry-reply";
import { DASHBOARD_ENQUIRY_COLUMNS } from "@/lib/dashboard/queries";
import { db } from "@/lib/db";
import { enquiries, lawyers, messages } from "@/lib/db/schema";
import { lawyerOwnerCondition } from "@/lib/db/visibility";
import { isUuid, json, jsonError, readJson } from "@/lib/http";
import { formatPersonName } from "@/lib/utils/name-format";

export const MAX_REPLY_LENGTH = 5000;
/** `lawyers.avg_response_time_hours` is decimal(5,2); clamp so a slow history can never overflow it. */
const MAX_LAWYER_AVG_HOURS = 999.99;
/** `enquiries.response_time_hours` is decimal(8,2). */
const MAX_ENQUIRY_RESPONSE_HOURS = 999_999.99;

export const enquiryActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("mark_viewed") }).strict(),
  z
    .object({
      action: z.literal("respond"),
      message: z
        .string()
        .trim()
        .min(1, "Message is required")
        .max(MAX_REPLY_LENGTH, `Message must be at most ${MAX_REPLY_LENGTH.toLocaleString("en-MY")} characters`),
    })
    .strict(),
  z.object({ action: z.literal("close") }).strict(),
]);

export type EnquiryAction = z.output<typeof enquiryActionSchema>;
export type EnquiryRow = typeof enquiries.$inferSelect;
export type MessageRow = typeof messages.$inferSelect;

/**
 * Explicit projection for the thread (never a whole-row select). `satisfies`
 * pins it to exactly the MessageRow keys, so tsc fails here if the schema
 * grows or drops a column.
 */
export const ENQUIRY_MESSAGE_COLUMNS = {
  id: messages.id,
  enquiryId: messages.enquiryId,
  senderId: messages.senderId,
  senderType: messages.senderType,
  content: messages.content,
  isRead: messages.isRead,
  createdAt: messages.createdAt,
} as const satisfies Record<keyof MessageRow, unknown>;
export type EnquiryUpdateSet = Partial<
  Pick<typeof enquiries.$inferInsert, "status" | "viewedAt" | "firstResponseAt" | "responseTimeHours">
> & { updatedAt: Date };

export interface OwnedEnquiryLawyer {
  id: string;
  name: string;
  email: string | null;
  slug: string;
  subscriptionTier: "free" | "premium" | "featured";
}

export interface LawyerEnquiryAggregates {
  total: number;
  responded: number;
  avgResponseTimeHours: number | null;
}

export interface LawyerResponseMetrics {
  responseRate: string | null;
  avgResponseTimeHours: string | null;
}

export interface EnquiryResponseTx {
  insertLawyerMessage(values: { enquiryId: string; senderId: string | null; content: string }): Promise<MessageRow>;
  /** Implementations MUST scope by enquiry id AND lawyer id. */
  updateEnquiry(enquiryId: string, lawyerId: string, set: EnquiryUpdateSet): Promise<EnquiryRow>;
  getLawyerEnquiryAggregates(lawyerId: string): Promise<LawyerEnquiryAggregates>;
  /** Implementations MUST scope by lawyer id AND lawyerOwnerCondition(userId). */
  updateOwnedLawyerMetrics(lawyerId: string, userId: string, metrics: LawyerResponseMetrics): Promise<void>;
}

export interface EnquiryRouteDeps {
  /** Lookup scoped by lawyerOwnerCondition(userId). */
  findOwnedLawyer(userId: string): Promise<OwnedEnquiryLawyer | null>;
  /** Lookup scoped by enquiry id AND lawyer id. */
  findEnquiry(enquiryId: string, lawyerId: string): Promise<EnquiryRow | null>;
  listMessages(enquiryId: string): Promise<MessageRow[]>;
  updateEnquiry(enquiryId: string, lawyerId: string, set: EnquiryUpdateSet): Promise<EnquiryRow>;
  transaction<T>(work: (tx: EnquiryResponseTx) => Promise<T>): Promise<T>;
  sendReplyEmail(input: EnquiryReplyEmailInput): Promise<{ success: boolean }>;
  now(): Date;
}

type RouteContext = Pick<APIContext, "params" | "request" | "locals">;

/** Hours between `from` and `to`, clamped >= 0 and rounded to 2 decimals (decimal(8,2)). */
export function computeResponseTimeHours(from: Date, to: Date): string {
  const hours = Math.max(0, (to.getTime() - from.getTime()) / 3_600_000);
  return Math.min(hours, MAX_ENQUIRY_RESPONSE_HOURS).toFixed(2);
}

/** Lawyer-level response rate (0..100) and average response time from enquiry aggregates. */
export function computeLawyerResponseMetrics(agg: LawyerEnquiryAggregates): LawyerResponseMetrics {
  const responseRate =
    agg.total > 0 ? Math.min(100, Math.max(0, (agg.responded / agg.total) * 100)).toFixed(2) : null;
  const avg =
    agg.avgResponseTimeHours === null || !Number.isFinite(agg.avgResponseTimeHours)
      ? null
      : Math.min(MAX_LAWYER_AVG_HOURS, Math.max(0, agg.avgResponseTimeHours)).toFixed(2);
  return { responseRate, avgResponseTimeHours: avg };
}

export function createEnquiryRouteHandlers(deps: EnquiryRouteDeps) {
  async function resolveScope(
    params: APIContext["params"],
    locals: App.Locals
  ): Promise<
    | { error: Response }
    | { error?: undefined; userId: string; lawyer: OwnedEnquiryLawyer; enquiry: EnquiryRow }
  > {
    const user = locals.user;
    if (!user) return { error: jsonError("Unauthorized", 401) };

    const id = params.id;
    if (!isUuid(id)) return { error: jsonError("Invalid enquiry ID", 400) };

    const lawyer = await deps.findOwnedLawyer(user.id);
    if (!lawyer) return { error: jsonError("No claimed lawyer profile found", 403) };

    const enquiry = await deps.findEnquiry(id, lawyer.id);
    if (!enquiry) return { error: jsonError("Enquiry not found", 404) };

    return { userId: user.id, lawyer, enquiry };
  }

  async function GET({ params, locals }: Pick<APIContext, "params" | "locals">): Promise<Response> {
    const scope = await resolveScope(params, locals);
    if (scope.error) return scope.error;
    const thread = await deps.listMessages(scope.enquiry.id);
    return json({ enquiry: scope.enquiry, messages: thread });
  }

  async function PATCH({ params, request, locals }: RouteContext): Promise<Response> {
    const scope = await resolveScope(params, locals);
    if (scope.error) return scope.error;
    const { userId, lawyer, enquiry } = scope;

    const body = await readJson(request);
    if (body === null) return jsonError("Invalid JSON body", 400);

    const parsed = enquiryActionSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "Invalid request", 400, {
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
          code: issue.code,
        })),
      });
    }
    const action = parsed.data;
    const now = deps.now();

    if (action.action === "mark_viewed") {
      const updated = await deps.updateEnquiry(enquiry.id, lawyer.id, {
        viewedAt: enquiry.viewedAt ?? now,
        status: enquiry.status === "pending" ? "viewed" : enquiry.status,
        updatedAt: now,
      });
      return json({ ok: true, enquiry: updated });
    }

    if (action.action === "close") {
      const updated = await deps.updateEnquiry(enquiry.id, lawyer.id, { status: "closed", updatedAt: now });
      return json({ ok: true, enquiry: updated });
    }

    // action === "respond"
    if (enquiry.status === "closed") {
      return jsonError("This enquiry is closed", 409);
    }
    const content = action.message;
    const { updated, message } = await deps.transaction(async (tx) => {
      const createdMessage = await tx.insertLawyerMessage({
        enquiryId: enquiry.id,
        // messages.sender_id is a uuid column; better-auth user ids are text, so only store UUID-shaped ids.
        senderId: isUuid(userId) ? userId : null,
        content,
      });
      const updatedEnquiry = await tx.updateEnquiry(enquiry.id, lawyer.id, {
        status: "responded",
        viewedAt: enquiry.viewedAt ?? now,
        firstResponseAt: enquiry.firstResponseAt ?? now,
        responseTimeHours: enquiry.responseTimeHours ?? computeResponseTimeHours(enquiry.createdAt, now),
        updatedAt: now,
      });
      const aggregates = await tx.getLawyerEnquiryAggregates(lawyer.id);
      await tx.updateOwnedLawyerMetrics(lawyer.id, userId, computeLawyerResponseMetrics(aggregates));
      return { updated: updatedEnquiry, message: createdMessage };
    });

    let emailSent = false;
    try {
      const result = await deps.sendReplyEmail({
        toEmail: enquiry.senderEmail,
        toName: enquiry.senderName,
        lawyerName: formatPersonName(lawyer.name),
        lawyerEmail: lawyer.email,
        lawyerSlug: lawyer.slug,
        caseType: enquiryCaseTypeLabel(enquiry.caseType),
        replyText: content,
      });
      emailSent = result.success;
    } catch (error) {
      console.error("Enquiry reply email failed:", error);
      emailSent = false;
    }

    return json({ ok: true, enquiry: updated, message, emailSent });
  }

  return { GET, PATCH };
}

async function updateScopedEnquiry(
  client: Pick<typeof db, "update">,
  enquiryId: string,
  lawyerId: string,
  set: EnquiryUpdateSet
): Promise<EnquiryRow> {
  const rows = await client
    .update(enquiries)
    .set(set)
    .where(and(eq(enquiries.id, enquiryId), eq(enquiries.lawyerId, lawyerId)))
    .returning(DASHBOARD_ENQUIRY_COLUMNS);
  const row = rows[0];
  if (!row) throw new Error("Enquiry update affected no rows");
  return row;
}

export const defaultEnquiryRouteDeps: EnquiryRouteDeps = {
  async findOwnedLawyer(userId) {
    const rows = await db
      .select({
        id: lawyers.id,
        name: lawyers.name,
        email: lawyers.email,
        slug: lawyers.slug,
        subscriptionTier: lawyers.subscriptionTier,
      })
      .from(lawyers)
      .where(lawyerOwnerCondition(userId))
      .limit(1);
    return rows[0] ?? null;
  },
  async findEnquiry(enquiryId, lawyerId) {
    const rows = await db
      .select(DASHBOARD_ENQUIRY_COLUMNS)
      .from(enquiries)
      .where(and(eq(enquiries.id, enquiryId), eq(enquiries.lawyerId, lawyerId)))
      .limit(1);
    return rows[0] ?? null;
  },
  async listMessages(enquiryId) {
    return db
      .select(ENQUIRY_MESSAGE_COLUMNS)
      .from(messages)
      .where(eq(messages.enquiryId, enquiryId))
      .orderBy(asc(messages.createdAt));
  },
  updateEnquiry: (enquiryId, lawyerId, set) => updateScopedEnquiry(db, enquiryId, lawyerId, set),
  async transaction(work) {
    return db.transaction(async (tx) =>
      work({
        async insertLawyerMessage(values) {
          const rows = await tx
            .insert(messages)
            .values({ ...values, senderType: "lawyer" })
            .returning(ENQUIRY_MESSAGE_COLUMNS);
          return rows[0];
        },
        updateEnquiry: (enquiryId, lawyerId, set) => updateScopedEnquiry(tx, enquiryId, lawyerId, set),
        async getLawyerEnquiryAggregates(lawyerId) {
          const [row] = await tx
            .select({
              total: sql<number>`count(*)`.mapWith(Number),
              responded: sql<number>`count(*) filter (where ${enquiries.firstResponseAt} is not null or ${enquiries.status} = 'responded')`.mapWith(
                Number
              ),
              avg: sql<string | null>`avg(${enquiries.responseTimeHours})`,
            })
            .from(enquiries)
            .where(eq(enquiries.lawyerId, lawyerId));
          const avg = row?.avg === null || row?.avg === undefined ? null : Number(row.avg);
          return {
            total: Number(row?.total ?? 0),
            responded: Number(row?.responded ?? 0),
            avgResponseTimeHours: avg !== null && Number.isFinite(avg) ? avg : null,
          };
        },
        async updateOwnedLawyerMetrics(lawyerId, userId, metrics) {
          await tx
            .update(lawyers)
            .set({ responseRate: metrics.responseRate, avgResponseTimeHours: metrics.avgResponseTimeHours })
            .where(and(eq(lawyers.id, lawyerId), lawyerOwnerCondition(userId)));
        },
      })
    );
  },
  sendReplyEmail: (input) => sendEnquiryReplyEmail(input),
  now: () => new Date(),
};

const handlers = createEnquiryRouteHandlers(defaultEnquiryRouteDeps);

export const GET: APIRoute = (context) => handlers.GET(context);
export const PATCH: APIRoute = (context) => handlers.PATCH(context);
