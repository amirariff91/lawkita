import { getAppUrl } from "@/lib/env";
import { escapeHtml } from "@/lib/http";

/**
 * Resend email integration for LawKita.
 *
 * Every template is built by a pure `build*Email()` function so it can be
 * unit tested; `send*()` wrappers keep their original signatures. All
 * interpolated values are HTML-escaped, multi-line text is escaped BEFORE
 * newlines become <br>, and URLs are restricted to http(s).
 */

interface EmailRecipient {
  email: string;
  name?: string;
}

export interface SendEmailOptions {
  to: EmailRecipient | EmailRecipient[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}

export interface EmailResult {
  success: boolean;
  id?: string;
  error?: string;
}

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

interface ResendResponse {
  id: string;
}

const RESEND_API_URL = "https://api.resend.com/emails";

/** Returned (not thrown) when RESEND_API_KEY is unset, so callers can tell "not configured" from "failed". */
export const EMAIL_NOT_CONFIGURED_ERROR = "Email service not configured";

// ============================================================================
// Escaping & sanitising helpers
// ============================================================================

/** Escape first, then turn newlines into <br> (never the other way round). */
export function escapeHtmlMultiline(value: unknown): string {
  return escapeHtml(value).replace(/\r?\n/g, "<br>");
}

/** Only absolute http(s) URLs survive; anything else (javascript:, data:, relative junk) becomes `fallback`. */
export function safeEmailUrl(raw: string, fallback = getAppUrl()): string {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : fallback;
  } catch {
    return fallback;
  }
}

/** Strip characters that could break or inject into a single-line header (Subject, display name). */
function headerSafe(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function displayName(name: string): string {
  return headerSafe(name).replace(/[<>",;\\]/g, "").slice(0, 100);
}

// ============================================================================
// Transport
// ============================================================================

export async function sendEmail(options: SendEmailOptions): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL || "noreply@lawkita.com";

  if (!apiKey) {
    console.warn("RESEND_API_KEY not configured, skipping email");
    return { success: false, error: EMAIL_NOT_CONFIGURED_ERROR };
  }

  const recipients = Array.isArray(options.to) ? options.to : [options.to];
  const toEmails = recipients.map((r) => {
    const name = r.name ? displayName(r.name) : "";
    return name ? `${name} <${r.email}>` : r.email;
  });

  try {
    const response = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: `LawKita <${fromEmail}>`,
        to: toEmails,
        subject: headerSafe(options.subject),
        html: options.html,
        text: options.text,
        reply_to: options.replyTo,
      }),
    });

    if (!response.ok) {
      let message = `Resend API error (HTTP ${response.status})`;
      try {
        const error = (await response.json()) as { message?: unknown };
        if (typeof error.message === "string" && error.message) message = error.message;
      } catch {
        // Non-JSON error body; keep the status-based message.
      }
      console.error("Resend API error:", message);
      return { success: false, error: message };
    }

    const data = (await response.json()) as ResendResponse;
    return { success: true, id: data.id };
  } catch (error) {
    console.error("Failed to send email:", error);
    return { success: false, error: "Failed to send email" };
  }
}

// ============================================================================
// Layout
// ============================================================================

const baseStyles = `
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1a1a1a; }
  .container { max-width: 600px; margin: 0 auto; padding: 20px; }
  .header { background: #0f172a; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
  .header h1 { margin: 0; font-size: 24px; }
  .content { background: #ffffff; padding: 30px; border: 1px solid #e2e8f0; border-top: none; }
  .footer { background: #f8fafc; padding: 20px; text-align: center; font-size: 14px; color: #64748b; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px; }
  .button { display: inline-block; background: #0f172a; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 16px 0; }
  .info-box { background: #f1f5f9; padding: 16px; border-radius: 6px; margin: 16px 0; }
  .label { font-weight: 600; color: #475569; }
  code { background: #e2e8f0; padding: 2px 6px; border-radius: 4px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; }
  .urgency-urgent { color: #dc2626; font-weight: 600; }
  .urgency-high { color: #ea580c; font-weight: 600; }
  .urgency-medium { color: #ca8a04; }
  .urgency-low { color: #16a34a; }
`;

