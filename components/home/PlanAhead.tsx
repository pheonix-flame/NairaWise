"use client";

import { useState } from "react";
import { IconBulb, IconCheck, IconCircleCheck, IconCopy, IconExternalLink, IconShieldCheck, IconTrendingUp } from "@tabler/icons-react";
import { Sheet } from "@/components/ui/Sheet";
import { FormBody } from "@/components/ui/Form";
import { Chip, useAction } from "@/components/ui/bits";
import { acceptMonthly, addMoney, markMoved, takeOut } from "@/lib/actions/savings";
import type { AheadAdvice } from "@/lib/ahead";
import { koboToInput, naira } from "@/lib/money";
import { monthLabel } from "@/lib/months";
import { claudeLink, gigPrompt, SIDE_GIGS } from "@/lib/side-gigs";

type Row = { id: string; amountKobo: number; status: "accepted" | "moved" } | null;

function Dot({ tone }: { tone: "red" | "amber" | "green" }) {
  const cls = tone === "red" ? "bg-red" : tone === "amber" ? "bg-amber" : "bg-green";
  return <span className={`mt-1.5 size-2 shrink-0 rounded-full ${cls}`} aria-hidden />;
}

function listMonths(months: string[]) {
  const names = months.slice(0, 3).map(monthLabel);
  if (months.length > 3) names.push(`${months.length - 3} more`);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "later months");
}

