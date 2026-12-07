import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import * as resend from "./resend";
import {
  EMAIL_NOT_CONFIGURED_ERROR,
  buildAdminNotificationEmail,
  buildClaimStatusEmail,
  buildClaimSubmittedEmail,
  buildClaimVerificationEmail,
  buildContactFormConfirmationEmail,
  buildContactFormNotificationEmail,
  buildEnquiryNotificationEmail,
  buildPasswordResetEmail,
  escapeHtmlMultiline,
  safeEmailUrl,
  sendAdminNotification,
  sendEmail,
  type EmailContent,
} from "./resend";

const PAYLOAD = `<script>alert("xss")</script>" onmouseover="alert(1)<img src=x onerror=alert(1)>' & <>`;
const ESCAPED_PAYLOAD =
  "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;&quot; onmouseover=&quot;alert(1)&lt;img src=x onerror=alert(1)&gt;&#39; &amp; &lt;&gt;";

function expectNoInjection(html: string): void {
  expect(html).not.toContain("<script>");
  expect(html).not.toContain("<img");
  expect(html).not.toContain('" onmouseover="');
  expect(html).not.toMatch(/\son\w+="alert/);
}

const ENV_KEYS = ["APP_URL", "NEXT_PUBLIC_APP_URL", "RESEND_API_KEY", "RESEND_FROM_EMAIL", "ADMIN_EMAIL"] as const;
const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};
const originalFetch = globalThis.fetch;

