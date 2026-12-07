import { describe, expect, test } from "bun:test";
import { PgDialect } from "drizzle-orm/pg-core";
import {
  VERIFIED_NAME_LOCKED_ERROR,
  buildLawyerUpdateSet,
  createLawyerRouteHandlers,
  isVerifiedNameChange,
  publicLawyerLookupCondition,
  type LawyerRouteDeps,
  type LawyerUpdateSet,
} from "@/pages/api/lawyers/[id]/index";

const LAWYER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ID = "99999999-9999-4999-8999-999999999999";
const PA_1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PA_2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PA_HIDDEN = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const NOW = new Date("2026-12-01T00:00:00.000Z");

interface FakeState {
  lawyers: Map<
    string,
    {
      id: string;
      userId: string | null;
      isClaimed: boolean;
      caseAssociationOptOut: boolean;
      name: string;
      isVerified: boolean;
      isActive: boolean;
    }
  >;
  userFacingPracticeAreas: Set<string>;
  updates: Array<{ id: string; userId: string; set: LawyerUpdateSet }>;
  practiceAreaReplacements: Array<{ lawyerId: string; ids: string[] }>;
  invalidations: string[][];
  transactions: number;
  calls: string[];
}

function makeDeps(overrides: Partial<LawyerRouteDeps> = {}) {
  const state: FakeState = {
    lawyers: new Map([
      [
        LAWYER_ID,
        {
          id: LAWYER_ID,
          userId: "user-1",
          isClaimed: true,
          caseAssociationOptOut: false,
          name: "TAN WEI MING",
          isVerified: false,
          isActive: true,
        },
      ],
      [
        OTHER_ID,
        {
          id: OTHER_ID,
          userId: null,
          isClaimed: false,
          caseAssociationOptOut: false,
          name: "LIM AH KOW",
          isVerified: false,
          isActive: true,
        },
      ],
    ]),
    userFacingPracticeAreas: new Set([PA_1, PA_2]),
    updates: [],
    practiceAreaReplacements: [],
    invalidations: [],
    transactions: 0,
    calls: [],
  };
  const deps: LawyerRouteDeps = {
    async findPublicLawyer(id) {
      state.calls.push("findPublicLawyer");
      // Mirrors publicLawyerLookupCondition: id AND is_active.
      const row = state.lawyers.get(id);
      return row?.isActive ? { id: row.id, slug: "tan-wei-ming", name: row.name, isVerified: row.isVerified } : null;
    },
    async findUserFacingPracticeAreas(lawyerId) {
      state.calls.push(`findUserFacingPracticeAreas:${lawyerId}`);
      return [{ id: PA_1, name: "Family Law", slug: "family-law" }];
    },
    async lawyerExists(id) {
      state.calls.push("lawyerExists");
      return state.lawyers.has(id);
    },
    async findOwnedLawyer(id, userId) {
      state.calls.push(`findOwnedLawyer:${id}:${userId}`);
      const row = state.lawyers.get(id);
      if (!row || !row.isClaimed || row.userId !== userId) return null;
      return { id: row.id, name: row.name, isVerified: row.isVerified, caseAssociationOptOut: row.caseAssociationOptOut };
    },
    async findValidPracticeAreaIds(ids) {
      state.calls.push("findValidPracticeAreaIds");
      return ids.filter((id) => state.userFacingPracticeAreas.has(id));
    },
    async transaction(work) {
      state.transactions += 1;
      return work({
        async updateOwnedLawyer(id, userId, set) {
          state.updates.push({ id, userId, set });
        },
        async replacePracticeAreas(lawyerId, ids) {
          state.practiceAreaReplacements.push({ lawyerId, ids });
        },
      });
    },
    invalidateCache(...prefixes) {
      state.invalidations.push(prefixes);
    },
    now: () => NOW,
    ...overrides,
  };
  return { deps, state, handlers: createLawyerRouteHandlers(deps) };
}

