"use client";

import { useState } from "react";
import { deleteBorrowed, deleteOwed, saveBorrowed, saveOwed, setBorrowedPaid, setOwedReceived } from "@/lib/actions/people";
import { koboToInput, naira } from "@/lib/money";
import { dayLabel, monthLabel } from "@/lib/months";
import { URGENCY_LABEL, type Urgency } from "@/lib/urgency";
import { FormBody, type Field } from "@/components/ui/Form";
import { Sheet } from "@/components/ui/Sheet";
import { Fab } from "@/components/ui/Fab";
import { Empty } from "@/components/ui/Empty";
import { Avatar, Chip, Segmented, Tile, useAction, type ChipTone } from "@/components/ui/bits";

interface OwedView {
  id: string;
  name: string;
  amountKobo: number;
  lentOn: string | null;
  promisedOn: string | null;
  received: boolean;
  receivedMonth: string | null;
  level: Urgency;
  reason: string;
}

interface BorrowedView {
  id: string;
  name: string;
  amountKobo: number;
  dueMonth: string;
  paid: boolean;
  effectiveMonth: string;
  late: boolean;
}

const TONE: Record<Urgency, ChipTone> = { now: "red", soon: "amber", wait: "green", received: "grey" };

const owedFields: Field[] = [
  { name: "name", label: "Name", type: "text", required: true, placeholder: "e.g. Tunde" },
  { name: "amount", label: "Amount (₦)", type: "money", required: true },
  { name: "lentOn", label: "Date you lent it", type: "date", hint: "We take it out of that month's money, so your plan stays true." },
  { name: "promisedOn", label: "Date they promised to pay back (optional)", type: "date" },
];

const borrowedFields: Field[] = [
  { name: "name", label: "Who you owe", type: "text", required: true, placeholder: "e.g. Emeka" },
  { name: "amount", label: "Amount (₦)", type: "money", required: true },
  { name: "dueMonth", label: "Month to pay back", type: "month", required: true },
];

