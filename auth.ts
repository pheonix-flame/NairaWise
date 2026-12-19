import NextAuth from "next-auth";
import Nodemailer from "next-auth/providers/nodemailer";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { getDb, schema } from "@/lib/db";
import { sendEmail } from "@/lib/mail";
import { getSettings } from "@/lib/settings";
import { recordSignInRequest } from "@/lib/rate-limit";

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
  pages: { signIn: "/login", verifyRequest: "/login?sent=1", error: "/login" },
  providers: [
    Nodemailer({
      server: settings.smtp
        ? { host: settings.smtp.host, port: settings.smtp.port, secure: settings.smtp.port === 465, auth: { user: settings.smtp.user, pass: settings.smtp.pass } }
        : { host: "localhost", port: 465 },
      from: settings.smtp?.from,
      maxAge: 60 * 60,
      async sendVerificationRequest({ identifier, url }) {
        const ok = await recordSignInRequest(identifier.toLowerCase());
        if (!ok) throw new TooManySignInEmails("Too many sign-in emails");
        await sendEmail(identifier, {
          subject: "Your NairaWise sign-in link",
          heading: "Sign in to NairaWise",
          lines: ["Tap the button to sign in. The link works once and expires in 1 hour."],
          buttonText: "Sign in",
          url,
          footer: "If you didn't ask for this, you can ignore this email.",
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
  },
};
});
