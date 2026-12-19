import { floorToThousand } from "./money";
import { addMonths, monthOf, monthsBetween, type Day, type Month } from "./months";

export type FixedKind = "work" | "food" | "light" | "utilities";
/** savings, rent money, and the plan-ahead pot (money kept for a later short month). */
export type Pot = "savings" | "rent" | "ahead";
export type RentMode = "none" | "yearly" | "monthly";

export interface LoanRow {
  id: string;
  name: string;
  monthlyKobo: number;
  balanceKobo: number;
  firstMonth: Month;
  lastMonth: Month;
  totalPayments: number | null;
  dueDay: number | null;
  cleared: boolean;
  clearedMonth: Month | null;
  payoffKobo: number | null;
}

export interface BorrowedRow {
  id: string;
  name: string;
  amountKobo: number;
  dueMonth: Month;
  paid: boolean;
}

export interface OwedRow {
  id: string;
  name: string;
  amountKobo: number;
  lentOn: Day | null;
  promisedOn: Day | null;
  received: boolean;
  receivedMonth: Month | null;
}

export interface FixedCostRow {
  id: string;
  name: string;
  amountKobo: number;
  kind: FixedKind;
  /** First month it applies; empty = since the start. */
  fromMonth?: Month | null;
  /** Last month it applies; empty = still going. */
  toMonth?: Month | null;
}

export interface SalaryChange {
  fromMonth: Month;
  salaryKobo: number;
}

export interface MonthAmountRow {
  id: string;
  name: string;
  amountKobo: number;
  month: Month;
}

export interface ExtraIncomeRow extends MonthAmountRow {
  kind: "bonus" | "medical" | "leave" | "other";
}

export interface DepositRow {
  id: string;
  pot: Pot;
  month: Month;
  amountKobo: number;
  status: "accepted" | "moved";
  isAdhoc: boolean;
}

export interface WithdrawalRow {
  id: string;
  pot: Pot;
  amountKobo: number;
  takenOn: Day;
  addToMonthIncome: boolean;
}

export interface SpendRow {
  id: string;
  month: Month;
  amountKobo: number;
}

export interface RentSettings {
  mode: RentMode;
  amountKobo: number;
  nextDue: Day | null;
  openingKobo: number;
}

export interface PlanInput {
  salaryKobo: number;
  /** Earlier salaries, so a pay change doesn't rewrite past months. */
  salaryHistory?: SalaryChange[];
  saveRatePct: number;
  openingSavingsKobo: number;
  rent: RentSettings;
  loans: LoanRow[];
  borrowed: BorrowedRow[];
  owedToMe: OwedRow[];
  fixedCosts: FixedCostRow[];
  plans: MonthAmountRow[];
  extraIncome: ExtraIncomeRow[];
  deposits: DepositRow[];
  withdrawals: WithdrawalRow[];
  spending: SpendRow[];
  /** Money the app suggests keeping in the plan-ahead pot, by month, when it isn't moved yet. */
  aheadPlan?: Partial<Record<Month, number>>;
}

export const emptyRent: RentSettings = { mode: "none", amountKobo: 0, nextDue: null, openingKobo: 0 };

