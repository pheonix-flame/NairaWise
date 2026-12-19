"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { clock, getProfile } from "@/lib/data";
import { requireUserId } from "@/lib/session";
import { bool, money, month, optDay, text, uuid, type Raw } from "@/lib/validate";
import { run } from "./result";

const s = schema;
const done = () => revalidatePath("/", "layout");
const owedMine = (id: string, userId: string) => and(eq(s.owedToMe.id, id), eq(s.owedToMe.userId, userId));
const borrowedMine = (id: string, userId: string) => and(eq(s.borrowed.id, id), eq(s.borrowed.userId, userId));

export async function saveOwed(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const values = {
      name: text(raw, "name", "Name"),
      amountKobo: money(raw, "amount", "Amount"),
      lentOn: optDay(raw, "lentOn", "Date you lent it"),
      promisedOn: optDay(raw, "promisedOn", "Promised date"),
    };
    const db = getDb();
    if (raw.id) await db.update(s.owedToMe).set(values).where(owedMine(uuid(raw), userId));
    else await db.insert(s.owedToMe).values({ ...values, userId });
    done();
  });
}

export async function setOwedReceived(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const received = bool(raw, "received");
    const { currentMonth } = clock(await getProfile(userId));
    await getDb()
      .update(s.owedToMe)
      .set({ received, receivedMonth: received ? (raw.month ? month(raw, "month", "Month") : currentMonth) : null })
      .where(owedMine(uuid(raw), userId));
    done();
  });
}

export async function deleteOwed(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb().delete(s.owedToMe).where(owedMine(uuid(raw), userId));
    done();
  });
}

export async function saveBorrowed(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    const values = {
      name: text(raw, "name", "Name"),
      amountKobo: money(raw, "amount", "Amount"),
      dueMonth: month(raw, "dueMonth", "Month to pay back"),
    };
    const db = getDb();
    if (raw.id) await db.update(s.borrowed).set(values).where(borrowedMine(uuid(raw), userId));
    else await db.insert(s.borrowed).values({ ...values, userId });
    done();
  });
}

export async function setBorrowedPaid(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb().update(s.borrowed).set({ paid: bool(raw, "paid") }).where(borrowedMine(uuid(raw), userId));
    done();
  });
}

export async function deleteBorrowed(raw: Raw) {
  return run(async () => {
    const userId = await requireUserId();
    await getDb().delete(s.borrowed).where(borrowedMine(uuid(raw), userId));
    done();
  });
}
