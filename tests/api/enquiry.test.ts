import { beforeEach, describe, expect, test } from "bun:test";
import type { APIContext } from "astro";
import { resetRateLimits } from "@/lib/security/rate-limit";
import {
  ENQUIRY_CASE_TYPES,
  buildEnquiryValues,
  checkEnquiryEligibility,
  createEnquiryHandler,
  enquirySchema,
  type EnquiryDeps,
  type EnquiryInput,
  type EnquiryLawyer,
} from "@/pages/api/lawyers/[id]/enquiry";

const LAWYER_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const ENQUIRY_ID = "9b2d8f4e-1c3a-4b5d-8e7f-0a1b2c3d4e5f";

const claimedLawyer: EnquiryLawyer = {
  id: LAWYER_ID,
  name: "Tan Wei Ming",
  email: "tan@example.com",
  isActive: true,
  barStatus: "active",
  isClaimed: true,
};

const valid = {
  senderName: "  Aisyah Rahman ",
  senderEmail: " aisyah@example.com ",
  senderPhone: "+60 12-345 6789",
  caseType: "family",
  urgency: "high",
  budgetRange: "5k_to_20k",
  timeline: "ready_to_hire",
  description: "  I need advice on a custody arrangement.  ",
};

function makeDeps(overrides: Partial<EnquiryDeps> & { lawyer?: EnquiryLawyer | null } = {}) {
  const calls = { find: [] as string[], create: [] as Array<[string, EnquiryInput]>, email: [] as unknown[] };
  const lawyer = "lawyer" in overrides ? overrides.lawyer : claimedLawyer;
  const deps: EnquiryDeps = {
    findLawyer: async (id) => {
      calls.find.push(id);
      return overrides.findLawyer ? overrides.findLawyer(id) : (lawyer ?? null);
    },
    createEnquiry: async (id, data) => {
      calls.create.push([id, data]);
      return overrides.createEnquiry ? overrides.createEnquiry(id, data) : ENQUIRY_ID;
    },
    sendNotification: async (email, data) => {
      calls.email.push([email, data]);
      return overrides.sendNotification ? overrides.sendNotification(email, data) : { success: true, id: "e1" };
    },
  };
  return { deps, calls };
}

async function call(deps: EnquiryDeps, body: unknown, { id = LAWYER_ID, ip = "203.0.113.20" } = {}) {
  const request = new Request(`https://lawkita.com/api/lawyers/${id}/enquiry`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  const handler = createEnquiryHandler(deps);
  const response = (await handler({
    params: { id },
    request,
    clientAddress: "127.0.0.1",
  } as unknown as APIContext)) as Response;
  return { response, data: (await response.json()) as Record<string, unknown> };
}

beforeEach(() => {
  resetRateLimits();
});

describe("enquirySchema", () => {
  test("accepts and trims a full valid enquiry", () => {
    const result = enquirySchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.senderName).toBe("Aisyah Rahman");
    expect(result.data.senderEmail).toBe("aisyah@example.com");
    expect(result.data.description).toBe("I need advice on a custody arrangement.");
  });

  test("optional fields may be omitted or blank; urgency defaults to medium", () => {
    const result = enquirySchema.safeParse({
      senderName: "A",
      senderEmail: "a@example.com",
      senderPhone: "  ",
      caseType: "criminal",
      budgetRange: "",
      timeline: "",
      description: "Ten chars!",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.senderPhone).toBeUndefined();
    expect(result.data.budgetRange).toBeUndefined();
    expect(result.data.timeline).toBeUndefined();
    expect(result.data.urgency).toBe("medium");
  });

  test.each(["low", "medium", "high", "urgent"])("accepts urgency %s", (urgency) => {
    expect(enquirySchema.safeParse({ ...valid, urgency }).success).toBe(true);
  });

  test("accepts every listed case type", () => {
    for (const { value } of ENQUIRY_CASE_TYPES) {
      expect(enquirySchema.safeParse({ ...valid, caseType: value }).success).toBe(true);
    }
  });

  test.each([
    ["missing name", { ...valid, senderName: undefined }, "senderName"],
    ["blank name", { ...valid, senderName: "  " }, "senderName"],
    ["invalid email", { ...valid, senderEmail: "nope" }, "senderEmail"],
    ["invalid phone", { ...valid, senderPhone: "call me" }, "senderPhone"],
    ["missing case type", { ...valid, caseType: undefined }, "caseType"],
    ["unknown case type", { ...valid, caseType: "astrology" }, "caseType"],
    ["bad urgency", { ...valid, urgency: "yesterday" }, "urgency"],
    ["bad budget", { ...valid, budgetRange: "a_million" }, "budgetRange"],
    ["bad timeline", { ...valid, timeline: "never" }, "timeline"],
    ["short description", { ...valid, description: "too short" }, "description"],
    ["short description after trim", { ...valid, description: "   123456789   " }, "description"],
    ["long description", { ...valid, description: "a".repeat(5001) }, "description"],
  ])("rejects %s", (_label, input, field) => {
    const result = enquirySchema.safeParse(input);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.some((i) => i.path[0] === field)).toBe(true);
  });
});

