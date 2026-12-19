"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { clock, getProfile } from "@/lib/data";
import { monthOf } from "@/lib/months";
import { requireUserId } from "@/lib/session";
import { day, money, month, text, uuid, type Raw } from "@/lib/validate";
import { run } from "./result";

const s = schema;
const done = () => revalidatePath("/", "layout");

export async function confirmSalary(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const { today } = clock(await getProfile(userId));
    await getDb()
      .insert(s.salaryReceipts)
      .values({ userId, month: month(raw, "month", "Month"), receivedOn: today })
      .onConflictDoNothing();
    done();
  });
}

export async function undoSalary(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb()
      .delete(s.salaryReceipts)
      .where(and(eq(s.salaryReceipts.userId, userId), eq(s.salaryReceipts.month, month(raw, "month", "Month"))));
    done();
  });
}

export async function addSpend(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const spentOn = day(raw, "date", "Date");
    await getDb()
      .insert(s.spending)
      .values({ userId, spentOn, month: monthOf(spentOn), amountKobo: money(raw, "amount", "Amount"), note: text(raw, "note", "What it was for", 120) });
    done();
  });
}

export async function deleteSpend(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb().delete(s.spending).where(and(eq(s.spending.id, uuid(raw)), eq(s.spending.userId, userId)));
    done();
  });
}
