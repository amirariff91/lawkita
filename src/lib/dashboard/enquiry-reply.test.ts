import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { RESEND_API_URL, buildEnquiryReplyEmail, sendEnquiryReplyEmail, type EnquiryReplyEmailInput } from "./enquiry-reply";

const ENV_KEYS = ["RESEND_API_KEY", "RESEND_FROM_EMAIL", "APP_URL", "NEXT_PUBLIC_APP_URL"] as const;
let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
  for (const k of ENV_KEYS) delete process.env[k];
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

const BASE: EnquiryReplyEmailInput = {
  toEmail: "client@example.com",
  toName: "Siti Aminah",
  lawyerName: "Tan Wei Ming",
  lawyerEmail: "wei.ming@firm.com.my",
  lawyerSlug: "tan-wei-ming",
  caseType: "Family Law",
  replyText: "Thank you for reaching out.\nLet's schedule a call.",
};

interface Captured {
  url: string;
  init: RequestInit;
  body: Record<string, unknown>;
}

function mockFetch(response: Response | (() => never), captured: Captured[] = []) {
  const impl = (async (url: string | URL | Request, init?: RequestInit) => {
    captured.push({ url: String(url), init: init ?? {}, body: JSON.parse(String(init?.body ?? "{}")) });
    if (typeof response === "function") return response();
    return response;
  }) as typeof fetch;
  return { impl, captured };
}

function okResponse(body: unknown = { id: "email_123" }) {
  return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
}

describe("sendEnquiryReplyEmail", () => {
  test("returns not configured without calling fetch when RESEND_API_KEY is unset", async () => {
    let called = false;
    const fetchImpl = (async () => {
      called = true;
      return okResponse();
    }) as unknown as typeof fetch;
    const result = await sendEnquiryReplyEmail(BASE, { fetchImpl });
    expect(result).toEqual({ success: false, error: "Email service not configured" });
    expect(called).toBe(false);
  });

  test("whitespace-only RESEND_API_KEY counts as unset", async () => {
    process.env.RESEND_API_KEY = "   ";
    const { impl, captured } = mockFetch(okResponse());
    expect(await sendEnquiryReplyEmail(BASE, { fetchImpl: impl })).toEqual({
      success: false,
      error: "Email service not configured",
    });
    expect(captured).toHaveLength(0);
  });

  test("posts to Resend with auth, default from, reply_to and lawkita.com profile URL", async () => {
    process.env.RESEND_API_KEY = "re_test";
    const { impl, captured } = mockFetch(okResponse());
    const result = await sendEnquiryReplyEmail(BASE, { fetchImpl: impl });
    expect(result).toEqual({ success: true, id: "email_123" });
    expect(captured).toHaveLength(1);
    const [call] = captured;
    expect(call.url).toBe(RESEND_API_URL);
    expect(call.init.method).toBe("POST");
    expect((call.init.headers as Record<string, string>).Authorization).toBe("Bearer re_test");
    expect(call.body.from).toBe("LawKita <noreply@lawkita.com>");
    expect(call.body.to).toEqual(["client@example.com"]);
    expect(call.body.reply_to).toBe("wei.ming@firm.com.my");
    expect(String(call.body.html)).toContain("https://lawkita.com/lawyers/tan-wei-ming");
    expect(String(call.body.text)).toContain("https://lawkita.com/lawyers/tan-wei-ming");
  });

  test("uses RESEND_FROM_EMAIL when configured", async () => {
    process.env.RESEND_API_KEY = "re_test";
    process.env.RESEND_FROM_EMAIL = "hello@lawkita.com";
    const { impl, captured } = mockFetch(okResponse());
    await sendEnquiryReplyEmail(BASE, { fetchImpl: impl });
    expect(captured[0].body.from).toBe("LawKita <hello@lawkita.com>");
  });

  test("omits reply_to when lawyerEmail is null, empty, or whitespace", async () => {
    process.env.RESEND_API_KEY = "re_test";
    for (const lawyerEmail of [null, undefined, "", "   "]) {
      const { impl, captured } = mockFetch(okResponse());
      await sendEnquiryReplyEmail({ ...BASE, lawyerEmail }, { fetchImpl: impl });
      expect("reply_to" in captured[0].body).toBe(false);
    }
  });

  test("HTML-escapes every interpolated value and converts newlines to <br> after escaping", async () => {
    process.env.RESEND_API_KEY = "re_test";
    const { impl, captured } = mockFetch(okResponse());
    await sendEnquiryReplyEmail(
      {
        ...BASE,
        toName: `<script>alert(1)</script>`,
        lawyerName: `<img src=x onerror="alert('x')">`,
        caseType: `"><svg onload=alert(1)>`,
        replyText: `Line 1 <b>bold</b>\n<img src=x onerror=alert(1)>\r\nIt's "quoted" & done`,
        lawyerSlug: `evil"><script>`,
      },
      { fetchImpl: impl }
    );
    const html = String(captured[0].body.html);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<svg onload");
    expect(html).not.toContain("<b>bold</b>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;");
    expect(html).toContain("&quot;&gt;&lt;svg onload=alert(1)&gt;");
    expect(html).toContain(
      "Line 1 &lt;b&gt;bold&lt;/b&gt;<br>&lt;img src=x onerror=alert(1)&gt;<br>It&#39;s &quot;quoted&quot; &amp; done"
    );
    expect(html).toContain("https://lawkita.com/lawyers/evil%22%3E%3Cscript%3E");
    // subject has no CR/LF
    expect(String(captured[0].body.subject)).not.toMatch(/[\r\n]/);
  });

  test("plain-text body keeps raw newlines", () => {
    const { text } = buildEnquiryReplyEmail(BASE);
    expect(text).toContain("Thank you for reaching out.\nLet's schedule a call.");
    expect(text).not.toContain("<br>");
  });

  test("non-2xx responses return { success: false, error }", async () => {
    process.env.RESEND_API_KEY = "re_test";
    const { impl } = mockFetch(
      new Response(JSON.stringify({ statusCode: 422, message: "Invalid `to` field" }), { status: 422 })
    );
    expect(await sendEnquiryReplyEmail(BASE, { fetchImpl: impl })).toEqual({
      success: false,
      error: "Invalid `to` field",
    });

    const { impl: impl2 } = mockFetch(new Response("Bad gateway", { status: 502 }));
    expect(await sendEnquiryReplyEmail(BASE, { fetchImpl: impl2 })).toEqual({
      success: false,
      error: "Email service responded with HTTP 502",
    });
  });

  test("network exceptions return { success: false } without throwing", async () => {
    process.env.RESEND_API_KEY = "re_test";
    const originalError = console.error;
    console.error = () => {};
    try {
      const { impl } = mockFetch(() => {
        throw new TypeError("network down");
      });
      expect(await sendEnquiryReplyEmail(BASE, { fetchImpl: impl })).toEqual({
        success: false,
        error: "Failed to send email",
      });
    } finally {
      console.error = originalError;
    }
  });

  test("success without id in body", async () => {
    process.env.RESEND_API_KEY = "re_test";
    const { impl } = mockFetch(okResponse({}));
    expect(await sendEnquiryReplyEmail(BASE, { fetchImpl: impl })).toEqual({ success: true });
  });
});
