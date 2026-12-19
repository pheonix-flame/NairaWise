import Link from "next/link";
import { IconCash, IconCreditCard, IconHandFinger, IconHome2, IconPigMoney, IconShieldCheck, IconUserDollar } from "@tabler/icons-react";
import type { AttentionItem, AttentionKind } from "@/lib/attention";
import { naira } from "@/lib/money";

const ICON: Record<AttentionKind, { Icon: typeof IconCash; cls: string }> = {
  salary: { Icon: IconCash, cls: "bg-green-soft text-green" },
  loan: { Icon: IconCreditCard, cls: "bg-red-soft text-red" },
  ask: { Icon: IconHandFinger, cls: "bg-amber-soft text-amber" },
  borrowed: { Icon: IconUserDollar, cls: "bg-red-soft text-red" },
  unmoved: { Icon: IconPigMoney, cls: "bg-green-soft text-green" },
  check: { Icon: IconShieldCheck, cls: "bg-amber-soft text-amber" },
  rent: { Icon: IconHome2, cls: "bg-soft text-accent" },
};

export function Attention({ items }: { items: AttentionItem[] }) {
  return (
    <section className="card">
      <h2 className="mb-1 text-xl font-bold">Needs attention</h2>
      {items.length === 0 ? (
        <p className="py-4 text-muted">All clear. Nothing needs you right now.</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((it) => {
            const { Icon, cls } = ICON[it.kind];
            return (
              <li key={`${it.kind}:${it.id}`}>
                <Link href={it.href} className="flex min-h-16 items-center gap-3 py-3">
                  <span className={`flex size-11 shrink-0 items-center justify-center rounded-ctl ${cls}`}>
                    <Icon size={22} stroke={1.75} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{it.title}</span>
                    <span className="block text-sm text-muted">{it.sub}</span>
                  </span>
                  {it.amountKobo !== undefined && <span className="font-bold tabular-nums">{naira(it.amountKobo)}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
