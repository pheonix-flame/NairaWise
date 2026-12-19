"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { getProfile } from "@/lib/data";
import { requireUserId } from "@/lib/session";
import { InvalidInput } from "@/lib/validate";
import { MAX_WRONG_PINS, PIN_MAX, pinProblem, WRONG_PIN_WINDOW_MINUTES } from "@/lib/amount-lock-rules";
import { hashPin, verifyPin } from "@/lib/amount-pin";
import { clearUnlocked, forgetWrongPins, recordWrongPin, setUnlocked, wrongPins } from "@/lib/amount-lock";
import { run } from "./result";

const TOO_MANY = `Too many wrong tries. Wait ${WRONG_PIN_WINDOW_MINUTES} minutes, or sign out and back in with an email code to turn this off.`;
const done = () => revalidatePath("/", "layout");

function pinFrom(value: unknown): string {
  return typeof value === "string" ? value.slice(0, PIN_MAX + 1) : "";
}

/** Checks the PIN with a limit on wrong tries. Throws a friendly message if it's wrong. */
async function checkPin(userId: string, pin: string, stored: string | null) {
  if ((await wrongPins(userId)) >= MAX_WRONG_PINS) throw new InvalidInput(TOO_MANY);
  if (!verifyPin(pin, stored)) {
    await recordWrongPin(userId);
    const left = MAX_WRONG_PINS - (await wrongPins(userId));
    throw new InvalidInput(left > 0 ? `That PIN is wrong. ${left} ${left === 1 ? "try" : "tries"} left.` : TOO_MANY);
  }
  await forgetWrongPins(userId);
}

function resetOpen(until: Date | null) {
  return Boolean(until && until.getTime() > Date.now());
}

/** Shows amounts for a while after the right PIN. */
export async function unlockAmounts(pin: unknown) {
  return run(async () => {
    const userId = await requireUserId();
    const profile = await getProfile(userId);
    if (!profile.hideAmounts) return;
    await checkPin(userId, pinFrom(pin), profile.amountPinHash);
    await setUnlocked(userId);
    done();
  });
}

/** Blurs amounts again straight away. */
export async function lockAmounts() {
  return run(async () => {
    await requireUserId();
    await clearUnlocked();
    done();
  });
}

/** Turns hiding on with a new PIN, or changes the PIN. */
export async function setAmountPin(raw: { pin?: unknown; confirm?: unknown; current?: unknown }) {
  return run(async () => {
    const userId = await requireUserId();
    const profile = await getProfile(userId);
    const pin = pinFrom(raw.pin);
    const problem = pinProblem(pin);
    if (problem) throw new InvalidInput(problem);
    if (pin !== pinFrom(raw.confirm)) throw new InvalidInput("The two PINs don't match");
    if (profile.hideAmounts && profile.amountPinHash && !resetOpen(profile.pinResetUntil)) {
      await checkPin(userId, pinFrom(raw.current), profile.amountPinHash);
    }
    await getDb()
      .update(schema.profiles)
      .set({ hideAmounts: true, amountPinHash: hashPin(pin), pinResetUntil: null })
      .where(eq(schema.profiles.userId, userId));
    await clearUnlocked();
    done();
  });
}

/** Turns hiding off. Needs the PIN, unless you just signed in with an email code. */
export async function turnOffAmountLock(raw: { current?: unknown }) {
  return run(async () => {
    const userId = await requireUserId();
    const profile = await getProfile(userId);
    if (!profile.hideAmounts) return;
    if (!resetOpen(profile.pinResetUntil)) await checkPin(userId, pinFrom(raw.current), profile.amountPinHash);
    await getDb()
      .update(schema.profiles)
      .set({ hideAmounts: false, amountPinHash: null, pinResetUntil: null })
      .where(eq(schema.profiles.userId, userId));
    await clearUnlocked();
    await forgetWrongPins(userId);
    done();
  });
}
