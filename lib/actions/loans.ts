"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { requireUserId } from "@/lib/session";
import { InvalidInput, money, month, optInt, optMoney, text, uuid, type Raw } from "@/lib/validate";
import { run } from "./result";

const s = schema;
const done = () => revalidatePath("/", "layout");
const mine = (id: string, userId: string) => and(eq(s.loans.id, id), eq(s.loans.userId, userId));

export async function saveLoan(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const values = {
      name: text(raw, "name", "Name"),
      monthlyKobo: money(raw, "monthly", "Monthly payment"),
      balanceKobo: optMoney(raw, "balance", "Balance") ?? 0,
      firstMonth: month(raw, "firstMonth", "First payment month"),
      lastMonth: month(raw, "lastMonth", "Last payment month"),
      totalPayments: optInt(raw, "totalPayments", "Number of payments", 1, 600),
      dueDay: optInt(raw, "dueDay", "Due day", 1, 31),
    };
    if (values.lastMonth < values.firstMonth) throw new InvalidInput("Last payment month should be after the first");
    const db = getDb();
    if (raw.id) {
      await db.update(s.loans).set(values).where(mine(uuid(raw), userId));
      done();
      return;
    }
    const [row] = await db.insert(s.loans).values({ ...values, userId }).returning({ id: s.loans.id });
    done();
    return row.id;
  });
}

export async function clearLoan(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb()
      .update(s.loans)
      .set({
        cleared: true,
        payoffKobo: money(raw, "payoff", "Payoff amount", { allowZero: true }),
        clearedMonth: month(raw, "clearedMonth", "Month"),
      })
      .where(mine(uuid(raw), userId));
    done();
  });
}

export async function unclearLoan(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb().update(s.loans).set({ cleared: false, payoffKobo: null, clearedMonth: null }).where(mine(uuid(raw), userId));
    done();
  });
}

export async function deleteLoan(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb().delete(s.loans).where(mine(uuid(raw), userId));
    done();
  });
}
