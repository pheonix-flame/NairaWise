"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { signOut } from "@/auth";
import { getDb, schema } from "@/lib/db";
import { getProfile } from "@/lib/data";
import { requireUserId } from "@/lib/session";
import { int, InvalidInput, money, month, oneOf, optDay, text, uuid, type Raw } from "@/lib/validate";
import { run } from "./result";

const s = schema;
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
    await getProfile(userId);
    await getDb().update(s.profiles).set(values).where(eq(s.profiles.userId, userId));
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
    if (raw.id) {
      await db.update(s.fixedCosts).set(values).where(and(eq(s.fixedCosts.id, uuid(raw)), eq(s.fixedCosts.userId, userId)));
    } else {
      await db.insert(s.fixedCosts).values({ ...values, userId });
    }
    done();
  });
}

export async function deleteFixedCost(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb().delete(s.fixedCosts).where(and(eq(s.fixedCosts.id, uuid(raw)), eq(s.fixedCosts.userId, userId)));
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
