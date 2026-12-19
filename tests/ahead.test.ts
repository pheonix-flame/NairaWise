import { describe, expect, it } from "vitest";
import { adviseMonth, planAhead } from "@/lib/ahead";
import { computeMonth, emptyInput, fixedActive, potBalance, salaryFor, type MonthPlan } from "@/lib/plan";
import { claudeLink, gigPrompt, SIDE_GIGS } from "@/lib/side-gigs";

const N = (naira: number) => Math.round(naira * 100);

/** Just the fields planAhead reads. */
function mp(month: string, free: number, extra: Partial<MonthPlan> = {}): MonthPlan {
  return { month, free: N(free), spent: 0, plans: 0, saving: 0, ahead: 0, ...extra } as MonthPlan;
}

describe("plan ahead", () => {
  it("says everything is safe when no later month is short", () => {
    const a = planAhead({ months: [mp("2026-12", 100000), mp("2027-01", 50000), mp("2027-02", 0)] });
    expect(a.needKobo).toBe(0);
    expect(a.moveKobo).toBe(0);
    expect(a.safeKobo).toBe(N(100000));
    expect(a.earnKobo).toBe(0);
    expect(a.shortMonths).toEqual([]);
  });

  it("moves this month's money to the pot for a short month next (the screenshot case)", () => {
    const a = planAhead({ months: [mp("2026-12", 362872), mp("2027-01", -203128), mp("2027-02", 132010)] });
    expect(a.needKobo).toBe(N(203128));
    expect(a.moveKobo).toBe(N(203128));
    expect(a.freeKobo).toBe(N(159744));
    expect(a.safeKobo).toBe(N(159744));
    expect(a.earnKobo).toBe(0);
    expect(a.shortMonths).toEqual([{ month: "2027-01", shortKobo: N(203128), plansKobo: 0, savingKobo: 0 }]);
  });

  it("counts what's already in the pot", () => {
    const a = planAhead({ months: [mp("2026-12", 159744), mp("2027-01", -203128)], potKobo: N(203128) });
    expect(a.moveKobo).toBe(0);
    expect(a.potKobo).toBe(N(203128));
    expect(a.safeKobo).toBe(N(159744));
  });

  it("lets a month in between cover part of a later gap", () => {
    // Feb is short by 100k; Jan has 60k spare, so December only needs to keep 40k.
    const a = planAhead({ months: [mp("2026-12", 100000), mp("2027-01", 60000), mp("2027-02", -100000)] });
    expect(a.moveKobo).toBe(N(40000));
    expect(a.safeKobo).toBe(N(60000));
  });

  it("uses savings for what the pot can't cover, then says to earn more", () => {
    const a = planAhead({ months: [mp("2026-12", 50000), mp("2027-01", -30000), mp("2027-02", -80000)], savingsKobo: N(40000) });
    expect(a.needKobo).toBe(N(110000));
    expect(a.moveKobo).toBe(N(50000));
    expect(a.safeKobo).toBe(0);
    expect(a.laterFromSavingsKobo).toBe(N(40000));
    expect(a.laterMonth).toBe("2027-02");
    expect(a.earnKobo).toBe(N(20000));
    expect(a.earnMonth).toBe("2027-02");
  });

  it("covers a short month you're in: pot first, then savings, then earn", () => {
    const a = planAhead({ months: [mp("2027-01", -100000), mp("2027-02", 500000)], potKobo: N(30000), potNowKobo: N(30000), savingsKobo: N(50000) });
    expect(a.shortNowKobo).toBe(N(100000));
    expect(a.fromPotKobo).toBe(N(30000));
    expect(a.fromSavingsKobo).toBe(N(50000));
    expect(a.earnKobo).toBe(N(20000));
    expect(a.earnMonth).toBe("2027-01");
  });

  it("takes last month's overspending off what's safe now", () => {
    const last = mp("2026-11", 40000, { spent: N(55000) });
    const a = planAhead({ months: [mp("2026-12", 100000), mp("2027-01", 10000)], lastMonth: last });
    expect(a.lastMonthOverKobo).toBe(N(15000));
    expect(a.safeKobo).toBe(N(85000));
  });

  it("ignores last month when nothing was logged or it stayed within its free money", () => {
    expect(planAhead({ months: [mp("2026-12", 1000)], lastMonth: mp("2026-11", 500, { spent: 0 }) }).lastMonthOverKobo).toBe(0);
    expect(planAhead({ months: [mp("2026-12", 1000)], lastMonth: mp("2026-11", 500, { spent: N(400) }) }).lastMonthOverKobo).toBe(0);
  });

  it("subtracts what you've already spent from the safe amount", () => {
    const a = planAhead({ months: [mp("2026-12", 100000, { spent: N(70000) }), mp("2027-01", -50000)] });
    expect(a.safeLeftKobo).toBe(N(-20000));
  });
});

