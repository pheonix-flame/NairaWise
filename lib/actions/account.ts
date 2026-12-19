"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { signOut } from "@/auth";
import { getDb, schema } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { InvalidInput } from "@/lib/validate";
import { run } from "./result";

const s = schema;

/** Everything that belongs to a user's money plan (not their account or devices). */
const PLAN_TABLES = [
  s.loans,
  s.borrowed,
  s.owedToMe,
  s.fixedCosts,
  s.plans,
  s.extraIncome,
  s.savingsDeposits,
  s.savingsWithdrawals,
  s.savingsChecks,
  s.spending,
  s.salaryReceipts,
  s.salaryHistory,
  s.emailLog,
] as const;

export async function clearMyData(confirm: unknown) {
  return run(async () => {
    if (confirm !== "CLEAR") throw new InvalidInput("Type CLEAR to confirm");
    const { id } = await requireUser();
    const db = getDb();
    for (const t of PLAN_TABLES) await db.delete(t).where(eq(t.userId, id));
    // Back to a fresh profile with the default settings, keeping "hide amounts" and its PIN.
    const [old] = await db
      .select({ hideAmounts: s.profiles.hideAmounts, amountPinHash: s.profiles.amountPinHash })
      .from(s.profiles)
      .where(eq(s.profiles.userId, id));
    await db.delete(s.profiles).where(eq(s.profiles.userId, id));
    await db
      .insert(s.profiles)
      .values({ userId: id, hideAmounts: old?.hideAmounts ?? false, amountPinHash: old?.amountPinHash ?? null })
      .onConflictDoNothing();
    revalidatePath("/", "layout");
  });
}

export async function deleteMyAccount(confirm: unknown) {
  const res = await run(async () => {
    if (confirm !== "DELETE") throw new InvalidInput("Type DELETE to confirm");
    const { id, email } = await requireUser();
    const db = getDb();
    const address = email.toLowerCase();
    // Deleting the user removes every row that points to it (plan, devices, sessions).
    await db.delete(s.users).where(eq(s.users.id, id));
    await db.delete(s.signInRequests).where(eq(s.signInRequests.email, address));
    await db.delete(s.signInAttempts).where(inArray(s.signInAttempts.email, [address, `pin:${id}`]));
    await db.delete(s.verificationTokens).where(eq(s.verificationTokens.identifier, address));
  });
  if (!res.ok) return res;
  await signOut({ redirectTo: "/login" });
  return res;
}