function wrapTemplate(content: string): string {
  const appUrl = escapeHtml(safeEmailUrl(getAppUrl(), "https://lawkita.com"));
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>${baseStyles}</style>
    </head>
    <body>
      <div class="container">
        ${content}
        <div class="footer">
          <p>LawKita - Malaysia's Trusted Lawyer Directory</p>
          <p><a href="${appUrl}">lawkita.com</a></p>
        </div>
      </div>
    </body>
    </html>
  `;
}

function appLink(path: string): string {
  return escapeHtml(safeEmailUrl(`${getAppUrl()}${path}`, "https://lawkita.com"));
}

// ============================================================================
// Password Reset
// ============================================================================

export function buildPasswordResetEmail(resetUrl: string): EmailContent {
  const url = safeEmailUrl(resetUrl, `${getAppUrl()}/auth/forgot-password`);
  const href = escapeHtml(url);

  const html = wrapTemplate(`
    <div class="header">
      <h1>Reset Your Password</h1>
    </div>
    <div class="content">
      <p>Hi,</p>
      <p>You requested to reset your password for your LawKita account.</p>

      <p>Click the button below to set a new password:</p>

      <a href="${href}" class="button">Reset Password</a>

      <div class="info-box">
        <p>This link will expire in 1 hour for security reasons.</p>
        <p>If you didn't request this password reset, you can safely ignore this email. Your password will remain unchanged.</p>
      </div>

      <p style="color: #64748b; font-size: 14px;">
        If the button doesn't work, copy and paste this URL into your browser:<br>
        <a href="${href}" style="word-break: break-all;">${href}</a>
      </p>
    </div>
  `);

  return {
    subject: "Reset Your Password - LawKita",
    html,
    text: `Reset your LawKita password by visiting this link: ${url}\n\nThis link expires in 1 hour. If you didn't request this, you can ignore this email.`,
  };
}

export async function sendPasswordResetEmail(email: string, resetUrl: string): Promise<EmailResult> {
  const content = buildPasswordResetEmail(resetUrl);
  return sendEmail({ to: { email }, ...content });
}

// ============================================================================
// Claim Verification Code
// ============================================================================

interface ClaimVerificationEmailData {
  lawyerName: string;
  verificationCode: string;
  claimId: string;
}

export function buildClaimVerificationEmail(data: ClaimVerificationEmailData): EmailContent {
  const html = wrapTemplate(`
    <div class="header">
      <h1>Profile Verification Code</h1>
    </div>
    <div class="content">
      <p>We received a claim request for the profile of <strong>${escapeHtml(data.lawyerName)}</strong> on LawKita.</p>
      <p>Enter this verification code to confirm ownership:</p>
      <div class="info-box">
        <p style="font-size: 24px; font-weight: 700; letter-spacing: 4px; text-align: center;">${escapeHtml(data.verificationCode)}</p>
        <p>This code expires in 30 minutes.</p>
      </div>
      <p style="color: #64748b; font-size: 14px;">
        Claim ID: ${escapeHtml(data.claimId)}. If you did not request this verification, you can safely ignore this email.
      </p>
    </div>
  `);

  return {
    subject: `Profile Verification Code - ${data.lawyerName}`,
    html,
    text: `Your LawKita verification code for ${data.lawyerName} is ${data.verificationCode}. This code expires in 30 minutes. Claim ID: ${data.claimId}.`,
  };
}

export async function sendClaimVerificationEmail(email: string, data: ClaimVerificationEmailData): Promise<EmailResult> {
  return sendEmail({ to: { email }, ...buildClaimVerificationEmail(data) });
}

// ============================================================================
// Enquiry Notifications
// ============================================================================

interface EnquiryNotificationData {
  lawyerName: string;
  senderName: string;
  senderEmail: string;
  senderPhone?: string | null;
  caseType: string;
  urgency: "low" | "medium" | "high" | "urgent";
  description: string;
  enquiryId: string;
  /** Optional human-readable labels (added after the original signature; backwards compatible). */
  budgetRange?: string | null;
  timeline?: string | null;
}

const URGENCY_LABELS: Record<EnquiryNotificationData["urgency"], string> = {
  urgent: "Urgent",
  high: "High Priority",
  medium: "Medium Priority",
  low: "Low Priority",
};

