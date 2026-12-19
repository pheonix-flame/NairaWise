import { PageHeader } from "@/components/ui/PageHeader";
import { PeopleClient } from "@/components/people/PeopleClient";
import { loadAll } from "@/lib/data";
import { borrowedMonth, computeMonth } from "@/lib/plan";
import { requireUserId } from "@/lib/session";
import { sortByUrgency } from "@/lib/urgency";

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const d = await loadAll(await requireUserId());
  const { tab } = await searchParams;
  const plan = computeMonth(d.input, d.currentMonth, d.currentMonth);
  const owed = sortByUrgency(d.owed, plan.free, d.today).map(({ item, level, reason }) => ({ ...item, level, reason }));
  const borrowed = d.borrowed
    .map((b) => ({ ...b, effectiveMonth: borrowedMonth(b, d.currentMonth), late: !b.paid && b.dueMonth < d.currentMonth }))
    .sort((a, b) => Number(a.paid) - Number(b.paid) || a.effectiveMonth.localeCompare(b.effectiveMonth) || b.amountKobo - a.amountKobo);

  return (
    <>
      <PageHeader title="People" />
      <PeopleClient
        initialTab={tab === "owe" ? "owe" : "owed"}
        owed={owed}
        borrowed={borrowed}
        freeKobo={plan.free}
        today={d.today}
        currentMonth={d.currentMonth}
      />
    </>
  );
}
