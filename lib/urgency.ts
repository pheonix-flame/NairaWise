import { naira } from "./money";
import { daysBetween, type Day } from "./months";
import type { OwedRow } from "./plan";

export type Urgency = "now" | "soon" | "wait" | "received";

export interface UrgencyResult {
  level: Urgency;
  reason: string;
}

export const URGENCY_LABEL: Record<Urgency, string> = {
  now: "Ask now",
  soon: "Ask soon",
  wait: "Can wait",
  received: "Received",
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function urgency(item: OwedRow, freeKobo: number, today: Day): UrgencyResult {
  if (item.received) return { level: "received", reason: "Received" };
  if (freeKobo < 0) return { level: "now", reason: `You're ${naira(-freeKobo)} short this month.` };

  const daysPast = item.promisedOn ? daysBetween(item.promisedOn, today) : null;
  if (daysPast !== null && daysPast >= 30) {
    return { level: "now", reason: `${plural(daysPast, "day")} past the promised date` };
  }
  if (item.amountKobo >= freeKobo * 0.5) {
    return { level: "now", reason: "It's at least half of what you have free this month" };
  }
  if (daysPast !== null && daysPast >= 1) {
    return { level: "soon", reason: `${plural(daysPast, "day")} past the promised date` };
  }
  if (daysPast !== null && daysPast <= 0 && daysPast >= -14) {
    return {
      level: "soon",
      reason: daysPast === 0 ? "Promised for today" : `Promised in ${plural(-daysPast, "day")}`,
    };
  }
  if (item.amountKobo >= freeKobo * 0.2) {
    return { level: "soon", reason: "It's a big part of what you have free this month" };
  }
  return { level: "wait", reason: "No rush yet" };
}

const ORDER: Record<Urgency, number> = { now: 0, soon: 1, wait: 2, received: 3 };

export function sortByUrgency<T extends OwedRow>(items: T[], freeKobo: number, today: Day) {
  return items
    .map((item) => ({ item, ...urgency(item, freeKobo, today) }))
    .sort((a, b) => ORDER[a.level] - ORDER[b.level] || b.item.amountKobo - a.item.amountKobo);
}
