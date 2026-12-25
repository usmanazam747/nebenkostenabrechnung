"use client";

import { useId, useState } from "react";
import { parseDecimal } from "@/lib/money";

const box = "w-full rounded border border-line bg-white px-2.5 py-1.5 text-[15px] aria-invalid:border-owe aria-invalid:bg-[#fdf1ee]";

/** Text field for German numbers. An unreadable value is passed on as NaN, so validation catches it. */
export function NumberField({ label, value, onChange, hideLabel, money }: { label: string; value: number; onChange: (n: number) => void; hideLabel?: boolean; money?: boolean }) {
  const id = useId();
  const [text, setText] = useState(() => (money ? value.toFixed(2) : String(value)).replace(".", ","));
  const bad = parseDecimal(text) === null;
  return (
    <div>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "mb-1 block text-sm text-soft"}>{label}</label>
      <input
        id={id}
        inputMode="decimal"
        aria-invalid={bad}
        className={`${box} text-right`}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(parseDecimal(e.target.value) ?? NaN);
        }}
      />
    </div>
  );
}

export function TextField({ label, value, onChange, type = "text", hint, invalid }: { label: string; value: string; onChange: (s: string) => void; type?: "text" | "date"; hint?: string; invalid?: boolean }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm text-soft">{label}</label>
      <input id={id} type={type} value={value} aria-invalid={invalid} onChange={(e) => onChange(e.target.value)} className={box} />
      {hint && <p className="mt-1 text-xs text-soft">{hint}</p>}
    </div>
  );
}

export function SelectField({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (s: string) => void }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={box}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export const euros = (cents: number) => cents / 100;
export const cents = (euro: number) => Math.round(euro * 100);
