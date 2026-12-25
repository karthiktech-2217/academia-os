import type { ReactNode } from 'react';
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-1 text-sm"><span className="text-slate-500 dark:text-slate-400">{label}</span>{children}</label>;
}
export function NumberField({ label, value, onChange, min = 0, max = 100, step = 1 }: {
  label: string; value: number; onChange: (value: number) => void; min?: number; max?: number; step?: number;
}) {
  return <Field label={label}><input className="input" type="number" min={min} max={max} step={step} value={value}
    onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n))); }} /></Field>;
}
