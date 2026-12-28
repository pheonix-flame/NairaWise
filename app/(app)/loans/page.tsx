import { PageHeader } from "@/components/ui/PageHeader";
import { LoansClient } from "@/components/loans/LoansClient";
import { loadAll } from "@/lib/data";
import { addMonths } from "@/lib/months";
import {
  computeMonth,
  debtFreeMonth,
  loanAmountForMonth,
  loanPaymentsMade,
  loanTotalPayments,
  projection,
  savingsBalance,
} from "@/lib/plan";
import { requireUserId } from "@/lib/session";

export default async function LoansPage() {
  const d = await loadAll(await requireUserId());
  const { currentMonth, input } = d;
  const thisMonth = computeMonth(input, currentMonth, currentMonth);
  const next = addMonths(currentMonth, 1);
  const futureFree = projection(input, next, currentMonth, 36).map((p) => ({ month: p.month, free: p.free }));

  const loans = d.loans.map((l) => {
    const total = loanTotalPayments(l);
    const made = Math.min(total, loanPaymentsMade(l, currentMonth));
    return { ...l, total, made, left: Math.max(0, total - made) };
  });

  return (
    <>
      <PageHeader title="Loans" />
      <LoansClient
        loans={loans}
        currentMonth={currentMonth}
        payingKobo={thisMonth.debts.loans.reduce((a, l) => a + l.amountKobo, 0)}
        debtFree={debtFreeMonth(d.loans)}
        advisor={{
          startMonth: next,
          futureFree,
          salaryKobo: d.profile.salaryKobo,
          existingMonthlyDebtKobo: d.loans.reduce((a, l) => a + loanAmountForMonth(l, next), 0),
          savingsKobo: savingsBalance(input),
        }}
        payoff={{
          loans: d.loans,
          currentMonth,
          // Keep one month of everyday costs back before clearing anything.
          cushionKobo: thisMonth.work + thisMonth.home,
          futureFree,
        }}
      />
    </>
  );
}
