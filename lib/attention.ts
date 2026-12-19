import { naira } from "./money";
import { addMonths, dayInMonth, dayLabel, daysBetween, monthLabel, monthOf, type Day, type Month } from "./months";
import { borrowedMonth, loanAmountForMonth, type BorrowedRow, type LoanRow, type OwedRow, type PlanInput, type Pot } from "./plan";
import { urgency } from "./urgency";

export type AttentionKind = "salary" | "loan" | "ask" | "borrowed" | "unmoved" | "check" | "rent";

export interface AttentionItem {
  kind: AttentionKind;
  id: string;
  title: string;
  sub: string;
  amountKobo?: number;
  href: string;
}

export interface LoanDue {
  loan: LoanRow;
  due: Day;
  days: number;
}

export function loansDue(loans: LoanRow[], today: Day, withinDays: number): LoanDue[] {
  const out: LoanDue[] = [];
  const m = monthOf(today);
  for (const loan of loans) {
    if (!loan.dueDay) continue;
    for (const month of [m, addMonths(m, 1)]) {
      if (loanAmountForMonth(loan, month) <= 0) continue;
      const due = dayInMonth(month, loan.dueDay);
      const days = daysBetween(today, due);
      if (days >= 0 && days <= withinDays) out.push({ loan, due, days });
    }
  }
  return out.sort((a, b) => a.days - b.days);
}

export function borrowedDue(borrowed: BorrowedRow[], currentMonth: Month) {
  return borrowed.filter((b) => !b.paid && borrowedMonth(b, currentMonth) === currentMonth);
}

export function askNow(owed: OwedRow[], freeKobo: number, today: Day) {
  return owed
    .map((o) => ({ o, u: urgency(o, freeKobo, today) }))
    .filter((x) => x.u.level === "now")
    .sort((a, b) => b.o.amountKobo - a.o.amountKobo);
}

export interface AttentionInput {
  input: PlanInput;
  today: Day;
  freeKobo: number;
  askIfPaid: boolean;
  unmoved: { id: string; month: Month; amountKobo: number; pot: Pot }[];
  openCheck: { id: string; status: string } | null;
  rentBalanceKobo: number;
}

export function attentionItems(a: AttentionInput): AttentionItem[] {
  const { input, today } = a;
  const currentMonth = monthOf(today);
  const items: AttentionItem[] = [];

  if (a.askIfPaid) {
    items.push({
      kind: "salary",
      id: currentMonth,
      title: `Have you been paid for ${monthLabel(currentMonth).split(" ")[0]}?`,
      sub: "Tell us when your salary lands so we can plan your savings.",
      amountKobo: input.salaryKobo,
      href: "/#salary",
    });
  }
  if (a.openCheck) {
    items.push({
      kind: "check",
      id: a.openCheck.id,
      title: a.openCheck.status === "overdue" ? "Savings check overdue" : "Savings check: show us your balance",
      sub: "Upload a balance screenshot or statement. It stays on your phone.",
      href: `/savings/check/${a.openCheck.id}`,
    });
  }
  for (const { loan, due, days } of loansDue(input.loans, today, 7)) {
    items.push({
      kind: "loan",
      id: `${loan.id}:${due}`,
      title: `${loan.name}${loan.balanceKobo ? ` ${naira(loan.balanceKobo)}` : ""}`,
      sub: days === 0 ? "Due today" : `Due ${dayLabel(due)} ${due.slice(2, 4)}`,
      amountKobo: loanAmountForMonth(loan, monthOf(due)),
      href: "/loans",
    });
  }
  for (const { o, u } of askNow(input.owedToMe, a.freeKobo, today)) {
    items.push({ kind: "ask", id: o.id, title: `Ask ${o.name}`, sub: u.reason, amountKobo: o.amountKobo, href: "/people" });
  }
  for (const b of borrowedDue(input.borrowed, currentMonth)) {
    items.push({
      kind: "borrowed",
      id: b.id,
      title: `You owe ${b.name}`,
      sub: b.dueMonth < currentMonth ? `Late: was due ${monthLabel(b.dueMonth)}` : `Due ${monthLabel(b.dueMonth)}`,
      amountKobo: b.amountKobo,
      href: "/people?tab=owe",
    });
  }
  for (const d of a.unmoved) {
    items.push({
      kind: "unmoved",
      id: d.id,
      title: d.pot === "rent" ? "Move your rent money" : d.pot === "ahead" ? "Move your plan-ahead money" : "Move your savings",
      sub: `You accepted it for ${monthLabel(d.month)} but haven't marked it moved.`,
      amountKobo: d.amountKobo,
      href: d.pot === "rent" ? "/#rent" : d.pot === "ahead" ? "/#plan-ahead" : "/#savings",
    });
  }
  const { rent } = input;
  if (rent.mode === "yearly" && rent.nextDue) {
    const days = daysBetween(today, rent.nextDue);
    if (days >= 0 && days <= 45 && a.rentBalanceKobo < rent.amountKobo) {
      items.push({
        kind: "rent",
        id: rent.nextDue,
        title: `Rent due ${dayLabel(rent.nextDue)}`,
        sub: `You have ${naira(a.rentBalanceKobo)} of ${naira(rent.amountKobo)} set aside.`,
        amountKobo: rent.amountKobo - a.rentBalanceKobo,
        href: "/savings",
      });
    }
  }
  return items;
}
