"use client";

import { useState, useTransition } from "react";
import { IconEraser, IconTrash } from "@tabler/icons-react";
import { Sheet } from "@/components/ui/Sheet";
import { clearMyData, deleteMyAccount } from "@/lib/actions/account";
import { forgetThisDevice } from "./AppCard";

type Mode = "clear" | "delete";

const COPY: Record<Mode, { title: string; word: string; body: string[]; button: string }> = {
  clear: {
    title: "Clear all my data",
    word: "CLEAR",
    body: [
      "This removes your salary, loans, people, fixed costs, plans, extra pay, savings and rent records, spending and history.",
      "You stay signed in and start fresh. Your email, notifications and Hide amounts PIN stay.",
    ],
    button: "Clear my data",
  },
  delete: {
    title: "Delete my account",
    word: "DELETE",
    body: ["This removes your account and everything in it, and signs you out on every device.", "You can sign up again later with the same email, starting from nothing."],
    button: "Delete my account",
  },
};

function forgetLocal() {
  try {
    for (const k of ["nairawise:last4", "nairawise:pending-sign-in"]) localStorage.removeItem(k);
  } catch {
    // Nothing stored.
  }
}

export function DangerCard({ onCleared }: { onCleared: () => void }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const c = mode ? COPY[mode] : null;

  const close = () => {
    setMode(null);
    setTyped("");
    setError(null);
  };

  const confirm = () =>
    start(async () => {
      if (!mode) return;
      setError(null);
      if (mode === "clear") {
        const res = await clearMyData(typed.trim());
        if (!res.ok) return setError(res.error);
        forgetLocal();
        close();
        onCleared();
      } else {
        await forgetThisDevice();
        forgetLocal();
        const res = await deleteMyAccount(typed.trim());
        if (res && !res.ok) setError(res.error);
      }
    });

  return (
    <section className="card">
      <h2 className="mb-1 text-xl font-bold">Your data</h2>
      <p className="mb-3 text-sm text-muted">Start over, or remove your account completely. This can&apos;t be undone.</p>
      <div className="flex flex-col gap-2">
        <button type="button" className="btn-soft w-full" onClick={() => setMode("clear")}>
          <IconEraser size={20} stroke={1.75} /> Clear all my data
        </button>
        <button type="button" className="btn-danger w-full" onClick={() => setMode("delete")}>
          <IconTrash size={20} stroke={1.75} /> Delete my account
        </button>
      </div>

      <Sheet open={mode !== null} onClose={close} title={c?.title ?? ""}>
        {c && (
          <div className="space-y-3">
            {c.body.map((b) => (
              <p key={b} className="text-sm">
                {b}
              </p>
            ))}
            <p className="font-bold text-red">This can&apos;t be undone.</p>
            <label htmlFor="danger-confirm" className="label">
              Type {c.word} to confirm
            </label>
            <input
              id="danger-confirm"
              className="input"
              autoComplete="off"
              autoCapitalize="characters"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "danger-error" : undefined}
            />
            {error && (
              <p id="danger-error" className="text-sm font-semibold text-red">
                {error}
              </p>
            )}
            <button type="button" className="btn-danger w-full" disabled={pending || typed.trim() !== c.word} onClick={confirm}>
              {pending ? "Working…" : c.button}
            </button>
          </div>
        )}
      </Sheet>
    </section>
  );
}
