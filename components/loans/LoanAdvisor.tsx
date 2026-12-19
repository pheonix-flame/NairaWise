"use client";

import { useMemo, useState } from "react";
import { IconAlertTriangle, IconCircleCheck, IconCircleX } from "@tabler/icons-react";
import { saveLoan } from "@/lib/actions/loans";
import { adviseLoan, type LoanContext } from "@/lib/loan-advice";
import { koboToInput, naira, toKobo } from "@/lib/money";
import { addMonths, shortMonth } from "@/lib/months";
import { FieldInput, type Field, type Values } from "@/components/ui/Form";
import { useAction } from "@/components/ui/bits";

const fields: Field[] = [
  { name: "name", label: "Lender", type: "text", placeholder: "e.g. FairMoney" },
  { name: "amount", label: "Loan amount (₦)", type: "money", required: true },
  { name: "rate", label: "Interest per month (%)", type: "text", required: true, placeholder: "e.g. 5" },
  { name: "months", label: "How many months to pay back", type: "number", required: true, min: 1, max: 60 },
  { name: "monthly", label: "Monthly payment they quoted (₦, optional)", type: "money", hint: "Leave empty and we'll work it out (flat interest)." },
];

export function LoanAdvisor({ ctx, onAdded }: { ctx: LoanContext; onAdded: () => void }) {
  const [v, setV] = useState<Values>({ name: "", amount: "", rate: "", months: "", monthly: "" });
  const act = useAction();

  const parsed = useMemo(() => {
    const amount = toKobo(String(v.amount));
    const rate = Number(String(v.rate).replace(/%/g, ""));
    const months = Number(v.months);
    const monthly = v.monthly ? toKobo(String(v.monthly)) : null;
    if (!amount || amount <= 0) return { error: v.amount ? "Loan amount should be a number like 100000" : "Fill in Loan amount first" };
    if (v.rate === "" || !Number.isFinite(rate) || rate < 0 || rate > 100) return { error: v.rate ? "Interest should be a % between 0 and 100" : "Fill in Interest per month first" };
    if (!Number.isInteger(months) || months < 1 || months > 60) return { error: v.months ? "Months should be between 1 and 60" : "Fill in How many months first" };
    if (v.monthly && monthly === null) return { error: "Monthly payment should be a number" };
    return { advice: adviseLoan({ amountKobo: amount, monthlyRatePct: rate, months, monthlyKobo: monthly }, ctx), amount, months };
  }, [v, ctx]);

  const a = "advice" in parsed ? parsed.advice : null;
  const tone = a?.verdict === "bad" ? "red" : a?.verdict === "careful" ? "amber" : "green";
  const Icon = a?.verdict === "bad" ? IconCircleX : a?.verdict === "careful" ? IconAlertTriangle : IconCircleCheck;
  const maxAbs = a ? Math.max(1, ...a.impact.map((m) => Math.max(Math.abs(m.freeBefore), Math.abs(m.freeAfter)))) : 1;

  return (
    <div className="space-y-4">
      {fields.map((f) => (
        <FieldInput key={f.name} field={f} value={v[f.name]} onChange={(x) => setV((s) => ({ ...s, [f.name]: x }))} />
      ))}

      {"error" in parsed ? (
        <p className="rounded-ctl bg-soft p-3 text-sm text-muted">{parsed.error}</p>
      ) : (
        a && (
          <div className="space-y-4">
            <div className={`rounded-card p-4 ${tone === "red" ? "bg-red-soft" : tone === "amber" ? "bg-amber-soft" : "bg-green-soft"}`}>
              <p className={`flex items-center gap-2 text-lg font-extrabold ${tone === "red" ? "text-red" : tone === "amber" ? "text-amber" : "text-green"}`}>
                <Icon size={24} stroke={1.75} /> {a.headline}
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {a.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-muted">You pay each month</dt>
              <dd className="text-right font-bold">{naira(a.monthlyKobo)}</dd>
              <dt className="text-muted">You pay back in total</dt>
              <dd className="text-right font-bold">{naira(a.totalRepayKobo)}</dd>
              <dt className="text-muted">Interest cost</dt>
              <dd className="text-right font-bold text-red">{naira(a.totalInterestKobo)}</dd>
              <dt className="text-muted">Yearly rate</dt>
              <dd className="text-right font-bold">{a.yearlyRatePct}%</dd>
            </dl>
            <div>
              <h3 className="mb-2 font-bold">Free money each month, with this loan</h3>
              <ul className="space-y-1.5">
                {a.impact.map((m) => (
                  <li key={m.month} className="grid grid-cols-[3.5rem_1fr_6.5rem] items-center gap-2 text-sm">
                    <span className="text-muted">{shortMonth(m.month)} {m.month.slice(2, 4)}</span>
                    <span className="relative h-2 rounded-full bg-soft">
                      <span
                        className="absolute inset-y-0 left-0 rounded-full"
                        style={{ width: `${(Math.max(0, m.freeAfter) / maxAbs) * 100}%`, background: m.freeAfter < 0 ? "var(--red)" : "var(--green)" }}
                      />
                    </span>
                    <span className={`text-right font-semibold tabular-nums ${m.freeAfter < 0 ? "text-red" : ""}`}>{naira(m.freeAfter)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <ul className="space-y-1 text-sm text-muted">
              {a.tips.map((t) => (
                <li key={t}>• {t}</li>
              ))}
            </ul>
            {act.error && <p className="text-sm font-semibold text-red">{act.error}</p>}
            <button
              type="button"
              className="btn-soft w-full"
              disabled={act.pending}
              onClick={() =>
                act.go(
                  () =>
                    saveLoan({
                      name: String(v.name).trim() || "Quick loan",
                      monthly: koboToInput(a.monthlyKobo),
                      balance: koboToInput(a.totalRepayKobo),
                      firstMonth: ctx.startMonth,
                      lastMonth: addMonths(ctx.startMonth, parsed.months - 1),
                      totalPayments: String(parsed.months),
                    }),
                  onAdded,
                )
              }
            >
              I took it — add to my loans
            </button>
          </div>
        )
      )}
    </div>
  );
}
