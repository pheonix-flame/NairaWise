"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { signOut } from "@/auth";
import { getDb, schema } from "@/lib/db";
import { clock, getProfile } from "@/lib/data";
import { addMonths } from "@/lib/months";
import { requireUserId } from "@/lib/session";
import { int, InvalidInput, money, month, oneOf, optDay, text, uuid, type Raw } from "@/lib/validate";
import { run } from "./result";

const s = schema;
/** Stands for "every month before the first change". */
const EARLIEST_MONTH = "0000-01";
const done = () => revalidatePath("/", "layout");

export async function saveProfile(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const payDayFrom = int(raw, "payDayFrom", "Pay window start", 1, 31);
    const payDayTo = int(raw, "payDayTo", "Pay window end", 1, 31);
    if (payDayTo < payDayFrom) throw new InvalidInput("Pay window end should be on or after the start");
    const values = {
      salaryKobo: money(raw, "salary", "Salary", { allowZero: true }),
      saveRatePct: int(raw, "saveRate", "Save-up-to %", 0, 100),
      openingSavingsKobo: money(raw, "openingSavings", "Opening savings", { allowZero: true }),
      payDayFrom,
      payDayTo,
    };
    const profile = await getProfile(userId);
    const db = getDb();
    if (values.salaryKobo !== profile.salaryKobo) {
      // Keep the old salary for months that have passed; the new one starts this month.
      const { currentMonth } = clock(profile);
      const history = await db.select({ id: s.salaryHistory.id }).from(s.salaryHistory).where(eq(s.salaryHistory.userId, userId)).limit(1);
      if (!history.length && profile.salaryKobo > 0) {
        await db.insert(s.salaryHistory).values({ userId, fromMonth: EARLIEST_MONTH, salaryKobo: profile.salaryKobo });
      }
      await db
        .insert(s.salaryHistory)
        .values({ userId, fromMonth: currentMonth, salaryKobo: values.salaryKobo })
        .onConflictDoUpdate({ target: [s.salaryHistory.userId, s.salaryHistory.fromMonth], set: { salaryKobo: values.salaryKobo } });
    }
    await db.update(s.profiles).set(values).where(eq(s.profiles.userId, userId));
    done();
  });
}

export async function setReminders(on: boolean) {
  return run(async () => {
    const userId = await requireUserId();
    await getProfile(userId);
    await getDb().update(s.profiles).set({ emailReminders: on === true }).where(eq(s.profiles.userId, userId));
    done();
  });
}

export async function saveRent(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const mode = oneOf(raw, "rentMode", "how you pay rent", ["none", "yearly", "monthly"] as const);
    const values =
      mode === "none"
        ? { rentMode: mode, rentAmountKobo: 0, rentNextDue: null }
        : {
            rentMode: mode,
            rentAmountKobo: money(raw, "rentAmount", mode === "yearly" ? "Yearly rent" : "Monthly rent"),
            rentNextDue: mode === "yearly" ? optDay(raw, "rentNextDue", "Next rent date") : null,
          };
    if (mode === "yearly" && !values.rentNextDue) throw new InvalidInput("Fill in Next rent date first");
    await getProfile(userId);
    await getDb()
      .update(s.profiles)
      .set({ ...values, openingRentKobo: money(raw, "openingRent", "Rent already saved", { allowZero: true }) })
      .where(eq(s.profiles.userId, userId));
    done();
  });
}

export async function saveFixedCost(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const values = {
      name: text(raw, "name", "Name"),
      amountKobo: money(raw, "amount", "Amount"),
      kind: oneOf(raw, "kind", "a type", ["work", "food", "light", "utilities"] as const),
    };
    const db = getDb();
    const { currentMonth } = clock(await getProfile(userId));
    if (raw.id) {
      const id = uuid(raw);
      const [old] = await db.select().from(s.fixedCosts).where(and(eq(s.fixedCosts.id, id), eq(s.fixedCosts.userId, userId)));
      if (!old) throw new InvalidInput("That cost was already removed");
      const same = old.name === values.name && old.amountKobo === values.amountKobo && old.kind === values.kind;
      if (same) return;
      if (startedBefore(old.fromMonth, currentMonth)) {
        // Past months keep the old amount; the change applies from this month.
        await db.update(s.fixedCosts).set({ toMonth: addMonths(currentMonth, -1) }).where(eq(s.fixedCosts.id, id));
        await db.insert(s.fixedCosts).values({ ...values, userId, fromMonth: currentMonth, toMonth: old.toMonth });
      } else {
        await db.update(s.fixedCosts).set(values).where(eq(s.fixedCosts.id, id));
      }
    } else {
      await db.insert(s.fixedCosts).values({ ...values, userId, fromMonth: currentMonth });
    }
    done();
  });
}

function startedBefore(fromMonth: string | null, currentMonth: string) {
  return !fromMonth || fromMonth < currentMonth;
}

export async function deleteFixedCost(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const db = getDb();
    const id = uuid(raw);
    const { currentMonth } = clock(await getProfile(userId));
    const [old] = await db.select().from(s.fixedCosts).where(and(eq(s.fixedCosts.id, id), eq(s.fixedCosts.userId, userId)));
    if (!old) return;
    if (startedBefore(old.fromMonth, currentMonth)) {
      // Stop it from this month; months that have passed still count it.
      await db.update(s.fixedCosts).set({ toMonth: addMonths(currentMonth, -1) }).where(eq(s.fixedCosts.id, id));
    } else {
      await db.delete(s.fixedCosts).where(eq(s.fixedCosts.id, id));
    }
    done();
  });
}

export async function savePlan(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const values = { name: text(raw, "name", "Name"), amountKobo: money(raw, "amount", "Amount"), month: month(raw, "month", "Month") };
    const db = getDb();
    if (raw.id) {
      await db.update(s.plans).set(values).where(and(eq(s.plans.id, uuid(raw)), eq(s.plans.userId, userId)));
    } else {
      await db.insert(s.plans).values({ ...values, userId });
    }
    done();
  });
}

export async function deletePlan(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb().delete(s.plans).where(and(eq(s.plans.id, uuid(raw)), eq(s.plans.userId, userId)));
    done();
  });
}

export async function saveExtraIncome(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const values = {
      name: text(raw, "name", "Name"),
      amountKobo: money(raw, "amount", "Amount"),
      month: month(raw, "month", "Month"),
      kind: oneOf(raw, "kind", "a type", ["bonus", "medical", "leave", "other"] as const),
    };
    const db = getDb();
    if (raw.id) {
      await db.update(s.extraIncome).set(values).where(and(eq(s.extraIncome.id, uuid(raw)), eq(s.extraIncome.userId, userId)));
    } else {
      await db.insert(s.extraIncome).values({ ...values, userId });
    }
    done();
  });
}

export async function deleteExtraIncome(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb().delete(s.extraIncome).where(and(eq(s.extraIncome.id, uuid(raw)), eq(s.extraIncome.userId, userId)));
    done();
  });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}
