"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { loadAll } from "@/lib/data";
import { savingsBalance } from "@/lib/plan";
import { requireUserId } from "@/lib/session";
import { InvalidInput, oneOf, optText, uuid, type Raw } from "@/lib/validate";
import { serverResult } from "@/lib/verify-rules";
import { run } from "./result";

const s = schema;
const mine = (id: string, userId: string) => and(eq(s.savingsChecks.id, id), eq(s.savingsChecks.userId, userId));

export async function completeCheck(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const id = uuid(raw);
    const d = await loadAll(userId);
    const check = d.checks.find((c) => c.id === id);
    if (!check) throw new InvalidInput("We couldn't find that check.");
    if (check.status === "passed" || check.status === "flagged") throw new InvalidInput("This check is already done.");
    const claimed = oneOf(raw, "result", "a result", ["passed", "flagged"] as const);
    const seen = typeof raw.balanceSeenKobo === "number" && Number.isSafeInteger(raw.balanceSeenKobo) && raw.balanceSeenKobo >= 0 ? raw.balanceSeenKobo : null;
    const expected = savingsBalance(d.input);
    await getDb()
      .update(s.savingsChecks)
      .set({
        status: serverResult(claimed, expected, seen),
        method: oneOf(raw, "method", "a method", ["screenshot", "statement"] as const),
        expectedKobo: expected,
        bankBalanceSeenKobo: seen,
        completedAt: new Date(),
      })
      .where(mine(id, userId));
    revalidatePath("/", "layout");
  });
}

export async function addCheckNote(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb().update(s.savingsChecks).set({ note: optText(raw, "note", 300) }).where(mine(uuid(raw), userId));
    revalidatePath("/", "layout");
  });
}
