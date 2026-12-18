"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/actions/result";

export type FieldType = "text" | "money" | "month" | "date" | "number" | "select" | "checkbox" | "textarea";

export interface Field {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: { value: string; label: string }[];
  placeholder?: string;
  hint?: string;
  min?: number;
  max?: number;
  showIf?: (values: Values) => boolean;
}

export type Values = Record<string, string | boolean>;

export function validate(fields: Field[], values: Values): string | null {
  for (const f of fields) {
    if (f.showIf && !f.showIf(values)) continue;
    const v = values[f.name];
    if (f.required && (v === undefined || v === "" || v === false)) return `Fill in ${f.label.replace(/ \(₦\)$/, "")} first`;
    if (f.type === "money" && v !== "" && v !== undefined) {
      if (!/^\d+(\.\d{1,2})?$/.test(String(v).replace(/[,\s₦]/g, ""))) return `${f.label.replace(/ \(₦\)$/, "")} should be a number like 25000`;
    }
  }
  return null;
}

export function FieldInput({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: string | boolean | undefined;
  onChange: (v: string | boolean) => void;
}) {
  const id = `f-${field.name}`;
  if (field.type === "checkbox") {
    return (
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          id={id}
          type="checkbox"
          checked={value === true}
          onChange={(e) => onChange(e.target.checked)}
          className="size-6 accent-accent"
        />
        <span className="font-semibold">{field.label}</span>
      </label>
    );
  }
  const str = typeof value === "string" ? value : "";
  const change = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onChange(e.target.value);
  return (
    <div>
      <label htmlFor={id} className="label">
        {field.label}
      </label>
      {field.type === "select" ? (
        <select id={id} name={field.name} className="input" value={str} onChange={change}>
          {field.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : field.type === "textarea" ? (
        <textarea id={id} name={field.name} className="input py-2" rows={3} placeholder={field.placeholder} value={str} onChange={change} />
      ) : (
        <input
          id={id}
          name={field.name}
          className="input"
          placeholder={field.placeholder}
          value={str}
          onChange={change}
          type={field.type === "money" ? "text" : field.type}
          inputMode={field.type === "money" ? "decimal" : field.type === "number" ? "numeric" : undefined}
          min={field.min}
          max={field.max}
          autoComplete="off"
        />
      )}
      {field.hint && <p className="mt-1 text-xs text-muted">{field.hint}</p>}
    </div>
  );
}

export function FormBody({
  fields,
  initial,
  submitLabel = "Save",
  onSubmit,
  onDone,
  extraCheck,
  children,
}: {
  fields: Field[];
  initial: Values;
  submitLabel?: string;
  onSubmit: (values: Values) => Promise<ActionResult>;
  onDone?: () => void;
  extraCheck?: (values: Values) => string | null;
  children?: (values: Values) => React.ReactNode;
}) {
  const [values, setValues] = useState<Values>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = validate(fields, values) ?? extraCheck?.(values) ?? null;
    if (problem) return setError(problem);
    setError(null);
    start(async () => {
      const res = await onSubmit(values);
      if (res.ok) onDone?.();
      else setError(res.error);
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {fields
        .filter((f) => !f.showIf || f.showIf(values))
        .map((f) => (
          <FieldInput key={f.name} field={f} value={values[f.name]} onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} />
        ))}
      {children?.(values)}
      {error && (
        <p role="alert" className="rounded-ctl bg-red-soft p-3 text-sm font-semibold text-red">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button type="submit" className="btn-primary min-w-28" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
