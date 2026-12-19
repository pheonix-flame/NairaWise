import "server-only";
import { cookies } from "next/headers";
import { and, count, eq, gt } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { WRONG_PIN_WINDOW_MINUTES } from "@/lib/amount-lock-rules";
import { makeUnlock, unlockExpiry } from "@/lib/amount-pin";

export const UNLOCK_COOKIE = "nw-amounts";

const attemptKey = (userId: string) => `pin:${userId}`;

export async function unlockedUntil(userId: string): Promise<number> {
  const { authSecret } = await getSettings();
  if (!authSecret) return 0;
  const jar = await cookies();
  return unlockExpiry(authSecret, jar.get(UNLOCK_COOKIE)?.value, userId) * 1000;
}

export async function setUnlocked(userId: string) {
  const { authSecret } = await getSettings();
  if (!authSecret) throw new Error("No secret");
  const { value, exp } = makeUnlock(authSecret, userId);
  const jar = await cookies();
  jar.set(UNLOCK_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(exp * 1000),
  });
}

export async function clearUnlocked() {
  const jar = await cookies();
  jar.delete(UNLOCK_COOKIE);
}

export async function wrongPins(userId: string) {
  const [row] = await getDb()
    .select({ n: count() })
    .from(schema.signInAttempts)
    .where(
      and(
        eq(schema.signInAttempts.email, attemptKey(userId)),
        gt(schema.signInAttempts.createdAt, new Date(Date.now() - WRONG_PIN_WINDOW_MINUTES * 60_000)),
      ),
    );
  return row?.n ?? 0;
}

export async function recordWrongPin(userId: string) {
  await getDb().insert(schema.signInAttempts).values({ email: attemptKey(userId) });
}

export async function forgetWrongPins(userId: string) {
  await getDb().delete(schema.signInAttempts).where(eq(schema.signInAttempts.email, attemptKey(userId)));
}