export function PlanAheadCard({ advice, isCurrent, row, today }: { advice: AheadAdvice; isCurrent: boolean; row: Row; today: string }) {
  const a = advice;
  const name = monthLabel(a.month);
  const act = useAction();
  const [change, setChange] = useState(false);
  const forMonths = listMonths(a.shortMonths.map((s) => s.month));
  const allGood =
    a.needKobo === 0 && a.keptKobo === 0 && a.lastMonthOverKobo === 0 && a.shortNowKobo === 0 && a.earnKobo === 0 && a.laterFromSavingsKobo === 0;

  if (allGood) {
    return (
      <section id="plan-ahead" className="card flex scroll-mt-24 items-start gap-3">
        <IconCircleCheck size={24} stroke={1.75} className="mt-0.5 shrink-0 text-green" />
        <div>
          <h2 className="font-bold">Plan ahead</h2>
          <p className="text-sm text-muted">
            The next 12 months are covered. You can spend {name}&apos;s free money ({naira(Math.max(0, a.freeKobo))}) without leaving a later month short.
          </p>
        </div>
      </section>
    );
  }

  const tight = a.earnKobo > 0 || a.laterFromSavingsKobo > 0 || a.fromSavingsKobo > 0;
  const tips: string[] = [];
  if (tight) {
    for (const s of a.shortMonths.slice(0, 3)) {
      if (s.plansKobo > 0) tips.push(`Move or cut plans in ${monthLabel(s.month)} (${naira(s.plansKobo)}).`);
      if (s.savingKobo > 0) tips.push(`Save less in ${monthLabel(s.month)} (${naira(s.savingKobo)} accepted).`);
    }
  }

  // Move this month's share into the pot. One row per month; extra moves after that are added on.
  const moveTotal = (row?.status === "accepted" ? row.amountKobo : 0) + a.moveKobo;
  const move = (amount: string) => {
    if (row?.status === "moved") return addMoney({ pot: "ahead", amount, date: today, note: `Kept from ${name} for later` });
    return acceptMonthly({ pot: "ahead", month: a.month, amount });
  };
  const moveNow = () =>
    act.go(async () => {
      if (row?.status === "moved") return move(koboToInput(a.moveKobo));
      const res = await acceptMonthly({ pot: "ahead", month: a.month, amount: koboToInput(moveTotal) });
      if (!res.ok || !res.id) return res;
      return markMoved({ id: res.id });
    });
  const take = (pot: "ahead" | "savings", amountKobo: number) =>
    act.go(() => takeOut({ pot, amount: koboToInput(amountKobo), date: today, reason: `To cover ${name}`, addToIncome: true }));

  return (
    <>
      <section id="plan-ahead" className={`card scroll-mt-24 ${a.earnKobo > 0 ? "ring-2 ring-red" : ""}`}>
        <h2 className="mb-1 flex items-center gap-2 text-xl font-bold">
          <IconShieldCheck size={22} stroke={1.75} className={a.earnKobo > 0 ? "text-red" : "text-amber"} /> Plan ahead
        </h2>

        {moveTotal > 0 && (
          <>
            <p className="text-sm text-muted">Move to your plan-ahead pot · {name}</p>
            <p className="text-3xl font-extrabold tabular-nums">{naira(moveTotal)}</p>
            <p className="text-sm text-muted">
              Kept for {forMonths}. Move it to a separate account, so spending now doesn&apos;t leave you broke next month. It&apos;s already taken off your
              free money and the savings suggestion below.
            </p>
          </>
        )}
        {moveTotal === 0 && a.keptKobo > 0 && (
          <p className="mb-1">
            <Chip tone="green">
              <IconCheck size={16} stroke={2} /> {naira(a.keptKobo)} kept from {name}
            </Chip>
          </p>
        )}

        <ul className="mt-3 space-y-2 text-sm">
          {a.shortNowKobo > 0 && (
            <li className="flex items-start gap-2">
              <Dot tone="red" />
              <span>
                <b>{name}</b> is {naira(a.shortNowKobo)} short.
                {a.fromPotKobo > 0 && ` ${isCurrent ? "Take" : `When ${name} starts, take`} ${naira(a.fromPotKobo)} from your plan-ahead pot.`}
                {a.fromSavingsKobo > 0 &&
                  ` ${a.fromPotKobo > 0 ? "Then take" : isCurrent ? "Take" : `When ${name} starts, take`} ${naira(a.fromSavingsKobo)} from your savings.`}
              </span>
            </li>
          )}
          {a.shortMonths.map((s) => (
            <li key={s.month} className="flex items-start gap-2">
              <Dot tone="red" />
              <span>
                <b>{monthLabel(s.month)}</b> is {naira(s.shortKobo)} short on its own.
              </span>
            </li>
          ))}
          {a.potKobo > 0 && a.needKobo > 0 && (
            <li className="flex items-start gap-2">
              <Dot tone="green" />
              <span>
                {naira(a.potKobo)} is already in your plan-ahead pot for {forMonths}.
              </span>
            </li>
          )}
          {a.laterFromSavingsKobo > 0 && a.laterMonth && (
            <li className="flex items-start gap-2">
              <Dot tone="amber" />
              <span>
                That isn&apos;t enough for {monthLabel(a.laterMonth)}. Plan to take {naira(a.laterFromSavingsKobo)} from your savings then.
              </span>
            </li>
          )}
          {a.lastMonthOverKobo > 0 && (
            <li className="flex items-start gap-2">
              <Dot tone="amber" />
              <span>
                Last month you spent {naira(a.lastMonthOverKobo)} more than your free money. We&apos;ve taken that off what&apos;s safe this month.
              </span>
            </li>
          )}
        </ul>

        <p className="mt-3 text-sm">
          Safe to spend in {name}: <b className="tabular-nums">{naira(a.safeKobo)}</b>
        </p>

        {act.error && (
          <p className="mt-2 text-sm font-semibold text-red" role="alert">
            {act.error}
          </p>
        )}

        {isCurrent && (moveTotal > 0 || a.fromPotKobo > 0 || a.fromSavingsKobo > 0) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {moveTotal > 0 && (
              <>
                <button type="button" className="btn-primary" disabled={act.pending} onClick={moveNow}>
                  <IconCheck size={20} stroke={2} /> I&apos;ve moved it
                </button>
                <button type="button" className="btn-soft" onClick={() => setChange(true)}>
                  Different amount
                </button>
              </>
            )}
            {a.fromPotKobo > 0 && (
              <button type="button" className="btn-primary" disabled={act.pending} onClick={() => take("ahead", a.fromPotKobo)}>
                I&apos;ve taken {naira(a.fromPotKobo)} from the pot
              </button>
            )}
            {a.fromSavingsKobo > 0 && (
              <button type="button" className="btn-soft" disabled={act.pending} onClick={() => take("savings", a.fromSavingsKobo)}>
                I&apos;ve taken {naira(a.fromSavingsKobo)} from savings
              </button>
            )}
          </div>
        )}

        {tips.length > 0 && (
          <div className="mt-3 rounded-ctl bg-soft p-3 text-sm">
            <p className="mb-1 flex items-center gap-1.5 font-bold">
              <IconBulb size={18} stroke={1.75} className="text-amber" /> To close the gap
            </p>
            <ul className="list-disc space-y-1 pl-5">
              {tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        )}

        <Sheet open={change} onClose={() => setChange(false)} title="Plan-ahead money this month">
          <FormBody
            fields={[{ name: "amount", label: "Amount (₦)", type: "money", required: true, hint: `We suggest ${naira(moveTotal)} for ${forMonths}.` }]}
            initial={{ amount: koboToInput(moveTotal) }}
            onSubmit={(v) => move(String(v.amount))}
            onDone={() => setChange(false)}
          />
        </Sheet>
      </section>

      {a.earnKobo > 0 && a.earnMonth && <EarnMoreCard shortKobo={a.earnKobo} month={monthLabel(a.earnMonth)} />}
    </>
  );
}