function patchRequest(body: unknown, raw = false) {
  return new Request(`https://lawkita.com/api/lawyers/${LAWYER_ID}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: raw ? String(body) : JSON.stringify(body),
  });
}

type Locals = App.Locals;
const USER = { id: "user-1", email: "lawyer@example.com" } as unknown as NonNullable<Locals["user"]>;
const signedIn = { user: USER, session: null } as unknown as Locals;
const anonymous = { user: null, session: null } as unknown as Locals;

async function patch(handlers: ReturnType<typeof createLawyerRouteHandlers>, body: unknown, opts: { id?: string; locals?: Locals; raw?: boolean } = {}) {
  const res = await handlers.PATCH({
    params: { id: opts.id ?? LAWYER_ID },
    request: patchRequest(body, opts.raw),
    locals: opts.locals ?? signedIn,
  });
  return { res, body: (await res.json()) as Record<string, unknown> };
}

describe("GET /api/lawyers/[id]", () => {
  test("400 for invalid UUID", async () => {
    const { handlers, state } = makeDeps();
    const res = await handlers.GET({ params: { id: "not-a-uuid" } });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid lawyer ID" });
    expect(state.calls).toEqual([]);
  });

  test("404 when lawyer does not exist", async () => {
    const { handlers } = makeDeps();
    const res = await handlers.GET({ params: { id: "22222222-2222-4222-8222-222222222222" } });
    expect(res.status).toBe(404);
  });

  test("200 with public lawyer and user-facing practice areas", async () => {
    const { handlers, state } = makeDeps();
    const res = await handlers.GET({ params: { id: LAWYER_ID } });
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=60, s-maxage=300");
    const body = (await res.json()) as { lawyer: Record<string, unknown>; practiceAreas: unknown[] };
    expect(body.lawyer.id).toBe(LAWYER_ID);
    expect(body.lawyer).not.toHaveProperty("userId");
    expect(body.practiceAreas).toEqual([{ id: PA_1, name: "Family Law", slug: "family-law" }]);
    expect(state.calls).toContain(`findUserFacingPracticeAreas:${LAWYER_ID}`);
  });

  test("404 for an inactive (deactivated) lawyer, without loading practice areas", async () => {
    const { handlers, state } = makeDeps();
    state.lawyers.get(LAWYER_ID)!.isActive = false;
    const res = await handlers.GET({ params: { id: LAWYER_ID } });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Lawyer not found" });
    expect(state.calls.some((c) => c.startsWith("findUserFacingPracticeAreas"))).toBe(false);
  });

  test("default lookup filters by id AND is_active = true (matches getLawyerBySlug)", () => {
    const { sql, params } = new PgDialect().sqlToQuery(publicLawyerLookupCondition(LAWYER_ID));
    expect(sql).toContain(`"lawyers"."id" = $1`);
    expect(sql).toContain(`"lawyers"."is_active" = $2`);
    expect(sql).toMatch(/\band\b/i);
    expect(params).toEqual([LAWYER_ID, true]);
  });

  test("default deps project PUBLIC_LAWYER_COLUMNS (no private columns)", async () => {
    const { PUBLIC_LAWYER_COLUMNS } = await import("@/lib/db/visibility");
    const keys = Object.keys(PUBLIC_LAWYER_COLUMNS);
    expect(keys).not.toContain("userId");
    expect(keys).not.toContain("scrapedData");
    expect(keys).not.toContain("importData");
  });
});

describe("PATCH /api/lawyers/[id]", () => {
  test("401 when signed out", async () => {
    const { handlers, state } = makeDeps();
    const { res } = await patch(handlers, { bio: "x" }, { locals: anonymous });
    expect(res.status).toBe(401);
    expect(state.calls).toEqual([]);
  });

  test("400 for invalid UUID", async () => {
    const { handlers } = makeDeps();
    const { res, body } = await patch(handlers, { bio: "x" }, { id: "abc" });
    expect(res.status).toBe(400);
    expect(body.error).toBe("Invalid lawyer ID");
  });

  test("400 for invalid JSON", async () => {
    const { handlers, state } = makeDeps();
    const { res, body } = await patch(handlers, "{not json", { raw: true });
    expect(res.status).toBe(400);
    expect(body.error).toBe("Invalid JSON body");
    expect(state.transactions).toBe(0);
  });

  test("400 with details for validation errors", async () => {
    const { handlers } = makeDeps();
    const { res, body } = await patch(handlers, { email: "nope", state: "Atlantis" });
    expect(res.status).toBe(400);
    const paths = (body.details as Array<{ path: string }>).map((d) => d.path);
    expect(paths).toContain("email");
    expect(paths).toContain("state");
  });

  test("400 for privileged field escalation, never touching the DB", async () => {
    for (const field of ["isVerified", "isClaimed", "userId", "barMembershipNumber", "barStatus", "subscriptionTier"]) {
      const { handlers, state } = makeDeps();
      const value = field === "isVerified" || field === "isClaimed" ? true : "featured";
      const { res } = await patch(handlers, { bio: "hi", [field]: value });
      expect(res.status).toBe(400);
      expect(state.updates).toEqual([]);
      expect(state.calls).toEqual([]);
    }
  });

  test("404 for nonexistent lawyer", async () => {
    const { handlers, state } = makeDeps();
    const { res } = await patch(handlers, { bio: "x" }, { id: "33333333-3333-4333-8333-333333333333" });
    expect(res.status).toBe(404);
    expect(state.updates).toEqual([]);
  });

  test("403 when the lawyer is not owned by the user", async () => {
    const { handlers, state } = makeDeps();
    const { res } = await patch(handlers, { bio: "x" }, { id: OTHER_ID });
    expect(res.status).toBe(403);
    expect(state.calls).toContain(`findOwnedLawyer:${OTHER_ID}:user-1`);
    expect(state.updates).toEqual([]);
    expect(state.invalidations).toEqual([]);
  });

  test("403 when claimed by a different user", async () => {
    const { handlers, state } = makeDeps();
    const intruder = { user: { id: "user-2" }, session: null } as unknown as Locals;
    const { res } = await patch(handlers, { bio: "x" }, { locals: intruder });
    expect(res.status).toBe(403);
    expect(state.updates).toEqual([]);
  });

  test("400 for unknown or non-user-facing practice area IDs", async () => {
    const { handlers, state } = makeDeps();
    const { res, body } = await patch(handlers, { practiceAreaIds: [PA_1, PA_HIDDEN] });
    expect(res.status).toBe(400);
    expect(body.error).toBe("One or more practice areas are invalid");
    expect(state.transactions).toBe(0);
  });

  test("200 partial update only sets provided fields", async () => {
    const { handlers, state } = makeDeps();
    const { res, body } = await patch(handlers, { bio: "  New bio  ", phone: "" });
    expect(res.status).toBe(200);
    expect(body).toEqual({ ok: true });
    expect(state.transactions).toBe(1);
    expect(state.updates).toEqual([{ id: LAWYER_ID, userId: "user-1", set: { bio: "New bio", phone: null, updatedAt: NOW } }]);
    expect(state.practiceAreaReplacements).toEqual([]);
    expect(state.calls).not.toContain("findValidPracticeAreaIds");
  });

  test("optOutRequestedAt is set when opting out and cleared when opting back in", async () => {
    const { handlers, state } = makeDeps();
    await patch(handlers, { caseAssociationOptOut: true });
    expect(state.updates[0].set).toEqual({ caseAssociationOptOut: true, optOutRequestedAt: NOW, updatedAt: NOW });

    state.lawyers.get(LAWYER_ID)!.caseAssociationOptOut = true;
    await patch(handlers, { caseAssociationOptOut: false });
    expect(state.updates[1].set).toEqual({ caseAssociationOptOut: false, optOutRequestedAt: null, updatedAt: NOW });

    // No toggle -> optOutRequestedAt untouched
    await patch(handlers, { caseAssociationOptOut: true });
    await patch(handlers, { caseAssociationOptOut: true });
    expect(state.updates[3].set).toEqual({ caseAssociationOptOut: true, updatedAt: NOW });
  });

  test("replaces practice areas inside the transaction", async () => {
    const { handlers, state } = makeDeps();
    const { res } = await patch(handlers, { practiceAreaIds: [PA_2, PA_1, PA_2] });
    expect(res.status).toBe(200);
    expect(state.practiceAreaReplacements).toEqual([{ lawyerId: LAWYER_ID, ids: [PA_2, PA_1] }]);
    expect(state.transactions).toBe(1);
  });

  test("empty practiceAreaIds clears links without validation query", async () => {
    const { handlers, state } = makeDeps();
    const { res } = await patch(handlers, { practiceAreaIds: [] });
    expect(res.status).toBe(200);
    expect(state.calls).not.toContain("findValidPracticeAreaIds");
    expect(state.practiceAreaReplacements).toEqual([{ lawyerId: LAWYER_ID, ids: [] }]);
  });

  test("invalidates hub, lawyer count and BM caches after commit", async () => {
    const { handlers, state } = makeDeps();
    await patch(handlers, { name: "Tan Wei Ming" });
    expect(state.invalidations).toEqual([["hub:", "lawyers:counts:", "ms:"]]);
  });

  test("does not invalidate cache when the transaction fails", async () => {
    const { handlers, state } = makeDeps({
      async transaction() {
        throw new Error("db down");
      },
    });
    const error = await patch(handlers, { bio: "x" }).then(
      () => null,
      (e: unknown) => e
    );
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("db down");
    expect(state.invalidations).toEqual([]);
  });
});

describe("PATCH /api/lawyers/[id] — Bar-verified name lock", () => {
  const verify = (state: FakeState, name = "TAN WEI MING") => {
    const row = state.lawyers.get(LAWYER_ID)!;
    row.isVerified = true;
    row.name = name;
  };

  test("400 when a verified lawyer tries to rename, with nothing written", async () => {
    const { handlers, state } = makeDeps();
    verify(state);
    const { res, body } = await patch(handlers, { name: "Someone Else", bio: "Updated bio" });
    expect(res.status).toBe(400);
    expect(body).toEqual({ error: VERIFIED_NAME_LOCKED_ERROR });
    expect(body.error).toBe(
      "Your Bar-verified name cannot be changed here. Contact support@lawkita.com for official Bar record corrections."
    );
    expect(state.transactions).toBe(0);
    expect(state.updates).toEqual([]);
    expect(state.invalidations).toEqual([]);
  });

  test("400 even for a case-only change to a verified name", async () => {
    const { handlers, state } = makeDeps();
    verify(state);
    expect((await patch(handlers, { name: "Tan Wei Ming" })).res.status).toBe(400);
  });

  test("200 when a verified lawyer saves other fields with the unchanged name (never rewriting it)", async () => {
    const { handlers, state } = makeDeps();
    verify(state);
    const { res, body } = await patch(handlers, { name: "TAN WEI MING", bio: "New bio" });
    expect(res.status).toBe(200);
    expect(body).toEqual({ ok: true });
    expect(state.updates).toHaveLength(1);
    expect(state.updates[0].set).toEqual({ updatedAt: NOW, bio: "New bio" });
    expect(state.updates[0].set).not.toHaveProperty("name");
  });

  test("200 when the stored verified name has stray whitespace and the (trimmed) name is resubmitted", async () => {
    const { handlers, state } = makeDeps();
    verify(state, "  TAN WEI MING ");
    const { res } = await patch(handlers, { name: "  TAN WEI MING ", phone: "03-1234 5678" });
    expect(res.status).toBe(200);
    expect(state.updates[0].set).not.toHaveProperty("name");
  });

  test("200 when a verified lawyer omits name entirely (what the dashboard sends)", async () => {
    const { handlers, state } = makeDeps();
    verify(state);
    const { res } = await patch(handlers, { designation: "Partner" });
    expect(res.status).toBe(200);
    expect(state.updates[0].set).toEqual({ updatedAt: NOW, designation: "Partner" });
  });

  test("200 and name written when an UNverified lawyer renames", async () => {
    const { handlers, state } = makeDeps();
    const { res } = await patch(handlers, { name: "Tan Wei Ming" });
    expect(res.status).toBe(200);
    expect(state.updates[0].set).toEqual({ updatedAt: NOW, name: "Tan Wei Ming" });
  });

  test("isVerifiedNameChange truth table", () => {
    const verified = { isVerified: true, name: "TAN WEI MING" };
    expect(isVerifiedNameChange(verified, undefined)).toBe(false);
    expect(isVerifiedNameChange(verified, "TAN WEI MING")).toBe(false);
    expect(isVerifiedNameChange(verified, "Tan Wei Ming")).toBe(true);
    expect(isVerifiedNameChange({ isVerified: false, name: "TAN WEI MING" }, "Anything")).toBe(false);
    expect(isVerifiedNameChange({ isVerified: true, name: " TAN " }, "TAN")).toBe(false);
  });
});

describe("buildLawyerUpdateSet", () => {
  test("never includes undefined keys", () => {
    const set = buildLawyerUpdateSet({ languages: ["English"] }, { caseAssociationOptOut: false }, NOW);
    expect(set).toEqual({ languages: ["English"], updatedAt: NOW });
    expect(Object.keys(set)).not.toContain("bio");
  });
});