export function buildEnquiryNotificationEmail(data: EnquiryNotificationData): EmailContent {
  const urgency = URGENCY_LABELS[data.urgency] ? data.urgency : "medium";

  const html = wrapTemplate(`
    <div class="header">
      <h1>New Client Enquiry</h1>
    </div>
    <div class="content">
      <p>Hi ${escapeHtml(data.lawyerName)},</p>
      <p>You have received a new enquiry through LawKita:</p>

      <div class="info-box">
        <p><span class="label">From:</span> ${escapeHtml(data.senderName)}</p>
        <p><span class="label">Email:</span> ${escapeHtml(data.senderEmail)}</p>
        ${data.senderPhone ? `<p><span class="label">Phone:</span> ${escapeHtml(data.senderPhone)}</p>` : ""}
        <p><span class="label">Case Type:</span> ${escapeHtml(data.caseType)}</p>
        <p><span class="label">Urgency:</span> <span class="urgency-${urgency}">${escapeHtml(URGENCY_LABELS[urgency])}</span></p>
        ${data.budgetRange ? `<p><span class="label">Budget:</span> ${escapeHtml(data.budgetRange)}</p>` : ""}
        ${data.timeline ? `<p><span class="label">Timeline:</span> ${escapeHtml(data.timeline)}</p>` : ""}
        <p><span class="label">Reference:</span> ${escapeHtml(data.enquiryId)}</p>
      </div>

      <p><strong>Message:</strong></p>
      <div class="info-box">
        ${escapeHtmlMultiline(data.description)}
      </div>

      <a href="${appLink("/dashboard/enquiries")}" class="button">View in Dashboard</a>

      <p style="color: #64748b; font-size: 14px;">
        Reply to this email to respond to the sender directly. Responding quickly improves your profile visibility. Aim to respond within 24 hours.
      </p>
    </div>
  `);

  const text = [
    `Hi ${data.lawyerName},`,
    "",
    "You have received a new enquiry through LawKita.",
    `From: ${data.senderName} <${data.senderEmail}>`,
    data.senderPhone ? `Phone: ${data.senderPhone}` : null,
    `Case type: ${data.caseType}`,
    `Urgency: ${URGENCY_LABELS[urgency]}`,
    data.budgetRange ? `Budget: ${data.budgetRange}` : null,
    data.timeline ? `Timeline: ${data.timeline}` : null,
    "",
    data.description,
    "",
    `View in dashboard: ${getAppUrl()}/dashboard/enquiries`,
  ]
    .filter((line) => line !== null)
    .join("\n");

  return {
    subject: `New Enquiry: ${data.caseType} from ${data.senderName}`,
    html,
    text,
  };
}

export async function sendEnquiryNotification(lawyerEmail: string, data: EnquiryNotificationData): Promise<EmailResult> {
  return sendEmail({
    to: { email: lawyerEmail, name: data.lawyerName },
    ...buildEnquiryNotificationEmail(data),
    replyTo: data.senderEmail,
  });
}

// ============================================================================
// Claim Notifications
// ============================================================================

interface ClaimSubmittedData {
  lawyerName: string;
  userEmail: string;
  userName: string;
  claimId: string;
  /** What the claimant chose on /claim/[lawyerId] ("bar_lookup" | "email"); informational only. */
  verificationMethod: string;
  /**
   * Whether a self-service code was actually delivered to the on-record email.
   * The method choice does NOT decide this: the server sends a code whenever the
   * Bar number matches and a unique email is on record. Omit when unknown.
   */
  selfServiceCodeSent?: boolean;
  /** Lets the email link back to /claim/[lawyerId] to enter the code. */
  lawyerId?: string;
}

const VERIFICATION_METHOD_LABELS: Record<string, string> = {
  bar_lookup: "Malaysian Bar Directory",
  email: "Firm email",
  document: "Team review",
  manual: "Team review",
};

/** Manual-review turnaround, kept in sync with /claim/[lawyerId]. */
export const CLAIM_REVIEW_TURNAROUND = "1–2 business days";

