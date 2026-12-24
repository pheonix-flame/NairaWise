import Link from "next/link";
import { IconAlertTriangle, IconCircleCheck, IconAlertCircle } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { SegBar } from "@/components/ui/SegBar";
import { MonthPicker } from "@/components/home/MonthPicker";
import { SavingsCard, RentCard, SalaryCard, ExtraPayCard, SpendingCard } from "@/components/home/HomeCards";
import { Attention } from "@/components/home/Attention";
import { PlanAheadCard } from "@/components/home/PlanAhead";
import { adviseMonth } from "@/lib/ahead";
import { loadAll } from "@/lib/data";
import { adviseExtraPay } from "@/lib/advice";
import { attentionItems } from "@/lib/attention";
import { SEGMENT_COLOR, FIXED_KIND_LABEL } from "@/lib/labels";
import { naira } from "@/lib/money";
import { isMonth, monthLabel, shortMonth } from "@/lib/months";
import { payWindow, salaryState, shouldAskIfPaid } from "@/lib/payday";
import { computeMonth, potBalance, projection, rentBehind, rentDueMonth, segments } from "@/lib/plan";
import { requireUserId } from "@/lib/session";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const d = await loadAll(await requireUserId());
  const { m: mParam } = await searchParams;
  const { currentMonth, today, profile } = d;
  const m = isMonth(mParam) ? mParam : currentMonth;
  const isCurrent = m === currentMonth;

  // Plan ahead (this month and later): money kept in the plan-ahead pot is taken off
  // free money and the savings suggestion, so they add up.
  const view = adviseMonth(d.input, m, currentMonth);
  const { input, plan, advice: ahead } = view;
  const thisPlan = isCurrent ? plan : computeMonth(input, currentMonth, currentMonth);
  const months = projection(input, currentMonth, currentMonth, 12);
  const segs = segments(plan);
  const limited = ahead && ahead.safeKobo < Math.max(0, plan.free);
  const aheadRow = d.deposits.find((x) => x.pot === "ahead" && !x.isAdhoc && x.month === m) ?? null;

  const win = payWindow(currentMonth, profile.payDayFrom, profile.payDayTo);
  const salaryReceived = d.salary.some((r) => r.month === currentMonth);
  const sState = salaryState(today, win, salaryReceived);

  const savingsRow = d.deposits.find((x) => x.pot === "savings" && !x.isAdhoc && x.month === m) ?? null;
  const rentRow = d.deposits.find((x) => x.pot === "rent" && !x.isAdhoc && x.month === m) ?? null;
  const savingsBal = potBalance(input, "savings");
  const rentBal = potBalance(input, "rent");
  const openCheck = d.checks.find((c) => c.status === "open" || c.status === "overdue") ?? null;
  const behind = rentBehind(input, currentMonth);

  const items = attentionItems({
    input,
    today,
    freeKobo: thisPlan.free,
    askIfPaid: shouldAskIfPaid(sState),
    unmoved: d.deposits
      .filter((x) => x.status === "accepted" && x.month <= currentMonth)
      .map((x) => ({ id: x.id, month: x.month, amountKobo: x.amountKobo, pot: x.pot })),
    openCheck,
    rentBalanceKobo: rentBal,
  });

  const chip =
    plan.status === "short"
      ? { Icon: IconAlertCircle, text: `Short by ${naira(-plan.free)}`, cls: "bg-red-soft text-red" }
      : plan.status === "tight"
        ? { Icon: IconAlertTriangle, text: "Very tight month", cls: "bg-amber-soft text-amber" }
        : { Icon: IconCircleCheck, text: "You're covered", cls: "bg-hero-line text-hero-text" };

  const rows: { key: string; label: string; amount: number; color?: string; sign: "+" | "-" }[] = [
    { key: "debts", label: "Debts (paid first)", amount: plan.debts.total, color: SEGMENT_COLOR.debts, sign: "-" },
    { key: "work", label: FIXED_KIND_LABEL.work, amount: plan.work, color: SEGMENT_COLOR.work, sign: "-" },
    { key: "food", label: FIXED_KIND_LABEL.food, amount: plan.food, color: SEGMENT_COLOR.food, sign: "-" },
    { key: "light", label: FIXED_KIND_LABEL.light, amount: plan.light, color: SEGMENT_COLOR.light, sign: "-" },
    { key: "utilities", label: FIXED_KIND_LABEL.utilities, amount: plan.utilities, color: SEGMENT_COLOR.utilities, sign: "-" },
    { key: "rent", label: "Rent set aside", amount: plan.rent, color: SEGMENT_COLOR.rent, sign: "-" },
    { key: "ahead", label: "Plan-ahead pot", amount: plan.ahead, color: SEGMENT_COLOR.ahead, sign: "-" },
    { key: "lent", label: "Lent to friends", amount: plan.lent, color: SEGMENT_COLOR.lent, sign: "-" },
    { key: "plans", label: "Plans", amount: plan.plans, color: SEGMENT_COLOR.plans, sign: "-" },
    { key: "savings", label: "Saving", amount: plan.saving, color: SEGMENT_COLOR.savings, sign: "-" },
  ];

  const rate = profile.saveRatePct;
  const why =
    plan.suggested > 0
      ? `${rate}% of what's left after debts and work (${naira(plan.base)}) is ${naira((plan.base * rate) / 100)}. Half of your spare money is ${naira(plan.spare / 2)}. We suggest the smaller one, rounded down.`
      : "Nothing is spare this month after your costs, so we don't suggest saving.";

  const extraAdvice = plan.income.extraItems.map((e) => ({ item: e, advice: adviseExtraPay(e.amountKobo, plan.free, behind) }));

  return (
    <>
      <PageHeader title="Home" right={<MonthPicker value={m} currentMonth={currentMonth} />} />

      {isCurrent && sState !== "received" && sState !== "not_yet" && (
        <SalaryCard month={currentMonth} late={sState === "late"} windowEnd={win.end} salaryKobo={profile.salaryKobo} />
      )}

      <section className="hero mb-4" aria-label="Free to spend">
        <p className="text-sm text-hero-muted">Free to spend in {monthLabel(m)}</p>
        <p className={`mt-1 text-5xl font-extrabold tracking-tight tabular-nums ${plan.free < 0 ? "text-red" : ""}`}>{naira(plan.free)}</p>
        <p className={`chip mt-3 text-sm ${chip.cls}`}>
          <chip.Icon size={18} stroke={1.75} /> {chip.text}
        </p>
        <div className="mt-5">
          <SegBar segments={segs} totalKobo={plan.income.total} track="var(--hero-line)" label="Where your money goes" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-ctl bg-hero-line p-3">
            <p className="text-sm text-hero-muted">Money in</p>
            <p className="text-lg font-bold tabular-nums">{naira(plan.income.total)}</p>
          </div>
          <div className="rounded-ctl bg-hero-line p-3">
            <p className="text-sm text-hero-muted">Money out</p>
            <p className="text-lg font-bold tabular-nums">{naira(plan.moneyOut)}</p>
          </div>
        </div>
        {plan.spent > 0 && (
          <p className="mt-3 text-sm text-hero-muted">
            Spent so far {naira(plan.spent)} · <span className={plan.left < 0 ? "font-bold text-red" : "font-bold text-hero-text"}>{naira(plan.left)} left</span>
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 wide:grid-cols-2 wide:items-start">
        <div className="space-y-4">
          {ahead && (
            <PlanAheadCard
              advice={ahead}
              isCurrent={isCurrent}
              today={today}
              row={aheadRow && { id: aheadRow.id, amountKobo: aheadRow.amountKobo, status: aheadRow.status }}
            />
          )}

          <SavingsCard
            month={m}
            suggestedKobo={plan.suggested}
            why={why}
            row={savingsRow && { id: savingsRow.id, amountKobo: savingsRow.amountKobo, status: savingsRow.status, verified: savingsRow.verified }}
            expectedBalanceKobo={savingsBal + (savingsRow && savingsRow.status === "accepted" ? savingsRow.amountKobo : 0)}
            canAccept={isCurrent}
            canMove={m <= currentMonth}
          />

          {input.rent.mode !== "none" && (plan.rent > 0 || rentRow) && (
            <RentCard
              month={m}
              amountKobo={plan.rent}
              row={rentRow && { id: rentRow.id, amountKobo: rentRow.amountKobo, status: rentRow.status }}
              balanceKobo={rentBal}
              rentKobo={input.rent.amountKobo}
              dueLabel={input.rent.mode === "yearly" && input.rent.nextDue ? monthLabel(rentDueMonth(input.rent)!) : "every month"}
              canAccept={isCurrent}
            />
          )}

          {extraAdvice.map(({ item, advice }) => (
            <ExtraPayCard key={item.id} name={item.name} kind={item.kind} advice={advice} today={today} month={m} started={m <= currentMonth} />
          ))}

          <section className="card">
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-xl font-bold">Where it goes</h2>
              <span className="text-sm text-muted">{monthLabel(m)}</span>
            </div>
            <ul className="divide-y divide-line">
              <li className="flex items-center justify-between gap-3 py-3">
                <span className="pl-5">Money in</span>
                <span className="font-bold tabular-nums">{naira(plan.income.total)}</span>
              </li>
              {rows
                .filter((r) => r.amount > 0 || ["debts", "work", "food", "plans", "savings"].includes(r.key))
                .map((r) => (
                  <li key={r.key} className="flex items-center justify-between gap-3 py-3">
                    <span className="flex items-center gap-2.5">
                      <span className="size-2.5 rounded-sm" style={{ background: r.color }} aria-hidden />
                      {r.label}
                    </span>
                    <span className="font-semibold tabular-nums">{r.amount ? `−${naira(r.amount)}` : naira(0)}</span>
                  </li>
                ))}
              <li className="flex items-center justify-between gap-3 py-3">
                <span className="pl-5 font-bold">Free to spend</span>
                <span className={`font-extrabold tabular-nums ${plan.free < 0 ? "text-red" : "text-green"}`}>{naira(plan.free)}</span>
              </li>
            </ul>
            {plan.income.extra + plan.income.received + plan.income.withdrawals > 0 && (
              <p className="mt-2 text-xs text-muted">
                Money in = salary {naira(plan.income.salary)}
                {plan.income.extra > 0 && ` + extra ${naira(plan.income.extra)}`}
                {plan.income.received > 0 && ` + paid back ${naira(plan.income.received)}`}
                {plan.income.withdrawals > 0 && ` + from savings or your plan-ahead pot ${naira(plan.income.withdrawals)}`}
              </p>
            )}
          </section>

          <SpendingCard
            month={m}
            started={m <= currentMonth}
            today={today}
            entries={d.spending.filter((x) => x.month === m).map((x) => ({ id: x.id, note: x.note, amountKobo: x.amountKobo, spentOn: x.spentOn }))}
            freeKobo={limited ? ahead.safeKobo : plan.free}
            freeLabel={limited ? "safe to spend" : "free"}
          />
        </div>

        <div className="space-y-4">
          <Attention items={items} />

          <section className="card">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-xl font-bold">Next 12 months</h2>
              <span className="text-sm text-muted">free money</span>
            </div>
            <ul className="space-y-1">
              {months.map((p) => (
                <li key={p.month}>
                  <Link
                    href={p.month === currentMonth ? "/" : `/?m=${p.month}`}
                    aria-current={p.month === m ? "true" : undefined}
                    className={`grid min-h-11 grid-cols-[3.5rem_1fr_6.5rem] items-center gap-3 rounded-ctl px-2 ${p.month === m ? "bg-soft" : ""}`}
                  >
                    <span className="text-sm text-muted">
                      {shortMonth(p.month)} {p.month.slice(2, 4)}
                    </span>
                    <SegBar segments={segments(p)} totalKobo={p.income.total} height="h-2" label={`${monthLabel(p.month)} spending`} />
                    <span className={`text-right font-bold tabular-nums ${p.free < 0 ? "text-red" : ""}`}>{naira(p.free)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/history" className="btn mt-2 w-full text-accent">
              See past months
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
