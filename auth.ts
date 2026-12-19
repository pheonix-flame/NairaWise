import NextAuth from "next-auth";
import Nodemailer from "next-auth/providers/nodemailer";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { getDb, schema } from "@/lib/db";
import { sendEmail } from "@/lib/mail";
import { getSettings } from "@/lib/settings";
import { recordSignInRequest } from "@/lib/rate-limit";
import { newCode } from "@/lib/otp";
import { CODE_MINUTES } from "@/lib/otp-rules";
import { PIN_RESET_MINUTES } from "@/lib/amount-lock-rules";
import { eq } from "drizzle-orm";

export class TooManySignInEmails extends Error {}

export const { handlers, auth, signIn, signOut } = NextAuth(async () => {
  const settings = await getSettings();
  return {
  secret: settings.authSecret ?? undefined,
  adapter: DrizzleAdapter(getDb(), {
    usersTable: schema.users,
    accountsTable: schema.accounts,
    sessionsTable: schema.sessions,
    verificationTokensTable: schema.verificationTokens,
  }),
  session: { strategy: "database", maxAge: 60 * 60 * 24 * 30 },
  trustHost: true,
  pages: { signIn: "/login", verifyRequest: "/login", error: "/login" },
  providers: [
    Nodemailer({
      server: settings.smtp
        ? { host: settings.smtp.host, port: settings.smtp.port, secure: settings.smtp.port === 465, auth: { user: settings.smtp.user, pass: settings.smtp.pass } }
        : { host: "localhost", port: 465 },
      from: settings.smtp?.from,
      maxAge: CODE_MINUTES * 60,
      // A short code you type into the app, instead of a link that opens in your email app.
      generateVerificationToken: newCode,
      async sendVerificationRequest({ identifier, token }) {
        const ok = await recordSignInRequest(identifier.toLowerCase());
        if (!ok) throw new TooManySignInEmails("Too many sign-in emails");
        await sendEmail(identifier, {
          subject: `${token} is your NairaWise sign-in code`,
          heading: "Your sign-in code",
          lines: [`Type this code in NairaWise to sign in. It works once, for ${CODE_MINUTES} minutes.`],
          code: token,
          footer: "Never share this code. If you didn't ask for it, you can ignore this email.",
        });
      },
    }),
  ],
  callbacks: {
    session({ session, user }) {
      session.user.id = user.id;
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      if (user.id) await getDb().insert(schema.profiles).values({ userId: user.id }).onConflictDoNothing();
    },
    async signIn({ user }) {
      // Signing in with an email code proves it's you, so a forgotten "hide amounts" PIN can be turned off for a short while.
      if (!user.id) return;
      await getDb()
        .update(schema.profiles)
        .set({ pinResetUntil: new Date(Date.now() + PIN_RESET_MINUTES * 60_000) })
        .where(eq(schema.profiles.userId, user.id));
    },
  },
};
});
