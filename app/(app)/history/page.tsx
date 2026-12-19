import Link from "next/link";
import { IconArrowLeft, IconHistory } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { loadAll } from "@/lib/data";
import { EXTRA_KIND_LABEL } from "@/lib/labels";
import { naira } from "@/lib/money";
import { dayLabel, monthLabel, monthOf } from "@/lib/months";
import { computeMonth } from "@/lib/plan";
import { requireUserId } from "@/lib/session";

const MAX_MONTHS = 36;

type Line = { id: string; label: string; sub?: string; amountKobo: number; sign: "+" | "−" };

function Group({ title, lines }: { title: string; lines: Line[] }) {
  if (!lines.length) return null;
  return (
    <div className="mt-3">
      <h3 className="text-sm font-bold text-muted">{title}</h3>
      <ul className="divide-y divide-line">
        {lines.map((l) => (
          <li key={l.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0">
              <span className="block truncate font-semibold">{l.label}</span>
              {l.sub && <span className="block text-xs text-muted">{l.sub}</span>}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">
              {l.sign}
              {naira(l.amountKobo)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function HistoryPage() {
  const d = await loadAll(await requireUserId());
  const { input, currentMonth } = d;

  const seen = new Set<string>();
  for (const x of d.extra) seen.add(x.month);
  for (const x of d.plans) seen.add(x.month);
  for (const x of d.spending) seen.add(x.month);
  for (const x of d.deposits) seen.add(x.month);
  for (const x of d.withdrawals) seen.add(monthOf(x.takenOn));
  for (const x of d.salary) seen.add(x.month);
  for (const x of d.owed) if (x.lentOn) seen.add(monthOf(x.lentOn));
  const months = [...seen]
    .filter((m) => m < currentMonth)
    .sort()
    .reverse()
    .slice(0, MAX_MONTHS);

  return (
    <>
      <PageHeader title="History" />
      <Link href="/setup" className="btn mb-3 -ml-3 text-accent">
        <IconArrowLeft size={20} stroke={1.75} /> Setup
      </Link>

      {months.length === 0 ? (
        <section className="card flex items-start gap-3">
          <IconHistory size={24} stroke={1.75} className="mt-0.5 shrink-0 text-muted" />
          <p className="text-muted">Nothing here yet. When a month ends, its extra pay, plans, spending and savings move here.</p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 wide:grid-cols-2 wide:items-start">
          {months.map((m) => {
            const p = computeMonth(input, m, currentMonth);
            const received = d.salary.find((r) => r.month === m);
            const extra: Line[] = d.extra
              .filter((x) => x.month === m)
              .map((x) => ({ id: x.id, label: x.name, sub: EXTRA_KIND_LABEL[x.kind], amountKobo: x.amountKobo, sign: "+" }));
            const plans: Line[] = d.plans.filter((x) => x.month === m).map((x) => ({ id: x.id, label: x.name, amountKobo: x.amountKobo, sign: "−" }));
            const spent: Line[] = d.spending
              .filter((x) => x.month === m)
              .map((x) => ({ id: x.id, label: x.note, sub: dayLabel(x.spentOn), amountKobo: x.amountKobo, sign: "−" }));
            const moved: Line[] = d.deposits
              .filter((x) => x.month === m)
              .map((x) => ({
                id: x.id,
                label: x.pot === "rent" ? "Rent money" : x.pot === "ahead" ? "Plan-ahead pot" : "Savings",
                sub: x.status === "moved" ? `Moved${x.movedOn ? ` ${dayLabel(x.movedOn)}` : ""}${x.verified === "passed" ? " · verified" : ""}` : "Accepted, not moved",
                amountKobo: x.amountKobo,
                sign: "−",
              }));
            const takenOut: Line[] = d.withdrawals
              .filter((x) => monthOf(x.takenOn) === m)
              .map((x) => ({ id: x.id, label: x.reason, sub: `From ${x.pot === "rent" ? "rent money" : x.pot === "ahead" ? "plan-ahead pot" : "savings"} · ${dayLabel(x.takenOn)}`, amountKobo: x.amountKobo, sign: "+" }));
            const lent: Line[] = p.lentItems.map((x) => ({ id: x.id, label: `Lent to ${x.name}`, amountKobo: x.amountKobo, sign: "−" }));

            return (
              <section key={m} className="card">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-xl font-bold">{monthLabel(m)}</h2>
                  <span className={`font-extrabold tabular-nums ${p.free < 0 ? "text-red" : "text-green"}`}>{naira(p.free)} free</span>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  <dt className="text-muted">Money in</dt>
                  <dd className="text-right font-semibold tabular-nums">{naira(p.income.total)}</dd>
                  <dt className="text-muted">Money out</dt>
                  <dd className="text-right font-semibold tabular-nums">{naira(p.moneyOut)}</dd>
                  <dt className="text-muted">Saved</dt>
                  <dd className="text-right font-semibold tabular-nums">{naira(p.saving)}</dd>
                  <dt className="text-muted">Spent (logged)</dt>
                  <dd className="text-right font-semibold tabular-nums">{naira(p.spent)}</dd>
                </dl>
                <p className="mt-1 text-xs text-muted">
                  Salary {naira(p.income.salary)}
                  {received ? ` · paid ${dayLabel(received.receivedOn)}` : ""}
                </p>
                <details className="mt-2">
                  <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-accent">Details</summary>
                  <Group title="Extra pay" lines={extra} />
                  <Group title="Plans" lines={plans} />
                  <Group title="What you spent" lines={spent} />
                  <Group title="Savings and rent money" lines={moved} />
                  <Group title="Taken out of savings" lines={takenOut} />
                  <Group title="Money lent" lines={lent} />
                </details>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
