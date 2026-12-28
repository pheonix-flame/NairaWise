"use client";

import { useState } from "react";
import { IconBulb, IconCreditCard, IconCircleCheck } from "@tabler/icons-react";
import { clearLoan, deleteLoan, saveLoan, unclearLoan } from "@/lib/actions/loans";
import { koboToInput, naira } from "@/lib/money";
import { addMonths, monthLabel } from "@/lib/months";
import type { LoanContext } from "@/lib/loan-advice";
import type { PayoffContext } from "@/lib/loan-payoff";
import { FormBody, type Field } from "@/components/ui/Form";
import { Sheet } from "@/components/ui/Sheet";
import { Fab } from "@/components/ui/Fab";
import { Empty } from "@/components/ui/Empty";
import { Chip, ProgressBar, Tile, useAction } from "@/components/ui/bits";
import { LoanAdvisor } from "./LoanAdvisor";
import { PayoffAdvisor } from "./PayoffAdvisor";

export interface LoanView {
  id: string;
  name: string;
  monthlyKobo: number;
  balanceKobo: number;
  firstMonth: string;
  lastMonth: string;
  totalPayments: number | null;
  dueDay: number | null;
  cleared: boolean;
  clearedMonth: string | null;
  payoffKobo: number | null;
  total: number;
  made: number;
  left: number;
}

const loanFields: Field[] = [
  { name: "name", label: "Name", type: "text", required: true, placeholder: "e.g. QuickCredit" },
  { name: "monthly", label: "Monthly payment (₦)", type: "money", required: true },
  { name: "balance", label: "Balance left to pay (₦)", type: "money" },
  { name: "firstMonth", label: "First payment month", type: "month", required: true },
  { name: "lastMonth", label: "Last payment month", type: "month", required: true },
  { name: "totalPayments", label: "Number of payments (optional)", type: "number", min: 1 },
  { name: "dueDay", label: "Due day of the month (optional)", type: "number", min: 1, max: 31, hint: "We'll remind you 3 days before." },
];

const clearFields = (currentMonth: string): Field[] => [
  { name: "payoff", label: "Payoff amount (₦)", type: "money", required: true },
  { name: "clearedMonth", label: "Month you clear it", type: "month", required: true },
  {
    name: "fromSavings",
    label: "I took the extra from my savings",
    type: "checkbox",
    showIf: (v) => v.clearedMonth === currentMonth,
  },
];

