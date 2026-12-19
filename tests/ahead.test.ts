import { describe, expect, it } from "vitest";
import { planAhead } from "@/lib/ahead";
import { computeMonth, emptyInput, fixedActive, projection, salaryFor, type MonthPlan } from "@/lib/plan";
import { claudeLink, gigPrompt, SIDE_GIGS } from "@/lib/side-gigs";

const N = (naira: number) => Math.round(naira * 100);

/** Just the fields planAhead reads. */
function mp(month: string, free: number, extra: Partial<MonthPlan> = {}): MonthPlan {
  return { month, free: N(free), spent: 0, plans: 0, saving: 0, ...extra } as MonthPlan;
}

describe("plan ahead", () => {
  it("says everything is safe when no later month is short", () => {
    const a = planAhead([mp("2026-12", 100000), mp("2027-01", 50000), mp("2027-02", 0)]);
    expect(a.keepKobo).toBe(0);
    expect(a.safeKobo).toBe(N(100000));
    expect(a.uncoveredKobo).toBe(0);
    expect(a.shortMonths).toEqual([]);
  });

  it("keeps this month's money for a short month next (the screenshot case)", () => {
    const a = planAhead([mp("2026-12", 362872), mp("2027-01", -203128), mp("2027-02", 132010)]);
    expect(a.keepKobo).toBe(N(203128));
    expect(a.safeKobo).toBe(N(159744));
    expect(a.uncoveredKobo).toBe(0);
    expect(a.shortMonths).toEqual([{ month: "2027-01", shortKobo: N(203128), plansKobo: 0, savingKobo: 0 }]);
  });

  it("lets a month in between cover part of a later gap", () => {
    // Feb is short by 100k; Jan has 60k spare, so December only needs to keep 40k.
    const a = planAhead([mp("2026-12", 100000), mp("2027-01", 60000), mp("2027-02", -100000)]);
    expect(a.keepKobo).toBe(N(40000));
    expect(a.safeKobo).toBe(N(60000));
  });

  it("flags money you can't cover and when it runs out", () => {
    const a = planAhead([mp("2026-12", 50000), mp("2027-01", -30000), mp("2027-02", -80000)]);
    expect(a.keepKobo).toBe(N(110000));
    expect(a.safeKobo).toBe(0);
    expect(a.uncoveredKobo).toBe(N(60000));
    expect(a.firstUncoveredMonth).toBe("2027-02");
  });

  it("treats a short month you're looking at as uncovered at once", () => {
    const a = planAhead([mp("2027-01", -20000), mp("2027-02", 500000)]);
    expect(a.uncoveredKobo).toBe(N(20000));
    expect(a.firstUncoveredMonth).toBe("2027-01");
  });

  it("takes last month's overspending off what's safe now", () => {
    const last = mp("2026-11", 40000, { spent: N(55000) });
    const a = planAhead([mp("2026-12", 100000), mp("2027-01", 10000)], last);
    expect(a.lastMonthOverKobo).toBe(N(15000));
    expect(a.safeKobo).toBe(N(85000));
  });

  it("ignores last month when nothing was logged or it stayed within its free money", () => {
    expect(planAhead([mp("2026-12", 1000)], mp("2026-11", 500, { spent: 0 })).lastMonthOverKobo).toBe(0);
    expect(planAhead([mp("2026-12", 1000)], mp("2026-11", 500, { spent: N(400) })).lastMonthOverKobo).toBe(0);
  });

  it("subtracts what you've already spent from the safe amount", () => {
    const a = planAhead([mp("2026-12", 100000, { spent: N(70000) }), mp("2027-01", -50000)]);
    expect(a.safeLeftKobo).toBe(N(-20000));
  });

  it("works on a real projection", () => {
    const input = emptyInput({
      salaryKobo: N(300000),
      fixedCosts: [{ id: "f", name: "Food", amountKobo: N(100000), kind: "food" }],
      plans: [{ id: "p", name: "Trip", amountKobo: N(400000), month: "2027-01" }],
    });
    const a = planAhead(projection(input, "2026-12", "2026-12", 12));
    expect(a.shortMonths[0]).toEqual({ month: "2027-01", shortKobo: N(200000), plansKobo: N(400000), savingKobo: 0 });
    expect(a.keepKobo).toBe(N(200000));
    expect(a.safeKobo).toBe(0);
    expect(a.uncoveredKobo).toBe(0);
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
