import { naira } from "./money";
import { addMonths, monthLabel, type Month } from "./months";
import { loanAmountForMonth, loanPaymentsMade, loanTotalPayments, type LoanRow } from "./plan";
import type { MonthFree } from "./loan-advice";

/** One open loan, worked out as if it were cleared this month. */
export interface PayoffOption {
  id: string;
  name: string;
  monthlyKobo: number;
  /** Payments still due after this month. */
  leftAfterNow: number;
  /** What it takes to clear it this month, this month's payment included. */
  payoffKobo: number;
  /** This month's normal payment, already in the plan. */
  thisMonthKobo: number;
  /** The extra money needed now, on top of this month's normal payment. */
  extraKobo: number;
  /** Paid in total if you keep paying monthly, minus the payoff. */
  savedKobo: number;
  /** Future short months this loan's payments make worse, and by how much clearing it helps. */
  shortMonths: number;
  shortCoverKobo: number;
  /** True when the balance was worked out from the payments left, not typed in. */
  estimated: boolean;
  lastMonth: Month;
}

export interface PayoffPick extends PayoffOption {
  reason: string;
}

export interface PayoffAdvice {
  availableKobo: number;
  cushionKobo: number;
  spendableKobo: number;
  picks: PayoffPick[];
  /** Loans worth clearing that the money doesn't reach yet. */
  waiting: (PayoffOption & { needKobo: number })[];
  /** Loans that end this month, so there's nothing to clear early. */
  endingNow: string[];
  totalExtraKobo: number;
  freedNextMonthKobo: number;
  totalSavedKobo: number;
  leftoverKobo: number;
  headline: string;
  tips: string[];
}

export interface PayoffContext {
  loans: LoanRow[];
  currentMonth: Month;
  /** Money the person has now that they could put towards loans (savings by default). */
  availableKobo: number;
  /** Kept back for everyday costs: one month of transport, food, light and utilities. */
  cushionKobo: number;
  /** Free money for the coming months, before any loan is cleared. */
  futureFree: MonthFree[];
}

export function payoffOption(loan: LoanRow, ctx: Pick<PayoffContext, "currentMonth" | "futureFree">): PayoffOption | null {
  const { currentMonth } = ctx;
  if (loan.cleared || loan.lastMonth < currentMonth) return null;
  const total = loanTotalPayments(loan);
  const made = Math.min(total, loanPaymentsMade(loan, currentMonth));
  const leftAfterNow = Math.max(0, total - made);
  const thisMonthKobo = loanAmountForMonth(loan, currentMonth);
  const keepPaying = loan.monthlyKobo * leftAfterNow + thisMonthKobo;
  const estimated = !(loan.balanceKobo > 0);
  // A typed balance is what the lender says clears it; never more than paying it out monthly.
  const payoffKobo = estimated ? keepPaying : Math.min(loan.balanceKobo, keepPaying);
  const extraKobo = Math.max(0, payoffKobo - thisMonthKobo);
  let shortMonths = 0;
  let shortCoverKobo = 0;
  for (const f of ctx.futureFree) {
    if (f.month <= currentMonth || loanAmountForMonth(loan, f.month) === 0 || f.free >= 0) continue;
    shortMonths++;
    shortCoverKobo += Math.min(loanAmountForMonth(loan, f.month), -f.free);
  }
  return {
    id: loan.id,
    name: loan.name,
    monthlyKobo: loan.monthlyKobo,
    leftAfterNow,
    payoffKobo,
    thisMonthKobo,
    extraKobo,
    savedKobo: Math.max(0, keepPaying - payoffKobo),
    shortMonths,
    shortCoverKobo,
    estimated,
    lastMonth: loan.lastMonth,
  };
}

