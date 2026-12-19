import { describe, expect, it } from "vitest";
import { analyse, extractAmounts, findAmountOut, findBalance, hasLast4 } from "@/lib/parse";

const N = (n: number) => Math.round(n * 100);

const gtbank = `GTWorld
Savings Account
0123451234
Available Balance
₦235,000.00
Ledger Balance
₦235,000.00
Last login 18 Dec 2026 07:42`;

const access = `Access Bank
Account Number ****1234
SAVINGS
Avail. Bal: NGN 178,000.00
Book Balance NGN 178,000.00`;

const opay = `OPay
Transfer Successful
-₦20,000.00
To: CHIOMA OKAFOR
Account balance: ₦143,000.00
Sender A/C: 812****1234
Transaction Date Dec 12, 2026 10:15:33`;

const kuda = `Kuda
Spend Account •••• 1234
Total Balance
N 98,500.50
Money out
N35,000.00
Today, 14:02 Airtime`;

const piggy = `PiggyVest
Savings balance
#1,250,000
Interest earned #12,540.50
Account: xxxx1234`;

const statement = `ZENITH BANK PLC
STATEMENT OF ACCOUNT
Account Number: 2081231234  Account Type: SAVINGS
Period: 01-Nov-2026 to 30-Nov-2026
Opening Balance 100,000.00
Date        Description                 Debit        Credit       Balance
03-Nov-2026 TRF FROM SALARY                          143,000.00   243,000.00
10-Nov-2026 POS PURCHASE              15,000.00                   228,000.00
Closing Balance 228,000.00
Page 1 of 2
Opening Balance 228,000.00
Closing Balance 231,450.75`;

describe("amount extraction", () => {
  it("reads naira amounts in common formats", () => {
    expect(extractAmounts("₦1,234,567.89 and NGN 1,234,567 and 1,234,567.00").map((a) => a.kobo)).toEqual([
      N(1234567.89),
      N(1234567),
      N(1234567),
    ]);
  });
  it("ignores account-number-length digit runs and masked digits", () => {
    expect(extractAmounts("Account 0123456789 ****1234 2026")).toEqual([]);
  });
  it("does not treat month names ending in N as naira", () => {
    expect(extractAmounts("JAN 2026 and JUN 15")).toEqual([]);
  });
});

describe("balance", () => {
  it("GTBank: available balance", () => expect(findBalance(gtbank)).toBe(N(235000)));
  it("Access: avail. bal", () => expect(findBalance(access)).toBe(N(178000)));
  it("Opay: account balance, not the transfer amount", () => expect(findBalance(opay)).toBe(N(143000)));
  it("Kuda: total balance", () => expect(findBalance(kuda)).toBe(N(98500.5)));
  it("PiggyVest: savings balance", () => expect(findBalance(piggy)).toBe(N(1250000)));
  it("statement: the last closing balance", () => expect(findBalance(statement)).toBe(N(231450.75)));
  it("nothing to find", () => expect(findBalance("hello")).toBeNull());
});

describe("amount taken out", () => {
  it("prefers a negative amount", () => expect(findAmountOut(opay, N(143000))).toBe(N(20000)));
  it("reads 'money out'", () => expect(findAmountOut(kuda, N(98500.5))).toBe(N(35000)));
});

describe("last 4 digits", () => {
  it("finds masked, full and labelled forms", () => {
    expect(hasLast4(gtbank, "1234")).toBe(true);
    expect(hasLast4(access, "1234")).toBe(true);
    expect(hasLast4(opay, "1234")).toBe(true);
    expect(hasLast4(kuda, "1234")).toBe(true);
    expect(hasLast4(piggy, "1234")).toBe(true);
    expect(hasLast4(statement, "1234")).toBe(true);
  });
  it("rejects other accounts", () => {
    expect(hasLast4(gtbank, "9876")).toBe(false);
    expect(hasLast4("Balance ₦1,234.00", "1234")).toBe(false);
  });
});

describe("analyse", () => {
  it("bundles the numbers only", () => {
    const r = analyse(opay, "1234");
    expect(r.balanceKobo).toBe(N(143000));
    expect(r.amountOutKobo).toBe(N(20000));
    expect(r.last4Found).toBe(true);
    expect(r.amountsKobo).toContain(N(20000));
  });
});
