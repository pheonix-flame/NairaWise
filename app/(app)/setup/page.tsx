import { PageHeader } from "@/components/ui/PageHeader";
import { SetupClient } from "@/components/setup/SetupClient";
import { loadAll } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { getSettings, smtpFromEnv } from "@/lib/settings";

export default async function SetupPage() {
  const user = await requireUser();
  const d = await loadAll(user.id);
  const settings = await getSettings(true);
  const isOwner = Boolean(settings.ownerEmail && user.email.toLowerCase() === settings.ownerEmail);
  const smtp = settings.smtp;
  const m = d.currentMonth;
  // Setup lists what's still to come; past months live on the History page.
  const fixed = d.fixed.filter((f) => !f.toMonth || f.toMonth >= m);
  const plans = d.plans.filter((p) => p.month >= m);
  const extra = d.extra.filter((e) => e.month >= m);
  // Only what the form needs; never send the PIN hash to the browser.
  const p = d.profile;
  const profile = {
    salaryKobo: p.salaryKobo,
    saveRatePct: p.saveRatePct,
    openingSavingsKobo: p.openingSavingsKobo,
    payDayFrom: p.payDayFrom,
    payDayTo: p.payDayTo,
    emailReminders: p.emailReminders,
    rentMode: p.rentMode,
    rentAmountKobo: p.rentAmountKobo,
    rentNextDue: p.rentNextDue,
    openingRentKobo: p.openingRentKobo,
  };
  const amountLock = { on: p.hideAmounts, canResetWithoutPin: Boolean(p.pinResetUntil && p.pinResetUntil.getTime() > Date.now()) };
  return (
    <>
      <PageHeader title="Setup" />
      <SetupClient
        profile={profile}
        amountLock={amountLock}
        email={user.email}
        currentMonth={d.currentMonth}
        fixed={fixed}
        plans={plans}
        extra={extra}
        pastCount={{ plans: d.plans.length - plans.length, extra: d.extra.length - extra.length }}
        mail={
          isOwner
            ? {
                fromEnv: smtpFromEnv(),
                user: smtp?.user ?? "",
                provider: smtp?.host === "smtp.gmail.com" ? "gmail" : smtp?.host === "smtp.mail.yahoo.com" ? "yahoo" : "other",
                host: smtp?.host ?? "",
                port: String(smtp?.port ?? 465),
                senderName: smtp?.from.replace(/\s*<.*$/, "") ?? "NairaWise",
              }
            : null
        }
      />
    </>
  );
}
