import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { db } from "./db";
import { getAppUrl, readEnv } from "./env";
import { sendPasswordResetEmail } from "./integrations/resend";

const googleClientId = readEnv("GOOGLE_CLIENT_ID");
const googleClientSecret = readEnv("GOOGLE_CLIENT_SECRET");

export const auth = betterAuth({
  baseURL: readEnv("BETTER_AUTH_URL") ?? getAppUrl(),
  trustedOrigins: [getAppUrl()],
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    sendResetPassword: async ({ user, url }) => {
      const result = await sendPasswordResetEmail(user.email, url);
      if (!result.success) {
        console.error("Failed to send password reset email:", result.error);
      }
    },
  },
  // Only offer Google when both keys exist; an empty client id breaks the flow.
  socialProviders:
    googleClientId && googleClientSecret
      ? { google: { clientId: googleClientId, clientSecret: googleClientSecret } }
      : {},
  rateLimit: { enabled: true, window: 60, max: 30 },
  plugins: [admin()],
});

export const isGoogleSignInEnabled = Boolean(googleClientId && googleClientSecret);

type Session = typeof auth.$Infer.Session;
export type SessionUser = Session["user"];
export type SessionInfo = Session["session"];

/** Cookie names better-auth uses for the session (plain and __Secure- prefixed). */
export const SESSION_COOKIE_PATTERN = /(?:^|;\s*)(?:__Secure-)?better-auth\.session_token=/;

export function hasSessionCookie(cookieHeader: string | null): boolean {
  return Boolean(cookieHeader && SESSION_COOKIE_PATTERN.test(cookieHeader));
}
