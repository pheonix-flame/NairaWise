import { describe, expect, it } from "vitest";
import { payWindow, salaryState } from "@/lib/payday";
import { adviseExtraPay } from "@/lib/advice";
import { adviseLoan, flatMonthly } from "@/lib/loan-advice";

const N = (n: number) => n * 100;

describe("payday window", () => {
  it("Sunday 20 Dec 2026 starts on Friday 18th; Friday 25th stays", () => {
    expect(payWindow("2026-12", 20, 25)).toEqual({ start: "2026-12-18", end: "2026-12-25" });
  });
  it("moves a Saturday/Sunday start back to Friday and a weekend end forward to Monday", () => {
    expect(payWindow("2026-06", 20, 25).start).toBe("2026-06-19");
    expect(payWindow("2026-09", 20, 25).start).toBe("2026-09-18");
    expect(payWindow("2026-10", 20, 25).end).toBe("2026-10-26");
    expect(payWindow("2026-04", 20, 25).end).toBe("2026-04-27");
  });
  it("tracks salary state", () => {
    const w = { start: "2026-12-18", end: "2026-12-25" };
    expect(salaryState("2026-12-10", w, false)).toBe("not_yet");
    expect(salaryState("2026-12-20", w, false)).toBe("expected");
    expect(salaryState("2026-12-28", w, false)).toBe("late");
    expect(salaryState("2026-12-28", w, true)).toBe("received");
  });
});

describe("extra pay advice", () => {
  it("covers shortfall, tops up rent, then splits savings and enjoyment", () => {
    const a = adviseExtraPay(N(801000), N(700000), N(50000));
    expect(a.coverShortfall).toBe(N(101000));
    expect(a.rentTopUp).toBe(N(50000));
    expect(a.save).toBe(N(325000));
    expect(a.enjoy).toBe(N(325000));
    expect(a.coverShortfall + a.rentTopUp + a.save + a.enjoy).toBe(N(801000));
  });
  it("splits everything when the month is fine", () => {
    const a = adviseExtraPay(N(101000), N(300000), 0);
    expect(a.save).toBe(N(50000));
    expect(a.enjoy).toBe(N(51000));
  });
});

describe("quick loan advice", () => {
  const ctx = {
    startMonth: "2027-01",
    futureFree: Array.from({ length: 6 }, (_, i) => ({ month: `2027-0${i + 1}`, free: N(150000) })),
    salaryKobo: N(534000),
    existingMonthlyDebtKobo: N(105827),
    savingsKobo: N(20000),
  };
  it("computes flat monthly repayments", () => {
    expect(flatMonthly(N(100000), 5, 4)).toBe(N(30000));
  });
  it("says no when it makes months short or interest is very high", () => {
    const a = adviseLoan({ amountKobo: N(500000), monthlyRatePct: 15, months: 3 }, ctx);
    expect(a.verdict).toBe("bad");
    expect(a.monthlyKobo).toBe(N(241666.67));
    expect(a.impact[0].freeAfter).toBeLessThan(0);
    expect(a.reasons.join(" ")).toMatch(/short/);
  });
  it("warns on high interest that still fits", () => {
    const a = adviseLoan({ amountKobo: N(100000), monthlyRatePct: 5, months: 4 }, ctx);
    expect(a.verdict).toBe("careful");
    expect(a.totalInterestKobo).toBe(N(20000));
  });
  it("is fine with a cheap loan that fits", () => {
    const a = adviseLoan({ amountKobo: N(60000), monthlyRatePct: 1, months: 6 }, ctx);
    expect(a.verdict).toBe("ok");
    expect(a.lastMonth).toBe("2027-06");
  });
  it("uses the monthly amount the user enters", () => {
    const a = adviseLoan({ amountKobo: N(100000), monthlyRatePct: 0, months: 2, monthlyKobo: N(60000) }, ctx);
    expect(a.totalInterestKobo).toBe(N(20000));
  });
});

import { checkDueBy, needsReminder, shouldOpenCheck } from "@/lib/checks";

describe("random savings checks", () => {
  const now = new Date("2026-12-18T06:00:00Z");
  const base = { savingsKobo: 100, hasOpenCheck: false, lastCheckAt: null, now, random: 0.01 };
  it("opens with probability 1/12 when eligible", () => {
    expect(shouldOpenCheck(base)).toBe(true);
    expect(shouldOpenCheck({ ...base, random: 1 / 12 })).toBe(false);
  });
  it("needs savings, no open check and 10 days since the last", () => {
    expect(shouldOpenCheck({ ...base, savingsKobo: 0 })).toBe(false);
    expect(shouldOpenCheck({ ...base, hasOpenCheck: true })).toBe(false);
    expect(shouldOpenCheck({ ...base, lastCheckAt: new Date("2026-12-10T06:00:00Z") })).toBe(false);
    expect(shouldOpenCheck({ ...base, lastCheckAt: new Date("2026-12-08T06:00:00Z") })).toBe(true);
  });
  it("is due in 3 days and reminds once after that", () => {
    const dueBy = checkDueBy(now);
    expect(dueBy.toISOString()).toBe("2026-12-21T06:00:00.000Z");
    expect(needsReminder({ status: "open", reminded: false, dueBy }, new Date("2026-12-20T06:00:00Z"))).toBe(false);
    expect(needsReminder({ status: "open", reminded: false, dueBy }, new Date("2026-12-21T06:00:00Z"))).toBe(true);
    expect(needsReminder({ status: "open", reminded: true, dueBy }, new Date("2026-12-22T06:00:00Z"))).toBe(false);
    expect(needsReminder({ status: "passed", reminded: false, dueBy }, new Date("2026-12-22T06:00:00Z"))).toBe(false);
  });
});
