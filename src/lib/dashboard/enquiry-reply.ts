/**
 * Sends a lawyer's enquiry reply to the enquirer via the Resend REST API.
 *
 * Every interpolated value is HTML-escaped with `escapeHtml()`; reply newlines are
 * converted to `<br>` only AFTER escaping so user text can never inject markup.
 */

import { absoluteUrl, readEnv } from "@/lib/env";
import { escapeHtml } from "@/lib/http";

export const RESEND_API_URL = "https://api.resend.com/emails";

export interface EnquiryReplyEmailInput {
  toEmail: string;
  toName: string;
  lawyerName: string;
  lawyerEmail?: string | null;
  lawyerSlug: string;
  caseType?: string | null;
  replyText: string;
}

export interface EnquiryReplyEmailOptions {
  fetchImpl?: typeof fetch;
}

export type EnquiryReplyEmailResult = { success: true; id?: string } | { success: false; error: string };

/** Single-line plain text (email subjects/headers must not contain CR/LF). */
function oneLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function escapeMultiline(value: string): string {
  return escapeHtml(value).replace(/\r\n|\r|\n/g, "<br>");
}

export interface BuiltEnquiryReplyEmail {
  subject: string;
  html: string;
  text: string;
  profileUrl: string;
}

export function buildEnquiryReplyEmail(input: EnquiryReplyEmailInput): BuiltEnquiryReplyEmail {
  const profileUrl = absoluteUrl(`/lawyers/${encodeURIComponent(input.lawyerSlug)}`);
  const lawyerName = oneLine(input.lawyerName);
  const toName = oneLine(input.toName);
  const caseType = input.caseType?.trim() ? oneLine(input.caseType) : null;
  const replyText = input.replyText.trim();

  const subject = caseType
    ? `${lawyerName} replied to your ${caseType} enquiry on LawKita`
    : `${lawyerName} replied to your enquiry on LawKita`;

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:600px;margin:0 auto;padding:24px;">
      <div style="background:#2563eb;color:#ffffff;padding:20px 24px;border-radius:10px 10px 0 0;">
        <p style="margin:0;font-size:20px;font-weight:700;">LawKita</p>
      </div>
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-top:0;padding:24px;border-radius:0 0 10px 10px;">
        <p style="margin:0 0 16px;">Hi ${escapeHtml(toName)},</p>
        <p style="margin:0 0 16px;"><strong>${escapeHtml(lawyerName)}</strong> replied to your ${
          caseType ? `<strong>${escapeHtml(caseType)}</strong> ` : ""
        }enquiry:</p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:16px;border-radius:8px;margin:0 0 20px;line-height:1.6;">${escapeMultiline(
          replyText
        )}</div>
        <p style="margin:0 0 20px;">You can reply to this email to continue the conversation directly with the lawyer.</p>
        <p style="margin:0 0 24px;"><a href="${escapeHtml(profileUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;padding:10px 20px;text-decoration:none;border-radius:6px;font-weight:600;">View ${escapeHtml(
          lawyerName
        )}'s profile</a></p>
        <p style="margin:0;font-size:12px;color:#64748b;">This message was sent via LawKita, the Malaysian lawyer directory. LawKita does not provide legal advice.</p>
      </div>
    </div>
  </body>
</html>`;

  const text = [
    `Hi ${toName},`,
    "",
    `${lawyerName} replied to your ${caseType ? `${caseType} ` : ""}enquiry:`,
    "",
    replyText,
    "",
    "You can reply to this email to continue the conversation directly with the lawyer.",
    "",
    `View profile: ${profileUrl}`,
    "",
    "Sent via LawKita, the Malaysian lawyer directory. LawKita does not provide legal advice.",
  ].join("\n");

  return { subject, html, text, profileUrl };
}

export async function sendEnquiryReplyEmail(
  input: EnquiryReplyEmailInput,
  options: EnquiryReplyEmailOptions = {}
): Promise<EnquiryReplyEmailResult> {
  const apiKey = readEnv("RESEND_API_KEY");
  if (!apiKey) {
    return { success: false, error: "Email service not configured" };
  }

  const fromEmail = readEnv("RESEND_FROM_EMAIL") ?? "noreply@lawkita.com";
  const replyTo = input.lawyerEmail?.trim() || undefined;
  const { subject, html, text } = buildEnquiryReplyEmail(input);
  const fetchImpl = options.fetchImpl ?? fetch;

  const payload: Record<string, unknown> = {
    from: `LawKita <${fromEmail}>`,
    to: [input.toEmail.trim()],
    subject,
    html,
    text,
  };
  if (replyTo) payload.reply_to = replyTo;

  try {
    const response = await fetchImpl(RESEND_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      const message =
        data && typeof data === "object" && typeof (data as { message?: unknown }).message === "string"
          ? (data as { message: string }).message
          : `Email service responded with HTTP ${response.status}`;
      return { success: false, error: message };
    }

    const id =
      data && typeof data === "object" && typeof (data as { id?: unknown }).id === "string"
        ? (data as { id: string }).id
        : undefined;
    return id ? { success: true, id } : { success: true };
  } catch (error) {
    console.error("Failed to send enquiry reply email:", error);
    return { success: false, error: "Failed to send email" };
  }
}
