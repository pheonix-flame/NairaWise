import { describe, expect, it } from "vitest";
import { checkBalance, checkDeposit, checkWithdrawal, serverResult } from "@/lib/verify-rules";

const N = (n: number) => n * 100;

describe("deposit verification", () => {
  const base = { acceptedKobo: N(143000), expectedBalanceKobo: N(178000), amountsSeen: [N(143000), N(178000)], balanceSeenKobo: N(178000), last4Found: true };
  it("passes when amount, balance and last 4 match", () => expect(checkDeposit(base).result).toBe("passed"));
  it("allows ±₦1 on the amount", () => expect(checkDeposit({ ...base, amountsSeen: [N(143001)] }).result).toBe("passed"));
  it("flags a missing amount", () => {
    const v = checkDeposit({ ...base, amountsSeen: [N(100000)] });
    expect(v.result).toBe("flagged");
    expect(v.problems[0]).toContain("₦143,000");
  });
  it("flags a low balance", () => {
    const v = checkDeposit({ ...base, balanceSeenKobo: N(158000) });
    expect(v.problems).toContain("Your bank shows ₦20,000 less than the app.");
  });
  it("flags missing last 4", () => expect(checkDeposit({ ...base, last4Found: false }).result).toBe("flagged"));
});

describe("withdrawal verification", () => {
  const base = { enteredKobo: N(20000), amountTakenSeenKobo: N(20000), expectedBalanceKobo: N(15000), balanceSeenKobo: N(15000), last4Found: true };
  it("passes when the bank shows no more than entered", () => {
    expect(checkWithdrawal(base).result).toBe("passed");
    expect(checkWithdrawal({ ...base, amountTakenSeenKobo: N(18000) }).result).toBe("passed");
  });
  it("flags more taken out than entered", () => {
    const v = checkWithdrawal({ ...base, amountTakenSeenKobo: N(35000) });
    expect(v.result).toBe("flagged");
    expect(v.problems[0]).toBe("You entered ₦20,000 but your bank shows ₦35,000 taken out.");
  });
  it("flags a balance below the app", () => expect(checkWithdrawal({ ...base, balanceSeenKobo: N(14000) }).result).toBe("flagged"));
});

describe("balance check (random checks)", () => {
  it("passes when bank balance ≥ app balance", () => {
    expect(checkBalance({ expectedBalanceKobo: N(100000), balanceSeenKobo: N(100000), last4Found: true }).result).toBe("passed");
    expect(checkBalance({ expectedBalanceKobo: N(100000), balanceSeenKobo: N(250000), last4Found: true }).result).toBe("passed");
  });
  it("flags and shows the gap", () => {
    const v = checkBalance({ expectedBalanceKobo: N(100000), balanceSeenKobo: N(80000), last4Found: true });
    expect(v.result).toBe("flagged");
    expect(v.problems).toEqual(["Your bank shows ₦20,000 less than the app."]);
  });
  it("flags when no balance was found", () => expect(checkBalance({ expectedBalanceKobo: N(1), balanceSeenKobo: null, last4Found: true }).result).toBe("flagged"));
});

describe("server re-check", () => {
  it("never upgrades a flag and re-checks a claimed pass", () => {
    expect(serverResult("flagged", N(100), N(1000))).toBe("flagged");
    expect(serverResult("passed", N(100000), N(50000))).toBe("flagged");
    expect(serverResult("passed", N(100000), N(100000))).toBe("passed");
    expect(serverResult("passed", N(100000), null)).toBe("flagged");
  });
});
