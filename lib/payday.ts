import { addDays, dayInMonth, weekday, type Day, type Month } from "./months";

export interface PayWindow {
  start: Day;
  end: Day;
}

export function payWindow(m: Month, fromDay: number, toDay: number): PayWindow {
  let start = dayInMonth(m, fromDay);
  let end = dayInMonth(m, Math.max(fromDay, toDay));
  const ws = weekday(start);
  if (ws === 6) start = addDays(start, -1);
  if (ws === 0) start = addDays(start, -2);
  const we = weekday(end);
  if (we === 6) end = addDays(end, 2);
  if (we === 0) end = addDays(end, 1);
  return { start, end };
}

export type SalaryState = "received" | "not_yet" | "expected" | "late";

export function salaryState(today: Day, win: PayWindow, received: boolean): SalaryState {
  if (received) return "received";
  if (today < win.start) return "not_yet";
  if (today <= win.end) return "expected";
  return "late";
}

export function shouldAskIfPaid(state: SalaryState) {
  return state === "expected" || state === "late";
}