describe("plan-ahead pot on real months", () => {
  // Salary 500k, food 200k. December has 400k extra pay; January has a 400k plan.
  const base = () =>
    emptyInput({
      salaryKobo: N(500000),
      saveRatePct: 50,
      fixedCosts: [{ id: "f", name: "Food", amountKobo: N(200000), kind: "food" }],
      extraIncome: [{ id: "x", name: "Bonus", amountKobo: N(400000), month: "2026-12", kind: "bonus" }],
      plans: [{ id: "p", name: "Trip", amountKobo: N(400000), month: "2027-01" }],
    });

  it("takes the pot off free money and the savings suggestion, so they add up", () => {
    const before = computeMonth(base(), "2026-12", "2026-12");
    expect(before.spare).toBe(N(700000));
    expect(before.suggested).toBe(N(350000));

    const { plan, advice } = adviseMonth(base(), "2026-12", "2026-12");
    expect(advice!.moveKobo).toBe(N(100000));
    expect(plan.ahead).toBe(N(100000));
    expect(plan.spare).toBe(N(600000));
    expect(plan.suggested).toBe(N(300000));
    expect(plan.free).toBe(N(600000));
    expect(advice!.safeKobo).toBe(N(600000));
  });

  it("stops asking once it's moved, and uses it in the short month", () => {
    const moved = base();
    moved.deposits = [{ id: "d", pot: "ahead", month: "2026-12", amountKobo: N(100000), status: "moved", isAdhoc: false }];
    const dec = adviseMonth(moved, "2026-12", "2026-12");
    expect(dec.advice!.moveKobo).toBe(0);
    expect(dec.advice!.keptKobo).toBe(N(100000));
    expect(dec.plan.free).toBe(N(600000));
    expect(dec.plan.suggested).toBe(N(300000));

    const jan = adviseMonth(moved, "2027-01", "2027-01");
    expect(jan.advice!.shortNowKobo).toBe(N(100000));
    expect(jan.advice!.fromPotKobo).toBe(N(100000));
    expect(jan.advice!.earnKobo).toBe(0);

    moved.withdrawals = [{ id: "w", pot: "ahead", amountKobo: N(100000), takenOn: "2027-01-03", addToMonthIncome: true }];
    const after = adviseMonth(moved, "2027-01", "2027-01");
    expect(after.plan.free).toBe(0);
    expect(after.advice!.shortNowKobo).toBe(0);
    expect(potBalance(moved, "ahead")).toBe(0);
  });

  it("shows a future month what the pot will hold by then", () => {
    const jan = adviseMonth(base(), "2027-01", "2026-12");
    expect(jan.advice!.fromPotKobo).toBe(N(100000));
    expect(jan.advice!.earnKobo).toBe(0);
  });

  it("tells you how much to take from savings, then to earn more", () => {
    const input = base();
    input.extraIncome = [];
    input.plans = [{ id: "p", name: "Urgent repair", amountKobo: N(1000000), month: "2027-01" }];
    input.openingSavingsKobo = N(200000);
    // Dec free 300k; Jan short 700k. Keep 300k; 400k still short; 200k from savings; 200k to earn.
    const { advice } = adviseMonth(input, "2026-12", "2026-12");
    expect(advice!.moveKobo).toBe(N(300000));
    expect(advice!.laterFromSavingsKobo).toBe(N(200000));
    expect(advice!.earnKobo).toBe(N(200000));
    expect(advice!.earnMonth).toBe("2027-01");

    // In January itself, with nothing kept: savings first, then earn.
    const jan = adviseMonth(input, "2027-01", "2027-01");
    expect(jan.advice!.fromSavingsKobo).toBe(N(200000));
    expect(jan.advice!.earnKobo).toBe(N(500000));
  });

  it("leaves past months alone", () => {
    const r = adviseMonth(base(), "2026-11", "2026-12");
    expect(r.advice).toBeNull();
    expect(r.plan.ahead).toBe(0);
  });
});