describe("checkEnquiryEligibility", () => {
  test("missing lawyer -> 404", async () => {
    const result = checkEnquiryEligibility(null);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(404);
  });

  test.each([
    { isActive: false, barStatus: "active" },
    { isActive: true, barStatus: "struck_off" },
    { isActive: true, barStatus: "suspended" },
    { isActive: true, barStatus: "deceased" },
  ])("non-listable lawyer %p -> 400", async (patch) => {
    const result = checkEnquiryEligibility({ ...claimedLawyer, ...patch });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(400);
      expect(((await result.response.json()) as Record<string, unknown>).showAlternatives).toBeUndefined();
    }
  });

  test("unclaimed lawyer -> 400 with showAlternatives", async () => {
    const result = checkEnquiryEligibility({ ...claimedLawyer, isClaimed: false });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(400);
      const body = (await result.response.json()) as Record<string, unknown>;
      expect(body.showAlternatives).toBe(true);
      expect(body.error).toBe("This lawyer has not claimed their profile yet and cannot receive direct enquiries.");
    }
  });

  test("claimed, listable lawyer is eligible (null barStatus counts as active)", () => {
    expect(checkEnquiryEligibility(claimedLawyer).ok).toBe(true);
    expect(checkEnquiryEligibility({ ...claimedLawyer, barStatus: null }).ok).toBe(true);
  });
});

describe("buildEnquiryValues", () => {
  test("fills defaults for optional fields", () => {
    const parsed = enquirySchema.parse({ ...valid, senderPhone: "", budgetRange: "", timeline: "" });
    expect(buildEnquiryValues(LAWYER_ID, parsed)).toEqual({
      lawyerId: LAWYER_ID,
      senderName: "Aisyah Rahman",
      senderEmail: "aisyah@example.com",
      senderPhone: null,
      caseType: "family",
      urgency: "high",
      description: "I need advice on a custody arrangement.",
      budgetRange: "not_specified",
      timeline: "not_specified",
      status: "pending",
    });
  });
});

