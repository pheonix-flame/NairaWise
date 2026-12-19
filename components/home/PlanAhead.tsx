"use client";

import { useState } from "react";
import { IconBulb, IconCheck, IconCircleCheck, IconCopy, IconExternalLink, IconShieldCheck, IconTrendingUp } from "@tabler/icons-react";
import type { AheadAdvice } from "@/lib/ahead";
import { naira } from "@/lib/money";
import { monthLabel } from "@/lib/months";
import { claudeLink, gigPrompt, SIDE_GIGS } from "@/lib/side-gigs";

export function PlanAheadCard({ advice, isCurrent }: { advice: AheadAdvice; isCurrent: boolean }) {
  const { shortMonths, keepKobo, safeKobo, lastMonthOverKobo, uncoveredKobo, firstUncoveredMonth } = advice;
  const name = monthLabel(advice.month);
  const allGood = keepKobo === 0 && lastMonthOverKobo === 0 && uncoveredKobo === 0;

  if (allGood) {
    return (
      <section className="card flex items-start gap-3">
        <IconCircleCheck size={24} stroke={1.75} className="mt-0.5 shrink-0 text-green" />
        <div>
          <h2 className="font-bold">Plan ahead</h2>
          <p className="text-sm text-muted">
            The next 12 months are covered. You can spend {name}&apos;s free money ({naira(Math.max(0, advice.freeKobo))}) without leaving a later month short.
          </p>
        </div>
      </section>
    );
  }

  const tips: string[] = [];
  for (const s of shortMonths.slice(0, 3)) {
    if (s.plansKobo > 0) tips.push(`Move or cut plans in ${monthLabel(s.month)} (${naira(s.plansKobo)}).`);
    if (s.savingKobo > 0) tips.push(`Save less in ${monthLabel(s.month)} (${naira(s.savingKobo)} accepted).`);
  }

  return (
    <>
      <section className={`card ${uncoveredKobo > 0 ? "ring-2 ring-red" : ""}`}>
        <h2 className="mb-1 flex items-center gap-2 text-xl font-bold">
          <IconShieldCheck size={22} stroke={1.75} className={uncoveredKobo > 0 ? "text-red" : "text-amber"} /> Plan ahead
        </h2>
        <p className="text-sm text-muted">Safe to spend in {name}</p>
        <p className="text-3xl font-extrabold tabular-nums">{naira(safeKobo)}</p>
        <p className="mb-3 text-sm text-muted">of {naira(advice.freeKobo)} free money</p>

        <ul className="space-y-2 text-sm">
          {shortMonths.map((s) => (
            <li key={s.month} className="flex items-start gap-2">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-red" aria-hidden />
              <span>
                <b>{monthLabel(s.month)}</b> is {naira(s.shortKobo)} short on its own.
              </span>
            </li>
          ))}
          {keepKobo > 0 && (
            <li className="flex items-start gap-2">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-amber" aria-hidden />
              <span>
                Keep <b>{naira(Math.min(keepKobo, Math.max(0, advice.freeKobo - lastMonthOverKobo)))}</b> of {name}&apos;s money for the months ahead
                {isCurrent ? ", so spending now doesn't leave you broke next month." : "."}
              </span>
            </li>
          )}
          {lastMonthOverKobo > 0 && (
            <li className="flex items-start gap-2">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-amber" aria-hidden />
              <span>
                Last month you spent {naira(lastMonthOverKobo)} more than your free money. We&apos;ve taken that off what&apos;s safe this month.
              </span>
            </li>
          )}
        </ul>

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
      </section>

      {uncoveredKobo > 0 && firstUncoveredMonth && <EarnMoreCard shortKobo={uncoveredKobo} month={monthLabel(firstUncoveredMonth)} />}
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
        Even if you spend nothing more, you&apos;ll be {naira(shortKobo)} short by {month}. Cutting costs alone won&apos;t close this. These are side gigs people
        do alongside a job. Copy a prompt and paste it into Claude to get a plan for it.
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
