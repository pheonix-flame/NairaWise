"use client";

import { useMemo, useState } from "react";
import { IconScale } from "@tabler/icons-react";
import { adviseLoanPayoff, type PayoffContext, type PayoffPick } from "@/lib/loan-payoff";
import { koboToInput, naira, toKobo } from "@/lib/money";
import { Chip } from "@/components/ui/bits";

export function PayoffAdvisor({
  ctx,
  savingsKobo,
  onClear,
}: {
  ctx: Omit<PayoffContext, "availableKobo">;
  savingsKobo: number;
  onClear: (pick: PayoffPick, fromSavings: boolean) => void;
}) {
  const [have, setHave] = useState(koboToInput(savingsKobo || null));
  const typed = have.trim() === "" ? 0 : toKobo(have);
  const bad = typed === null;
  const advice = useMemo(() => adviseLoanPayoff({ ...ctx, availableKobo: typed ?? 0 }), [ctx, typed]);
  const usingSavings = typed !== null && typed <= savingsKobo;

  return (
    <section className="card" id="which-loans">
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <IconScale size={22} stroke={1.75} className="text-accent" /> Which loans should I clear?
      </h2>
      <p className="mt-1 mb-3 text-sm text-muted">
        Based on the money you have now, we&apos;ll say which loans to pay off first and which to keep paying monthly.
      </p>

      <label htmlFor="payoff-have" className="label">
        Money I have now (₦)
      </label>
      <input
        id="payoff-have"
        className="input"
        inputMode="decimal"
        value={have}
        onChange={(e) => setHave(e.target.value)}
        placeholder="e.g. 250000"
      />
      <p className="mt-1 text-xs text-muted">Starts with your savings balance, {naira(savingsKobo)}. Change it if you have more or less.</p>
      {bad && <p className="mt-2 text-sm font-semibold text-red">Money I have now should be a number like 250000</p>}

      {!bad && (
        <div className="mt-4 space-y-3">
          <p className="font-bold">{advice.headline}</p>
          {advice.cushionKobo > 0 && (
            <dl className="grid grid-cols-2 gap-1 text-sm">
              <dt className="text-muted">You have</dt>
              <dd className="text-right font-semibold tabular-nums">{naira(advice.availableKobo)}</dd>
              <dt className="text-muted">Kept back for a month&apos;s costs</dt>
              <dd className="text-right font-semibold tabular-nums">−{naira(advice.cushionKobo)}</dd>
              <dt className="text-muted">Free to clear loans</dt>
              <dd className="text-right font-semibold tabular-nums">{naira(advice.spendableKobo)}</dd>
            </dl>
          )}

          {advice.picks.length > 0 && (
            <ol className="space-y-2">
              {advice.picks.map((p, i) => (
                <li key={p.id} className="rounded-ctl bg-soft p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold">
                        {i + 1}. Clear {p.name}
                      </p>
                      <p className="text-sm text-muted">{p.reason}</p>
                    </div>
                    <Chip tone="green">{naira(p.extraKobo)}</Chip>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Payoff {naira(p.payoffKobo)}
                    {p.thisMonthKobo > 0 && <> · {naira(p.thisMonthKobo)} of it is this month&apos;s normal payment</>}
                    {p.estimated && <> · balance worked out from payments left</>}
                  </p>
                  <button type="button" className="btn-primary mt-3 w-full" onClick={() => onClear(p, usingSavings)}>
                    I&apos;ve cleared {p.name}
                  </button>
                </li>
              ))}
            </ol>
          )}

          {advice.picks.length > 0 && (
            <p className="text-sm">
              That uses {naira(advice.totalExtraKobo)}
              {usingSavings ? " from your savings" : ""} and leaves {naira(advice.leftoverKobo + advice.cushionKobo)}.
              {advice.totalSavedKobo > 0 && <> You save {naira(advice.totalSavedKobo)} in total.</>}
            </p>
          )}

          {advice.waiting.length > 0 && (
            <div>
              <p className="text-sm font-semibold">Keep paying monthly for now</p>
              <ul className="mt-1 space-y-1 text-sm text-muted">
                {advice.waiting.map((w) => (
                  <li key={w.id}>
                    {w.name}: needs {naira(w.extraKobo)} to clear
                    {w.needKobo < w.extraKobo ? `, ${naira(w.needKobo)} more than you can spare` : ""}.
                  </li>
                ))}
              </ul>
            </div>
          )}

          {advice.endingNow.length > 0 && (
            <p className="text-sm text-muted">
              {advice.endingNow.join(", ")} end{advice.endingNow.length === 1 ? "s" : ""} this month. Just make the last payment.
            </p>
          )}

          {advice.tips.length > 0 && (
            <ul className="space-y-1 text-xs text-muted">
              {advice.tips.map((t) => (
                <li key={t}>
                  <Chip tone="grey">Tip</Chip> {t}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