export function buildClaimSubmittedEmail(data: ClaimSubmittedData): EmailContent {
  const method = VERIFICATION_METHOD_LABELS[data.verificationMethod] ?? data.verificationMethod;
  const codeSent = data.selfServiceCodeSent;
  const claimUrl = data.lawyerId
    ? safeEmailUrl(`${getAppUrl()}/claim/${encodeURIComponent(data.lawyerId)}`, "https://lawkita.com")
    : null;
  const claimHref = claimUrl ? escapeHtml(claimUrl) : null;
  const status =
    codeSent === true ? "Awaiting your verification code" : codeSent === false ? "Under manual review" : "Submitted";

  const nextStepsHtml =
    codeSent === true
      ? `
      <p><strong>What happens next:</strong></p>
      <ol>
        <li>We emailed a 6-character verification code to the email address on record for this profile.</li>
        <li>Enter it on the claim page within 30 minutes to finish your claim straight away.</li>
        <li>Once verified, you can manage your profile from your dashboard.</li>
      </ol>
      ${claimHref ? `<a href="${claimHref}" class="button">Enter Verification Code</a>` : ""}`
      : codeSent === false
        ? `
      <p><strong>What happens next:</strong></p>
      <ol>
        <li>Our team checks your Bar membership number against public Malaysian Bar records, usually within ${CLAIM_REVIEW_TURNAROUND}.</li>
        <li>We may contact you to confirm your identity.</li>
        <li>We'll email you as soon as your claim is approved or declined.</li>
      </ol>`
        : `
      <p>We confirm profile ownership in one of two ways: email verification (a one-time code sent only to the email address already on the profile's record) or team review.</p>
      <p><strong>What happens next:</strong></p>
      <ol>
        <li>If we emailed a code to the address on record, enter it on the claim page to finish your claim straight away.</li>
        <li>Otherwise, our team reviews your claim within ${CLAIM_REVIEW_TURNAROUND}.</li>
        <li>We'll notify you by email as soon as your claim is approved, and you'll then have full access to your profile.</li>
      </ol>`;

  const nextStepsText =
    codeSent === true
      ? `We emailed a 6-character verification code to the email address on record for this profile. Enter it on the claim page within 30 minutes to finish your claim.${claimUrl ? `\n${claimUrl}` : ""}`
      : codeSent === false
        ? `Our team checks your Bar membership number against public Malaysian Bar records, usually within ${CLAIM_REVIEW_TURNAROUND}, and will email you once the claim is approved or declined.`
        : `We confirm ownership by email verification (a code sent only to the email on the profile's record) or team review. Our team reviews manual claims within ${CLAIM_REVIEW_TURNAROUND} and will notify you by email.`;

  const html = wrapTemplate(`
    <div class="header">
      <h1>Profile Claim Submitted</h1>
    </div>
    <div class="content">
      <p>Hi ${escapeHtml(data.userName)},</p>
      <p>Your claim for the profile of <strong>${escapeHtml(data.lawyerName)}</strong> has been submitted successfully.</p>

      <div class="info-box">
        <p><span class="label">Claim ID:</span> ${escapeHtml(data.claimId)}</p>
        <p><span class="label">Verification Method:</span> ${escapeHtml(method)}</p>
        <p><span class="label">Status:</span> ${escapeHtml(status)}</p>
      </div>
      ${nextStepsHtml}

      <p style="color: #64748b; font-size: 14px;">
        If you did not submit this claim, please contact us immediately at support@lawkita.com
      </p>
    </div>
  `);

  return {
    subject: `Claim Submitted for ${data.lawyerName} - LawKita`,
    html,
    text: `Hi ${data.userName},\n\nYour claim for the profile of ${data.lawyerName} has been submitted (Claim ID: ${data.claimId}, method: ${method}, status: ${status}).\n\n${nextStepsText}\n\nIf you did not submit this claim, contact support@lawkita.com immediately.`,
  };
}

export async function sendClaimSubmittedNotification(data: ClaimSubmittedData): Promise<EmailResult> {
  return sendEmail({ to: { email: data.userEmail, name: data.userName }, ...buildClaimSubmittedEmail(data) });
}

interface ClaimStatusUpdateData {
  lawyerName: string;
  userEmail: string;
  userName: string;
  status: "verified" | "rejected";
  reason?: string;
}

