import { addMonths, type Month } from "./months";
import { computeMonth, potBalance, projection, type MonthPlan, type PlanInput } from "./plan";

// Plan ahead: how much of a month's free money to keep in the plan-ahead pot so a
// later month isn't short, what's then safe to spend, and how to cover a month
// that is short (plan-ahead pot first, then savings, then earning more).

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
  /** Free money after what's kept in the plan-ahead pot. */
  freeKobo: number;
  /** Spending logged last month beyond its free money; only for the current month. */
  lastMonthOverKobo: number;
  /** What the later months need from before them, in total. */
  needKobo: number;
  /** Already in (or promised to) the plan-ahead pot for them. */
  potKobo: number;
  /** Kept in the pot from this month already (moved or accepted). */
  keptKobo: number;
  /** Still to move into the pot from this month. */
  moveKobo: number;
  /** What you can spend this month and still cover the months ahead. */
  safeKobo: number;
  spentKobo: number;
  /** Safe amount minus what you've logged as spent (negative means over). */
  safeLeftKobo: number;
  /** Later months that are short on their own. */
  shortMonths: ShortMonth[];
  /** How short this month is on its own. */
  shortNowKobo: number;
  /** To cover this month: take this from the plan-ahead pot… */
  fromPotKobo: number;
  /** …then this from savings. */
  fromSavingsKobo: number;
  /** A later month still short after the pot; take this from savings then. */
  laterFromSavingsKobo: number;
  laterMonth: Month | null;
  /** Still short after the pot and savings: money to earn, and by when. */
  earnKobo: number;
  earnMonth: Month | null;
}

export interface AheadNumbers {
  /** The month looked at first, then the months after it, without suggested set-asides. */
  months: MonthPlan[];
  /** The month before, when the first month is the current one (for overspending). */
  lastMonth?: MonthPlan | null;
  /** Plan-ahead pot money that will be there for these months (moved or promised). */
  potKobo?: number;
  /** Plan-ahead pot money you can take out right now (current month only). */
  potNowKobo?: number;
  savingsKobo?: number;
}

function firstShortAfter(later: MonthPlan[], cover: number): Month | null {
  let run = cover;
  for (const p of later) {
    run += p.free;
    if (run < 0) return p.month;
  }
  return null;
}

/** The maths, on months already worked out. */
export function planAhead({ months, lastMonth = null, potKobo = 0, potNowKobo = potKobo, savingsKobo = 0 }: AheadNumbers): AheadAdvice {
  const [first, ...later] = months;
  const lastMonthOverKobo = lastMonth && lastMonth.spent > 0 ? Math.max(0, lastMonth.spent - Math.max(0, lastMonth.free)) : 0;

  // Money that must come into the later months from before them.
  let need = 0;
  for (let i = later.length - 1; i >= 0; i--) need = Math.max(0, need - later[i].free);

  // This month first: if it's short, the pot, then savings, cover it.
  const shortNowKobo = Math.max(0, -first.free);
  const fromPotKobo = Math.min(shortNowKobo, Math.max(0, potNowKobo));
  const fromSavingsKobo = Math.min(shortNowKobo - fromPotKobo, Math.max(0, savingsKobo));
  const earnNow = shortNowKobo - fromPotKobo - fromSavingsKobo;

  // Then the months ahead: what's in the pot counts, and the rest is moved from this month.
  const potLeft = Math.max(0, potKobo - fromPotKobo);
  const stillNeeded = Math.max(0, need - potLeft);
  const available = Math.max(0, first.free - lastMonthOverKobo);
  const moveKobo = Math.min(stillNeeded, available);
  const uncovered = stillNeeded - moveKobo;

  const savingsLeft = Math.max(0, savingsKobo - fromSavingsKobo);
  const laterFromSavingsKobo = Math.min(uncovered, savingsLeft);
  const earnLater = uncovered - laterFromSavingsKobo;
  const cover = potLeft + moveKobo;

  const freeKobo = first.free - moveKobo;
  const safeKobo = Math.max(0, freeKobo - lastMonthOverKobo);
  const earnKobo = earnNow + earnLater;

  return {
    month: first.month,
    freeKobo,
    lastMonthOverKobo,
    needKobo: need,
    potKobo: potLeft,
    keptKobo: first.ahead ?? 0,
    moveKobo,
    safeKobo,
    spentKobo: first.spent,
    safeLeftKobo: safeKobo - first.spent,
    shortMonths: later
      .filter((m) => m.free < 0)
      .map((m) => ({ month: m.month, shortKobo: -m.free, plansKobo: m.plans, savingKobo: m.saving })),
    shortNowKobo,
    fromPotKobo,
    fromSavingsKobo,
    laterFromSavingsKobo,
    laterMonth: uncovered > 0 ? firstShortAfter(later, cover) : null,
    earnKobo,
    earnMonth: earnNow > 0 ? first.month : earnLater > 0 ? firstShortAfter(later, cover + laterFromSavingsKobo) : null,
  };
}

