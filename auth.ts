import NextAuth from "next-auth";
import Nodemailer from "next-auth/providers/nodemailer";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { getDb, schema } from "@/lib/db";
import { sendEmail, smtpServer } from "@/lib/mail";
import { recordSignInRequest } from "@/lib/rate-limit";

export class TooManySignInEmails extends Error {}

export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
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
      server: smtpServer(),
      from: process.env.MAIL_FROM,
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
}));
