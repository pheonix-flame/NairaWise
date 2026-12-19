import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { CheckClient } from "@/components/savings/CheckClient";
import { loadAll } from "@/lib/data";
import { todayIn } from "@/lib/months";
import { savingsBalance } from "@/lib/plan";
import { requireUserId } from "@/lib/session";

export default async function CheckPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const d = await loadAll(await requireUserId());
  const check = d.checks.find((c) => c.id === id);
  if (!check) notFound();
  const done = check.status === "passed" || check.status === "flagged";
  return (
    <>
      <PageHeader title="Savings check" />
      <CheckClient
        id={check.id}
        status={check.status}
        dueBy={todayIn(d.profile.timezone, check.dueBy)}
        expectedKobo={done ? check.expectedKobo : savingsBalance(d.input)}
        seenKobo={check.bankBalanceSeenKobo}
        completedOn={check.completedAt ? todayIn(d.profile.timezone, check.completedAt) : null}
        note={check.note ?? ""}
      />
    </>
  );
}
