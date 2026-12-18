export type Month = string;
export type Day = string;

export const DEFAULT_TZ = "Africa/Lagos";

export function todayIn(tz: string = DEFAULT_TZ, now: Date = new Date()): Day {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function monthOf(day: Day): Month {
  return day.slice(0, 7);
}

export function isMonth(s: unknown): s is Month {
  return typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

export function isDay(s: unknown): s is Day {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function addMonths(m: Month, n: number): Month {
  const [y, mo] = m.split("-").map(Number);
  const idx = y * 12 + (mo - 1) + n;
  const ny = Math.floor(idx / 12);
  const nm = (idx % 12) + 1;
  return `${ny}-${String(nm).padStart(2, "0")}`;
}

export function monthsBetween(from: Month, to: Month): number {
  const [y1, m1] = from.split("-").map(Number);
  const [y2, m2] = to.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}

export function daysInMonth(m: Month): number {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo, 0)).getUTCDate();
}

function toUTC(day: Day): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetween(from: Day, to: Day): number {
  return Math.round((toUTC(to) - toUTC(from)) / 86_400_000);
}

export function addDays(day: Day, n: number): Day {
  return new Date(toUTC(day) + n * 86_400_000).toISOString().slice(0, 10);
}

export function weekday(day: Day): number {
  return new Date(toUTC(day)).getUTCDay();
}

export function dayInMonth(m: Month, d: number): Day {
  return `${m}-${String(Math.min(Math.max(1, d), daysInMonth(m))).padStart(2, "0")}`;
}

const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function monthLabel(m: Month): string {
  const [y, mo] = m.split("-").map(Number);
  return `${LONG[mo - 1]} ${y}`;
}

export function monthName(m: Month): string {
  return LONG[Number(m.slice(5, 7)) - 1];
}

export function shortMonth(m: Month): string {
  return LONG[Number(m.slice(5, 7)) - 1].slice(0, 3);
}

export function dayLabel(day: Day): string {
  const [, mo, d] = day.split("-").map(Number);
  return `${d} ${LONG[mo - 1].slice(0, 3)}`;
}