describe("past months keep the old amounts", () => {
  it("applies a fixed cost only inside its months", () => {
    const f = { id: "f", name: "Transport", amountKobo: 1, kind: "work" as const, fromMonth: "2027-01", toMonth: "2027-03" };
    expect(fixedActive(f, "2026-12")).toBe(false);
    expect(fixedActive(f, "2027-01")).toBe(true);
    expect(fixedActive(f, "2027-03")).toBe(true);
    expect(fixedActive(f, "2027-04")).toBe(false);
    expect(fixedActive({ ...f, fromMonth: null, toMonth: null }, "2020-01")).toBe(true);
  });

  it("uses the old fixed cost for past months after a change", () => {
    const input = emptyInput({
      salaryKobo: N(500000),
      fixedCosts: [
        { id: "old", name: "Transport", amountKobo: N(60000), kind: "work", fromMonth: null, toMonth: "2026-11" },
        { id: "new", name: "Transport", amountKobo: N(80000), kind: "work", fromMonth: "2026-12", toMonth: null },
      ],
    });
    expect(computeMonth(input, "2026-10", "2026-12").work).toBe(N(60000));
    expect(computeMonth(input, "2026-11", "2026-12").work).toBe(N(60000));
    expect(computeMonth(input, "2026-12", "2026-12").work).toBe(N(80000));
    expect(computeMonth(input, "2027-05", "2026-12").work).toBe(N(80000));
  });

  it("uses the salary that applied in each month", () => {
    const input = emptyInput({
      salaryKobo: N(600000),
      salaryHistory: [
        { fromMonth: "0000-01", salaryKobo: N(534000) },
        { fromMonth: "2027-01", salaryKobo: N(600000) },
      ],
    });
    expect(salaryFor(input, "2026-12")).toBe(N(534000));
    expect(salaryFor(input, "2027-01")).toBe(N(600000));
    expect(salaryFor(input, "2027-06")).toBe(N(600000));
    expect(computeMonth(input, "2026-11", "2027-01").income.salary).toBe(N(534000));
    expect(salaryFor(emptyInput({ salaryKobo: N(1) }), "2026-01")).toBe(N(1));
  });
});

describe("side gigs", () => {
  it("only suggests online work", () => {
    expect(SIDE_GIGS.length).toBeGreaterThanOrEqual(8);
    const text = SIDE_GIGS.map((g) => `${g.title} ${g.what}`).join(" ");
    expect(text).not.toMatch(/WAEC|JAMB|POS agent|small chops|zobo|thrift|ushering/i);
    expect(text).toMatch(/YouTube/);
  });

  it("builds a prompt with the shortfall but nothing personal", () => {
    const p = gigPrompt(SIDE_GIGS[0], N(203128), "January 2027");
    expect(p).toContain("₦203,128");
    expect(p).toContain("January 2027");
    expect(p).toContain("Nigeria");
    expect(p).not.toMatch(/salary|@/i);
  });

  it("opens Claude with the prompt filled in", () => {
    const url = claudeLink("a & b\nc");
    expect(url.startsWith("https://claude.ai/new?q=")).toBe(true);
    expect(decodeURIComponent(url.split("q=")[1])).toBe("a & b\nc");
  });
});
