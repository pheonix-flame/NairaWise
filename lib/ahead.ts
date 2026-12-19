import type { Month } from "./months";
import type { MonthPlan } from "./plan";

// Plan ahead: how much of a month's free money is safe to spend without leaving
// a later month short. Works backwards from the last month we can see.

export interface ShortMonth {
  month: Month;
  /** How much the month is short on its own. */
  shortKobo: number;
  /** Plans in that month (could be moved or cut). */
  plansKobo: number;
  /** Savings accepted in that month (could be lowered). */
  savingKobo: number;
}

export interface AheadAdvice {
  month: Month;
  freeKobo: number;
  /** Spending logged last month beyond its free money; only for the current month. */
  lastMonthOverKobo: number;
  /** Free money to keep from this month for later months. */
  keepKobo: number;
  /** What you can spend this month and still cover the months ahead. */
  safeKobo: number;
  spentKobo: number;
  /** Safe amount minus what you've logged as spent (negative means over). */
  safeLeftKobo: number;
  /** Later months that are short on their own. */
  shortMonths: ShortMonth[];
  /** Still short even if nothing more is spent from now. */
  uncoveredKobo: number;
  /** First month that runs out of money if nothing more is spent. */
  firstUncoveredMonth: Month | null;
}

/**
 * @param months the month being looked at first, then the months after it (in order)
 * @param lastMonth the month before, when the first month is the current one (for overspending)
 */
export function planAhead(months: MonthPlan[], lastMonth: MonthPlan | null = null): AheadAdvice {
  const [first, ...later] = months;
  const lastMonthOverKobo = lastMonth && lastMonth.spent > 0 ? Math.max(0, lastMonth.spent - Math.max(0, lastMonth.free)) : 0;

  // Money that must come into each later month from before it.
  let need = 0;
  for (let i = later.length - 1; i >= 0; i--) need = Math.max(0, need - later[i].free);
  const keepKobo = need;

  const available = first.free - lastMonthOverKobo;
  const safeKobo = Math.max(0, available - keepKobo);
  const uncoveredKobo = Math.max(0, keepKobo - available);

  let firstUncoveredMonth: Month | null = null;
  let running = available;
  if (running < 0) firstUncoveredMonth = first.month;
  for (const m of later) {
    if (firstUncoveredMonth) break;
    running += m.free;
    if (running < 0) firstUncoveredMonth = m.month;
  }

  return {
    month: first.month,
    freeKobo: first.free,
    lastMonthOverKobo,
    keepKobo,
    safeKobo,
    spentKobo: first.spent,
    safeLeftKobo: safeKobo - first.spent,
    shortMonths: later
      .filter((m) => m.free < 0)
      .map((m) => ({ month: m.month, shortKobo: -m.free, plansKobo: m.plans, savingKobo: m.saving })),
    uncoveredKobo,
    firstUncoveredMonth,
  };
}
