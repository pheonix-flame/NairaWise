"use client";

import { useState } from "react";
import Link from "next/link";
import {
  IconAlertTriangle,
  IconArrowDownLeft,
  IconArrowUpRight,
  IconCalendarDollar,
  IconHome2,
  IconRosetteDiscountCheck,
  IconShieldCheck,
  IconShieldX,
} from "@tabler/icons-react";
import { addMoney, editWithdrawal, removeDeposit, removeWithdrawal, setDepositNote, takeOut, undoMoved } from "@/lib/actions/savings";
import { koboToInput, naira, toKobo } from "@/lib/money";
import { dayLabel } from "@/lib/months";
import { FormBody, type Values } from "@/components/ui/Form";
import { Sheet } from "@/components/ui/Sheet";
import { Empty } from "@/components/ui/Empty";
import { Chip, useAction } from "@/components/ui/bits";
import { MoveSheet } from "./MoveSheet";
import { WithdrawalVerifySheet } from "./WithdrawalVerifySheet";

type Verified = "none" | "passed" | "flagged";
type Pot = "savings" | "rent" | "ahead";

export type HistoryItem =
  | {
      type: "deposit";
      id: string;
      pot: Pot;
      date: string;
      title: string;
      note: string;
      amountKobo: number;
      status: "accepted" | "moved";
      verified: Verified;
      verifiedOn: string | null;
      isAdhoc: boolean;
      expectedBalanceKobo: number;
    }
  | {
      type: "withdrawal";
      id: string;
      pot: Pot;
      date: string;
      title: string;
      note: string;
      amountKobo: number;
      addToMonthIncome: boolean;
      verified: Verified;
      verifiedOn: string | null;
      expectedBalanceKobo: number;
    }
  | { type: "check"; id: string; date: string; status: "passed" | "flagged"; expectedKobo: number; seenKobo: number | null; note: string };

const fullDate = (d: string) => `${dayLabel(d)} ${d.slice(0, 4)}`;

