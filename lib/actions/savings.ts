"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { clock, getProfile, loadAll } from "@/lib/data";
import { naira } from "@/lib/money";
import { monthLabel, monthOf } from "@/lib/months";
import { potBalance } from "@/lib/plan";
import { requireUserId } from "@/lib/session";
import { InvalidInput, bool, day, money, month, oneOf, optText, text, uuid, type Raw } from "@/lib/validate";
import { serverResult, TOLERANCE_KOBO } from "@/lib/verify-rules";
import { run } from "./result";

const s = schema;
const done = () => revalidatePath("/", "layout");
const depMine = (id: string, userId: string) => and(eq(s.savingsDeposits.id, id), eq(s.savingsDeposits.userId, userId));
const wdMine = (id: string, userId: string) => and(eq(s.savingsWithdrawals.id, id), eq(s.savingsWithdrawals.userId, userId));
const POTS = ["savings", "rent", "ahead"] as const;
const POT_NAME = { savings: "savings", rent: "your rent money", ahead: "your plan-ahead pot" } as const;

/** Saving, moving or taking out money for a month that hasn't started isn't allowed. */
async function notFuture(userId: string, m: string, what: string) {
  const { currentMonth } = clock(await getProfile(userId));
  if (m > currentMonth) throw new InvalidInput(`You can ${what} once ${monthLabel(m)} starts.`);
}

async function notFutureDay(userId: string, on: string) {
  const { today } = clock(await getProfile(userId));
  if (on > today) throw new InvalidInput("That date hasn't come yet. Use today or an earlier date.");
}

async function monthlyRow(userId: string, pot: (typeof POTS)[number], m: string) {
  const rows = await getDb()
    .select()
    .from(s.savingsDeposits)
    .where(and(eq(s.savingsDeposits.userId, userId), eq(s.savingsDeposits.pot, pot), eq(s.savingsDeposits.month, m), eq(s.savingsDeposits.isAdhoc, false)));
  return rows[0];
}

export async function acceptMonthly(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const pot = oneOf(raw, "pot", "pot", POTS);
    const m = month(raw, "month", "Month");
    const amountKobo = money(raw, "amount", "Amount");
    await notFuture(userId, m, "accept this");
    const existing = await monthlyRow(userId, pot, m);
    const db = getDb();
    if (existing) {
      if (existing.status === "moved") throw new InvalidInput("Already moved. Undo it in Savings history first.");
      await db.update(s.savingsDeposits).set({ amountKobo }).where(depMine(existing.id, userId));
      done();
      return existing.id;
    }
    const [row] = await db
      .insert(s.savingsDeposits)
      .values({ userId, pot, month: m, amountKobo, status: "accepted", isAdhoc: false })
      .returning({ id: s.savingsDeposits.id });
    done();
    return row.id;
  });
}

export async function cancelMonthly(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const pot = oneOf(raw, "pot", "pot", POTS);
    const existing = await monthlyRow(userId, pot, month(raw, "month", "Month"));
    if (!existing) return;
    if (existing.status === "moved") throw new InvalidInput("Already moved. Undo it in Savings history first.");
    await getDb().delete(s.savingsDeposits).where(depMine(existing.id, userId));
    done();
  });
}

export async function addMoney(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const pot = raw.pot ? oneOf(raw, "pot", "pot", POTS) : "savings";
    const on = day(raw, "date", "Date");
    await notFutureDay(userId, on);
    const [row] = await getDb()
      .insert(s.savingsDeposits)
      .values({
        userId,
        pot,
        month: monthOf(on),
        amountKobo: money(raw, "amount", "Amount"),
        status: "moved",
        movedOn: on,
        note: optText(raw, "note"),
        isAdhoc: true,
      })
      .returning({ id: s.savingsDeposits.id });
    done();
    return row.id;
  });
}

function verification(raw: Raw, expectedBalanceKobo: number, today: string) {
  const claimed = raw.result === "passed" || raw.result === "flagged" ? raw.result : null;
  if (!claimed) return { verified: "none" as const, verifiedOn: null, bankBalanceSeenKobo: null };
  const balanceSeenKobo = koboNumber(raw.balanceSeenKobo);
  return {
    verified: serverResult(claimed, expectedBalanceKobo, balanceSeenKobo),
    verifiedOn: today,
    bankBalanceSeenKobo: balanceSeenKobo ?? null,
  };
}