/** Best first: biggest saving per naira, then most shortfall fixed, then most monthly money freed. */
function better(a: PayoffOption, b: PayoffOption) {
  const per = (n: number, o: PayoffOption) => n / Math.max(1, o.extraKobo);
  return (
    per(b.savedKobo, b) - per(a.savedKobo, a) ||
    per(b.shortCoverKobo, b) - per(a.shortCoverKobo, a) ||
    per(b.monthlyKobo, b) - per(a.monthlyKobo, a) ||
    a.extraKobo - b.extraKobo
  );
}

function why(o: PayoffOption) {
  const parts: string[] = [];
  if (o.savedKobo > 0) parts.push(`saves ${naira(o.savedKobo)} you'd otherwise pay`);
  if (o.shortMonths > 0) parts.push(`fixes ${o.shortMonths} month${o.shortMonths === 1 ? "" : "s"} where you'd be short`);
  parts.push(`frees ${naira(o.monthlyKobo)} a month for ${o.leftAfterNow} month${o.leftAfterNow === 1 ? "" : "s"}`);
  return parts.join(", ").replace(/^./, (c) => c.toUpperCase()) + ".";
}

export function adviseLoanPayoff(ctx: PayoffContext): PayoffAdvice {
  const options: PayoffOption[] = [];
  const endingNow: string[] = [];
  for (const l of ctx.loans) {
    const o = payoffOption(l, ctx);
    if (!o) continue;
    if (o.leftAfterNow === 0) endingNow.push(o.name);
    else options.push(o);
  }
  options.sort(better);

  const availableKobo = Math.max(0, ctx.availableKobo);
  const cushionKobo = Math.max(0, Math.min(ctx.cushionKobo, availableKobo));
  const spendableKobo = availableKobo - cushionKobo;
  let room = spendableKobo;
  const picks: PayoffPick[] = [];
  const waiting: PayoffAdvice["waiting"] = [];
  for (const o of options) {
    if (o.extraKobo <= room) {
      picks.push({ ...o, reason: why(o) });
      room -= o.extraKobo;
    } else {
      waiting.push({ ...o, needKobo: o.extraKobo - room });
    }
  }

  const totalExtraKobo = picks.reduce((a, p) => a + p.extraKobo, 0);
  const next = addMonths(ctx.currentMonth, 1);
  const freedNextMonthKobo = picks.reduce((a, p) => a + (p.lastMonth >= next ? p.monthlyKobo : 0), 0);
  const totalSavedKobo = picks.reduce((a, p) => a + p.savedKobo, 0);

  let headline: string;
  if (!options.length) {
    headline = endingNow.length ? "Your loans end this month. Just make the last payment." : "You have no loans to clear.";
  } else if (!picks.length) {
    const first = waiting[0];
    headline =
      spendableKobo <= 0
        ? "Keep your money for now. You need it for everyday costs."
        : `Not yet. You'd need ${naira(first.needKobo)} more to clear ${first.name}.`;
  } else {
    const names = picks.map((p) => p.name);
    const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
    headline = `Clear ${list} using ${naira(totalExtraKobo)}.`;
  }

  const tips: string[] = [];
  if (cushionKobo > 0) tips.push(`We kept ${naira(cushionKobo)} back, one month of transport, food, light and utilities, so clearing loans doesn't leave you broke.`);
  if (picks.length && totalSavedKobo === 0)
    tips.push("Clearing early won't save interest at these balances, it only frees your monthly money. Ask each lender for an early payoff amount. Many take off interest you haven't used yet, and you can put that figure in the loan's balance.");
  if (options.some((o) => o.estimated))
    tips.push("Some balances are worked out from the payments left. Edit a loan and enter the lender's payoff amount for a sharper answer.");
  if (picks.length && freedNextMonthKobo > 0)
    tips.push(`From ${monthLabel(next)} you'd have ${naira(freedNextMonthKobo)} more each month. Put some back into savings to rebuild it.`);

  return {
    availableKobo,
    cushionKobo,
    spendableKobo,
    picks,
    waiting,
    endingNow,
    totalExtraKobo,
    freedNextMonthKobo,
    totalSavedKobo,
    leftoverKobo: room,
    headline,
    tips,
  };
}