describe("POST /api/lawyers/[id]/enquiry", () => {
  test.each(["not-a-uuid", "", "3f2504e0-4f89-41d3-9a0c-0305e82c330"])("400 on invalid lawyer id %p", async (id) => {
    const { deps, calls } = makeDeps();
    const { response, data } = await call(deps, valid, { id });
    expect(response.status).toBe(400);
    expect(data.error).toBe("Invalid lawyer ID.");
    expect(calls.find).toHaveLength(0);
  });

  test.each([["{oops"], ["null"], ["[1,2]"]])("400 on invalid JSON body %s", async (raw) => {
    const { deps } = makeDeps();
    const { response, data } = await call(deps, raw);
    expect(response.status).toBe(400);
    expect(data.error).toBe("Invalid JSON body.");
  });

  test("honeypot -> silent 201 without DB, email, or rate-limit use", async () => {
    const { deps, calls } = makeDeps();
    for (let i = 0; i < 7; i++) {
      const { response, data } = await call(deps, { ...valid, website: "https://spam.example" });
      expect(response.status).toBe(201);
      expect(data).toEqual({ ok: true });
    }
    expect(calls.find).toHaveLength(0);
    expect(calls.create).toHaveLength(0);
    expect(calls.email).toHaveLength(0);
    expect((await call(deps, valid)).response.status).toBe(201);
  });

  test("429 with Retry-After after 5 requests per IP", async () => {
    const { deps } = makeDeps();
    for (let i = 0; i < 5; i++) expect((await call(deps, valid)).response.status).toBe(201);
    const { response, data } = await call(deps, valid);
    expect(response.status).toBe(429);
    const retryAfter = Number(response.headers.get("Retry-After"));
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(600);
    expect(data.retryAfterSeconds).toBe(retryAfter);
    expect((await call(deps, valid, { ip: "198.51.100.1" })).response.status).toBe(201);
  });

  test("400 with field errors on invalid input", async () => {
    const { deps, calls } = makeDeps();
    const { response, data } = await call(deps, { ...valid, description: "short" });
    expect(response.status).toBe(400);
    expect(data.error).toBe("Description must be at least 10 characters.");
    expect((data.fieldErrors as Record<string, string[]>).description).toHaveLength(1);
    expect(calls.find).toHaveLength(0);
  });

  test("404 when the lawyer does not exist", async () => {
    const { deps, calls } = makeDeps({ lawyer: null });
    const { response } = await call(deps, valid);
    expect(response.status).toBe(404);
    expect(calls.create).toHaveLength(0);
  });

  test("400 when the lawyer is not listable", async () => {
    const { deps, calls } = makeDeps({ lawyer: { ...claimedLawyer, barStatus: "suspended" } });
    expect((await call(deps, valid)).response.status).toBe(400);
    expect(calls.create).toHaveLength(0);
  });

  test("400 + showAlternatives when the profile is unclaimed", async () => {
    const { deps, calls } = makeDeps({ lawyer: { ...claimedLawyer, isClaimed: false } });
    const { response, data } = await call(deps, valid);
    expect(response.status).toBe(400);
    expect(data.showAlternatives).toBe(true);
    expect(calls.create).toHaveLength(0);
    expect(calls.email).toHaveLength(0);
  });

  test("201 happy path stores trimmed data and emails the lawyer with labels", async () => {
    const { deps, calls } = makeDeps();
    const { response, data } = await call(deps, valid);
    expect(response.status).toBe(201);
    expect(data).toEqual({ ok: true, enquiryId: ENQUIRY_ID });
    expect(calls.find).toEqual([LAWYER_ID]);
    expect(calls.create[0][0]).toBe(LAWYER_ID);
    expect(calls.create[0][1].senderName).toBe("Aisyah Rahman");
    expect(calls.email).toEqual([
      [
        "tan@example.com",
        {
          lawyerName: "Tan Wei Ming",
          senderName: "Aisyah Rahman",
          senderEmail: "aisyah@example.com",
          senderPhone: "+60 12-345 6789",
          caseType: "Family law & divorce",
          urgency: "high",
          description: "I need advice on a custody arrangement.",
          enquiryId: ENQUIRY_ID,
          budgetRange: "RM5,000 – RM20,000",
          timeline: "Ready to hire a lawyer",
        },
      ],
    ]);
  });

  test("201 without email when the lawyer has no email address", async () => {
    const { deps, calls } = makeDeps({ lawyer: { ...claimedLawyer, email: null } });
    expect((await call(deps, valid)).response.status).toBe(201);
    expect(calls.email).toHaveLength(0);
  });

  test("email failure or exception still returns 201 (enquiry already committed)", async () => {
    const failing = makeDeps({ sendNotification: async () => ({ success: false, error: "bounce" }) });
    expect((await call(failing.deps, valid)).response.status).toBe(201);

    const throwing = makeDeps({
      sendNotification: async () => {
        throw new Error("network");
      },
    });
    expect((await call(throwing.deps, valid, { ip: "198.51.100.2" })).response.status).toBe(201);
  });

  test("500 when the database write fails", async () => {
    const { deps, calls } = makeDeps({
      createEnquiry: async () => {
        throw new Error("db down");
      },
    });
    const { response } = await call(deps, valid);
    expect(response.status).toBe(500);
    expect(calls.email).toHaveLength(0);
  });
});
