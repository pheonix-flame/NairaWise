"use client";

import { useActionState } from "react";
import { IconMail } from "@tabler/icons-react";
import { requestLink, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(requestLink, {});
  return (
    <form action={action} className="space-y-3" noValidate>
      <label htmlFor="email" className="label">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        className="input"
        aria-invalid={state.error ? true : undefined}
        aria-describedby={state.error ? "email-error" : undefined}
      />
      {state.error && (
        <p id="email-error" className="text-sm font-semibold text-red">
          {state.error}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={pending}>
        <IconMail size={20} stroke={1.75} />
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}
