import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { UNLOCK_MINUTES } from "@/lib/amount-lock-rules";

/** scrypt hash, stored as "scrypt$salt$hash". The PIN itself is never stored. */
export function hashPin(pin: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(pin, salt, 32);
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export function verifyPin(pin: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const [kind, saltRaw, hashRaw] = stored.split("$");
  if (kind !== "scrypt" || !saltRaw || !hashRaw) return false;
  const want = Buffer.from(hashRaw, "base64url");
  const got = scryptSync(pin, Buffer.from(saltRaw, "base64url"), want.length);
  return got.length === want.length && timingSafeEqual(got, want);
}

function sign(secret: string, userId: string, exp: number) {
  return createHmac("sha256", secret).update(`nairawise-amounts|${userId}|${exp}`).digest("hex");
}

/** Cookie value that says "this user typed their PIN", until it runs out. */
export function makeUnlock(secret: string, userId: string, now = Date.now()) {
  const exp = Math.floor(now / 1000) + UNLOCK_MINUTES * 60;
  return { value: `${exp}.${sign(secret, userId, exp)}`, exp };
}

/** The time (seconds) the unlock runs out, or 0 if it's missing, forged, for someone else or expired. */
export function unlockExpiry(secret: string, value: string | undefined, userId: string, now = Date.now()): number {
  if (!value) return 0;
  const [expRaw, mac] = value.split(".");
  const exp = Number(expRaw);
  if (!Number.isInteger(exp) || exp <= Math.floor(now / 1000) || !mac) return 0;
  const want = Buffer.from(sign(secret, userId, exp), "hex");
  const got = Buffer.from(mac, "hex");
  return got.length === want.length && timingSafeEqual(got, want) ? exp : 0;
}
