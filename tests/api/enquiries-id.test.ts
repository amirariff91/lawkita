import { describe, expect, test } from "bun:test";
import { buildEnquiryReplyEmail, type EnquiryReplyEmailInput } from "@/lib/dashboard/enquiry-reply";
import {
  MAX_REPLY_LENGTH,
  computeLawyerResponseMetrics,
  computeResponseTimeHours,
  createEnquiryRouteHandlers,
  type EnquiryRouteDeps,
  type EnquiryRow,
  type EnquiryUpdateSet,
  type LawyerResponseMetrics,
  type MessageRow,
  type OwnedEnquiryLawyer,
} from "@/pages/api/enquiries/[id]";

const ENQUIRY_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ENQUIRY_ID = "22222222-2222-4222-8222-222222222222";
const LAWYER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_LAWYER_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CREATED = new Date("2026-12-01T00:00:00.000Z");
const NOW = new Date("2026-12-01T05:30:00.000Z"); // 5.5 h later

function makeEnquiry(overrides: Partial<EnquiryRow> = {}): EnquiryRow {
  return {
    id: ENQUIRY_ID,
    lawyerId: LAWYER_ID,
    senderName: "Siti Aminah",
    senderEmail: "siti@example.com",
    senderPhone: "+60123456789",
    isEmailVerified: false,
    caseType: "Family Law",
    urgency: "high",
    description: "Need advice on custody.",
    budgetRange: "not_specified",
    timeline: "ready_to_hire",
    isFirstLawyer: true,
    status: "pending",
    viewedAt: null,
    firstResponseAt: null,
    responseTimeHours: null,
    createdAt: CREATED,
    updatedAt: CREATED,
    ...overrides,
  };
}

interface FakeOptions {
  tier?: OwnedEnquiryLawyer["subscriptionTier"];
  hasLawyer?: boolean;
  enquiry?: EnquiryRow;
  aggregates?: { total: number; responded: number; avgResponseTimeHours: number | null };
  emailResult?: { success: boolean } | Error;
  failTransaction?: boolean;
}

function makeDeps(opts: FakeOptions = {}) {
  const enquiriesStore = new Map<string, EnquiryRow>([
    [ENQUIRY_ID, opts.enquiry ?? makeEnquiry()],
    [OTHER_ENQUIRY_ID, makeEnquiry({ id: OTHER_ENQUIRY_ID, lawyerId: OTHER_LAWYER_ID })],
  ]);
  const state = {
    calls: [] as string[],
    updates: [] as Array<{ id: string; lawyerId: string; set: EnquiryUpdateSet; inTx: boolean }>,
    inserted: [] as Array<{ enquiryId: string; senderId: string | null; content: string }>,
    lawyerMetrics: [] as Array<{ lawyerId: string; userId: string; metrics: LawyerResponseMetrics }>,
    emails: [] as EnquiryReplyEmailInput[],
    transactions: 0,
    enquiries: enquiriesStore,
  };

  const apply = (id: string, lawyerId: string, set: EnquiryUpdateSet, inTx: boolean) => {
    state.updates.push({ id, lawyerId, set, inTx });
    const row = enquiriesStore.get(id)!;
    const next = { ...row, ...set } as EnquiryRow;
    enquiriesStore.set(id, next);
    return next;
  };

  const deps: EnquiryRouteDeps = {
    async findOwnedLawyer(userId) {
      state.calls.push(`findOwnedLawyer:${userId}`);
      if (opts.hasLawyer === false || userId !== "user-1") return null;
      return {
        id: LAWYER_ID,
        name: "TAN WEI MING",
        email: "wei.ming@firm.com.my",
        slug: "tan-wei-ming",
        subscriptionTier: opts.tier ?? "free",
      };
    },
    async findEnquiry(id, lawyerId) {
      state.calls.push(`findEnquiry:${id}:${lawyerId}`);
      const row = enquiriesStore.get(id);
      return row && row.lawyerId === lawyerId ? row : null;
    },
    async listMessages(enquiryId) {
      state.calls.push(`listMessages:${enquiryId}`);
      const m = (id: string, at: string, content: string, senderType: "visitor" | "lawyer"): MessageRow => ({
        id,
        enquiryId,
        senderId: null,
        senderType,
        content,
        isRead: false,
        createdAt: new Date(at),
      });
      return [m("m1", "2026-12-01T01:00:00Z", "Hello", "visitor"), m("m2", "2026-12-01T02:00:00Z", "Hi", "lawyer")];
    },
    async updateEnquiry(id, lawyerId, set) {
      return apply(id, lawyerId, set, false);
    },
    async transaction(work) {
      state.transactions += 1;
      if (opts.failTransaction) throw new Error("tx failed");
      return work({
        async insertLawyerMessage(values) {
          state.inserted.push(values);
          return {
            id: "new-message",
            enquiryId: values.enquiryId,
            senderId: values.senderId,
            senderType: "lawyer",
            content: values.content,
            isRead: false,
            createdAt: NOW,
          };
        },
        async updateEnquiry(id, lawyerId, set) {
          return apply(id, lawyerId, set, true);
        },
        async getLawyerEnquiryAggregates(lawyerId) {
          state.calls.push(`aggregates:${lawyerId}`);
          return opts.aggregates ?? { total: 4, responded: 3, avgResponseTimeHours: 7.25 };
        },
        async updateOwnedLawyerMetrics(lawyerId, userId, metrics) {
          state.lawyerMetrics.push({ lawyerId, userId, metrics });
        },
      });
    },
    async sendReplyEmail(input) {
      state.emails.push(input);
      if (opts.emailResult instanceof Error) throw opts.emailResult;
      return opts.emailResult ?? { success: true };
    },
    now: () => NOW,
  };
  return { deps, state, handlers: createEnquiryRouteHandlers(deps) };
}

