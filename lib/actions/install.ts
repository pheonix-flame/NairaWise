"use server";

import { timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { sendEmail } from "@/lib/mail";
import { getSettings, saveInstall, saveSmtp, smtpFromEnv, type SmtpSettings } from "@/lib/settings";
import { InvalidInput, int, text, type Raw } from "@/lib/validate";
import { run } from "./result";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PROVIDERS: Record<string, { host: string; port: number }> = {
  gmail: { host: "smtp.gmail.com", port: 465 },
  yahoo: { host: "smtp.mail.yahoo.com", port: 465 },
};

function codeMatches(given: string) {
  const secret = process.env.CRON_SECRET ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return secret.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

function readSmtp(raw: Raw): SmtpSettings {
  const provider = String(raw.provider ?? "gmail");
  const user = text(raw, "smtpUser", "Email address", 254).toLowerCase();
  if (!EMAIL.test(user)) throw new InvalidInput("That email address doesn't look right");
  const pass = text(raw, "smtpPass", "App password", 200).replace(/\s+/g, "");
  const name = (typeof raw.senderName === "string" && raw.senderName.trim()) || "NairaWise";
  if (/[<>"\r\n]/.test(name)) throw new InvalidInput("Sender name can't contain < > or quotes");
  const preset = PROVIDERS[provider];
  const host = preset ? preset.host : text(raw, "smtpHost", "SMTP server", 200);
  if (!preset && !/^[a-z0-9.-]+$/i.test(host)) throw new InvalidInput("SMTP server should look like smtp.example.com");
  const port = preset ? preset.port : int(raw, "smtpPort", "SMTP port", 1, 65535);
  return { host, port, user, pass, from: `${name} <${user}>` };
}

async function testEmail(to: string, smtp: SmtpSettings, url: string) {
  try {
    await sendEmail(
      to,
      {
        subject: "NairaWise email is working",
        heading: "Email is set up",
        lines: ["NairaWise can now send your sign-in links and daily reminders from this address."],
        buttonText: "Open NairaWise",
        url,
        footer: "You got this because you set up NairaWise.",
      },
      smtp,
    );
  } catch {
    throw new InvalidInput("We couldn't send a test email with those details. Check the address and the app password (16 letters, no spaces).");
  }
}

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function installApp(raw: Raw) {
  return run(async () => {
    const settings = await getSettings(true);
    if (settings.configured) throw new InvalidInput("NairaWise is already set up. Sign in instead.");
    if (!codeMatches(String(raw.code ?? "").trim())) throw new InvalidInput("That setup code is wrong. It's the CRON_SECRET value you added in Vercel.");
    const ownerEmail = text(raw, "ownerEmail", "Your email", 254).toLowerCase();
    if (!EMAIL.test(ownerEmail)) throw new InvalidInput("Your email doesn't look right");
    const appUrl = await origin();
    if (!smtpFromEnv()) {
      const smtp = readSmtp(raw);
      await testEmail(ownerEmail, smtp, `${appUrl}/login`);
      await saveSmtp(smtp);
    }
    await saveInstall({ ownerEmail, appUrl });
  });
}

export async function updateEmailSettings(raw: Raw) {
  return run(async () => {
    const session = await auth();
    const settings = await getSettings(true);
    const email = session?.user?.email?.toLowerCase();
    if (!email || email !== settings.ownerEmail) throw new InvalidInput("Only the owner can change email settings.");
    if (smtpFromEnv()) throw new InvalidInput("Email is set with environment variables in Vercel. Change it there.");
    const smtp = readSmtp(raw);
    await testEmail(email, smtp, `${settings.appUrl ?? (await origin())}/`);
    await saveSmtp(smtp);
  });
}
