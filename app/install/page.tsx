import Image from "next/image";
import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { IconDatabaseOff, IconKey } from "@tabler/icons-react";
import { InstallClient } from "@/components/install/InstallClient";
import { getDb } from "@/lib/db";
import { getSettings, setupCodeConfigured, smtpFromEnv } from "@/lib/settings";

export const dynamic = "force-dynamic";

async function databaseReady() {
  try {
    await getDb().execute(sql`select 1 from app_settings limit 1`);
    return true;
  } catch {
    return false;
  }
}

function Problem({ Icon, title, children }: { Icon: typeof IconKey; title: string; children: React.ReactNode }) {
  return (
    <div className="card space-y-2">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Icon size={22} stroke={1.75} className="text-amber" /> {title}
      </h2>
      <div className="space-y-2 text-sm text-muted">{children}</div>
    </div>
  );
}

export default async function InstallPage() {
  const settings = await getSettings(true);
  if (settings.configured) redirect("/login");
  const db = await databaseReady();

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-4 py-10">
      <Image src="/icons/icon-192.png" alt="NairaWise" width={64} height={64} priority className="mx-auto rounded-card shadow-sm" />
      <div className="hero">
        <p className="text-sm font-semibold text-hero-muted">First-time setup</p>
        <h1 className="mt-1 text-3xl font-extrabold">Set up NairaWise</h1>
        <p className="mt-2 text-hero-muted">Two minutes: connect the email that sends sign-in codes and reminders.</p>
      </div>
      {!db ? (
        <Problem Icon={IconDatabaseOff} title="Connect a database first">
          <p>In Vercel, open your project → Storage → Create Database → Neon (Free) → connect it to this project for Production and Preview.</p>
          <p>Then redeploy. The tables are created automatically during the build.</p>
        </Problem>
      ) : !setupCodeConfigured() ? (
        <Problem Icon={IconKey} title="Add a setup code in Vercel">
          <p>In Vercel, open your project → Settings → Environment Variables → add CRON_SECRET with a long random value (for example from a password generator).</p>
          <p>Redeploy, then come back here. That value is your setup code, and it also protects the daily reminder job.</p>
        </Problem>
      ) : (
        <div className="card">
          <InstallClient smtpFromEnv={smtpFromEnv()} />
        </div>
      )}
    </main>
  );
}
