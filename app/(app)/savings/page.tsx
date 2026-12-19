import { PageHeader } from "@/components/ui/PageHeader";
import { SavingsClient, type HistoryItem } from "@/components/savings/SavingsClient";
import { BalanceChart } from "@/components/savings/BalanceChart";
import { loadAll } from "@/lib/data";
import { monthLabel, todayIn } from "@/lib/months";
import { potBalance, savingsHistory } from "@/lib/plan";
import { requireUserId } from "@/lib/session";

export default async function SavingsPage({ searchParams }: { searchParams: Promise<{ takeOut?: string }> }) {
  const d = await loadAll(await requireUserId());
  const { takeOut } = await searchParams;
  const { input, today } = d;
  const balance = potBalance(input, "savings");
  const rentBal = potBalance(input, "rent");
  const aheadBal = potBalance(input, "ahead");
  const hasAhead = d.deposits.some((x) => x.pot === "ahead") || d.withdrawals.some((w) => w.pot === "ahead");
  const savingsDeps = d.deposits.filter((x) => x.pot === "savings");
  const putIn = input.openingSavingsKobo + savingsDeps.filter((x) => x.status === "moved").reduce((a, x) => a + x.amountKobo, 0);
  const takenOut = d.withdrawals.filter((w) => w.pot === "savings").reduce((a, w) => a + w.amountKobo, 0);

  const history: HistoryItem[] = [
    ...d.deposits.map((x) => ({
      type: "deposit" as const,
      id: x.id,
      pot: x.pot,
      date: x.movedOn ?? `${x.month}-01`,
      title:
        x.note ||
        (x.pot === "rent"
          ? `Rent money for ${monthLabel(x.month)}`
          : x.pot === "ahead"
            ? `Kept from ${monthLabel(x.month)} for later`
            : x.isAdhoc
              ? "Added money"
              : `Saved for ${monthLabel(x.month)}`),
      note: x.note ?? "",
      amountKobo: x.amountKobo,
      status: x.status,
      verified: x.verified,
      verifiedOn: x.verifiedOn,
      isAdhoc: x.isAdhoc,
      expectedBalanceKobo: potBalance(input, x.pot) + (x.status === "accepted" ? x.amountKobo : 0),
    })),
    ...d.withdrawals.map((w) => ({
      type: "withdrawal" as const,
      id: w.id,
      pot: w.pot,
      date: w.takenOn,
      title: w.reason,
      note: w.reason,
      amountKobo: w.amountKobo,
      addToMonthIncome: w.addToMonthIncome,
      verified: w.verified,
      verifiedOn: w.verifiedOn,
      expectedBalanceKobo: potBalance(input, w.pot),
    })),
    ...d.checks
      .filter((c) => c.status === "passed" || c.status === "flagged")
      .map((c) => ({
        type: "check" as const,
        id: c.id,
        date: todayIn(d.profile.timezone, c.completedAt ?? c.createdAt),
        status: c.status as "passed" | "flagged",
        expectedKobo: c.expectedKobo,
        seenKobo: c.bankBalanceSeenKobo,
        note: c.note ?? "",
      })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const verifiedDates = [
    ...d.deposits.filter((x) => x.verified === "passed" && x.verifiedOn).map((x) => x.verifiedOn!),
    ...d.withdrawals.filter((w) => w.verified === "passed" && w.verifiedOn).map((w) => w.verifiedOn!),
    ...d.checks.filter((c) => c.status === "passed" && c.completedAt).map((c) => todayIn(d.profile.timezone, c.completedAt!)),
  ].sort();

  const openCheck = d.checks.find((c) => c.status === "open" || c.status === "overdue");

  return (
    <>
      <PageHeader title="Savings" />
      <SavingsClient
        balanceKobo={balance}
        putInKobo={putIn}
        takenOutKobo={takenOut}
        lastVerified={verifiedDates.at(-1) ?? null}
        today={today}
        history={history}
        openCheck={openCheck ? { id: openCheck.id, status: openCheck.status, dueBy: todayIn(d.profile.timezone, openCheck.dueBy) } : null}
        rent={input.rent.mode === "none" ? null : { balanceKobo: rentBal, amountKobo: input.rent.amountKobo, mode: input.rent.mode, nextDue: input.rent.nextDue }}
        ahead={hasAhead ? { balanceKobo: aheadBal } : null}
        startTakeOut={takeOut === "1"}
        chart={<BalanceChart points={savingsHistory(input, d.currentMonth)} />}
      />
    </>
  );
}