export function buildClaimStatusEmail(data: ClaimStatusUpdateData): EmailContent {
  const isVerified = data.status === "verified";

  const html = wrapTemplate(`
    <div class="header" style="background: ${isVerified ? "#16a34a" : "#dc2626"};">
      <h1>Profile Claim ${isVerified ? "Approved" : "Rejected"}</h1>
    </div>
    <div class="content">
      <p>Hi ${escapeHtml(data.userName)},</p>

      ${
        isVerified
          ? `
        <p>Great news! Your claim for the profile of <strong>${escapeHtml(data.lawyerName)}</strong> has been verified.</p>
        <p>You now have full access to manage your profile on LawKita.</p>

        <a href="${appLink("/dashboard")}" class="button">Go to Dashboard</a>

        <p><strong>What you can do now:</strong></p>
        <ul>
          <li>Update your bio and contact information</li>
          <li>Add your education and qualifications</li>
          <li>Respond to client enquiries</li>
        </ul>
      `
          : `
        <p>Unfortunately, we were unable to verify your claim for the profile of <strong>${escapeHtml(data.lawyerName)}</strong>.</p>

        ${
          data.reason
            ? `
          <div class="info-box">
            <p><span class="label">Reason:</span> ${escapeHtmlMultiline(data.reason)}</p>
          </div>
        `
            : ""
        }

        <p>If you believe this is an error, you can:</p>
        <ul>
          <li>Submit a new claim with additional details</li>
          <li>Contact us at support@lawkita.com for assistance</li>
        </ul>
      `
      }
    </div>
  `);

  const text = isVerified
    ? `Hi ${data.userName},\n\nYour claim for ${data.lawyerName} has been verified. Manage your profile at ${getAppUrl()}/dashboard`
    : `Hi ${data.userName},\n\nWe were unable to verify your claim for ${data.lawyerName}.${data.reason ? `\nReason: ${data.reason}` : ""}\n\nContact support@lawkita.com if you believe this is an error.`;

  return {
    subject: `Profile Claim ${isVerified ? "Approved" : "Rejected"} - ${data.lawyerName}`,
    html,
    text,
  };
}

export async function sendClaimStatusNotification(data: ClaimStatusUpdateData): Promise<EmailResult> {
  return sendEmail({ to: { email: data.userEmail, name: data.userName }, ...buildClaimStatusEmail(data) });
}

// ============================================================================
// Contact Form Notifications
// ============================================================================

interface ContactFormData {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export function buildContactFormNotificationEmail(data: ContactFormData): EmailContent {
  const html = wrapTemplate(`
    <div class="header">
      <h1>New Contact Form Submission</h1>
    </div>
    <div class="content">
      <div class="info-box">
        <p><span class="label">Name:</span> ${escapeHtml(data.name)}</p>
        <p><span class="label">Email:</span> ${escapeHtml(data.email)}</p>
        <p><span class="label">Subject:</span> ${escapeHtml(data.subject)}</p>
      </div>

      <p><strong>Message:</strong></p>
      <div class="info-box">
        ${escapeHtmlMultiline(data.message)}
      </div>

      <p style="color: #64748b; font-size: 14px;">
        Reply directly to this email to respond to the sender.
      </p>
    </div>
  `);

