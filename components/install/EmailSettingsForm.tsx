"use client";

import { FormBody, type Field, type Values } from "@/components/ui/Form";
import type { ActionResult } from "@/lib/actions/result";

export const emailFields: Field[] = [
  {
    name: "provider",
    label: "Email provider",
    type: "select",
    options: [
      { value: "gmail", label: "Gmail" },
      { value: "yahoo", label: "Yahoo Mail" },
      { value: "other", label: "Other (SMTP)" },
    ],
  },
  { name: "smtpUser", label: "Email address that sends the emails", type: "text", required: true, placeholder: "nairawise.app@gmail.com" },
  {
    name: "smtpPass",
    label: "App password",
    type: "text",
    required: true,
    hint: "Not your normal password. Gmail: Google Account → Security → 2-Step Verification → App passwords. Yahoo: Account security → Generate app password.",
  },
  { name: "senderName", label: "Sender name", type: "text", placeholder: "NairaWise" },
  { name: "smtpHost", label: "SMTP server", type: "text", required: true, placeholder: "smtp.example.com", showIf: (v) => v.provider === "other" },
  { name: "smtpPort", label: "SMTP port", type: "number", required: true, showIf: (v) => v.provider === "other" },
];

export function EmailSettingsForm({
  before = [],
  initial,
  submitLabel,
  onSubmit,
  onDone,
  smtpFromEnv,
}: {
  before?: Field[];
  initial: Values;
  submitLabel: string;
  onSubmit: (v: Values) => Promise<ActionResult>;
  onDone: () => void;
  smtpFromEnv: boolean;
}) {
  return (
    <FormBody
      fields={smtpFromEnv ? before : [...before, ...emailFields]}
      initial={{ provider: "gmail", senderName: "NairaWise", smtpPort: "465", ...initial }}
      submitLabel={submitLabel}
      onSubmit={onSubmit}
      onDone={onDone}
    />
  );
}
