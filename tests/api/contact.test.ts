import { beforeEach, describe, expect, test } from "bun:test";
import type { APIContext } from "astro";
import { resetRateLimits } from "@/lib/security/rate-limit";
import { EMAIL_NOT_CONFIGURED_ERROR, type EmailResult } from "@/lib/integrations/resend";
import {
  CONTACT_SUBJECTS,
  contactSchema,
  createContactHandler,
  isHoneypotFilled,
  type ContactDeps,
} from "@/pages/api/contact";

const valid = {
  name: "  Aisyah Rahman ",
  email: " aisyah@example.com ",
  subject: "general",
  message: "  Hello, I would like to correct my firm address.  ",
};

function makeDeps(overrides: Partial<ContactDeps> = {}) {
  const calls = { notification: [] as unknown[], confirmation: [] as unknown[] };
  const ok = async (): Promise<EmailResult> => ({ success: true, id: "id" });
  const deps: ContactDeps = {
    sendNotification: async (data) => {
      calls.notification.push(data);
      return overrides.sendNotification ? overrides.sendNotification(data) : ok();
    },
    sendConfirmation: async (data) => {
      calls.confirmation.push(data);
      return overrides.sendConfirmation ? overrides.sendConfirmation(data) : ok();
    },
    isProduction: overrides.isProduction ?? (() => true),
  };
  return { deps, calls };
}

function request(body: unknown, ip = "203.0.113.10"): Request {
  return new Request("https://lawkita.com/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function call(handler: ReturnType<typeof createContactHandler>, body: unknown, ip?: string) {
  const req = request(body, ip);
  const response = (await handler({ request: req, clientAddress: "127.0.0.1" } as unknown as APIContext)) as Response;
  return { response, data: (await response.json()) as Record<string, unknown> };
}

beforeEach(() => {
  resetRateLimits();
});

describe("contactSchema", () => {
  test("accepts and trims valid input", () => {
    const result = contactSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Aisyah Rahman");
      expect(result.data.email).toBe("aisyah@example.com");
      expect(result.data.message).toBe("Hello, I would like to correct my firm address.");
    }
  });

  test("accepts every listed subject", () => {
    for (const { value } of CONTACT_SUBJECTS) {
      expect(contactSchema.safeParse({ ...valid, subject: value }).success).toBe(true);
    }
  });

  test.each([
    ["missing name", { ...valid, name: undefined }, "name"],
    ["blank name", { ...valid, name: "   " }, "name"],
    ["long name", { ...valid, name: "a".repeat(101) }, "name"],
    ["missing email", { ...valid, email: undefined }, "email"],
    ["invalid email", { ...valid, email: "not-an-email" }, "email"],
    ["unknown subject", { ...valid, subject: "billing" }, "subject"],
    ["missing message", { ...valid, message: undefined }, "message"],
    ["short message after trim", { ...valid, message: "   short   " }, "message"],
    ["long message", { ...valid, message: "a".repeat(5001) }, "message"],
  ])("rejects %s", (_label, input, field) => {
    const result = contactSchema.safeParse(input);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.some((i) => i.path[0] === field)).toBe(true);
  });

  test("isHoneypotFilled ignores whitespace and non-strings", () => {
    expect(isHoneypotFilled({ website: "http://spam" })).toBe(true);
    expect(isHoneypotFilled({ website: "  " })).toBe(false);
    expect(isHoneypotFilled({ website: 1 })).toBe(false);
    expect(isHoneypotFilled({})).toBe(false);
  });
});

