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
  return (
    <>
      <PageHeader title="Setup" />
      <SetupClient
        profile={d.profile}
        email={user.email}
        currentMonth={d.currentMonth}
        fixed={d.fixed}
        plans={d.plans}
        extra={d.extra}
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
