import { describe, expect, it } from "vitest";
import { buildDigest, type DigestInput } from "@/lib/digest";
import { emptyInput } from "@/lib/plan";

const N = (n: number) => Math.round(n * 100);

function base(p: Partial<DigestInput> = {}): DigestInput {
  return {
    input: emptyInput({ salaryKobo: N(534000) }),
    today: "2026-12-28",
    payDayFrom: 20,
    payDayTo: 25,
    salaryReceivedThisMonth: true,
    accepted: [],
    checkOpened: null,
    checkReminder: null,
    lastSent: () => null,
    ...p,
  };
}

const loan = {
  id: "l1",
  name: "QuickCredit",
  monthlyKobo: N(105827.36),
  balanceKobo: N(1056557),
  firstMonth: "2026-01",
  lastMonth: "2027-09",
  totalPayments: null,
  dueDay: 31,
  cleared: false,
  clearedMonth: null,
  payoffKobo: null,
};

describe("daily digest", () => {
  it("writes the loan line 3 days before and on the day", () => {
    const d = base({ input: emptyInput({ salaryKobo: N(534000), loans: [loan] }) });
    expect(buildDigest(d).map((l) => l.text)).toContain("QuickCredit ₦1,056,557: ₦105,827 due on 31 Dec");
    expect(buildDigest({ ...d, today: "2026-12-31" }).map((l) => l.text)).toContain("QuickCredit ₦1,056,557: ₦105,827 due today");
    expect(buildDigest({ ...d, today: "2026-12-29" }).filter((l) => l.kind === "loan_due")).toHaveLength(0);
  });

  it("asks people and reminds about borrowed money, at most weekly", () => {
    const input = emptyInput({
      salaryKobo: N(534000),
      owedToMe: [{ id: "o", name: "Tunde", amountKobo: N(50000), lentOn: null, promisedOn: "2026-11-20", received: false, receivedMonth: null }],
      borrowed: [{ id: "b", name: "Emeka", amountKobo: N(30000), dueMonth: "2026-12", paid: false }],
    });
    const texts = buildDigest(base({ input })).map((l) => l.text);
    expect(texts).toContain("Ask Tunde for ₦50,000 — 38 days past the promised date");
    expect(texts).toContain("You owe Emeka ₦30,000 (due December)");
    const sent3DaysAgo = buildDigest(base({ input, lastSent: () => "2026-12-25" }));
    expect(sent3DaysAgo.filter((l) => l.kind === "ask_now" || l.kind === "borrowed")).toHaveLength(0);
  });

  it("asks 'have you been paid?' in the pay window, then suggests savings once paid", () => {
    const asking = buildDigest(base({ today: "2026-12-21", salaryReceivedThisMonth: false }));
    expect(asking.map((l) => l.kind)).toContain("salary_ask");
    expect(asking.map((l) => l.kind)).not.toContain("payday");
    expect(buildDigest(base({ today: "2026-12-10", salaryReceivedThisMonth: false })).map((l) => l.kind)).not.toContain("salary_ask");
    const paid = buildDigest(base({ today: "2026-12-21" }));
    expect(paid.find((l) => l.kind === "payday")?.text).toBe("Suggested savings this month: ₦160,000 — accept it in the app");
    expect(buildDigest(base({ today: "2026-12-22", lastSent: (k) => (k === "payday" ? "2026-12-21" : null) })).map((l) => l.kind)).not.toContain("payday");
  });

  it("nudges accepted-not-moved savings after 5 days", () => {
    const accepted = [{ id: "d", month: "2026-12", amountKobo: N(143000), pot: "savings" as const, acceptedOn: "2026-12-20" }];
    expect(buildDigest(base({ today: "2026-12-24", accepted })).map((l) => l.kind)).not.toContain("unmoved");
    expect(buildDigest(base({ today: "2026-12-25", accepted })).find((l) => l.kind === "unmoved")?.text).toBe(
      "You accepted ₦143,000 but haven't marked it moved",
    );
    expect(buildDigest(base({ today: "2026-12-26", accepted })).map((l) => l.kind)).not.toContain("unmoved");
    expect(buildDigest(base({ today: "2026-12-28", accepted })).map((l) => l.kind)).toContain("unmoved");
  });

  it("includes savings check lines and skips lines already sent today", () => {
    const d = base({ checkOpened: { id: "c" } });
    expect(buildDigest(d)[0].text).toMatch(/^Savings check: show us your balance/);
    expect(buildDigest({ ...d, lastSent: () => "2026-12-28" })).toHaveLength(0);
  });
});