beforeEach(() => {
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

const enquiryBase = {
  lawyerName: "Tan Wei Ming",
  senderName: "Aisyah",
  senderEmail: "aisyah@example.com",
  senderPhone: "+60 12-345 6789",
  caseType: "Family Law",
  urgency: "high" as const,
  description: "Need help with custody.",
  enquiryId: "8f14e45f-ceea-4e7a-9c3b-1d2b3c4d5e6f",
  budgetRange: "RM5,000 – RM20,000",
  timeline: "Ready to hire",
};
const claimSubmittedBase = {
  lawyerName: "Tan Wei Ming",
  userEmail: "tan@example.com",
  userName: "Tan",
  claimId: "claim-123",
  verificationMethod: "email",
};
const claimStatusBase = {
  lawyerName: "Tan Wei Ming",
  userEmail: "tan@example.com",
  userName: "Tan",
  status: "rejected" as const,
  reason: "Details did not match.",
};
const contactBase = { name: "Aisyah", email: "aisyah@example.com", subject: "General enquiry", message: "Hello there team" };
const adminBase = { type: "claim" as const, entityId: "claim-123", summary: "New claim for Tan Wei Ming" };
const verificationBase = { lawyerName: "Tan Wei Ming", verificationCode: "123456", claimId: "claim-123" };

/** Every template, with each interpolated field individually swapped for PAYLOAD. */
const FIELD_CASES: Array<[string, string, () => EmailContent]> = [
  ...(["lawyerName", "verificationCode", "claimId"] as const).map(
    (field) =>
      ["buildClaimVerificationEmail", field, () => buildClaimVerificationEmail({ ...verificationBase, [field]: PAYLOAD })] as [
        string,
        string,
        () => EmailContent,
      ]
  ),
  ...(
    ["lawyerName", "senderName", "senderEmail", "senderPhone", "caseType", "description", "enquiryId", "budgetRange", "timeline"] as const
  ).map(
    (field) =>
      ["buildEnquiryNotificationEmail", field, () => buildEnquiryNotificationEmail({ ...enquiryBase, [field]: PAYLOAD })] as [
        string,
        string,
        () => EmailContent,
      ]
  ),
  ...(["lawyerName", "userName", "claimId", "verificationMethod"] as const).map(
    (field) =>
      ["buildClaimSubmittedEmail", field, () => buildClaimSubmittedEmail({ ...claimSubmittedBase, [field]: PAYLOAD })] as [
        string,
        string,
        () => EmailContent,
      ]
  ),
  ...(["lawyerName", "userName", "reason"] as const).map(
    (field) =>
      ["buildClaimStatusEmail(rejected)", field, () => buildClaimStatusEmail({ ...claimStatusBase, [field]: PAYLOAD })] as [
        string,
        string,
        () => EmailContent,
      ]
  ),
  ...(["lawyerName", "userName"] as const).map(
    (field) =>
      [
        "buildClaimStatusEmail(verified)",
        field,
        () => buildClaimStatusEmail({ ...claimStatusBase, status: "verified", [field]: PAYLOAD }),
      ] as [string, string, () => EmailContent]
  ),
  ...(["name", "email", "subject", "message"] as const).map(
    (field) =>
      [
        "buildContactFormNotificationEmail",
        field,
        () => buildContactFormNotificationEmail({ ...contactBase, [field]: PAYLOAD }),
      ] as [string, string, () => EmailContent]
  ),
  ...(["name", "subject", "message"] as const).map(
    (field) =>
      [
        "buildContactFormConfirmationEmail",
        field,
        () => buildContactFormConfirmationEmail({ ...contactBase, [field]: PAYLOAD }),
      ] as [string, string, () => EmailContent]
  ),
  ...(["entityId", "summary"] as const).map(
    (field) =>
      ["buildAdminNotificationEmail(claim)", field, () => buildAdminNotificationEmail({ ...adminBase, [field]: PAYLOAD })] as [
        string,
        string,
        () => EmailContent,
      ]
  ),
  ...(["entityId", "summary"] as const).map(
    (field) =>
      [
        "buildAdminNotificationEmail(report)",
        field,
        () => buildAdminNotificationEmail({ ...adminBase, type: "report", [field]: PAYLOAD }),
      ] as [string, string, () => EmailContent]
  ),
];

describe("escaping helpers", () => {
  test("escapeHtmlMultiline escapes before converting newlines", () => {
    expect(escapeHtmlMultiline("<script>\nalert(1)</script>")).toBe("&lt;script&gt;<br>alert(1)&lt;/script&gt;");
    expect(escapeHtmlMultiline("a\r\nb\nc")).toBe("a<br>b<br>c");
    expect(escapeHtmlMultiline(null)).toBe("");
  });

  test("safeEmailUrl only allows http(s)", () => {
    expect(safeEmailUrl("https://lawkita.com/x?y=1")).toBe("https://lawkita.com/x?y=1");
    expect(safeEmailUrl("javascript:alert(1)", "https://lawkita.com")).toBe("https://lawkita.com");
    expect(safeEmailUrl("data:text/html,hi", "https://lawkita.com")).toBe("https://lawkita.com");
    expect(safeEmailUrl("/relative", "https://lawkita.com")).toBe("https://lawkita.com");
  });
});

describe("every template escapes every interpolated field", () => {
  test.each(FIELD_CASES)("%s escapes %s", (_builder, _field, build) => {
    const { html } = build();
    expectNoInjection(html);
    expect(html).toContain(ESCAPED_PAYLOAD);
  });

  test("claim-submitted (code sent) escapes every field and the claim link cannot be hijacked", () => {
    for (const field of ["lawyerName", "userName", "claimId", "verificationMethod"] as const) {
      const { html } = buildClaimSubmittedEmail({
        ...claimSubmittedBase,
        selfServiceCodeSent: true,
        lawyerId: "11111111-1111-4111-8111-111111111111",
        [field]: PAYLOAD,
      });
      expectNoInjection(html);
      expect(html).toContain(ESCAPED_PAYLOAD);
    }
    const hostile = buildClaimSubmittedEmail({ ...claimSubmittedBase, selfServiceCodeSent: true, lawyerId: PAYLOAD });
    expectNoInjection(hostile.html);
    const href = hostile.html.match(/href="([^"]*)" class="button">Enter Verification Code/)?.[1] ?? "";
    expect(href.startsWith("https://lawkita.com/claim/")).toBe(true);
    expect(href).not.toMatch(/[<>"'\s]/);
  });

  test("multi-line fields escape first, then convert newlines", () => {
    const multiline = "<script>\nalert(1)</script>";
    const expected = "&lt;script&gt;<br>alert(1)&lt;/script&gt;";
    expect(buildEnquiryNotificationEmail({ ...enquiryBase, description: multiline }).html).toContain(expected);
    expect(buildContactFormNotificationEmail({ ...contactBase, message: multiline }).html).toContain(expected);
    expect(buildContactFormConfirmationEmail({ ...contactBase, message: multiline }).html).toContain(expected);
    expect(buildClaimStatusEmail({ ...claimStatusBase, reason: multiline }).html).toContain(expected);
    expect(buildAdminNotificationEmail({ ...adminBase, summary: multiline }).html).toContain(expected);
  });

  test("enum-typed fields cannot inject markup even with bad runtime values", () => {
    const enquiry = buildEnquiryNotificationEmail({ ...enquiryBase, urgency: PAYLOAD as never });
    expectNoInjection(enquiry.html);
    expect(enquiry.html).toContain('class="urgency-medium"');

    const admin = buildAdminNotificationEmail({ ...adminBase, type: PAYLOAD as never });
    expectNoInjection(admin.html);
    expect(admin.html).toContain(ESCAPED_PAYLOAD);
  });

  test("password reset URL is validated and escaped in href and link text", () => {
    const hostile = `https://lawkita.com/api/auth/reset-password/tok?callbackURL=x&a="><script>alert(1)</script>`;
    const { html, text } = buildPasswordResetEmail(hostile);
    expectNoInjection(html);
    expect(html).not.toContain('"><');
    expect(text).toContain("https://lawkita.com/api/auth/reset-password/tok");

    const good = buildPasswordResetEmail("https://lawkita.com/api/auth/reset-password/abc?callbackURL=%2Fauth&x=1");
    expect(good.html).toContain('href="https://lawkita.com/api/auth/reset-password/abc?callbackURL=%2Fauth&amp;x=1"');

    const js = buildPasswordResetEmail("javascript:alert(1)");
    expect(js.html).not.toContain("javascript:");
    expect(js.html).toContain('href="https://lawkita.com/auth/forgot-password"');
  });

  test("a hostile APP_URL is neutralised in every generated link", () => {
    process.env.APP_URL = `https://lawkita.com/"><script>alert(1)</script>`;
    const outputs = [
      buildEnquiryNotificationEmail(enquiryBase).html,
      buildClaimStatusEmail({ ...claimStatusBase, status: "verified" }).html,
      buildContactFormConfirmationEmail(contactBase).html,
    ];
    for (const html of outputs) {
      expectNoInjection(html);
      expect(html).not.toContain('"><');
    }
  });
});

describe("template content invariants", () => {
  const allTemplates = (): Array<[string, EmailContent]> => [
    ["passwordReset", buildPasswordResetEmail("https://lawkita.com/api/auth/reset-password/abc")],
    ["claimVerification", buildClaimVerificationEmail(verificationBase)],
    ["enquiry", buildEnquiryNotificationEmail(enquiryBase)],
    ["claimSubmitted(email)", buildClaimSubmittedEmail(claimSubmittedBase)],
    ["claimSubmitted(document)", buildClaimSubmittedEmail({ ...claimSubmittedBase, verificationMethod: "document" })],
    ["claimStatus(verified)", buildClaimStatusEmail({ ...claimStatusBase, status: "verified" })],
    ["claimStatus(rejected)", buildClaimStatusEmail(claimStatusBase)],
    ["contactNotification", buildContactFormNotificationEmail(contactBase)],
    ["contactConfirmation", buildContactFormConfirmationEmail(contactBase)],
    ["admin(claim)", buildAdminNotificationEmail(adminBase)],
    ["admin(review)", buildAdminNotificationEmail({ ...adminBase, type: "review" })],
    ["admin(report)", buildAdminNotificationEmail({ ...adminBase, type: "report" })],
  ];

  test("no template links to /admin/ or the legacy domain", () => {
    for (const [, content] of allTemplates()) {
      expect(content.html).not.toContain("/admin/");
      expect(content.text).not.toContain("/admin/");
      expect(content.html).not.toMatch(/lawkita\.my/i);
      expect(content.text).not.toMatch(/lawkita\.my/i);
      expect(content.html).toContain('href="https://lawkita.com/"');
    }
  });

  test("claim submitted copy has no WhatsApp / bar-certificate steps and explains verification", () => {
    for (const method of ["email", "document", "bar_lookup"]) {
      for (const selfServiceCodeSent of [undefined, true, false]) {
        const { html, text } = buildClaimSubmittedEmail({ ...claimSubmittedBase, verificationMethod: method, selfServiceCodeSent });
        for (const body of [html, text]) {
          expect(body).not.toMatch(/whatsapp/i);
          expect(body).not.toMatch(/bar certificate/i);
          expect(body).not.toMatch(/phone call/i);
          expect(body).not.toContain("24–48 hours");
          if (selfServiceCodeSent === true) {
            expect(body).toMatch(/verification code/i);
            expect(body).toMatch(/email address on record/i);
            expect(body).not.toMatch(/business days/i);
          } else if (selfServiceCodeSent === false) {
            expect(body).toContain("1–2 business days");
            expect(body).not.toMatch(/emailed a 6-character/i);
          } else {
            expect(body).toMatch(/email verification/i);
            expect(body).toMatch(/team review/i);
            expect(body).toContain("1–2 business days");
          }
        }
      }
    }
  });

  test("claim submitted copy follows delivery outcome, not the chosen method", () => {
    // Choosing "Firm email" does not mean a code goes to that address.
    const manual = buildClaimSubmittedEmail({ ...claimSubmittedBase, verificationMethod: "email", selfServiceCodeSent: false });
    expect(manual.html).toContain("Under manual review");
    expect(manual.html).not.toContain("Email verification");
    const sent = buildClaimSubmittedEmail({
      ...claimSubmittedBase,
      verificationMethod: "bar_lookup",
      selfServiceCodeSent: true,
      lawyerId: "11111111-1111-4111-8111-111111111111",
    });
    expect(sent.html).toContain("Malaysian Bar Directory");
    expect(sent.html).toContain('href="https://lawkita.com/claim/11111111-1111-4111-8111-111111111111"');
    expect(sent.text).toContain("https://lawkita.com/claim/11111111-1111-4111-8111-111111111111");
  });

  test("admin claim notification gives CLI instructions that match scripts/claims-cli.ts", () => {
    const { html, text } = buildAdminNotificationEmail({ ...adminBase, entityId: "abc-123" });
    expect(html).toContain("bun run claim:list");
    expect(html).toContain("bun run claim:approve abc-123 --dry-run");
    expect(html).toContain("bun run claim:approve abc-123 --confirm-db &lt;host:port&gt;/&lt;dbname&gt;");
    expect(html).toContain('bun run claim:reject abc-123 --reason "..." --confirm-db &lt;host:port&gt;/&lt;dbname&gt;');
    expect(text).toContain("bun run claim:approve abc-123 --confirm-db <host:port>/<dbname>");
    expect(text).toContain('bun run claim:reject abc-123 --reason "..." --confirm-db <host:port>/<dbname>');
    // Every mutating command shown is one the CLI parser accepts.
    for (const line of text.split("\n").filter((l) => /claim:(approve|reject)/.test(l))) {
      expect(line).toMatch(/--dry-run|--confirm-db/);
      if (line.includes("claim:reject")) expect(line).toContain("--reason");
    }
  });

  test("dead review templates are removed", () => {
    expect("sendReviewSubmittedNotification" in resend).toBe(false);
    expect("sendReviewPublishedNotification" in resend).toBe(false);
  });

  test("subjects carry the data they describe", () => {
    expect(buildEnquiryNotificationEmail(enquiryBase).subject).toBe("New Enquiry: Family Law from Aisyah");
    expect(buildContactFormNotificationEmail(contactBase).subject).toBe("Contact Form: General enquiry");
    expect(buildClaimStatusEmail({ ...claimStatusBase, status: "verified" }).subject).toBe(
      "Profile Claim Approved - Tan Wei Ming"
    );
  });
});

describe("sendEmail transport", () => {
  type Captured = { url: string; init: RequestInit };
  function mockFetch(response: () => Response | Promise<Response>): Captured[] {
    const calls: Captured[] = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} });
      return response();
    }) as unknown as typeof fetch;
    return calls;
  }

  test("skips without RESEND_API_KEY and never calls fetch", async () => {
    const calls = mockFetch(() => new Response("{}"));
    const result = await sendEmail({ to: { email: "a@example.com" }, subject: "Hi", html: "<p>Hi</p>" });
    expect(result).toEqual({ success: false, error: EMAIL_NOT_CONFIGURED_ERROR });
    expect(calls).toHaveLength(0);
  });

  test("posts to Resend and returns the id", async () => {
    process.env.RESEND_API_KEY = "re_test";
    const calls = mockFetch(() => new Response(JSON.stringify({ id: "email_1" }), { status: 200 }));
    const result = await sendEmail({
      to: [{ email: "a@example.com", name: 'Evil "Name" <x@y.z>,\r\nBcc: z@z.z' }, { email: "b@example.com" }],
      subject: "Hello\r\nBcc: victim@example.com",
      html: "<p>Hi</p>",
      replyTo: "r@example.com",
    });
    expect(result).toEqual({ success: true, id: "email_1" });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.resend.com/emails");
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe("Bearer re_test");
    const body = JSON.parse(String(calls[0].init.body));
    expect(body.from).toBe("LawKita <noreply@lawkita.com>");
    expect(body.to).toEqual(["Evil Name x@y.z Bcc: z@z.z <a@example.com>", "b@example.com"]);
    expect(body.subject).toBe("Hello Bcc: victim@example.com");
    expect(body.reply_to).toBe("r@example.com");
  });

  test("returns the API error message on non-2xx", async () => {
    process.env.RESEND_API_KEY = "re_test";
    mockFetch(() => new Response(JSON.stringify({ message: "Invalid from", statusCode: 422 }), { status: 422 }));
    const result = await sendEmail({ to: { email: "a@example.com" }, subject: "x", html: "x" });
    expect(result).toEqual({ success: false, error: "Invalid from" });
  });

  test("handles non-JSON error bodies and network failures", async () => {
    process.env.RESEND_API_KEY = "re_test";
    mockFetch(() => new Response("bad gateway", { status: 502 }));
    expect(await sendEmail({ to: { email: "a@example.com" }, subject: "x", html: "x" })).toEqual({
      success: false,
      error: "Resend API error (HTTP 502)",
    });

    globalThis.fetch = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    expect(await sendEmail({ to: { email: "a@example.com" }, subject: "x", html: "x" })).toEqual({
      success: false,
      error: "Failed to send email",
    });
  });

  test("sendAdminNotification sends CLI instructions to ADMIN_EMAIL", async () => {
    process.env.RESEND_API_KEY = "re_test";
    process.env.ADMIN_EMAIL = "ops@example.com";
    const calls = mockFetch(() => new Response(JSON.stringify({ id: "email_2" })));
    const result = await sendAdminNotification({ type: "claim", entityId: "c-1", summary: "New claim" });
    expect(result.success).toBe(true);
    const body = JSON.parse(String(calls[0].init.body));
    expect(body.to).toEqual(["ops@example.com"]);
    expect(body.html).toContain("bun run claim:list");
    expect(body.html).toContain("bun run claim:approve c-1");
    expect(body.html).not.toContain("/admin/");
  });
});
