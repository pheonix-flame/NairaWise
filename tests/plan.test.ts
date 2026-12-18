import { describe, expect, it } from "vitest";
import {
  borrowedMonth,
  computeMonth,
  emptyInput,
  loanAmountForMonth,
  projection,
  rentPerMonth,
  savingsBalance,
  savingsHistory,
  suggestSavings,
  type LoanRow,
  type PlanInput,
} from "@/lib/plan";
import { naira, toKobo } from "@/lib/money";

const N = (naira: number) => Math.round(naira * 100);

function loan(p: Partial<LoanRow> & Pick<LoanRow, "id" | "monthlyKobo">): LoanRow {
  return {
    name: p.id,
    balanceKobo: 0,
    firstMonth: "2026-01",
    lastMonth: "2027-12",
    totalPayments: null,
    dueDay: null,
    cleared: false,
    clearedMonth: null,
    payoffKobo: null,
    ...p,
  };
}

function worked(): PlanInput {
  const small = [146118.8, 160852.78, 134060.54, 92117.45].map((payoff, i) =>
    loan({ id: `small${i}`, monthlyKobo: N(20000), cleared: true, clearedMonth: "2026-12", payoffKobo: N(payoff) }),
  );
  return emptyInput({
    salaryKobo: N(534000),
    saveRatePct: 30,
    extraIncome: [{ id: "med", name: "Medical", amountKobo: N(801000), month: "2026-12", kind: "medical" }],
    loans: [...small, loan({ id: "big", name: "QuickCredit", monthlyKobo: N(105827.36), lastMonth: "2027-09" })],
    fixedCosts: [
      { id: "w", name: "Transport", amountKobo: N(100000), kind: "work" },
      { id: "f", name: "Food", amountKobo: N(90000), kind: "food" },
    ],
    plans: [{ id: "p", name: "Christmas", amountKobo: N(220000), month: "2026-12" }],
  });
}

describe("worked example (December 2026)", () => {
  it("matches the spec numbers", () => {
    const input = worked();
    const p = computeMonth(input, "2026-12", "2026-12");
    expect(naira(p.debts.total)).toBe("₦638,977");
    expect(naira(p.base)).toBe("₦596,023");
    expect(naira(p.spare)).toBe("₦286,023");
    expect(p.suggested).toBe(N(143000));
    expect(p.free).toBe(p.spare);

    input.deposits.push({ id: "d", pot: "savings", month: "2026-12", amountKobo: p.suggested, status: "accepted", isAdhoc: false });
    const after = computeMonth(input, "2026-12", "2026-12");
    expect(naira(after.free)).toBe("₦143,023");
    expect(after.saving).toBe(N(143000));
    expect(after.savingAccepted).toBe(true);
    expect(after.status).toBe("covered");
  });
});

describe("income", () => {
  it("adds salary, extra income, money received back and withdrawals marked for the month", () => {
    const input = emptyInput({
      salaryKobo: N(100000),
      extraIncome: [
        { id: "e1", name: "Bonus", amountKobo: N(50000), month: "2026-12", kind: "bonus" },
        { id: "e2", name: "Leave", amountKobo: N(70000), month: "2027-01", kind: "leave" },
      ],
      owedToMe: [
        { id: "o1", name: "Tunde", amountKobo: N(20000), lentOn: null, promisedOn: null, received: true, receivedMonth: "2026-12" },
        { id: "o2", name: "Ada", amountKobo: N(9000), lentOn: null, promisedOn: null, received: false, receivedMonth: null },
      ],
      withdrawals: [
        { id: "w1", pot: "savings", amountKobo: N(15000), takenOn: "2026-12-10", addToMonthIncome: true },
        { id: "w2", pot: "savings", amountKobo: N(5000), takenOn: "2026-12-11", addToMonthIncome: false },
      ],
    });
    const p = computeMonth(input, "2026-12", "2026-12");
    expect(p.income.total).toBe(N(100000 + 50000 + 20000 + 15000));
  });
});

describe("debts", () => {
  it("charges monthly within range, payoff in the cleared month, nothing after", () => {
    const l = loan({ id: "a", monthlyKobo: N(10000), firstMonth: "2026-03", lastMonth: "2027-02", cleared: true, clearedMonth: "2026-10", payoffKobo: N(55000) });
    expect(loanAmountForMonth(l, "2026-02")).toBe(0);
    expect(loanAmountForMonth(l, "2026-03")).toBe(N(10000));
    expect(loanAmountForMonth(l, "2026-09")).toBe(N(10000));
    expect(loanAmountForMonth(l, "2026-10")).toBe(N(55000));
    expect(loanAmountForMonth(l, "2026-11")).toBe(0);
    const open = loan({ id: "b", monthlyKobo: N(10000), firstMonth: "2026-03", lastMonth: "2026-05" });
    expect(loanAmountForMonth(open, "2026-05")).toBe(N(10000));
    expect(loanAmountForMonth(open, "2026-06")).toBe(0);
  });

  it("moves unpaid late borrowed money into the current month", () => {
    const late = { id: "x", name: "Emeka", amountKobo: N(30000), dueMonth: "2026-10", paid: false };
    expect(borrowedMonth(late, "2026-12")).toBe("2026-12");
    expect(borrowedMonth({ ...late, paid: true }, "2026-12")).toBe("2026-10");
    expect(borrowedMonth({ ...late, dueMonth: "2027-02" }, "2026-12")).toBe("2027-02");
    const input = emptyInput({ salaryKobo: N(100000), borrowed: [late] });
    expect(computeMonth(input, "2026-12", "2026-12").debts.total).toBe(N(30000));
    expect(computeMonth(input, "2026-10", "2026-12").debts.total).toBe(0);
  });
});

