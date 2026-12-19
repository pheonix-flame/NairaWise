"use server";

import { and, asc, count, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getVapid, sendPush } from "@/lib/push";
import { MAX_DEVICES, parseSubscription } from "@/lib/push-rules";
import { requireUserId } from "@/lib/session";
import { InvalidInput } from "@/lib/validate";
import { run } from "./result";

const s = schema;

export async function getPushKey(): Promise<string> {
  await requireUserId();
  return (await getVapid()).publicKey;
}

export async function savePushSubscription(raw: unknown) {
  return run(async () => {
    const userId = await requireUserId();
    const sub = parseSubscription(raw);
    if (!sub) throw new InvalidInput("This browser gave us a notification address we can't use.");
    const db = getDb();
    // One device belongs to whoever signed in on it last.
    await db
      .insert(s.pushSubscriptions)
      .values({ userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth })
      .onConflictDoUpdate({
        target: s.pushSubscriptions.endpoint,
        set: { userId, p256dh: sub.keys.p256dh, auth: sub.keys.auth, createdAt: new Date() },
      });
    const [{ n }] = await db.select({ n: count() }).from(s.pushSubscriptions).where(eq(s.pushSubscriptions.userId, userId));
    if (n > MAX_DEVICES) {
      const oldest = await db
        .select({ id: s.pushSubscriptions.id })
        .from(s.pushSubscriptions)
        .where(eq(s.pushSubscriptions.userId, userId))
        .orderBy(asc(s.pushSubscriptions.createdAt))
        .limit(n - MAX_DEVICES);
      await db.delete(s.pushSubscriptions).where(inArray(s.pushSubscriptions.id, oldest.map((o) => o.id)));
    }
  });
}

export async function removePushSubscription(endpoint: unknown) {
  return run(async () => {
    const userId = await requireUserId();
    if (typeof endpoint !== "string" || endpoint.length > 1024) throw new InvalidInput("Unknown device");
    await getDb()
      .delete(s.pushSubscriptions)
      .where(and(eq(s.pushSubscriptions.userId, userId), eq(s.pushSubscriptions.endpoint, endpoint)));
  });
}

export async function sendTestPush() {
  return run(async () => {
    const userId = await requireUserId();
    const n = await sendPush(userId, {
      title: "NairaWise",
      body: "Notifications are on. We'll tell you here when something needs you.",
      url: "/setup",
      tag: "test",
    });
    if (!n) throw new InvalidInput("We couldn't reach this device. Turn notifications off and on again.");
  });
}