type Locals = App.Locals;
const signedIn = { user: { id: "user-1" }, session: null } as unknown as Locals;
const otherUser = { user: { id: "user-2" }, session: null } as unknown as Locals;
const anonymous = { user: null, session: null } as unknown as Locals;

function req(body: unknown, raw = false) {
  return new Request(`https://lawkita.com/api/enquiries/${ENQUIRY_ID}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: raw ? String(body) : JSON.stringify(body),
  });
}

async function patch(
  handlers: ReturnType<typeof createEnquiryRouteHandlers>,
  body: unknown,
  opts: { id?: string; locals?: Locals; raw?: boolean } = {}
) {
  const res = await handlers.PATCH({
    params: { id: opts.id ?? ENQUIRY_ID },
    request: req(body, opts.raw),
    locals: opts.locals ?? signedIn,
  });
  return { res, body: (await res.json()) as Record<string, unknown> };
}

async function get(handlers: ReturnType<typeof createEnquiryRouteHandlers>, opts: { id?: string; locals?: Locals } = {}) {
  const res = await handlers.GET({ params: { id: opts.id ?? ENQUIRY_ID }, locals: opts.locals ?? signedIn });
  return { res, body: (await res.json()) as Record<string, unknown> };
}

describe("GET /api/enquiries/[id]", () => {
  test("401 when signed out", async () => {
    const { handlers, state } = makeDeps();
    expect((await get(handlers, { locals: anonymous })).res.status).toBe(401);
    expect(state.calls).toEqual([]);
  });

  test("400 for invalid UUID", async () => {
    const { handlers } = makeDeps();
    const { res, body } = await get(handlers, { id: "nope" });
    expect(res.status).toBe(400);
    expect(body.error).toBe("Invalid enquiry ID");
  });

  test("403 when the user has no claimed lawyer", async () => {
    const { handlers } = makeDeps();
    expect((await get(handlers, { locals: otherUser })).res.status).toBe(403);
  });

  test("404 for enquiry belonging to another lawyer or nonexistent", async () => {
    const { handlers, state } = makeDeps();
    expect((await get(handlers, { id: OTHER_ENQUIRY_ID })).res.status).toBe(404);
    expect(state.calls).toContain(`findEnquiry:${OTHER_ENQUIRY_ID}:${LAWYER_ID}`);
    expect((await get(handlers, { id: "33333333-3333-4333-8333-333333333333" })).res.status).toBe(404);
  });

  test("free-tier lawyers get full enquiry details and chronological messages", async () => {
    const { handlers } = makeDeps({ tier: "free" });
    const { res, body } = await get(handlers);
    expect(res.status).toBe(200);
    const enquiry = body.enquiry as Record<string, unknown>;
    expect(enquiry.senderName).toBe("Siti Aminah");
    expect(enquiry.senderEmail).toBe("siti@example.com");
    expect(enquiry.senderPhone).toBe("+60123456789");
    const thread = body.messages as Array<{ id: string }>;
    expect(thread.map((m) => m.id)).toEqual(["m1", "m2"]);
    expect(body).not.toHaveProperty("isPremium");
  });
});

describe("PATCH /api/enquiries/[id]", () => {
  test("401 when signed out", async () => {
    const { handlers } = makeDeps();
    expect((await patch(handlers, { action: "close" }, { locals: anonymous })).res.status).toBe(401);
  });

  test("400 for invalid UUID", async () => {
    const { handlers } = makeDeps();
    expect((await patch(handlers, { action: "close" }, { id: "x" })).res.status).toBe(400);
  });

  test("403 with no owned lawyer", async () => {
    const { handlers, state } = makeDeps({ hasLawyer: false });
    expect((await patch(handlers, { action: "close" })).res.status).toBe(403);
    expect(state.updates).toEqual([]);
  });

  test("404 for another lawyer's enquiry", async () => {
    const { handlers, state } = makeDeps();
    expect((await patch(handlers, { action: "close" }, { id: OTHER_ENQUIRY_ID })).res.status).toBe(404);
    expect(state.updates).toEqual([]);
  });

  test("400 for invalid JSON and unknown actions", async () => {
    const { handlers } = makeDeps();
    expect((await patch(handlers, "{bad", { raw: true })).res.status).toBe(400);
    expect((await patch(handlers, { action: "delete" })).res.status).toBe(400);
    expect((await patch(handlers, { action: "close", status: "pending" })).res.status).toBe(400);
  });

  test("mark_viewed sets viewedAt and moves pending -> viewed", async () => {
    const { handlers, state } = makeDeps();
    const { res, body } = await patch(handlers, { action: "mark_viewed" });
    expect(res.status).toBe(200);
    expect(state.updates[0]).toEqual({
      id: ENQUIRY_ID,
      lawyerId: LAWYER_ID,
      set: { viewedAt: NOW, status: "viewed", updatedAt: NOW },
      inTx: false,
    });
    expect((body.enquiry as Record<string, unknown>).status).toBe("viewed");
    expect(body).not.toHaveProperty("message");
    expect(body).not.toHaveProperty("emailSent");
  });

  test("mark_viewed preserves existing viewedAt and non-pending status", async () => {
    const earlier = new Date("2026-12-01T01:00:00Z");
    const { handlers, state } = makeDeps({ enquiry: makeEnquiry({ status: "responded", viewedAt: earlier }) });
    await patch(handlers, { action: "mark_viewed" });
    expect(state.updates[0].set).toEqual({ viewedAt: earlier, status: "responded", updatedAt: NOW });
  });

  test("close sets status closed", async () => {
    const { handlers, state } = makeDeps();
    const { res, body } = await patch(handlers, { action: "close" });
    expect(res.status).toBe(200);
    expect(state.updates[0].set).toEqual({ status: "closed", updatedAt: NOW });
    expect((body.enquiry as Record<string, unknown>).status).toBe("closed");
  });

  test("respond validates empty and over-long messages", async () => {
    const { handlers, state } = makeDeps();
    for (const message of ["", "   \n  ", undefined, 42]) {
      const { res } = await patch(handlers, { action: "respond", message });
      expect(res.status).toBe(400);
    }
    const tooLong = await patch(handlers, { action: "respond", message: "x".repeat(MAX_REPLY_LENGTH + 1) });
    expect(tooLong.res.status).toBe(400);
    expect(state.transactions).toBe(0);
    expect(state.emails).toEqual([]);

    const exact = await patch(handlers, { action: "respond", message: "x".repeat(MAX_REPLY_LENGTH) });
    expect(exact.res.status).toBe(200);
  });

  test("respond (free tier) atomically inserts message, updates enquiry & lawyer metrics, then emails", async () => {
    const { handlers, state } = makeDeps({ tier: "free" });
    const { res, body } = await patch(handlers, { action: "respond", message: "  Happy to help.\nCall me.  " });
    expect(res.status).toBe(200);
    expect(state.transactions).toBe(1);

    expect(state.inserted).toEqual([{ enquiryId: ENQUIRY_ID, senderId: null, content: "Happy to help.\nCall me." }]);

    expect(state.updates).toEqual([
      {
        id: ENQUIRY_ID,
        lawyerId: LAWYER_ID,
        set: {
          status: "responded",
          viewedAt: NOW,
          firstResponseAt: NOW,
          responseTimeHours: "5.50",
          updatedAt: NOW,
        },
        inTx: true,
      },
    ]);

    expect(state.calls).toContain(`aggregates:${LAWYER_ID}`);
    expect(state.lawyerMetrics).toEqual([
      { lawyerId: LAWYER_ID, userId: "user-1", metrics: { responseRate: "75.00", avgResponseTimeHours: "7.25" } },
    ]);

    expect(state.emails).toEqual([
      {
        toEmail: "siti@example.com",
        toName: "Siti Aminah",
        lawyerName: "Tan Wei Ming",
        lawyerEmail: "wei.ming@firm.com.my",
        lawyerSlug: "tan-wei-ming",
        caseType: "Family Law",
        replyText: "Happy to help.\nCall me.",
      },
    ]);

    expect(body.ok).toBe(true);
    expect(body.emailSent).toBe(true);
    expect((body.message as Record<string, unknown>).content).toBe("Happy to help.\nCall me.");
    expect((body.enquiry as Record<string, unknown>).status).toBe("responded");
  });

  test("respond keeps existing first-response metrics", async () => {
    const first = new Date("2026-12-01T02:00:00Z");
    const { handlers, state } = makeDeps({
      enquiry: makeEnquiry({ status: "responded", viewedAt: first, firstResponseAt: first, responseTimeHours: "2.00" }),
    });
    await patch(handlers, { action: "respond", message: "Follow-up" });
    expect(state.updates[0].set).toEqual({
      status: "responded",
      viewedAt: first,
      firstResponseAt: first,
      responseTimeHours: "2.00",
      updatedAt: NOW,
    });
  });

  test("respond stores UUID-shaped user ids as senderId", async () => {
    const uuidUser = "44444444-4444-4444-8444-444444444444";
    const { deps, state } = makeDeps();
    const handlers = createEnquiryRouteHandlers({
      ...deps,
      findOwnedLawyer: async () => ({
        id: LAWYER_ID,
        name: "Tan",
        email: null,
        slug: "tan",
        subscriptionTier: "free",
      }),
    });
    await patch(handlers, { action: "respond", message: "Hi" }, {
      locals: { user: { id: uuidUser }, session: null } as unknown as Locals,
    });
    expect(state.inserted[0].senderId).toBe(uuidUser);
    expect(state.lawyerMetrics[0].userId).toBe(uuidUser);
  });

  test("respond sends the case-type LABEL (not the stored slug) to the reply email", async () => {
    // EnquiryForm stores option values (e.g. "family"); the enquirer must see the label.
    const { handlers, state } = makeDeps({ enquiry: makeEnquiry({ caseType: "family" }) });
    await patch(handlers, { action: "respond", message: "Hi" });
    expect(state.emails).toHaveLength(1);
    const input = state.emails[0];
    expect(input.caseType).toBe("Family law & divorce");

    const built = buildEnquiryReplyEmail(input);
    expect(built.subject).toBe("Tan Wei Ming replied to your Family law & divorce enquiry on LawKita");
    expect(built.text).toContain("replied to your Family law & divorce enquiry");
    expect(built.html.split("Family law &amp; divorce")).toHaveLength(2); // escaped exactly once, rendered once
    expect(built.html).not.toContain("&amp;amp;");
    expect(built.html).not.toMatch(/>\s*family\s*</);
  });

  test("respond still returns 200 with emailSent:false when email fails or throws", async () => {
    const { handlers } = makeDeps({ emailResult: { success: false } });
    const r1 = await patch(handlers, { action: "respond", message: "Hi" });
    expect(r1.res.status).toBe(200);
    expect(r1.body.emailSent).toBe(false);

    const originalError = console.error;
    console.error = () => {};
    try {
      const { handlers: h2 } = makeDeps({ emailResult: new Error("boom") });
      const r2 = await patch(h2, { action: "respond", message: "Hi" });
      expect(r2.res.status).toBe(200);
      expect(r2.body.emailSent).toBe(false);
    } finally {
      console.error = originalError;
    }
  });

  test("respond does not email when the transaction fails", async () => {
    const { handlers, state } = makeDeps({ failTransaction: true });
    const error = await patch(handlers, { action: "respond", message: "Hi" }).then(
      () => null,
      (e: unknown) => e
    );
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("tx failed");
    expect(state.emails).toEqual([]);
  });

  test("respond on a closed enquiry returns 409", async () => {
    const { handlers, state } = makeDeps({ enquiry: makeEnquiry({ status: "closed" }) });
    const { res } = await patch(handlers, { action: "respond", message: "Hi" });
    expect(res.status).toBe(409);
    expect(state.transactions).toBe(0);
  });

  test("all subscription tiers have identical access", async () => {
    for (const tier of ["free", "premium", "featured"] as const) {
      const { handlers } = makeDeps({ tier });
      expect((await get(handlers)).res.status).toBe(200);
      expect((await patch(handlers, { action: "respond", message: "Hi" })).res.status).toBe(200);
    }
  });
});

describe("metric helpers", () => {
  test("computeResponseTimeHours clamps negatives and rounds to 2dp", () => {
    expect(computeResponseTimeHours(CREATED, NOW)).toBe("5.50");
    expect(computeResponseTimeHours(NOW, CREATED)).toBe("0.00");
    expect(computeResponseTimeHours(CREATED, new Date(CREATED.getTime() + 20 * 60 * 1000))).toBe("0.33");
  });

  test("computeLawyerResponseMetrics", () => {
    expect(computeLawyerResponseMetrics({ total: 0, responded: 0, avgResponseTimeHours: null })).toEqual({
      responseRate: null,
      avgResponseTimeHours: null,
    });
    expect(computeLawyerResponseMetrics({ total: 3, responded: 1, avgResponseTimeHours: 1.234 })).toEqual({
      responseRate: "33.33",
      avgResponseTimeHours: "1.23",
    });
    // decimal(5,2) overflow guard
    expect(computeLawyerResponseMetrics({ total: 1, responded: 1, avgResponseTimeHours: 5000 }).avgResponseTimeHours).toBe(
      "999.99"
    );
  });
});
