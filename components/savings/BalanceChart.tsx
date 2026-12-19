import { naira } from "@/lib/money";
import { shortMonth } from "@/lib/months";
import type { BalancePoint } from "@/lib/plan";

export function BalanceChart({ points }: { points: BalancePoint[] }) {
  const W = 320;
  const H = 150;
  const padX = 8;
  const top = 22;
  const bottom = H - 4;
  const last = points.at(-1)!;
  const target = last.balance + last.pending;
  const max = Math.max(1, ...points.map((p) => p.balance), target);
  const x = (i: number) => padX + (i * (W - padX * 2)) / Math.max(1, points.length - 1);
  const y = (v: number) => bottom - (Math.max(0, v) / max) * (bottom - top);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.balance).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1).toFixed(1)},${bottom} L${x(0).toFixed(1)},${bottom} Z`;
  const lx = x(points.length - 1);

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Savings balance over the last ${points.length} months, now ${naira(last.balance)}`}>
        <path d={area} fill="var(--green-soft)" />
        <path d={line} fill="none" stroke="var(--green)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {last.pending > 0 && (
          <>
            <path d={`M${lx},${y(last.balance)} L${lx},${y(target)}`} stroke="var(--green)" strokeWidth={2} strokeDasharray="4 4" />
            <circle cx={lx} cy={y(target)} r={4.5} fill="var(--card)" stroke="var(--green)" strokeWidth={2} />
            <text x={lx} y={Math.max(12, y(target) - 9)} textAnchor="end" fontSize={11} fontWeight={700} fill="var(--text)">
              {naira(target)}
            </text>
          </>
        )}
        <circle cx={lx} cy={y(last.balance)} r={4.5} fill="var(--green)" />
      </svg>
      <figcaption className="mt-1 flex justify-between text-xs text-muted">
        <span>
          {shortMonth(points[0].month)} {points[0].month.slice(2, 4)}
        </span>
        <span>
          {shortMonth(last.month)} {last.month.slice(2, 4)}
        </span>
      </figcaption>
      {last.pending > 0 && <p className="mt-2 text-sm text-muted">Dashed line: your balance once you move the savings you accepted.</p>}
    </figure>
  );
}