  return {
    subject: `Contact Form: ${data.subject}`,
    html,
    text: `New contact form submission\n\nName: ${data.name}\nEmail: ${data.email}\nSubject: ${data.subject}\n\n${data.message}`,
  };
}

export async function sendContactFormNotification(data: ContactFormData): Promise<EmailResult> {
  const adminEmail = process.env.ADMIN_EMAIL || "support@lawkita.com";
  return sendEmail({ to: { email: adminEmail }, ...buildContactFormNotificationEmail(data), replyTo: data.email });
}

export function buildContactFormConfirmationEmail(data: ContactFormData): EmailContent {
  const html = wrapTemplate(`
    <div class="header">
      <h1>We've Received Your Message</h1>
    </div>
    <div class="content">
      <p>Hi ${escapeHtml(data.name)},</p>
      <p>Thank you for contacting LawKita. We've received your message and will get back to you as soon as possible.</p>

      <div class="info-box">
        <p><span class="label">Subject:</span> ${escapeHtml(data.subject)}</p>
        <p><span class="label">Your message:</span></p>
        <p>${escapeHtmlMultiline(data.message)}</p>
      </div>

      <p>Our team typically responds within 1–2 Malaysian business days.</p>

      <p style="color: #64748b; font-size: 14px;">
        This is an automated confirmation. LawKita is a directory and cannot provide legal advice.
      </p>
    </div>
  `);

  return {
    subject: "We've Received Your Message - LawKita",
    html,
    text: `Hi ${data.name},\n\nThank you for contacting LawKita. We've received your message (subject: ${data.subject}) and typically respond within 1–2 Malaysian business days.\n\nLawKita is a directory and cannot provide legal advice.`,
  };
}

export async function sendContactFormConfirmation(data: ContactFormData): Promise<EmailResult> {
  return sendEmail({ to: { email: data.email, name: data.name }, ...buildContactFormConfirmationEmail(data) });
}

// ============================================================================
// Admin Notifications (no admin web UI: moderation runs through the CLI)
// ============================================================================

interface AdminNotificationData {
  type: "claim" | "review" | "report";
  entityId: string;
  summary: string;
}

const ADMIN_TYPE_LABELS: Record<AdminNotificationData["type"], string> = {
  claim: "New Claim to Review",
  review: "Review Needs Moderation",
  report: "Content Report",
};

export function buildAdminNotificationEmail(data: AdminNotificationData): EmailContent {
  const label = ADMIN_TYPE_LABELS[data.type] ?? "Admin Notification";
  const id = escapeHtml(data.entityId);

  // Mirrors scripts/claims-cli.ts: writes need --confirm-db <host:port>/<dbname>
  // (or --dry-run first), and reject needs --reason.
  const instructionsHtml =
    data.type === "claim"
      ? `
      <p><strong>Review from the server CLI</strong> (with <code>DATABASE_URL</code> exported):</p>
      <div class="info-box">
        <p><code>bun run claim:list</code> — list pending claims</p>
        <p><code>bun run claim:approve ${id} --dry-run</code> — check this claim and print the connected database</p>
        <p><code>bun run claim:approve ${id} --confirm-db &lt;host:port&gt;/&lt;dbname&gt;</code> — approve this claim</p>
        <p><code>bun run claim:reject ${id} --reason "..." --confirm-db &lt;host:port&gt;/&lt;dbname&gt;</code> — reject this claim</p>
      </div>`
      : `
      <p><strong>Review from the server CLI:</strong></p>
      <div class="info-box">
        <p>There is no admin web UI. Inspect ${escapeHtml(data.type)} <code>${id}</code> with <code>bun run db:studio</code>.</p>
        <p>Pending claims: <code>bun run claim:list</code></p>
      </div>`;

  const instructionsText =
    data.type === "claim"
      ? [
          "Review from the server CLI (with DATABASE_URL exported):",
          "bun run claim:list",
          `bun run claim:approve ${data.entityId} --dry-run`,
          `bun run claim:approve ${data.entityId} --confirm-db <host:port>/<dbname>`,
          `bun run claim:reject ${data.entityId} --reason "..." --confirm-db <host:port>/<dbname>`,
        ].join("\n")
      : `Inspect ${data.type} ${data.entityId} with: bun run db:studio\nPending claims: bun run claim:list`;

  const html = wrapTemplate(`
    <div class="header">
      <h1>${escapeHtml(label)}</h1>
    </div>
    <div class="content">
      <div class="info-box">
        <p><span class="label">Type:</span> ${escapeHtml(data.type)}</p>
        <p><span class="label">ID:</span> ${id}</p>
        <p>${escapeHtmlMultiline(data.summary)}</p>
      </div>
      ${instructionsHtml}
    </div>
  `);

  return {
    subject: `[Admin] ${label} - LawKita`,
    html,
    text: `${label}\n\nType: ${data.type}\nID: ${data.entityId}\n${data.summary}\n\n${instructionsText}`,
  };
}

export async function sendAdminNotification(data: AdminNotificationData): Promise<EmailResult> {
  const adminEmail = process.env.ADMIN_EMAIL || "admin@lawkita.com";
  return sendEmail({ to: { email: adminEmail }, ...buildAdminNotificationEmail(data) });
}
