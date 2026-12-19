import "server-only";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { decrypt, encrypt, getSettings } from "@/lib/settings";
import type { PushMessage } from "@/lib/push-rules";

interface Vapid {
  publicKey: string;
  privateKey: string;
}

let cached: Vapid | null = null;

/** VAPID keys identify this app to push services. Made once and kept in the database (private key encrypted). */
export async function getVapid(): Promise<Vapid> {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  }
  if (cached) return cached;
  const db = getDb();
  const read = async () => {
    const [row] = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, "vapid"));
    if (!row) return null;
    const v = JSON.parse(row.value) as { publicKey: string; privateKey: string };
    const privateKey = decrypt(v.privateKey);
    return privateKey ? { publicKey: v.publicKey, privateKey } : null;
  };
  let v = await read();
  if (!v) {
    const keys = generateVAPIDKeys();
    await db
      .insert(schema.appSettings)
      .values({ key: "vapid", value: JSON.stringify({ publicKey: keys.publicKey, privateKey: encrypt(keys.privateKey) }) })
      .onConflictDoNothing();
    v = await read();
  }
  if (!v) throw new Error("Notification keys could not be read");
  cached = v;
  return v;
}

async function subject() {
  const s = await getSettings();
  if (s.ownerEmail) return `mailto:${s.ownerEmail}`;
  if (s.appUrl?.startsWith("https://")) return s.appUrl;
  return "mailto:owner@nairawise.invalid";
}

/** Sends to every device the user turned notifications on for. Returns how many got it. */
export async function sendPush(userId: string, message: PushMessage): Promise<number> {
  const db = getDb();
  const subs = await db.select().from(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.userId, userId));
  if (!subs.length) return 0;
  const vapid = await getVapid();
  const vapidDetails = { subject: await subject(), publicKey: vapid.publicKey, privateKey: vapid.privateKey };
  const gone: string[] = [];
  let delivered = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(message), {
          vapidDetails,
          TTL: 12 * 60 * 60,
          urgency: "normal",
          timeout: 10_000,
        });
        delivered++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(s.id);
      }
    }),
  );
  if (gone.length) {
    await db.delete(schema.pushSubscriptions).where(and(eq(schema.pushSubscriptions.userId, userId), inArray(schema.pushSubscriptions.id, gone)));
  }
  return delivered;
}