/** Plan-ahead money promised from a month (accepted) or moved: it's already off that month's free money. */
function potCommitted(input: PlanInput, upTo: Month): number {
  const ins = input.deposits.filter((d) => d.pot === "ahead" && d.month <= upTo).reduce((a, d) => a + d.amountKobo, 0);
  const outs = input.withdrawals.filter((w) => w.pot === "ahead").reduce((a, w) => a + w.amountKobo, 0);
  return ins - outs;
}

/** What the plan-ahead pot will hold when month m starts, after earlier short months have used it. */
function potWhen(input: PlanInput, m: Month, currentMonth: Month): number {
  let pot = potCommitted(input, currentMonth) + (input.aheadPlan?.[currentMonth] ?? 0);
  for (let k = addMonths(currentMonth, 1); k < m; k = addMonths(k, 1)) {
    const p = computeMonth(input, k, currentMonth);
    pot -= Math.min(pot, Math.max(0, -p.free));
    pot += p.ahead;
  }
  return Math.max(0, pot);
}

function adviceFor(input: PlanInput, m: Month, currentMonth: Month) {
  const isCurrent = m === currentMonth;
  const savingsNow = potBalance(input, "savings");
  // Savings accepted but not moved yet will be there too.
  const savingsPending = input.deposits
    .filter((d) => d.pot === "savings" && d.status === "accepted" && d.month <= m)
    .reduce((a, d) => a + d.amountKobo, 0);
  return planAhead({
    months: projection(input, m, currentMonth, 12),
    lastMonth: isCurrent ? computeMonth(input, addMonths(m, -1), currentMonth) : null,
    potKobo: isCurrent ? potCommitted(input, m) : potWhen(input, m, currentMonth),
    potNowKobo: isCurrent ? potBalance(input, "ahead") : potWhen(input, m, currentMonth),
    // You can only take out what's really there now; later on, accepted savings will be there too.
    savingsKobo: isCurrent ? savingsNow : savingsNow + savingsPending,
  });
}

/**
 * Works out the month you're looking at with the plan-ahead pot taken into account,
 * so the free money and the savings suggestion both leave room for later months.
 * Returns the input with the suggestion added, to use for the rest of the page.
 */
export function adviseMonth(input: PlanInput, m: Month, currentMonth: Month) {
  if (m < currentMonth) return { input, advice: null, plan: computeMonth(input, m, currentMonth) };

  // This month's suggestion goes in first, so a later month you look at counts it as in the pot.
  const current = adviceFor(input, currentMonth, currentMonth);
  const aheadPlan: Partial<Record<Month, number>> = current.moveKobo > 0 ? { [currentMonth]: current.moveKobo } : {};
  let advice = current;
  if (m !== currentMonth) {
    advice = adviceFor({ ...input, aheadPlan }, m, currentMonth);
    if (advice.moveKobo > 0) aheadPlan[m] = advice.moveKobo;
  }
  const withPlan: PlanInput = { ...input, aheadPlan };
  return { input: withPlan, advice, plan: computeMonth(withPlan, m, currentMonth) };
}