function EarnMoreCard({ shortKobo, month }: { shortKobo: number; month: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const gigs = showAll ? SIDE_GIGS : SIDE_GIGS.slice(0, 4);

  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 2500);
    } catch {
      setOpen(id);
    }
  };

  return (
    <section className="card">
      <h2 className="mb-1 flex items-center gap-2 text-xl font-bold">
        <IconTrendingUp size={22} stroke={1.75} className="text-green" /> You need more money coming in
      </h2>
      <p className="mb-3 text-sm text-muted">
        Even after your plan-ahead pot and savings, you&apos;ll be {naira(shortKobo)} short by {month}. Cutting costs alone won&apos;t close this. These are
        online side hustles you can do from your phone or laptop. Copy a prompt and paste it into Claude to get a step-by-step plan.
      </p>
      <ul className="divide-y divide-line">
        {gigs.map((g) => {
          const prompt = gigPrompt(g, shortKobo, month);
          return (
            <li key={g.id} className="py-3">
              <p className="font-bold">{g.title}</p>
              <p className="text-sm text-muted">{g.what}</p>
              <p className="text-xs text-muted">Start with: {g.startWith}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="btn-soft min-h-10 text-sm" onClick={() => copy(g.id, prompt)}>
                  {copied === g.id ? <IconCheck size={18} stroke={2} className="text-green" /> : <IconCopy size={18} stroke={1.75} />}
                  {copied === g.id ? "Copied" : "Copy prompt"}
                </button>
                <a href={claudeLink(prompt)} target="_blank" rel="noopener noreferrer" className="btn-soft min-h-10 text-sm">
                  <IconExternalLink size={18} stroke={1.75} /> Ask Claude
                </a>
                <button type="button" className="btn min-h-10 text-sm text-accent" onClick={() => setOpen(open === g.id ? null : g.id)}>
                  {open === g.id ? "Hide prompt" : "See prompt"}
                </button>
              </div>
              {open === g.id && (
                <textarea
                  readOnly
                  value={prompt}
                  rows={9}
                  className="input mt-2 text-sm"
                  aria-label={`Prompt for ${g.title}`}
                  onFocus={(e) => e.currentTarget.select()}
                />
              )}
            </li>
          );
        })}
      </ul>
      {!showAll && (
        <button type="button" className="btn mt-1 w-full text-accent" onClick={() => setShowAll(true)}>
          More ideas
        </button>
      )}
      <p className="mt-2 text-xs text-muted">The prompt only says how short you are and when. It doesn&apos;t include your name or salary.</p>
    </section>
  );
}