describe("POST /api/contact", () => {
  test("400 on invalid JSON", async () => {
    const { deps } = makeDeps();
    const { response, data } = await call(createContactHandler(deps), "{not json");
    expect(response.status).toBe(400);
    expect(data.error).toBe("Invalid JSON body.");
  });

  test.each([["null"], ["[]"], ['"string"'], ["42"]])("400 on non-object JSON %s", async (raw) => {
    const { deps } = makeDeps();
    const { response } = await call(createContactHandler(deps), raw);
    expect(response.status).toBe(400);
  });

  test("honeypot: silent 200 without sending email or consuming rate limit", async () => {
    const { deps, calls } = makeDeps();
    const handler = createContactHandler(deps);
    for (let i = 0; i < 8; i++) {
      const { response, data } = await call(handler, { ...valid, website: "spam.example" });
      expect(response.status).toBe(200);
      expect(data).toEqual({ ok: true });
    }
    expect(calls.notification).toHaveLength(0);
    expect(calls.confirmation).toHaveLength(0);
    const { response } = await call(handler, valid);
    expect(response.status).toBe(200);
  });

  test("400 with field errors on invalid input", async () => {
    const { deps, calls } = makeDeps();
    const { response, data } = await call(createContactHandler(deps), { ...valid, email: "bad" });
    expect(response.status).toBe(400);
    expect(data.error).toBe("Enter a valid email address.");
    expect((data.fieldErrors as Record<string, string[]>).email[0]).toBe("Enter a valid email address.");
    expect(calls.notification).toHaveLength(0);
  });

  test("429 with Retry-After after 5 requests per IP", async () => {
    const { deps } = makeDeps();
    const handler = createContactHandler(deps);
    for (let i = 0; i < 5; i++) {
      expect((await call(handler, valid)).response.status).toBe(200);
    }
    const { response, data } = await call(handler, valid);
    expect(response.status).toBe(429);
    const retryAfter = Number(response.headers.get("Retry-After"));
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(600);
    expect(data.retryAfterSeconds).toBe(retryAfter);

    // A different client is unaffected.
    expect((await call(handler, valid, "198.51.100.7")).response.status).toBe(200);
  });

  test("happy path: 200 { ok: true } and both emails get trimmed data with a subject label", async () => {
    const { deps, calls } = makeDeps();
    const { response, data } = await call(createContactHandler(deps), valid);
    expect(response.status).toBe(200);
    expect(data).toEqual({ ok: true });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const expected = {
      name: "Aisyah Rahman",
      email: "aisyah@example.com",
      subject: "General enquiry",
      message: "Hello, I would like to correct my firm address.",
    };
    expect(calls.notification).toEqual([expected]);
    expect(calls.confirmation).toEqual([expected]);
  });

  test("confirmation failure is logged but still 200", async () => {
    const { deps } = makeDeps({ sendConfirmation: async () => ({ success: false, error: "bounce" }) });
    const { response } = await call(createContactHandler(deps), valid);
    expect(response.status).toBe(200);
  });

  test("notification failure returns 502 so the visitor knows to email us", async () => {
    const { deps } = makeDeps({ sendNotification: async () => ({ success: false, error: "Resend down" }) });
    const { response, data } = await call(createContactHandler(deps), valid);
    expect(response.status).toBe(502);
    expect(String(data.error)).toContain("support@lawkita.com");
  });

  test("notification throwing returns 502", async () => {
    const { deps } = makeDeps({
      sendNotification: async () => {
        throw new Error("boom");
      },
    });
    expect((await call(createContactHandler(deps), valid)).response.status).toBe(502);
  });

  test("unconfigured email: 200 in development, 502 in production", async () => {
    const unconfigured = async (): Promise<EmailResult> => ({ success: false, error: EMAIL_NOT_CONFIGURED_ERROR });
    const dev = makeDeps({ sendNotification: unconfigured, sendConfirmation: unconfigured, isProduction: () => false });
    expect((await call(createContactHandler(dev.deps), valid)).response.status).toBe(200);

    const prod = makeDeps({ sendNotification: unconfigured, sendConfirmation: unconfigured, isProduction: () => true });
    expect((await call(createContactHandler(prod.deps), valid, "198.51.100.9")).response.status).toBe(502);
  });
});
