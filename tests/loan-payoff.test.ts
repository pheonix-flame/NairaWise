import { describe, expect, it } from "vitest";
import { adviseLoanPayoff, payoffOption } from "@/lib/loan-payoff";
import type { LoanRow } from "@/lib/plan";

const N = (n: number) => n * 100;
const NOW = "2026-12";

function loan(id: string, over: Partial<LoanRow> = {}): LoanRow {
  return {
    id,
    name: id,
    monthlyKobo: N(20000),
    balanceKobo: 0,
    firstMonth: "2026-07",
    lastMonth: "2027-05",
    totalPayments: null,
    dueDay: null,
    cleared: false,
    clearedMonth: null,
    payoffKobo: null,
    ...over,
  };
}

const ctx = (loans: LoanRow[], availableKobo: number, extra: Partial<Parameters<typeof adviseLoanPayoff>[0]> = {}) => ({
  loans,
  currentMonth: NOW,
  availableKobo,
  cushionKobo: N(50000),
  futureFree: [],
  ...extra,
});

describe("payoff option", () => {
  it("counts this month's payment plus the months after it", () => {
    // Dec 2026 – May 2027: this month + 5 left.
    const o = payoffOption(loan("A"), { currentMonth: NOW, futureFree: [] })!;
    expect(o.leftAfterNow).toBe(5);
    expect(o.thisMonthKobo).toBe(N(20000));
    expect(o.payoffKobo).toBe(N(120000));
    expect(o.extraKobo).toBe(N(100000));
    expect(o.savedKobo).toBe(0);
    expect(o.estimated).toBe(true);
  });

  it("uses the lender's payoff balance and shows what it saves", () => {
    const o = payoffOption(loan("A", { balanceKobo: N(90000) }), { currentMonth: NOW, futureFree: [] })!;
    expect(o.payoffKobo).toBe(N(90000));
    expect(o.extraKobo).toBe(N(70000));
    expect(o.savedKobo).toBe(N(30000));
  });

  it("never asks for more than paying it out monthly would cost", () => {
    const o = payoffOption(loan("A", { balanceKobo: N(500000) }), { currentMonth: NOW, futureFree: [] })!;
    expect(o.payoffKobo).toBe(N(120000));
  });

  it("skips cleared and finished loans, and counts short months it causes", () => {
    expect(payoffOption(loan("A", { cleared: true, clearedMonth: "2026-10", payoffKobo: N(1) }), { currentMonth: NOW, futureFree: [] })).toBeNull();
    expect(payoffOption(loan("A", { lastMonth: "2026-11" }), { currentMonth: NOW, futureFree: [] })).toBeNull();
    const o = payoffOption(loan("A"), {
      currentMonth: NOW,
      futureFree: [
        { month: "2027-01", free: N(-5000) },
        { month: "2027-02", free: N(-50000) },
        { month: "2027-03", free: N(10000) },
        { month: "2027-07", free: N(-90000) },
      ],
    })!;
    expect(o.shortMonths).toBe(2);
    expect(o.shortCoverKobo).toBe(N(5000) + N(20000));
  });
});

describe("which loans to clear", () => {
  const cheap = loan("Cheap", { balanceKobo: N(110000) }); // needs 90k extra, saves 10k
  const dear = loan("Dear", { balanceKobo: N(80000) }); // needs 60k extra, saves 40k

  it("clears the one that saves most per naira first, keeping a month's costs back", () => {
    const a = adviseLoanPayoff(ctx([cheap, dear], N(150000)));
    expect(a.spendableKobo).toBe(N(100000));
    expect(a.picks.map((p) => p.name)).toEqual(["Dear"]);
    expect(a.waiting.map((w) => [w.name, w.needKobo])).toEqual([["Cheap", N(50000)]]);
    expect(a.totalExtraKobo).toBe(N(60000));
    expect(a.totalSavedKobo).toBe(N(40000));
    expect(a.freedNextMonthKobo).toBe(N(20000));
    expect(a.headline).toBe("Clear Dear using ₦60,000.");
  });

  it("clears both when the money reaches", () => {
    const a = adviseLoanPayoff(ctx([cheap, dear], N(200000)));
    expect(a.picks.map((p) => p.name)).toEqual(["Dear", "Cheap"]);
    expect(a.leftoverKobo).toBe(0);
    expect(a.headline).toBe("Clear Dear and Cheap using ₦150,000.");
  });

  it("puts a loan that makes later months short ahead of one that doesn't", () => {
    const a = adviseLoanPayoff(
      ctx([loan("Calm"), loan("Pinch")], N(500000), {
        futureFree: [{ month: "2027-02", free: N(-15000) }],
        loans: [loan("Calm", { firstMonth: "2026-12", lastMonth: "2027-01", monthlyKobo: N(40000) }), loan("Pinch", { monthlyKobo: N(20000) })],
      }),
    );
    expect(a.picks[0].name).toBe("Pinch");
    expect(a.picks[0].reason).toContain("Fixes 1 month where you'd be short");
    expect(a.tips.join(" ")).toContain("early payoff amount");
  });

  it("says to keep the money when it doesn't cover a month's costs", () => {
    const a = adviseLoanPayoff(ctx([dear], N(40000)));
    expect(a.cushionKobo).toBe(N(40000));
    expect(a.picks).toEqual([]);
    expect(a.headline).toBe("Keep your money for now. You need it for everyday costs.");
  });

  it("leaves a loan that ends this month alone", () => {
    const a = adviseLoanPayoff(ctx([loan("Last", { lastMonth: NOW })], N(500000)));
    expect(a.endingNow).toEqual(["Last"]);
    expect(a.picks).toEqual([]);
    expect(a.headline).toBe("Your loans end this month. Just make the last payment.");
  });
});