export function LoansClient({
  loans,
  currentMonth,
  payingKobo,
  debtFree,
  advisor,
  payoff,
}: {
  loans: LoanView[];
  currentMonth: string;
  payingKobo: number;
  debtFree: string | null;
  advisor: LoanContext;
  payoff: Omit<PayoffContext, "availableKobo">;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [sheet, setSheet] = useState<
    { kind: "add" } | { kind: "edit"; loan: LoanView } | { kind: "clear"; loan: LoanView; payoffKobo?: number; fromSavings?: boolean } | null
  >(null);
  const [advise, setAdvise] = useState(false);
  const act = useAction();
  const sorted = [...loans].sort((a, b) => Number(a.cleared) - Number(b.cleared));

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Tile label="Paying each month" value={naira(payingKobo)} sub={`${loans.filter((l) => !l.cleared).length} active`} tone="red" />
        <Tile label="Debt-free month" value={debtFree ? monthLabel(debtFree) : "Debt-free"} />
      </div>

      <div className="grid grid-cols-1 gap-4 wide:grid-cols-[1fr_380px] wide:items-start">
        <section className="card">
          {sorted.length === 0 ? (
            <Empty>No loans. Tap + to add one you&apos;re paying.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {sorted.map((l) => {
                const expanded = open === l.id;
                return (
                  <li key={l.id} className={l.cleared ? "opacity-55" : ""}>
                    <button
                      type="button"
                      onClick={() => setOpen(expanded ? null : l.id)}
                      aria-expanded={expanded}
                      className="flex w-full items-center gap-3 py-4 text-left"
                    >
                      <span className={`flex size-11 shrink-0 items-center justify-center rounded-ctl ${l.cleared ? "bg-green-soft text-green" : "bg-red-soft text-red"}`}>
                        {l.cleared ? <IconCircleCheck size={22} stroke={1.75} /> : <IconCreditCard size={22} stroke={1.75} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{l.name}</span>
                        <span className="block text-sm text-muted">
                          {l.cleared
                            ? `Cleared in ${monthLabel(l.clearedMonth!)}`
                            : `${l.left} payment${l.left === 1 ? "" : "s"} left${l.dueDay ? ` · due day ${l.dueDay}` : ""}`}
                        </span>
                        <span className="mt-2 block">
                          <ProgressBar value={l.cleared ? l.total : l.made} max={l.total} color={l.cleared ? "var(--green)" : "var(--accent)"} />
                        </span>
                        <span className="mt-1 block text-xs text-muted">
                          {l.cleared ? "Done" : `${l.made} of ${l.total} paid`}
                        </span>
                      </span>
                      <span className="text-right font-semibold tabular-nums">
                        {naira(l.monthlyKobo)}
                        <span className="block text-xs font-normal text-muted">a month</span>
                      </span>
                    </button>
                    {expanded && (
                      <div className="mb-4 space-y-3 rounded-ctl bg-soft p-4">
                        <dl className="grid grid-cols-2 gap-2 text-sm">
                          <dt className="text-muted">Balance</dt>
                          <dd className="text-right font-semibold">{naira(l.balanceKobo)}</dd>
                          <dt className="text-muted">Runs</dt>
                          <dd className="text-right font-semibold">
                            {monthLabel(l.firstMonth)} – {monthLabel(l.lastMonth)}
                          </dd>
                          {l.cleared && (
                            <>
                              <dt className="text-muted">Payoff</dt>
                              <dd className="text-right font-semibold">{naira(l.payoffKobo ?? 0)}</dd>
                            </>
                          )}
                        </dl>
                        {act.error && <p className="text-sm font-semibold text-red">{act.error}</p>}
                        <div className="flex flex-wrap gap-2">
                          {l.cleared ? (
                            <button type="button" className="btn-soft bg-card" disabled={act.pending} onClick={() => act.go(() => unclearLoan({ id: l.id }))}>
                              Not cleared
                            </button>
                          ) : (
                            <button type="button" className="btn-primary" onClick={() => setSheet({ kind: "clear", loan: l })}>
                              Clear it
                            </button>
                          )}
                          <button type="button" className="btn-soft bg-card" onClick={() => setSheet({ kind: "edit", loan: l })}>
                            Edit
                          </button>
                          <button type="button" className="btn-danger" disabled={act.pending} onClick={() => act.go(() => deleteLoan({ id: l.id }), () => setOpen(null))}>
                            Delete
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="space-y-4">
        {sorted.some((l) => !l.cleared) && (
          <PayoffAdvisor
            ctx={payoff}
            savingsKobo={advisor.savingsKobo}
            onClear={(p, fromSavings) => {
              const loan = loans.find((l) => l.id === p.id);
              if (loan) setSheet({ kind: "clear", loan, payoffKobo: p.payoffKobo, fromSavings });
            }}
          />
        )}
        <section className="card">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <IconBulb size={22} stroke={1.75} className="text-amber" /> Thinking of a quick loan?
          </h2>
          <p className="mt-1 mb-3 text-sm text-muted">
            Tell us the amount, interest and how long. We&apos;ll show what it does to each month and whether it&apos;s a good idea.
          </p>
          <button type="button" className="btn-primary w-full" onClick={() => setAdvise(true)}>
            Check a loan
          </button>
          <p className="mt-3 text-xs text-muted">
            <Chip tone="grey">Tip</Chip> Many quick loans charge 5–30% a month. Anything above 4% a month is expensive.
          </p>
        </section>
        </div>
      </div>

      <Fab label="Add loan" onClick={() => setSheet({ kind: "add" })} />

      <Sheet open={sheet?.kind === "add" || sheet?.kind === "edit"} onClose={() => setSheet(null)} title={sheet?.kind === "edit" ? "Edit loan" : "Add loan"}>
        {(sheet?.kind === "add" || sheet?.kind === "edit") && (
          <FormBody
            fields={loanFields}
            initial={
              sheet.kind === "edit"
                ? {
                    name: sheet.loan.name,
                    monthly: koboToInput(sheet.loan.monthlyKobo),
                    balance: koboToInput(sheet.loan.balanceKobo),
                    firstMonth: sheet.loan.firstMonth,
                    lastMonth: sheet.loan.lastMonth,
                    totalPayments: sheet.loan.totalPayments ? String(sheet.loan.totalPayments) : "",
                    dueDay: sheet.loan.dueDay ? String(sheet.loan.dueDay) : "",
                  }
                : { name: "", monthly: "", balance: "", firstMonth: currentMonth, lastMonth: addMonths(currentMonth, 11), totalPayments: "", dueDay: "" }
            }
            extraCheck={(v) => (String(v.lastMonth) < String(v.firstMonth) ? "Last payment month should be after the first" : null)}
            onSubmit={(v) => saveLoan(sheet.kind === "edit" ? { ...v, id: sheet.loan.id } : v)}
            onDone={() => setSheet(null)}
          />
        )}
      </Sheet>

      <Sheet open={sheet?.kind === "clear"} onClose={() => setSheet(null)} title={sheet?.kind === "clear" ? `Clear ${sheet.loan.name}` : "Clear loan"}>
        {sheet?.kind === "clear" && (
          <>
            <p className="mb-4 text-sm text-muted">
              Paying it all off? Enter the payoff amount. That month counts the payoff instead of the monthly payment, and nothing after.
              If you used savings, tick the box and we&apos;ll take the extra out of your savings balance.
            </p>
            <FormBody
              fields={clearFields(currentMonth)}
              initial={{
                payoff: koboToInput(sheet.payoffKobo ?? (sheet.loan.balanceKobo || null)),
                clearedMonth: currentMonth,
                fromSavings: sheet.fromSavings ?? false,
              }}
              submitLabel="Clear it"
              onSubmit={(v) => clearLoan({ ...v, id: sheet.loan.id })}
              onDone={() => setSheet(null)}
            />
          </>
        )}
      </Sheet>

      <Sheet open={advise} onClose={() => setAdvise(false)} title="Should I take this loan?">
        {advise && <LoanAdvisor ctx={advisor} onAdded={() => setAdvise(false)} />}
      </Sheet>
    </>
  );
}
