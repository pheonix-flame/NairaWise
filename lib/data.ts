import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { DEFAULT_TZ, monthOf, todayIn } from "@/lib/months";
import type { PlanInput } from "@/lib/plan";

const s = schema;

export type Profile = typeof s.profiles.$inferSelect;
export type Loan = typeof s.loans.$inferSelect;
export type Borrowed = typeof s.borrowed.$inferSelect;
export type Owed = typeof s.owedToMe.$inferSelect;
export type FixedCost = typeof s.fixedCosts.$inferSelect;
export type Plan = typeof s.plans.$inferSelect;
export type Extra = typeof s.extraIncome.$inferSelect;
export type Deposit = typeof s.savingsDeposits.$inferSelect;
export type Withdrawal = typeof s.savingsWithdrawals.$inferSelect;
export type Check = typeof s.savingsChecks.$inferSelect;
export type Spend = typeof s.spending.$inferSelect;
export type SalaryReceipt = typeof s.salaryReceipts.$inferSelect;

export async function getProfile(userId: string): Promise<Profile> {
  const db = getDb();
  const [row] = await db.select().from(s.profiles).where(eq(s.profiles.userId, userId));
  if (row) return row;
  const [created] = await db.insert(s.profiles).values({ userId }).onConflictDoNothing().returning();
  if (created) return created;
  const [again] = await db.select().from(s.profiles).where(eq(s.profiles.userId, userId));
  return again;
}

export function clock(profile: Pick<Profile, "timezone">) {
  const today = todayIn(profile.timezone || process.env.APP_TZ || DEFAULT_TZ);
  return { today, currentMonth: monthOf(today) };
}

export async function loadAll(userId: string) {
  const db = getDb();
  const profile = await getProfile(userId);
  const [loans, borrowed, owed, fixed, plans, extra, deposits, withdrawals, checks, spending, salary, salaryHistory] = await Promise.all([
    db.select().from(s.loans).where(eq(s.loans.userId, userId)).orderBy(s.loans.createdAt),
    db.select().from(s.borrowed).where(eq(s.borrowed.userId, userId)).orderBy(s.borrowed.createdAt),
    db.select().from(s.owedToMe).where(eq(s.owedToMe.userId, userId)).orderBy(s.owedToMe.createdAt),
    db.select().from(s.fixedCosts).where(eq(s.fixedCosts.userId, userId)).orderBy(s.fixedCosts.name),
    db.select().from(s.plans).where(eq(s.plans.userId, userId)).orderBy(s.plans.month),
    db.select().from(s.extraIncome).where(eq(s.extraIncome.userId, userId)).orderBy(s.extraIncome.month),
    db.select().from(s.savingsDeposits).where(eq(s.savingsDeposits.userId, userId)).orderBy(desc(s.savingsDeposits.createdAt)),
    db.select().from(s.savingsWithdrawals).where(eq(s.savingsWithdrawals.userId, userId)).orderBy(desc(s.savingsWithdrawals.createdAt)),
    db.select().from(s.savingsChecks).where(eq(s.savingsChecks.userId, userId)).orderBy(desc(s.savingsChecks.createdAt)),
    db.select().from(s.spending).where(eq(s.spending.userId, userId)).orderBy(desc(s.spending.spentOn)),
    db.select().from(s.salaryReceipts).where(eq(s.salaryReceipts.userId, userId)),
    db.select().from(s.salaryHistory).where(eq(s.salaryHistory.userId, userId)),
  ]);

  const input: PlanInput = {
    salaryKobo: profile.salaryKobo,
    salaryHistory: salaryHistory.map((h) => ({ fromMonth: h.fromMonth, salaryKobo: h.salaryKobo })),
    saveRatePct: profile.saveRatePct,
    openingSavingsKobo: profile.openingSavingsKobo,
    rent: {
      mode: profile.rentMode,
      amountKobo: profile.rentAmountKobo,
      nextDue: profile.rentNextDue,
      openingKobo: profile.openingRentKobo,
    },
    loans,
    borrowed,
    owedToMe: owed,
    fixedCosts: fixed,
    plans,
    extraIncome: extra,
    deposits,
    withdrawals,
    spending,
  };

  return { profile, input, loans, borrowed, owed, fixed, plans, extra, deposits, withdrawals, checks, spending, salary, ...clock(profile) };
}

export type AllData = Awaited<ReturnType<typeof loadAll>>;
