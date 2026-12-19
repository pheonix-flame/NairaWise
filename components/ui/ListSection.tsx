"use client";

import { useState, useTransition } from "react";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { naira } from "@/lib/money";
import type { ActionResult } from "@/lib/actions/result";
import { FormBody, type Field, type Values } from "./Form";
import { Sheet } from "./Sheet";
import { Empty } from "./Empty";

export interface ListRow {
  id: string;
  title: string;
  subtitle: string;
  amountKobo: number;
  dot?: string;
  values: Values;
}

export function ListSection({
  title,
  intro,
  noun,
  rows,
  fields,
  blank,
  empty,
  onSave,
  onDelete,
  footer,
}: {
  title: string;
  intro?: string;
  noun: string;
  rows: ListRow[];
  fields: Field[];
  blank: Values;
  empty: string;
  onSave: (v: Values) => Promise<ActionResult>;
  onDelete: (v: { id: string }) => Promise<ActionResult>;
  footer?: React.ReactNode;
}) {
  const [editing, setEditing] = useState<ListRow | "new" | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const remove = (id: string) =>
    start(async () => {
      const res = await onDelete({ id });
      if (!res.ok) setError(res.error);
      else setEditing(null);
    });

  return (
    <section className="card">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-xl font-bold">{title}</h2>
        <button type="button" className="btn text-accent" onClick={() => setEditing("new")}>
          <IconPlus size={20} stroke={2} /> Add
        </button>
      </div>
      {intro && <p className="mb-2 text-sm text-muted">{intro}</p>}
      {rows.length === 0 ? (
        <Empty>{empty}</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => setEditing(r)}
                className="flex min-h-16 w-full items-center gap-3 py-3 text-left"
              >
                {r.dot && <span className="size-2.5 shrink-0 rounded-full" style={{ background: r.dot }} aria-hidden />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{r.title}</span>
                  <span className="block text-sm text-muted">{r.subtitle}</span>
                </span>
                <span className="font-semibold tabular-nums">{naira(r.amountKobo)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {footer}
      <Sheet
        open={editing !== null}
        onClose={() => {
          setEditing(null);
          setError(null);
        }}
        title={editing === "new" ? `Add ${noun}` : `Edit ${noun}`}
      >
        {editing !== null && (
          <>
            <FormBody
              key={editing === "new" ? "new" : editing.id}
              fields={fields}
              initial={editing === "new" ? blank : editing.values}
              onSubmit={(v) => onSave(editing === "new" ? v : { ...v, id: editing.id })}
              onDone={() => setEditing(null)}
            />
            {editing !== "new" && (
              <div className="mt-3 border-t border-line pt-3">
                {error && <p className="mb-2 text-sm font-semibold text-red">{error}</p>}
                <button type="button" className="btn-danger w-full" disabled={pending} onClick={() => remove(editing.id)}>
                  <IconTrash size={18} stroke={1.75} /> Delete
                </button>
              </div>
            )}
          </>
        )}
      </Sheet>
    </section>
  );
}
