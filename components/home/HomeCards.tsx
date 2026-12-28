"use client";

import { useState } from "react";
import { IconCash, IconCheck, IconConfetti, IconHome2, IconPigMoney, IconPlus, IconReceipt, IconTrash } from "@tabler/icons-react";
import { acceptMonthly, addMoney, cancelMonthly, markMoved } from "@/lib/actions/savings";
import { addSpend, confirmSalary, deleteSpend } from "@/lib/actions/home";
import type { ExtraPayAdvice } from "@/lib/advice";
import { EXTRA_KIND_LABEL } from "@/lib/labels";
import { koboToInput, naira } from "@/lib/money";
import { dayLabel, monthLabel, monthName } from "@/lib/months";
import { FormBody } from "@/components/ui/Form";
import { Sheet } from "@/components/ui/Sheet";
import { Chip, useAction } from "@/components/ui/bits";
import { MoveSheet } from "@/components/savings/MoveSheet";

type Verified = "none" | "passed" | "flagged";

export function SavingsCard({
  month,
  suggestedKobo,
  why,
  row,
  expectedBalanceKobo,
  canAccept,
  canMove,
}: {
  month: string;
  suggestedKobo: number;
  why: string;
  row: { id: string; amountKobo: number; status: "accepted" | "moved"; verified: Verified } | null;
  expectedBalanceKobo: number;
  /** Only this month's savings can be accepted. */
  canAccept: boolean;
  /** Money can only be moved once its month has started. */
  canMove: boolean;
}) {
  const [sheet, setSheet] = useState<"amount" | "move" | null>(null);
  const act = useAction();

  return (
    <section id="savings" className="card scroll-mt-24">
      <div className="flex gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-ctl bg-green-soft text-green">
          <IconPigMoney size={26} stroke={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          {row ? (
            <>
              <p className="text-sm text-muted">You&apos;re saving {canAccept ? "this month" : `in ${monthLabel(month)}`}</p>
              <p className="text-3xl font-extrabold tabular-nums">{naira(row.amountKobo)}</p>
              <p className="text-sm text-muted">Suggested: {naira(suggestedKobo)}.</p>
            </>
          ) : (
            <>
              <p className="text-sm text-muted">Suggested savings · {monthLabel(month)}</p>
              <p className="text-3xl font-extrabold tabular-nums">{naira(suggestedKobo)}</p>
              <p className="mt-1 text-sm text-muted">{why}</p>
              <p className="mt-1 text-xs text-muted">For health and things you&apos;ll need, but not right now. Nothing is taken until you accept.</p>
            </>
          )}
        </div>
      </div>

      {act.error && <p className="mt-3 text-sm font-semibold text-red">{act.error}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        {!row && canAccept && (
          <>
            {suggestedKobo > 0 && (
              <button
                type="button"
                className="btn-primary"
                disabled={act.pending}
                onClick={() => act.go(() => acceptMonthly({ pot: "savings", month, amount: koboToInput(suggestedKobo) }))}
              >
                <IconCheck size={20} stroke={2} /> Accept {naira(suggestedKobo)}
              </button>
            )}
            <button type="button" className="btn-soft" onClick={() => setSheet("amount")}>
              Different amount
            </button>
          </>
        )}
        {row?.status === "accepted" && (
          <>
            {canMove && (
              <button type="button" className="btn-primary" onClick={() => setSheet("move")}>
                <IconCheck size={20} stroke={2} /> I&apos;ve moved it
              </button>
            )}
            {canAccept && (
              <button type="button" className="btn-soft" onClick={() => setSheet("amount")}>
                Change
              </button>
            )}
            <button type="button" className="btn-soft" disabled={act.pending} onClick={() => act.go(() => cancelMonthly({ pot: "savings", month }))}>
              Cancel
            </button>
          </>
        )}
        {row?.status === "moved" && row.verified !== "passed" && (
          <button type="button" className="btn-soft" onClick={() => setSheet("move")}>
            Verify now
          </button>
        )}
      </div>

      {row && (
        <div className="mt-3 flex flex-wrap gap-2">
          {row.status === "accepted" ? (
            <Chip tone="amber">Accepted {naira(row.amountKobo)} · not moved yet</Chip>
          ) : (
            <Chip tone="green">Moved</Chip>
          )}
          {row.verified === "passed" && <Chip tone="green">Verified</Chip>}
          {row.verified === "flagged" && <Chip tone="red">Flagged</Chip>}
        </div>
      )}
      {!row && !canAccept && (
        <p className="mt-3 text-sm text-muted">
          {canMove ? "No savings were set for this month." : `You can accept savings once ${monthLabel(month)} starts.`}
        </p>
      )}

      <Sheet open={sheet === "amount"} onClose={() => setSheet(null)} title="How much will you save?">
        <FormBody
          fields={[{ name: "amount", label: "Amount (₦)", type: "money", required: true, hint: `Suggested: ${naira(suggestedKobo)}` }]}
          initial={{ amount: koboToInput(row?.amountKobo ?? (suggestedKobo || null)) }}
          onSubmit={(v) => acceptMonthly({ pot: "savings", month, amount: v.amount })}
          onDone={() => setSheet(null)}
        />
      </Sheet>
      {row && (
        <MoveSheet
          open={sheet === "move"}
          onClose={() => setSheet(null)}
          depositId={row.id}
          amountKobo={row.amountKobo}
          expectedBalanceKobo={expectedBalanceKobo}
          alreadyMoved={row.status === "moved"}
        />
      )}
    </section>
  );
}

export function RentCard({
  month,
  amountKobo,
  row,
  balanceKobo,
  rentKobo,
  dueLabel,
  canAccept,
}: {
  month: string;
  amountKobo: number;
  row: { id: string; amountKobo: number; status: "accepted" | "moved" } | null;
  balanceKobo: number;
  rentKobo: number;
  dueLabel: string;
  canAccept: boolean;
}) {
  const act = useAction();
  const [change, setChange] = useState(false);
  return (
    <section id="rent" className="card scroll-mt-24">
      <div className="flex gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-ctl bg-soft text-accent">
          <IconHome2 size={26} stroke={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">Rent money to set aside · {monthLabel(month)}</p>
          <p className="text-3xl font-extrabold tabular-nums">{naira(row?.amountKobo ?? amountKobo)}</p>
          <p className="text-sm text-muted">
            {naira(balanceKobo)} of {naira(rentKobo)} saved · rent due {dueLabel}
          </p>
        </div>
      </div>
      {act.error && <p className="mt-3 text-sm font-semibold text-red">{act.error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {canAccept && row?.status !== "moved" && (
          <button
            type="button"
            className="btn-primary"
            disabled={act.pending}
            onClick={() =>
              act.go(async () => {
                const res = row ? { ok: true as const, id: row.id } : await acceptMonthly({ pot: "rent", month, amount: koboToInput(amountKobo) });
                if (!res.ok || !res.id) return res;
                return markMoved({ id: res.id });
              })
            }
          >
            <IconCheck size={20} stroke={2} /> I&apos;ve moved it to my rent account
          </button>
        )}
        {canAccept && row?.status !== "moved" && (
          <button type="button" className="btn-soft" onClick={() => setChange(true)}>
            Change amount
          </button>
        )}
        {row?.status === "moved" && <Chip tone="green">Set aside</Chip>}
        {!canAccept && row?.status !== "moved" && <p className="text-sm text-muted">You can set this aside once {monthLabel(month)} starts.</p>}
      </div>
      <Sheet open={change} onClose={() => setChange(false)} title="Rent money this month">
        <FormBody
          fields={[{ name: "amount", label: "Amount (₦)", type: "money", required: true }]}
          initial={{ amount: koboToInput(row?.amountKobo ?? amountKobo) }}
          onSubmit={(v) => acceptMonthly({ pot: "rent", month, amount: v.amount })}
          onDone={() => setChange(false)}
        />
      </Sheet>
    </section>
  );
}

export function SalaryCard({ month, late, windowEnd, salaryKobo }: { month: string; late: boolean; windowEnd: string; salaryKobo: number }) {
  const act = useAction();
  return (
    <section id="salary" className="card mb-4 scroll-mt-24 border-2 border-green">
      <div className="flex items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-ctl bg-green-soft text-green">
          <IconCash size={26} stroke={1.75} />
        </span>
        <div className="flex-1">
          <h2 className="text-lg font-bold">Have you been paid for {monthName(month)}?</h2>
          <p className="text-sm text-muted">
            {late
              ? `We expected your ${naira(salaryKobo)} salary by ${dayLabel(windowEnd)}. Tell us once it lands.`
              : `Your ${naira(salaryKobo)} salary is due around now. Tell us once it lands and we'll suggest your savings.`}
          </p>
          {act.error && <p className="mt-2 text-sm font-semibold text-red">{act.error}</p>}
          <button type="button" className="btn-primary mt-3" disabled={act.pending} onClick={() => act.go(() => confirmSalary({ month }))}>
            <IconCheck size={20} stroke={2} /> Yes, I&apos;ve been paid
          </button>
        </div>
      </div>
    </section>
  );
}

export function ExtraPayCard({
  name,
  kind,
  advice,
  today,
  month,
  started,
}: {
  name: string;
  kind: keyof typeof EXTRA_KIND_LABEL;
  advice: ExtraPayAdvice;
  today: string;
  month: string;
  /** Money can only be moved once its month has started. */
  started: boolean;
}) {
  const act = useAction();
  const [saved, setSaved] = useState(false);
  const steps = [
    { label: "Cover this month's shortfall", value: advice.coverShortfall },
    { label: "Top up your rent money", value: advice.rentTopUp },
    { label: kind === "medical" ? "Save for health and needs" : "Save for health and things you'll need", value: advice.save },
    { label: "Enjoy it: dates, treats, going out", value: advice.enjoy },
  ].filter((x) => x.value > 0);
  return (
    <section className="card">
      <div className="flex gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-ctl bg-green-soft text-green">
          <IconConfetti size={26} stroke={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">{EXTRA_KIND_LABEL[kind]} this month</p>
          <p className="text-xl font-bold">
            {name}: {naira(advice.amountKobo)}
          </p>
          <p className="text-sm text-muted">Here&apos;s how we suggest you use it:</p>
        </div>
      </div>
      <ol className="mt-3 space-y-2">
        {steps.map((s, i) => (
          <li key={s.label} className="flex items-center justify-between gap-3 rounded-ctl bg-soft px-3 py-2.5 text-sm">
            <span>
              <span className="mr-2 font-bold text-muted">{i + 1}.</span>
              {s.label}
            </span>
            <span className="font-bold tabular-nums">{naira(s.value)}</span>
          </li>
        ))}
      </ol>
      {act.error && <p className="mt-2 text-sm font-semibold text-red">{act.error}</p>}
      {advice.save > 0 && !started && <p className="mt-3 text-sm text-muted">You can move it to savings once {monthLabel(month)} starts.</p>}
      {advice.save > 0 &&
        started &&
        (saved ? (
          <p className="mt-3 text-sm font-semibold text-green">Added {naira(advice.save)} to your savings.</p>
        ) : (
          <button
            type="button"
            className="btn-soft mt-3"
            disabled={act.pending}
            onClick={() =>
              act.go(
                () => addMoney({ amount: koboToInput(advice.save), date: today, note: `From ${name}` }),
                () => setSaved(true),
              )
            }
          >
            <IconPigMoney size={20} stroke={1.75} /> I put {naira(advice.save)} in savings
          </button>
        ))}
    </section>
  );
}

export function SpendingCard({
  month,
  started,
  today,
  entries,
  freeKobo,
  freeLabel = "free",
}: {
  month: string;
  /** Spending can only be logged once the month has started. */
  started: boolean;
  today: string;
  entries: { id: string; note: string; amountKobo: number; spentOn: string }[];
  freeKobo: number;
  freeLabel?: string;
}) {
  const [adding, setAdding] = useState(false);
  const act = useAction();
  const spent = entries.reduce((a, e) => a + e.amountKobo, 0);
  const left = freeKobo - spent;
  return (
    <section className="card">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-xl font-bold">What I&apos;ve spent</h2>
        {started && (
          <button type="button" className="btn text-accent" onClick={() => setAdding(true)}>
            <IconPlus size={20} stroke={2} /> Add
          </button>
        )}
      </div>
      <p className="text-sm text-muted">
        {naira(spent)} spent of {naira(freeKobo)} {freeLabel} ·{" "}
        <span className={left < 0 ? "font-bold text-red" : "font-bold text-green"}>{left < 0 ? `${naira(-left)} over` : `${naira(left)} left`}</span>
      </p>
      {entries.length === 0 ? (
        <p className="py-4 text-center text-muted">
          {started ? "Nothing logged yet. Tap Add when you spend." : `You can log spending once ${monthLabel(month)} starts.`}
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {entries.map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-3">
              <IconReceipt size={20} stroke={1.75} className="shrink-0 text-muted" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{e.note}</span>
                <span className="block text-xs text-muted">{dayLabel(e.spentOn)}</span>
              </span>
              <span className="font-semibold tabular-nums">{naira(e.amountKobo)}</span>
              <button type="button" aria-label={`Delete ${e.note}`} className="btn size-11 px-0 text-muted" disabled={act.pending} onClick={() => act.go(() => deleteSpend({ id: e.id }))}>
                <IconTrash size={18} stroke={1.75} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Sheet open={adding} onClose={() => setAdding(false)} title="I spent money">
        <FormBody
          fields={[
            { name: "amount", label: "Amount (₦)", type: "money", required: true },
            { name: "note", label: "What it was for", type: "text", required: true, placeholder: "e.g. Dinner date" },
            { name: "date", label: "Date", type: "date", required: true },
          ]}
          initial={{ amount: "", note: "", date: month === today.slice(0, 7) ? today : `${month}-01` }}
          onSubmit={addSpend}
          onDone={() => setAdding(false)}
        />
      </Sheet>
    </section>
  );
}
