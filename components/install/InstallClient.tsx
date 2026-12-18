"use client";

import { useState } from "react";
import { IconCircleCheck } from "@tabler/icons-react";
import { installApp } from "@/lib/actions/install";
import { EmailSettingsForm } from "./EmailSettingsForm";

export function InstallClient({ smtpFromEnv }: { smtpFromEnv: boolean }) {
  const [done, setDone] = useState(false);
  if (done) {
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <IconCircleCheck size={44} stroke={1.5} className="text-green" />
        <h2 className="text-xl font-bold">All set</h2>
        <p className="text-muted">We sent you a test email. Now sign in with your email.</p>
        <a href="/login" className="btn-primary w-full">
          Go to sign in
        </a>
      </div>
    );
  }
  return (
    <EmailSettingsForm
      smtpFromEnv={smtpFromEnv}
      before={[
        { name: "code", label: "Setup code", type: "text", required: true, hint: "The CRON_SECRET value you added in Vercel. It proves you own this site." },
        { name: "ownerEmail", label: "Your email (you'll sign in with it)", type: "text", required: true, placeholder: "you@example.com" },
      ]}
      initial={{ code: "", ownerEmail: "" }}
      submitLabel="Test email and finish"
      onSubmit={installApp}
      onDone={() => setDone(true)}
    />
  );
}