export function emptyInput(partial: Partial<PlanInput> = {}): PlanInput {
  return {
    salaryKobo: 0,
    saveRatePct: 30,
    openingSavingsKobo: 0,
    rent: emptyRent,
    loans: [],
    borrowed: [],
    owedToMe: [],
    fixedCosts: [],
    plans: [],
    extraIncome: [],
    deposits: [],
    withdrawals: [],
    spending: [],
    ...partial,
  };
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function fixedActive(f: FixedCostRow, m: Month): boolean {
  return (!f.fromMonth || f.fromMonth <= m) && (!f.toMonth || m <= f.toMonth);
}

/** The salary that applied in a month: the latest change on or before it, else today's salary. */
export function salaryFor(input: PlanInput, m: Month): number {
  const history = input.salaryHistory ?? [];
  let best: SalaryChange | null = null;
  for (const h of history) if (h.fromMonth <= m && (!best || h.fromMonth > best.fromMonth)) best = h;
  return best ? best.salaryKobo : input.salaryKobo;
}

export function loanAmountForMonth(loan: LoanRow, m: Month): number {
  if (loan.cleared && loan.clearedMonth === m) return loan.payoffKobo ?? 0;
  const inRange = loan.firstMonth <= m && m <= loan.lastMonth;
  const beforeClear = !loan.cleared || (loan.clearedMonth !== null && m < loan.clearedMonth);
  return inRange && beforeClear ? loan.monthlyKobo : 0;
}

export function borrowedMonth(b: BorrowedRow, currentMonth: Month): Month {
  return !b.paid && b.dueMonth < currentMonth ? currentMonth : b.dueMonth;
}

export function lentMonth(o: OwedRow): Month | null {
  return o.lentOn ? monthOf(o.lentOn) : null;
}

export function suggestSavings(baseKobo: number, spareKobo: number, saveRatePct: number): number {
  const cap = Math.min((baseKobo * saveRatePct) / 100, spareKobo / 2);
  return Math.max(0, floorToThousand(cap));
}

export function potBalance(input: PlanInput, pot: Pot, upTo?: Month): number {
  const opening = pot === "savings" ? input.openingSavingsKobo : pot === "rent" ? input.rent.openingKobo : 0;
  const ins = input.deposits.filter(
    (d) => d.pot === pot && d.status === "moved" && (upTo === undefined || d.month <= upTo),
  );
  const outs = input.withdrawals.filter((w) => w.pot === pot && (upTo === undefined || monthOf(w.takenOn) <= upTo));
  return opening + sum(ins.map((d) => d.amountKobo)) - sum(outs.map((w) => w.amountKobo));
}

export function savingsBalance(input: PlanInput, upTo?: Month): number {
  return potBalance(input, "savings", upTo);
}

export function rentBalance(input: PlanInput, upTo?: Month): number {
  return potBalance(input, "rent", upTo);
}

export function rentDueMonth(rent: RentSettings): Month | null {
  return rent.nextDue ? monthOf(rent.nextDue) : null;
}

export function rentPerMonth(input: PlanInput, m: Month, currentMonth: Month): number {
  const { rent } = input;
  const accepted = input.deposits.find((d) => d.pot === "rent" && !d.isAdhoc && d.month === m);
  if (accepted) return accepted.amountKobo;
  if (rent.mode === "none" || rent.amountKobo <= 0 || m < currentMonth) return 0;
  if (rent.mode === "monthly") return rent.amountKobo;
  const due = rentDueMonth(rent);
  if (!due || m >= due) return Math.ceil(rent.amountKobo / 12 / 100) * 100;
  const saved = rentBalance(input, addMonths(currentMonth, -1));
  const need = Math.max(0, rent.amountKobo - saved);
  const monthsLeft = Math.max(1, monthsBetween(currentMonth, due));
  return Math.ceil(need / monthsLeft / 100) * 100;
}

export function rentBehind(input: PlanInput, currentMonth: Month): number {
  const { rent } = input;
  if (rent.mode !== "yearly" || rent.amountKobo <= 0) return 0;
  const due = rentDueMonth(rent);
  if (!due || due <= currentMonth) return Math.max(0, rent.amountKobo - rentBalance(input));
  const monthsLeft = monthsBetween(currentMonth, due);
  const normal = (rent.amountKobo / 12) * monthsLeft;
  return Math.max(0, Math.round(rent.amountKobo - rentBalance(input) - normal));
}

export type Status = "short" | "tight" | "covered";

export interface LineItem {
  id: string;
  name: string;
  amountKobo: number;
}

export interface MonthPlan {
  month: Month;
  income: {
    salary: number;
    extra: number;
    received: number;
    withdrawals: number;
    total: number;
    extraItems: ExtraIncomeRow[];
  };
  debts: { loans: LineItem[]; borrowed: LineItem[]; total: number };
  work: number;
  food: number;
  light: number;
  utilities: number;
  home: number;
  rent: number;
  /** Kept in the plan-ahead pot for a later month. */
  ahead: number;
  lent: number;
  lentItems: LineItem[];
  plans: number;
  base: number;
  spare: number;
  suggested: number;
  saving: number;
  savingAccepted: boolean;
  free: number;
  spent: number;
  left: number;
  moneyOut: number;
  status: Status;
}

export function computeMonth(input: PlanInput, m: Month, currentMonth: Month): MonthPlan {
  const extraItems = input.extraIncome.filter((e) => e.month === m);
  const extra = sum(extraItems.map((e) => e.amountKobo));
  const received = sum(
    input.owedToMe.filter((o) => o.received && o.receivedMonth === m).map((o) => o.amountKobo),
  );
  const withdrawals = sum(
    input.withdrawals.filter((w) => w.addToMonthIncome && monthOf(w.takenOn) === m).map((w) => w.amountKobo),
  );
  const salary = salaryFor(input, m);
  const incomeTotal = salary + extra + received + withdrawals;

  const loanItems = input.loans
    .map((l) => ({ id: l.id, name: l.name, amountKobo: loanAmountForMonth(l, m) }))
    .filter((l) => l.amountKobo > 0);
  const borrowedItems = input.borrowed
    .filter((b) => borrowedMonth(b, currentMonth) === m)
    .map((b) => ({ id: b.id, name: b.name, amountKobo: b.amountKobo }));
  const debts = sum(loanItems.map((l) => l.amountKobo)) + sum(borrowedItems.map((b) => b.amountKobo));

  const byKind = (k: FixedKind) =>
    sum(input.fixedCosts.filter((f) => f.kind === k && fixedActive(f, m)).map((f) => f.amountKobo));
  const work = byKind("work");
  const food = byKind("food");
  const light = byKind("light");
  const utilities = byKind("utilities");
  const home = food + light + utilities;

  const rent = rentPerMonth(input, m, currentMonth);
  const lentItems = input.owedToMe
    .filter((o) => lentMonth(o) === m)
    .map((o) => ({ id: o.id, name: o.name, amountKobo: o.amountKobo }));
  const lent = sum(lentItems.map((o) => o.amountKobo));
  const plans = sum(input.plans.filter((p) => p.month === m).map((p) => p.amountKobo));

  const aheadMoved = sum(input.deposits.filter((d) => d.pot === "ahead" && d.month === m).map((d) => d.amountKobo));
  const ahead = aheadMoved + (input.aheadPlan?.[m] ?? 0);

  const base = incomeTotal - debts - work;
  const spare = base - home - rent - ahead - lent - plans;
  const suggested = suggestSavings(base, spare, input.saveRatePct);

  const savingRows = input.deposits.filter((d) => d.pot === "savings" && d.month === m);
  const saving = sum(savingRows.map((d) => d.amountKobo));
  const free = spare - saving;
  const spent = sum(input.spending.filter((s) => s.month === m).map((s) => s.amountKobo));

  let status: Status = "covered";
  if (free < 0) status = "short";
  else if (free < salary * 0.05) status = "tight";

  return {
    month: m,
    income: { salary, extra, received, withdrawals, total: incomeTotal, extraItems },
    debts: { loans: loanItems, borrowed: borrowedItems, total: debts },
    work,
    food,
    light,
    utilities,
    home,
    rent,
    ahead,
    lent,
    lentItems,
    plans,
    base,
    spare,
    suggested,
    saving,
    savingAccepted: savingRows.some((d) => !d.isAdhoc),
    free,
    spent,
    left: free - spent,
    moneyOut: debts + work + home + rent + ahead + lent + plans + saving,
    status,
  };
}

export function projection(input: PlanInput, from: Month, currentMonth: Month, count = 12): MonthPlan[] {
  return Array.from({ length: count }, (_, i) => computeMonth(input, addMonths(from, i), currentMonth));
}

export interface BalancePoint {
  month: Month;
  balance: number;
  pending: number;
}

export function savingsHistory(input: PlanInput, currentMonth: Month, count = 12): BalancePoint[] {
  return Array.from({ length: count }, (_, i) => {
    const m = addMonths(currentMonth, i - count + 1);
    const pending = sum(
      input.deposits
        .filter((d) => d.pot === "savings" && d.status === "accepted" && d.month <= m)
        .map((d) => d.amountKobo),
    );
    return { month: m, balance: savingsBalance(input, m), pending };
  });
}

export interface Segment {
  key: "debts" | "work" | "food" | "light" | "utilities" | "rent" | "ahead" | "lent" | "plans" | "savings";
  label: string;
  amountKobo: number;
}

export function segments(p: MonthPlan): Segment[] {
  const all: Segment[] = [
    { key: "debts", label: "Debts", amountKobo: p.debts.total },
    { key: "work", label: "Going to work", amountKobo: p.work },
    { key: "food", label: "Food", amountKobo: p.food },
    { key: "light", label: "Light bill", amountKobo: p.light },
    { key: "utilities", label: "Other utilities", amountKobo: p.utilities },
    { key: "rent", label: "Rent", amountKobo: p.rent },
    { key: "ahead", label: "Plan-ahead pot", amountKobo: p.ahead },
    { key: "lent", label: "Lent out", amountKobo: p.lent },
    { key: "plans", label: "Plans", amountKobo: p.plans },
    { key: "savings", label: "Saving", amountKobo: p.saving },
  ];
  return all.filter((s) => s.amountKobo > 0);
}

export function loanPaymentsMade(loan: LoanRow, currentMonth: Month): number {
  if (currentMonth < loan.firstMonth) return 0;
  const end = loan.cleared && loan.clearedMonth ? loan.clearedMonth : currentMonth;
  const last = end < loan.lastMonth ? end : loan.lastMonth;
  return Math.max(0, monthsBetween(loan.firstMonth, last) + 1);
}

export function loanTotalPayments(loan: LoanRow): number {
  return loan.totalPayments ?? monthsBetween(loan.firstMonth, loan.lastMonth) + 1;
}

export function debtFreeMonth(loans: LoanRow[]): Month | null {
  const open = loans.filter((l) => !l.cleared);
  if (!open.length) return null;
  return open.map((l) => l.lastMonth).sort().at(-1)!;
}