function koboNumber(v: unknown): number | null {
  return typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : null;
}

function amountSeen(raw: Raw): number | null {
  return koboNumber(raw.amountSeenKobo);
}

export async function markMoved(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const id = uuid(raw);
    const d = await loadAll(userId);
    const dep = d.deposits.find((x) => x.id === id);
    if (!dep) throw new InvalidInput("We couldn't find that saving. Refresh and try again.");
    if (dep.month > d.currentMonth) throw new InvalidInput(`You can move this once ${monthLabel(dep.month)} starts.`);
    const expected = potBalance(d.input, dep.pot) + (dep.status === "moved" ? 0 : dep.amountKobo);
    const v = verification(raw, expected, d.today);
    if (v.verified === "passed" && dep.pot === "savings") {
      const a = amountSeen(raw);
      if (a === null || Math.abs(a - dep.amountKobo) > TOLERANCE_KOBO) v.verified = "flagged";
    }
    await getDb()
      .update(s.savingsDeposits)
      .set({ status: "moved", movedOn: dep.movedOn ?? d.today, note: optText(raw, "note") ?? dep.note, ...v })
      .where(depMine(id, userId));
    done();
  });
}

export async function verifyDeposit(raw: Raw) {
  return markMoved(raw);
}

export async function undoMoved(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const id = uuid(raw);
    const [dep] = await getDb().select().from(s.savingsDeposits).where(depMine(id, userId));
    if (!dep) return;
    if (dep.isAdhoc) await getDb().delete(s.savingsDeposits).where(depMine(id, userId));
    else
      await getDb()
        .update(s.savingsDeposits)
        .set({ status: "accepted", movedOn: null, verified: "none", verifiedOn: null, bankBalanceSeenKobo: null })
        .where(depMine(id, userId));
    done();
  });
}

export async function removeDeposit(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb().delete(s.savingsDeposits).where(depMine(uuid(raw), userId));
    done();
  });
}

export async function setDepositNote(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb().update(s.savingsDeposits).set({ note: optText(raw, "note") }).where(depMine(uuid(raw), userId));
    done();
  });
}

export async function takeOut(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const pot = raw.pot ? oneOf(raw, "pot", "pot", POTS) : "savings";
    const amountKobo = money(raw, "amount", "Amount");
    const takenOn = day(raw, "date", "Date");
    await notFutureDay(userId, takenOn);
    const reason = text(raw, "reason", "Reason", 120);
    const d = await loadAll(userId);
    const balance = potBalance(d.input, pot);
    if (amountKobo > balance) {
      throw new InvalidInput(`You only have ${naira(balance)} in ${POT_NAME[pot]}`);
    }
    const [row] = await getDb()
      .insert(s.savingsWithdrawals)
      .values({ userId, pot, amountKobo, takenOn, reason, addToMonthIncome: pot !== "rent" && bool(raw, "addToIncome") })
      .returning({ id: s.savingsWithdrawals.id });
    done();
    return row.id;
  });
}

export async function verifyWithdrawal(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const id = uuid(raw);
    const d = await loadAll(userId);
    const w = d.withdrawals.find((x) => x.id === id);
    if (!w) throw new InvalidInput("We couldn't find that withdrawal. Refresh and try again.");
    const v = verification(raw, potBalance(d.input, w.pot), d.today);
    const seenOut = amountSeen(raw);
    if (seenOut !== null && seenOut > w.amountKobo + TOLERANCE_KOBO) v.verified = "flagged";
    await getDb()
      .update(s.savingsWithdrawals)
      .set({ verified: v.verified, verifiedOn: v.verifiedOn, bankBalanceSeenKobo: v.bankBalanceSeenKobo, amountSeenKobo: seenOut })
      .where(wdMine(id, userId));
    done();
  });
}

export async function editWithdrawal(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb()
      .update(s.savingsWithdrawals)
      .set({ reason: text(raw, "reason", "Reason", 120) })
      .where(wdMine(uuid(raw), userId));
    done();
  });
}

export async function removeWithdrawal(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb().delete(s.savingsWithdrawals).where(wdMine(uuid(raw), userId));
    done();
  });
}
