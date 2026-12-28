"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { loadAll } from "@/lib/data";
import { naira } from "@/lib/money";
import { loanAmountForMonth, savingsBalance } from "@/lib/plan";
import { requireUserId } from "@/lib/session";
import { InvalidInput, bool, money, month, optInt, optMoney, text, uuid, type Raw } from "@/lib/validate";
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

/**
 * Marks a loan cleared. With fromSavings, the part of the payoff beyond this month's
 * normal payment is also taken out of savings and counted as this month's money in,
 * so the month still balances and only savings goes down.
 */
export async function clearLoan(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const id = uuid(raw);
    const payoffKobo = money(raw, "payoff", "Payoff amount", { allowZero: true });
    const clearedMonth = month(raw, "clearedMonth", "Month");
    const d = await loadAll(userId);
    const loan = d.loans.find((l) => l.id === id);
    if (!loan) throw new InvalidInput("We couldn't find that loan. Refresh and try again.");

    let fromSavingsKobo = 0;
    if (bool(raw, "fromSavings")) {
      if (clearedMonth !== d.currentMonth) throw new InvalidInput("Taking it from savings only works for a loan you clear this month.");
      fromSavingsKobo = Math.max(0, payoffKobo - loanAmountForMonth({ ...loan, cleared: false, clearedMonth: null }, clearedMonth));
      const balance = savingsBalance(d.input);
      if (fromSavingsKobo > balance) throw new InvalidInput(`You only have ${naira(balance)} in savings`);
    }

    const db = getDb();
    await db.update(s.loans).set({ cleared: true, payoffKobo, clearedMonth }).where(mine(id, userId));
    if (fromSavingsKobo > 0) {
      await db.insert(s.savingsWithdrawals).values({
        userId,
        pot: "savings",
        amountKobo: fromSavingsKobo,
        takenOn: d.today,
        reason: `Cleared ${loan.name}`.slice(0, 120),
        addToMonthIncome: true,
      });
    }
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
