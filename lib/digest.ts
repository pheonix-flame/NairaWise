import { askNow, borrowedDue, loansDue } from "./attention";
import { naira } from "./money";
import { addDays, dayLabel, daysBetween, monthName, monthOf, type Day } from "./months";
import { payWindow, salaryState, shouldAskIfPaid } from "./payday";
import { computeMonth, loanAmountForMonth, type PlanInput } from "./plan";

export interface DigestLine {
  kind: string;
  ref: string;
  text: string;
}

export interface DigestInput {
  input: PlanInput;
  today: Day;
  payDayFrom: number;
  payDayTo: number;
  salaryReceivedThisMonth: boolean;
  accepted: { id: string; month: string; amountKobo: number; pot: "savings" | "rent" | "ahead"; acceptedOn: Day }[];
  checkOpened: { id: string } | null;
  checkReminder: { id: string } | null;
  lastSent: (kind: string, ref: string) => Day | null;
}

const WEEK = 7;

function dueAgain(last: Day | null, today: Day, everyDays: number) {
  return last === null || daysBetween(last, today) >= everyDays;
}

export function buildDigest(d: DigestInput): DigestLine[] {
  const { input, today } = d;
  const month = monthOf(today);
  const lines: DigestLine[] = [];
  const add = (kind: string, ref: string, text: string, everyDays = 1) => {
    if (dueAgain(d.lastSent(kind, ref), today, everyDays)) lines.push({ kind, ref, text });
  };

  if (d.checkOpened) add("check_open", d.checkOpened.id, "Savings check: show us your balance. It takes a minute and your screenshot stays on your phone.");
  if (d.checkReminder) add("check_reminder", d.checkReminder.id, "Reminder — savings check: show us your balance. It's now overdue.");

  const state = salaryState(today, payWindow(month, d.payDayFrom, d.payDayTo), d.salaryReceivedThisMonth);
  if (shouldAskIfPaid(state)) {
    add("salary_ask", month, `Have you been paid for ${monthName(month)}? Tap the button and tell us when your salary lands.`);
  }

  for (const { loan, due, days } of loansDue(input.loans, today, 3)) {
    if (days !== 3 && days !== 0) continue;
    const amount = loanAmountForMonth(loan, monthOf(due));
    const head = loan.balanceKobo ? `${loan.name} ${naira(loan.balanceKobo)}` : loan.name;
    add("loan_due", `${loan.id}:${due}`, `${head}: ${naira(amount)} due ${days === 0 ? "today" : `on ${dayLabel(due)}`}`);
  }

  for (const b of borrowedDue(input.borrowed, month)) {
    add("borrowed", b.id, `You owe ${b.name} ${naira(b.amountKobo)} (due ${monthName(b.dueMonth)}${b.dueMonth < month ? ", late" : ""})`, WEEK);
  }

  const plan = computeMonth(input, month, month);
  for (const { o, u } of askNow(input.owedToMe, plan.free, today)) {
    add("ask_now", o.id, `Ask ${o.name} for ${naira(o.amountKobo)} — ${u.reason.replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase())}`, WEEK);
  }

  const acceptedThisMonth = d.accepted.some((a) => a.pot === "savings" && a.month === month);
  if (state === "received" && !acceptedThisMonth && plan.suggested > 0 && d.lastSent("payday", month) === null) {
    lines.push({ kind: "payday", ref: month, text: `Suggested savings this month: ${naira(plan.suggested)} — accept it in the app` });
  }

  for (const a of d.accepted) {
    const age = daysBetween(a.acceptedOn, today);
    if (age < 5 || (age - 5) % 3 !== 0) continue;
    const what = a.pot === "rent" ? "rent money" : a.pot === "ahead" ? "for your plan-ahead pot" : "";
    add("unmoved", a.id, `You accepted ${naira(a.amountKobo)}${what ? ` ${what}` : ""} but haven't marked it moved`);
  }

  return lines;
}

export function sinceDay(today: Day, days: number): Day {
  return addDays(today, -days);
}