export function SavingsClient({
  balanceKobo,
  putInKobo,
  takenOutKobo,
  lastVerified,
  today,
  history,
  openCheck,
  rent,
  ahead,
  chart,
  startTakeOut = false,
}: {
  balanceKobo: number;
  putInKobo: number;
  takenOutKobo: number;
  lastVerified: string | null;
  today: string;
  history: HistoryItem[];
  openCheck: { id: string; status: string; dueBy: string } | null;
  rent: { balanceKobo: number; amountKobo: number; mode: string; nextDue: string | null } | null;
  /** Plan-ahead pot: money kept from one month for a later short month. */
  ahead: { balanceKobo: number } | null;
  chart: React.ReactNode;
  startTakeOut?: boolean;
}) {
  const [sheet, setSheet] = useState<
    | { kind: "takeOut" | "add" | "rentPaid" | "rentAdd" | "aheadOut" | "aheadAdd" }
    | { kind: "verifyDeposit"; item: Extract<HistoryItem, { type: "deposit" }> }
    | { kind: "verifyWithdrawal"; id: string; amountKobo: number; expectedBalanceKobo: number }
    | { kind: "edit"; item: Extract<HistoryItem, { type: "deposit" | "withdrawal" }> }
    | null
  >(startTakeOut ? { kind: "takeOut" } : null);
  const [open, setOpen] = useState<string | null>(null);
  const act = useAction();
  const close = () => setSheet(null);

  const takeOutCheck = (v: Values) => {
    const k = toKobo(String(v.amount));
    return k !== null && k > balanceKobo ? `You only have ${naira(balanceKobo)} in savings` : null;
  };

  return (
    <>
      {openCheck && (
        <Link
          href={`/savings/check/${openCheck.id}`}
          className={`mb-4 flex items-center gap-3 rounded-card p-4 font-semibold ${openCheck.status === "overdue" ? "bg-red-soft text-red" : "bg-amber-soft text-amber"}`}
        >
          <IconAlertTriangle size={24} stroke={1.75} className="shrink-0" />
          <span className="flex-1">
            {openCheck.status === "overdue"
              ? "Your savings check is overdue. Show us your balance."
              : `Savings check: show us your balance by ${dayLabel(openCheck.dueBy)}.`}
          </span>
          <span className="underline">Start</span>
        </Link>
      )}

      <div className="grid grid-cols-1 gap-4 wide:grid-cols-2 wide:items-start">
        <div className="space-y-4">
          <section className="hero">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm text-hero-muted">Savings balance</p>
              {lastVerified && (
                <span className="chip bg-hero-line text-hero-text">
                  <IconRosetteDiscountCheck size={16} stroke={1.75} className="text-green" /> Last verified {dayLabel(lastVerified)}
                </span>
              )}
            </div>
            <p className="mt-1 text-5xl font-extrabold tracking-tight tabular-nums">{naira(balanceKobo)}</p>
            <p className="mt-1 text-sm text-hero-muted">For health and things you&apos;ll need, but not right now.</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-ctl bg-hero-line p-3">
                <p className="text-sm text-hero-muted">Put in</p>
                <p className="text-lg font-bold tabular-nums">{naira(putInKobo)}</p>
              </div>
              <div className="rounded-ctl bg-hero-line p-3">
                <p className="text-sm text-hero-muted">Taken out</p>
                <p className="text-lg font-bold tabular-nums">{naira(takenOutKobo)}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn-primary" onClick={() => setSheet({ kind: "takeOut" })}>
                <IconArrowUpRight size={20} stroke={2} /> Take out
              </button>
              <button type="button" className="btn bg-hero-line text-hero-text" onClick={() => setSheet({ kind: "add" })}>
                <IconArrowDownLeft size={20} stroke={2} /> Add money
              </button>
            </div>
          </section>

          {rent && (
            <section className="card">
              <div className="flex items-start gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-ctl bg-soft text-accent">
                  <IconHome2 size={26} stroke={1.75} />
                </span>
                <div className="flex-1">
                  <p className="text-sm text-muted">Rent money</p>
                  <p className="text-3xl font-extrabold tabular-nums">{naira(rent.balanceKobo)}</p>
                  <p className="text-sm text-muted">
                    of {naira(rent.amountKobo)}
                    {rent.mode === "yearly" && rent.nextDue ? ` · due ${fullDate(rent.nextDue)}` : " · every month"}
                  </p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-soft">
                    <div className="h-full rounded-full bg-seg-rent" style={{ width: `${Math.min(100, (rent.balanceKobo / Math.max(1, rent.amountKobo)) * 100)}%` }} />
                  </div>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="btn-primary" onClick={() => setSheet({ kind: "rentPaid" })}>
                  I paid my rent
                </button>
                <button type="button" className="btn-soft" onClick={() => setSheet({ kind: "rentAdd" })}>
                  Add rent money
                </button>
              </div>
            </section>
          )}

          {ahead && (
            <section id="plan-ahead-pot" className="card">
              <div className="flex items-start gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-ctl bg-soft text-seg-ahead">
                  <IconCalendarDollar size={26} stroke={1.75} />
                </span>
                <div className="flex-1">
                  <p className="text-sm text-muted">Plan-ahead pot</p>
                  <p className="text-3xl font-extrabold tabular-nums">{naira(ahead.balanceKobo)}</p>
                  <p className="text-sm text-muted">Kept from one month for a later month that would be short. Home tells you when to use it.</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="btn-primary" disabled={ahead.balanceKobo <= 0} onClick={() => setSheet({ kind: "aheadOut" })}>
                  Use it
                </button>
                <button type="button" className="btn-soft" onClick={() => setSheet({ kind: "aheadAdd" })}>
                  Add money
                </button>
              </div>
            </section>
          )}

          <section className="card">
            <h2 className="mb-3 text-xl font-bold">Balance over time</h2>
            {chart}
          </section>
        </div>

        <section className="card">
          <h2 className="mb-1 text-xl font-bold">History</h2>
          {history.length === 0 ? (
            <Empty>No savings yet. Accept a suggestion on Home or tap Add money.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {history.map((h) => {
                const key = `${h.type}:${h.id}`;
                const expanded = open === key;
                if (h.type === "check") {
                  return (
                    <li key={key} className="flex items-center gap-3 py-4">
                      <span className={`flex size-11 shrink-0 items-center justify-center rounded-ctl ${h.status === "passed" ? "bg-green-soft text-green" : "bg-red-soft text-red"}`}>
                        {h.status === "passed" ? <IconShieldCheck size={22} stroke={1.75} /> : <IconShieldX size={22} stroke={1.75} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{h.status === "passed" ? `Verified on ${dayLabel(h.date)}` : `Check flagged on ${dayLabel(h.date)}`}</span>
                        <span className="block text-sm text-muted">
                          Random check · app showed {naira(h.expectedKobo)}
                          {h.seenKobo !== null ? `, bank showed ${naira(h.seenKobo)}` : ""}
                          {h.note ? ` · ${h.note}` : ""}
                        </span>
                      </span>
                    </li>
                  );
                }
                const isDep = h.type === "deposit";
                const pending = isDep && h.status === "accepted";
                return (
                  <li key={key} className={pending ? "opacity-70" : ""}>
                    <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : key)} className="flex w-full items-center gap-3 py-4 text-left">
                      <span className={`flex size-11 shrink-0 items-center justify-center rounded-ctl ${isDep ? "bg-green-soft text-green" : "bg-red-soft text-red"}`}>
                        {isDep ? <IconArrowDownLeft size={22} stroke={2} /> : <IconArrowUpRight size={22} stroke={2} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{h.title}</span>
                        <span className="block text-sm text-muted">
                          {pending ? "Accepted, not moved yet" : fullDate(h.date)}
                          {h.pot === "rent" ? " · rent money" : h.pot === "ahead" ? " · plan-ahead pot" : ""}
                          {h.type === "withdrawal" && h.addToMonthIncome ? " · added to that month's money" : ""}
                        </span>
                        <span className="mt-1 flex gap-1">
                          {h.verified === "passed" && <Chip tone="green">Verified</Chip>}
                          {h.verified === "flagged" && <Chip tone="red">Flagged</Chip>}
                        </span>
                      </span>
                      <span className={`font-semibold tabular-nums ${isDep ? "text-green" : "text-red"}`}>
                        {isDep ? "+" : "−"}
                        {naira(h.amountKobo)}
                      </span>
                    </button>
                    {expanded && (
                      <div className="mb-4 space-y-3 rounded-ctl bg-soft p-4 text-sm">
                        {h.verifiedOn && (
                          <p className="text-muted">
                            {h.verified === "passed" ? "Verified" : "Flagged"} on {fullDate(h.verifiedOn)}
                          </p>
                        )}
                        {act.error && <p className="font-semibold text-red">{act.error}</p>}
                        <div className="flex flex-wrap gap-2">
                          {h.pot === "savings" && !pending && h.verified !== "passed" && (
                            <button
                              type="button"
                              className="btn-primary"
                              onClick={() =>
                                setSheet(
                                  h.type === "deposit"
                                    ? { kind: "verifyDeposit", item: h }
                                    : { kind: "verifyWithdrawal", id: h.id, amountKobo: h.amountKobo, expectedBalanceKobo: h.expectedBalanceKobo },
                                )
                              }
                            >
                              Verify now
                            </button>
                          )}
                          <button type="button" className="btn-soft bg-card" onClick={() => setSheet({ kind: "edit", item: h })}>
                            {isDep ? "Edit note" : "Edit reason"}
                          </button>
                          {isDep && h.status === "moved" && !h.isAdhoc && (
                            <button type="button" className="btn-soft bg-card" disabled={act.pending} onClick={() => act.go(() => undoMoved({ id: h.id }))}>
                              Undo move
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn-danger"
                            disabled={act.pending}
                            onClick={() => act.go(() => (isDep ? removeDeposit({ id: h.id }) : removeWithdrawal({ id: h.id })), () => setOpen(null))}
                          >
                            Remove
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
      </div>

      <Sheet open={sheet?.kind === "takeOut"} onClose={close} title="Take out of savings">
        {sheet?.kind === "takeOut" && (
          <FormBody
            fields={[
              { name: "amount", label: "Amount (₦)", type: "money", required: true, hint: `You have ${naira(balanceKobo)}` },
              { name: "reason", label: "What is it for", type: "text", required: true, placeholder: "e.g. Hospital bill" },
              { name: "date", label: "Date", type: "date", required: true },
              { name: "addToIncome", label: "Add it to that month's money", type: "checkbox" },
            ]}
            initial={{ amount: "", reason: "", date: today, addToIncome: true }}
            extraCheck={takeOutCheck}
            onSubmit={async (v) => {
              const res = await takeOut({ ...v, pot: "savings" });
              if (res.ok && res.id) {
                const amountKobo = toKobo(String(v.amount)) ?? 0;
                setSheet({ kind: "verifyWithdrawal", id: res.id, amountKobo, expectedBalanceKobo: balanceKobo - amountKobo });
              }
              return res;
            }}
          />
        )}
      </Sheet>

      <Sheet open={sheet?.kind === "add"} onClose={close} title="Add money to savings">
        {sheet?.kind === "add" && (
          <FormBody
            fields={[
              { name: "amount", label: "Amount (₦)", type: "money", required: true },
              { name: "date", label: "Date", type: "date", required: true },
              { name: "note", label: "Note (optional)", type: "text" },
            ]}
            initial={{ amount: "", date: today, note: "" }}
            onSubmit={async (v) => {
              const res = await addMoney({ ...v, pot: "savings" });
              if (res.ok && res.id) {
                const amountKobo = toKobo(String(v.amount)) ?? 0;
                setSheet({
                  kind: "verifyDeposit",
                  item: {
                    type: "deposit",
                    id: res.id,
                    pot: "savings",
                    date: String(v.date),
                    title: "Added money",
                    note: String(v.note),
                    amountKobo,
                    status: "moved",
                    verified: "none",
                    verifiedOn: null,
                    isAdhoc: true,
                    expectedBalanceKobo: balanceKobo + amountKobo,
                  },
                });
              }
              return res;
            }}
          />
        )}
      </Sheet>

      <Sheet open={sheet?.kind === "rentPaid"} onClose={close} title="I paid my rent">
        {sheet?.kind === "rentPaid" && rent && (
          <FormBody
            fields={[
              { name: "amount", label: "Amount paid (₦)", type: "money", required: true, hint: `Rent money: ${naira(rent.balanceKobo)}` },
              { name: "date", label: "Date", type: "date", required: true },
            ]}
            initial={{ amount: koboToInput(Math.min(rent.amountKobo, rent.balanceKobo) || null), date: today }}
            extraCheck={(v) => {
              const k = toKobo(String(v.amount));
              return k !== null && k > rent.balanceKobo ? `You only have ${naira(rent.balanceKobo)} in rent money` : null;
            }}
            onSubmit={(v) => takeOut({ ...v, pot: "rent", reason: "Rent paid", addToIncome: false })}
            onDone={close}
          />
        )}
      </Sheet>

      <Sheet open={sheet?.kind === "aheadOut"} onClose={close} title="Use plan-ahead money">
        {sheet?.kind === "aheadOut" && ahead && (
          <FormBody
            fields={[
              { name: "amount", label: "Amount (₦)", type: "money", required: true, hint: `In the pot: ${naira(ahead.balanceKobo)}. It's added to that month's money in.` },
              { name: "date", label: "Date", type: "date", required: true },
              { name: "reason", label: "What for", type: "text", required: true },
            ]}
            initial={{ amount: koboToInput(ahead.balanceKobo || null), date: today, reason: "Cover a short month" }}
            extraCheck={(v) => {
              const k = toKobo(String(v.amount));
              return k !== null && k > ahead.balanceKobo ? `You only have ${naira(ahead.balanceKobo)} in your plan-ahead pot` : null;
            }}
            onSubmit={(v) => takeOut({ ...v, pot: "ahead", addToIncome: true })}
            onDone={close}
          />
        )}
      </Sheet>

      <Sheet open={sheet?.kind === "aheadAdd"} onClose={close} title="Add to plan-ahead pot">
        {sheet?.kind === "aheadAdd" && (
          <FormBody
            fields={[
              { name: "amount", label: "Amount (₦)", type: "money", required: true },
              { name: "date", label: "Date", type: "date", required: true },
              { name: "note", label: "Note (optional)", type: "text" },
            ]}
            initial={{ amount: "", date: today, note: "" }}
            onSubmit={(v) => addMoney({ ...v, pot: "ahead" })}
            onDone={close}
          />
        )}
      </Sheet>

      <Sheet open={sheet?.kind === "rentAdd"} onClose={close} title="Add rent money">
        {sheet?.kind === "rentAdd" && (
          <FormBody
            fields={[
              { name: "amount", label: "Amount (₦)", type: "money", required: true },
              { name: "date", label: "Date", type: "date", required: true },
              { name: "note", label: "Note (optional)", type: "text" },
            ]}
            initial={{ amount: "", date: today, note: "" }}
            onSubmit={(v) => addMoney({ ...v, pot: "rent" })}
            onDone={close}
          />
        )}
      </Sheet>

      <Sheet open={sheet?.kind === "edit"} onClose={close} title={sheet?.kind === "edit" && sheet.item.type === "withdrawal" ? "Edit reason" : "Edit note"}>
        {sheet?.kind === "edit" && (
          <FormBody
            fields={[
              sheet.item.type === "withdrawal"
                ? { name: "reason", label: "Reason", type: "text", required: true }
                : { name: "note", label: "Note", type: "text" },
            ]}
            initial={sheet.item.type === "withdrawal" ? { reason: sheet.item.note } : { note: sheet.item.note }}
            onSubmit={(v) => (sheet.item.type === "withdrawal" ? editWithdrawal({ ...v, id: sheet.item.id }) : setDepositNote({ ...v, id: sheet.item.id }))}
            onDone={close}
          />
        )}
      </Sheet>

      {sheet?.kind === "verifyDeposit" && (
        <MoveSheet
          open
          onClose={close}
          depositId={sheet.item.id}
          amountKobo={sheet.item.amountKobo}
          expectedBalanceKobo={sheet.item.expectedBalanceKobo}
          alreadyMoved={sheet.item.status === "moved"}
        />
      )}
      {sheet?.kind === "verifyWithdrawal" && (
        <WithdrawalVerifySheet
          open
          onClose={close}
          withdrawalId={sheet.id}
          amountKobo={sheet.amountKobo}
          expectedBalanceKobo={sheet.expectedBalanceKobo}
        />
      )}
    </>
  );
}
