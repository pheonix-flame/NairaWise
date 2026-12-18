import { naira } from "./money";
import { addMonths, monthLabel, type Month } from "./months";

export interface LoanIdea {
  amountKobo: number;
  monthlyRatePct: number;
  months: number;
  monthlyKobo?: number | null;
}

export interface MonthFree {
  month: Month;
  free: number;
}

export interface LoanContext {
  startMonth: Month;
  futureFree: MonthFree[];
  salaryKobo: number;
  existingMonthlyDebtKobo: number;
  savingsKobo: number;
}

export type Verdict = "bad" | "careful" | "ok";

export interface LoanAdvice {
  monthlyKobo: number;
  totalRepayKobo: number;
  totalInterestKobo: number;
  yearlyRatePct: number;
  lastMonth: Month;
  impact: { month: Month; freeBefore: number; freeAfter: number }[];
  verdict: Verdict;
  headline: string;
  reasons: string[];
  tips: string[];
}

export function flatMonthly(amountKobo: number, monthlyRatePct: number, months: number) {
  return Math.round(amountKobo / months + (amountKobo * monthlyRatePct) / 100);
}

export function adviseLoan(idea: LoanIdea, ctx: LoanContext): LoanAdvice {
  const months = Math.max(1, Math.round(idea.months));
  const monthlyKobo = idea.monthlyKobo && idea.monthlyKobo > 0 ? idea.monthlyKobo : flatMonthly(idea.amountKobo, idea.monthlyRatePct, months);
  const totalRepayKobo = monthlyKobo * months;
  const totalInterestKobo = Math.max(0, totalRepayKobo - idea.amountKobo);
  const effectiveMonthly = idea.amountKobo > 0 ? (totalInterestKobo / idea.amountKobo / months) * 100 : 0;
  const yearlyRatePct = Math.round(effectiveMonthly * 12 * 10) / 10;
  const lastMonth = addMonths(ctx.startMonth, months - 1);

  const freeByMonth = new Map(ctx.futureFree.map((f) => [f.month, f.free]));
  const impact = Array.from({ length: months }, (_, i) => {
    const month = addMonths(ctx.startMonth, i);
    const freeBefore = freeByMonth.get(month) ?? ctx.futureFree.at(-1)?.free ?? 0;
    return { month, freeBefore, freeAfter: freeBefore - monthlyKobo };
  });

  const bad: string[] = [];
  const careful: string[] = [];
  const shortMonths = impact.filter((m) => m.freeAfter < 0);
  if (shortMonths.length) {
    const worst = shortMonths.reduce((a, b) => (b.freeAfter < a.freeAfter ? b : a));
    bad.push(
      `You'd be short in ${shortMonths.length} of ${months} months (worst: ${naira(-worst.freeAfter)} short in ${monthLabel(worst.month)}).`,
    );
  }
  if (effectiveMonthly >= 10) bad.push(`The interest is very high: about ${effectiveMonthly.toFixed(1)}% a month (${yearlyRatePct}% a year).`);
  else if (effectiveMonthly >= 4) careful.push(`The interest is high: about ${effectiveMonthly.toFixed(1)}% a month (${yearlyRatePct}% a year).`);

  const debtShare = ctx.salaryKobo > 0 ? ((ctx.existingMonthlyDebtKobo + monthlyKobo) / ctx.salaryKobo) * 100 : 100;
  if (debtShare > 50) bad.push(`Loan payments would take ${Math.round(debtShare)}% of your salary.`);
  else if (debtShare > 33) careful.push(`Loan payments would take ${Math.round(debtShare)}% of your salary.`);

  const tightMonths = impact.filter((m) => m.freeAfter >= 0 && m.freeAfter < ctx.salaryKobo * 0.05);
  if (tightMonths.length) careful.push(`${tightMonths.length} month${tightMonths.length === 1 ? "" : "s"} would be very tight.`);

  const tips: string[] = [];
  if (ctx.savingsKobo >= idea.amountKobo) {
    careful.push("You already have enough in savings to cover this.");
    tips.push(`Using your savings instead would save you ${naira(totalInterestKobo)} in interest.`);
  }
  const saveInstead = Math.ceil(idea.amountKobo / months / 100000) * 100000;
  tips.push(`Saving ${naira(saveInstead)} a month for ${months} month${months === 1 ? "" : "s"} gets you the same money with no interest.`);
  if (totalInterestKobo > 0) tips.push(`This loan costs ${naira(totalInterestKobo)} on top of what you borrow.`);

  const verdict: Verdict = bad.length ? "bad" : careful.length ? "careful" : "ok";
  const headline =
    verdict === "bad" ? "Not a good idea" : verdict === "careful" ? "Think twice" : "Looks manageable";
  const reasons = [...bad, ...careful];
  if (verdict === "ok") reasons.push("You stay covered every month and the cost is reasonable.");
  return { monthlyKobo, totalRepayKobo, totalInterestKobo, yearlyRatePct, lastMonth, impact, verdict, headline, reasons, tips };
}
