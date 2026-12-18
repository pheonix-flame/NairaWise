import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";

export interface SmtpSettings {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

export interface AppSettings {
  configured: boolean;
  authSecret: string | null;
  smtp: SmtpSettings | null;
  ownerEmail: string | null;
  appUrl: string | null;
}

const KEYS = ["auth_secret", "smtp", "owner_email", "app_url"] as const;
const TTL_MS = 30_000;
let cache: { at: number; value: AppSettings } | null = null;

function key(): Buffer {
  const material = process.env.SETTINGS_KEY || process.env.DATABASE_URL || "";
  return createHash("sha256").update(`nairawise-settings:${material}`).digest();
}

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv, { authTagLength: 16 });
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), body.toString("base64")].join(".");
}

export function decrypt(sealed: string): string | null {
  try {
    const [v, iv, tag, body] = sealed.split(".");
    if (v !== "v1") return null;
    const authTag = Buffer.from(tag, "base64");
    if (authTag.length !== 16) return null;
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"), { authTagLength: 16 });
    d.setAuthTag(authTag);
    return Buffer.concat([d.update(Buffer.from(body, "base64")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

function envSmtp(): SmtpSettings | null {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  return { host: SMTP_HOST, port: Number(SMTP_PORT || 465), user: SMTP_USER, pass: SMTP_PASS, from: MAIL_FROM || SMTP_USER };
}

async function readStored(): Promise<Partial<Record<(typeof KEYS)[number], string>>> {
  try {
    const rows = await getDb()
      .select()
      .from(schema.appSettings)
      .where(inArray(schema.appSettings.key, [...KEYS]));
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  } catch {
    return {};
  }
}

export async function getSettings(fresh = false): Promise<AppSettings> {
  if (!fresh && cache && Date.now() - cache.at < TTL_MS) return cache.value;
  const stored = await readStored();

  let smtp = envSmtp();
  if (!smtp && stored.smtp) {
    try {
      const s = JSON.parse(stored.smtp) as Omit<SmtpSettings, "pass"> & { pass: string };
      const pass = decrypt(s.pass);
      if (pass) smtp = { ...s, pass };
    } catch {
      smtp = null;
    }
  }
  const authSecret = process.env.AUTH_SECRET || stored.auth_secret || null;
  const value: AppSettings = {
    configured: Boolean(smtp && authSecret),
    authSecret,
    smtp,
    ownerEmail: stored.owner_email ?? null,
    appUrl: process.env.AUTH_URL || stored.app_url || null,
  };
  cache = { at: Date.now(), value };
  return value;
}

export function smtpFromEnv() {
  return envSmtp() !== null;
}

async function put(k: (typeof KEYS)[number], v: string) {
  await getDb()
    .insert(schema.appSettings)
    .values({ key: k, value: v })
    .onConflictDoUpdate({ target: schema.appSettings.key, set: { value: v, updatedAt: new Date() } });
}

export async function saveSmtp(s: SmtpSettings) {
  await put("smtp", JSON.stringify({ ...s, pass: encrypt(s.pass) }));
  cache = null;
}

export async function saveInstall(o: { ownerEmail: string; appUrl: string }) {
  const stored = await readStored();
  if (!stored.auth_secret) await put("auth_secret", randomBytes(32).toString("base64url"));
  await put("owner_email", o.ownerEmail);
  await put("app_url", o.appUrl);
  cache = null;
}

export function setupCodeConfigured() {
  return Boolean(process.env.CRON_SECRET);
}
