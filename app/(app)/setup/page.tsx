import { PageHeader } from "@/components/ui/PageHeader";
import { SetupClient } from "@/components/setup/SetupClient";
import { loadAll } from "@/lib/data";
import { requireUser } from "@/lib/session";

export default async function SetupPage() {
  const user = await requireUser();
  const d = await loadAll(user.id);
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
      />
    </>
  );
}
