export const TOLERANCE_KOBO = 100;

export type CheckResult = "passed" | "flagged";

export interface DepositCheck {
  acceptedKobo: number;
  expectedBalanceKobo: number;
  amountsSeen: number[];
  balanceSeenKobo: number | null;
  last4Found: boolean;
}

export interface Verdict {
  result: CheckResult;
  problems: string[];
}

import { naira } from "./money";

export function checkDeposit(c: DepositCheck): Verdict {
  const problems: string[] = [];
  if (!c.amountsSeen.some((a) => Math.abs(a - c.acceptedKobo) <= TOLERANCE_KOBO)) {
    problems.push(`We couldn't find ${naira(c.acceptedKobo)} on the screenshot.`);
  }
  problems.push(...balanceProblems(c.balanceSeenKobo, c.expectedBalanceKobo));
  if (!c.last4Found) problems.push("The last 4 digits of your savings account aren't on it.");
  return { result: problems.length ? "flagged" : "passed", problems };
}

export interface WithdrawalCheck {
  enteredKobo: number;
  amountTakenSeenKobo: number | null;
  expectedBalanceKobo: number;
  balanceSeenKobo: number | null;
  last4Found: boolean;
}

export function checkWithdrawal(c: WithdrawalCheck): Verdict {
  const problems: string[] = [];
  if (c.amountTakenSeenKobo !== null && c.amountTakenSeenKobo > c.enteredKobo + TOLERANCE_KOBO) {
    problems.push(`You entered ${naira(c.enteredKobo)} but your bank shows ${naira(c.amountTakenSeenKobo)} taken out.`);
  }
  problems.push(...balanceProblems(c.balanceSeenKobo, c.expectedBalanceKobo));
  if (!c.last4Found) problems.push("The last 4 digits of your savings account aren't on it.");
  return { result: problems.length ? "flagged" : "passed", problems };
}

export interface BalanceCheck {
  expectedBalanceKobo: number;
  balanceSeenKobo: number | null;
  last4Found: boolean;
}

export function checkBalance(c: BalanceCheck): Verdict {
  const problems = balanceProblems(c.balanceSeenKobo, c.expectedBalanceKobo);
  if (!c.last4Found) problems.push("The last 4 digits of your savings account aren't on it.");
  return { result: problems.length ? "flagged" : "passed", problems };
}

export function balanceProblems(seen: number | null, expected: number): string[] {
  if (seen === null) return ["We couldn't find a balance on it."];
  if (seen + TOLERANCE_KOBO < expected) return [`Your bank shows ${naira(expected - seen)} less than the app.`];
  return [];
}

export function serverResult(
  claimed: CheckResult,
  expectedBalanceKobo: number,
  balanceSeenKobo: number | null | undefined,
): CheckResult {
  if (claimed === "flagged") return "flagged";
  if (balanceSeenKobo === null || balanceSeenKobo === undefined) return "flagged";
  return balanceSeenKobo + TOLERANCE_KOBO >= expectedBalanceKobo ? "passed" : "flagged";
}