describe("suggestion and status", () => {
  it("caps at save rate of base and half of spare, rounded down to ₦1,000, never negative", () => {
    expect(suggestSavings(N(100000), N(90000), 30)).toBe(N(30000));
    expect(suggestSavings(N(100000), N(50000), 30)).toBe(N(25000));
    expect(suggestSavings(N(100000), N(57999), 30)).toBe(N(28000));
    expect(suggestSavings(N(100000), N(-5000), 30)).toBe(0);
  });

  it("does not deduct savings until accepted", () => {
    const input = emptyInput({ salaryKobo: N(200000) });
    const p = computeMonth(input, "2026-12", "2026-12");
    expect(p.suggested).toBe(N(60000));
    expect(p.saving).toBe(0);
    expect(p.free).toBe(N(200000));
  });

  it("flags short and tight months", () => {
    const short = computeMonth(
      emptyInput({ salaryKobo: N(100000), fixedCosts: [{ id: "f", name: "Food", amountKobo: N(120000), kind: "food" }] }),
      "2026-12",
      "2026-12",
    );
    expect(short.status).toBe("short");
    expect(short.free).toBe(N(-20000));
    const tight = computeMonth(
      emptyInput({ salaryKobo: N(100000), fixedCosts: [{ id: "f", name: "Food", amountKobo: N(96000), kind: "food" }] }),
      "2026-12",
      "2026-12",
    );
    expect(tight.status).toBe("tight");
  });

  it("takes money lent to friends out of the month it was lent and tracks spending", () => {
    const input = emptyInput({
      salaryKobo: N(100000),
      owedToMe: [{ id: "o", name: "Chioma", amountKobo: N(20000), lentOn: "2026-12-03", promisedOn: null, received: false, receivedMonth: null }],
      spending: [{ id: "s", month: "2026-12", amountKobo: N(7000) }],
    });
    const p = computeMonth(input, "2026-12", "2026-12");
    expect(p.lent).toBe(N(20000));
    expect(p.free).toBe(N(80000));
    expect(p.left).toBe(N(73000));
    expect(computeMonth(input, "2027-01", "2026-12").lent).toBe(0);
  });
});

describe("rent", () => {
  it("sets aside the monthly rent every month", () => {
    const input = emptyInput({ salaryKobo: N(300000), rent: { mode: "monthly", amountKobo: N(80000), nextDue: null, openingKobo: 0 } });
    expect(computeMonth(input, "2026-12", "2026-12").rent).toBe(N(80000));
  });

  it("spreads what's left of yearly rent over the months before it's due", () => {
    const input = emptyInput({
      salaryKobo: N(300000),
      rent: { mode: "yearly", amountKobo: N(1200000), nextDue: "2027-06-01", openingKobo: N(300000) },
    });
    expect(rentPerMonth(input, "2026-12", "2026-12")).toBe(N(150000));
    expect(rentPerMonth(input, "2027-07", "2026-12")).toBe(N(100000));
    expect(rentPerMonth(input, "2026-11", "2026-12")).toBe(0);
  });
});

describe("12-month projection", () => {
  it("returns 12 months in order and clears debts on their last month", () => {
    const input = worked();
    const rows = projection(input, "2026-12", "2026-12");
    expect(rows).toHaveLength(12);
    expect(rows[0].month).toBe("2026-12");
    expect(rows[11].month).toBe("2027-11");
    expect(rows[1].debts.total).toBe(N(105827.36));
    expect(rows[10].debts.total).toBe(0);
    expect(rows[1].income.total).toBe(N(534000));
  });
});

describe("savings balance", () => {
  it("counts opening plus moved deposits minus withdrawals, up to a month", () => {
    const input = emptyInput({
      openingSavingsKobo: N(50000),
      deposits: [
        { id: "a", pot: "savings", month: "2026-10", amountKobo: N(100000), status: "moved", isAdhoc: false },
        { id: "b", pot: "savings", month: "2026-11", amountKobo: N(40000), status: "accepted", isAdhoc: false },
        { id: "c", pot: "savings", month: "2026-12", amountKobo: N(10000), status: "moved", isAdhoc: true },
        { id: "r", pot: "rent", month: "2026-12", amountKobo: N(99000), status: "moved", isAdhoc: false },
      ],
      withdrawals: [{ id: "w", pot: "savings", amountKobo: N(15000), takenOn: "2026-11-05", addToMonthIncome: true }],
    });
    expect(savingsBalance(input)).toBe(N(145000));
    expect(savingsBalance(input, "2026-09")).toBe(N(50000));
    expect(savingsBalance(input, "2026-10")).toBe(N(150000));
    expect(savingsBalance(input, "2026-11")).toBe(N(135000));
    const hist = savingsHistory(input, "2026-12");
    expect(hist).toHaveLength(12);
    expect(hist.at(-1)).toEqual({ month: "2026-12", balance: N(145000), pending: N(40000) });
  });
});

describe("money helpers", () => {
  it("formats and parses naira", () => {
    expect(naira(N(1234567.4))).toBe("₦1,234,567");
    expect(naira(N(-500))).toBe("−₦500");
    expect(toKobo("1,234.50")).toBe(123450);
    expect(toKobo("₦20,000")).toBe(2000000);
    expect(toKobo("abc")).toBeNull();
    expect(toKobo("")).toBeNull();
  });
});