export function PeopleClient({
  initialTab,
  owed,
  borrowed,
  freeKobo,
  today,
  currentMonth,
}: {
  initialTab: "owed" | "owe";
  owed: OwedView[];
  borrowed: BorrowedView[];
  freeKobo: number;
  today: string;
  currentMonth: string;
}) {
  const [tab, setTab] = useState(initialTab);
  const [open, setOpen] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ kind: "owed"; row?: OwedView } | { kind: "owe"; row?: BorrowedView } | null>(null);
  const act = useAction();

  const outstanding = owed.filter((o) => !o.received);
  const askNow = outstanding.filter((o) => o.level === "now");
  const unpaid = borrowed.filter((b) => !b.paid);
  const dueNow = unpaid.filter((b) => b.effectiveMonth === currentMonth);
  const sum = (xs: { amountKobo: number }[]) => xs.reduce((a, b) => a + b.amountKobo, 0);
  const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

  return (
    <>
      <Segmented
        label="Who owes who"
        value={tab}
        onChange={(t) => {
          setTab(t);
          setOpen(null);
        }}
        options={[
          { value: "owed", label: "Owe me" },
          { value: "owe", label: "I owe" },
        ]}
      />

      {tab === "owed" ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3">
            <Tile label="Owed to you" value={naira(sum(outstanding))} sub={people(outstanding.length)} />
            <Tile label="Ask now" value={naira(sum(askNow))} sub={`based on ${naira(freeKobo)} free`} tone="red" />
          </div>
          <section className="card">
            {owed.length === 0 ? (
              <Empty>Nobody owes you. Tap + when you lend money.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {owed.map((o) => {
                  const expanded = open === o.id;
                  return (
                    <li key={o.id} className={o.received ? "opacity-60" : ""}>
                      <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : o.id)} className="flex w-full items-center gap-3 py-4 text-left">
                        <Avatar name={o.name} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold">{o.name}</span>
                          <span className="mt-1 block">
                            <Chip tone={TONE[o.level]}>{URGENCY_LABEL[o.level]}</Chip>
                          </span>
                        </span>
                        <span className="font-semibold tabular-nums">{naira(o.amountKobo)}</span>
                      </button>
                      {expanded && (
                        <div className="mb-4 space-y-3 rounded-ctl bg-soft p-4 text-sm">
                          <p className="font-semibold">{o.reason}</p>
                          <dl className="grid grid-cols-2 gap-1">
                            <dt className="text-muted">Lent on</dt>
                            <dd className="text-right">{o.lentOn ? dayLabel(o.lentOn) + " " + o.lentOn.slice(0, 4) : "—"}</dd>
                            <dt className="text-muted">Promised for</dt>
                            <dd className="text-right">{o.promisedOn ? dayLabel(o.promisedOn) + " " + o.promisedOn.slice(0, 4) : "—"}</dd>
                            {o.received && o.receivedMonth && (
                              <>
                                <dt className="text-muted">Got it back</dt>
                                <dd className="text-right">{monthLabel(o.receivedMonth)}</dd>
                              </>
                            )}
                          </dl>
                          {act.error && <p className="font-semibold text-red">{act.error}</p>}
                          <div className="flex flex-wrap gap-2">
                            {o.received ? (
                              <button type="button" className="btn-soft bg-card" disabled={act.pending} onClick={() => act.go(() => setOwedReceived({ id: o.id, received: false }))}>
                                Not received
                              </button>
                            ) : (
                              <button type="button" className="btn-primary" disabled={act.pending} onClick={() => act.go(() => setOwedReceived({ id: o.id, received: true }))}>
                                Got it back
                              </button>
                            )}
                            <button type="button" className="btn-soft bg-card" onClick={() => setSheet({ kind: "owed", row: o })}>
                              Edit
                            </button>
                            <button type="button" className="btn-danger" disabled={act.pending} onClick={() => act.go(() => deleteOwed({ id: o.id }), () => setOpen(null))}>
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
        </>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3">
            <Tile label="You owe" value={naira(sum(unpaid))} sub={people(unpaid.length)} tone="red" />
            <Tile label="Due this month" value={naira(sum(dueNow))} sub={monthLabel(currentMonth)} tone="amber" />
          </div>
          <section className="card">
            {borrowed.length === 0 ? (
              <Empty>You don&apos;t owe anyone. Tap + if you borrow money.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {borrowed.map((b) => {
                  const expanded = open === b.id;
                  return (
                    <li key={b.id} className={b.paid ? "opacity-60" : ""}>
                      <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : b.id)} className="flex w-full items-center gap-3 py-4 text-left">
                        <Avatar name={b.name} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold">{b.name}</span>
                          <span className="mt-1 block">
                            {b.paid ? (
                              <Chip tone="grey">Paid</Chip>
                            ) : b.late ? (
                              <Chip tone="red">Late · was due {monthLabel(b.dueMonth)}</Chip>
                            ) : b.effectiveMonth === currentMonth ? (
                              <Chip tone="amber">Due this month</Chip>
                            ) : (
                              <Chip tone="green">Due {monthLabel(b.dueMonth)}</Chip>
                            )}
                          </span>
                        </span>
                        <span className="font-semibold tabular-nums">{naira(b.amountKobo)}</span>
                      </button>
                      {expanded && (
                        <div className="mb-4 space-y-3 rounded-ctl bg-soft p-4 text-sm">
                          <p className="text-muted">
                            {b.paid ? "Paid back." : `Counts as a debt in ${monthLabel(b.effectiveMonth)} and is paid before anything else.`}
                          </p>
                          {act.error && <p className="font-semibold text-red">{act.error}</p>}
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className={b.paid ? "btn-soft bg-card" : "btn-primary"}
                              disabled={act.pending}
                              onClick={() => act.go(() => setBorrowedPaid({ id: b.id, paid: !b.paid }))}
                            >
                              {b.paid ? "Not paid" : "Mark paid"}
                            </button>
                            <button type="button" className="btn-soft bg-card" onClick={() => setSheet({ kind: "owe", row: b })}>
                              Edit
                            </button>
                            <button type="button" className="btn-danger" disabled={act.pending} onClick={() => act.go(() => deleteBorrowed({ id: b.id }), () => setOpen(null))}>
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
        </>
      )}

      <Fab label={tab === "owed" ? "Add someone who owes you" : "Add money you owe"} onClick={() => setSheet({ kind: tab })} />

      <Sheet
        open={sheet !== null}
        onClose={() => setSheet(null)}
        title={sheet?.kind === "owe" ? (sheet.row ? "Edit money I owe" : "I borrowed money") : sheet?.row ? "Edit money owed to me" : "I lent money"}
      >
        {sheet?.kind === "owed" && (
          <FormBody
            fields={owedFields}
            initial={
              sheet.row
                ? { name: sheet.row.name, amount: koboToInput(sheet.row.amountKobo), lentOn: sheet.row.lentOn ?? "", promisedOn: sheet.row.promisedOn ?? "" }
                : { name: "", amount: "", lentOn: today, promisedOn: "" }
            }
            onSubmit={(v) => saveOwed(sheet.row ? { ...v, id: sheet.row.id } : v)}
            onDone={() => setSheet(null)}
          />
        )}
        {sheet?.kind === "owe" && (
          <FormBody
            fields={borrowedFields}
            initial={sheet.row ? { name: sheet.row.name, amount: koboToInput(sheet.row.amountKobo), dueMonth: sheet.row.dueMonth } : { name: "", amount: "", dueMonth: currentMonth }}
            onSubmit={(v) => saveBorrowed(sheet.row ? { ...v, id: sheet.row.id } : v)}
            onDone={() => setSheet(null)}
          />
        )}
      </Sheet>
    </>
  );
}
