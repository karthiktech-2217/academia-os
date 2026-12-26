import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`glass p-5 ${className}`}>{children}</div>;
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="hero mb-5">
      <svg className="pointer-events-none absolute -right-6 -top-10 h-56 w-72 opacity-40" viewBox="0 0 280 220" aria-hidden="true">
        {[30, 58, 86, 114, 142].map((r) => <circle key={r} cx="190" cy="90" r={r} fill="none" stroke="white" strokeOpacity=".35" />)}
        <g className="orbit"><circle cx="276" cy="90" r="6" fill="#ffd166" /><circle cx="132" cy="90" r="4" fill="#5eead4" /></g>
      </svg>
      <div className="relative">
        <h1 className="text-2xl font-bold md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-white/80">{subtitle}</p>}
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}

export function Stat({ label, value, hint, icon: Icon, accent = 'var(--color-primary)' }: {
  label: string; value: string; hint?: string; icon: LucideIcon; accent?: string;
}) {
  return (
    <Card>
      <div className="flex items-start justify-between">
        <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</p>
        <Icon size={18} style={{ color: accent }} />
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </Card>
  );
}

export function Progress({ value, color = 'var(--color-primary)' }: { value: number; color?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-label="Progress" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${v}%`, background: color }} />
    </div>
  );
}

export function DemoBadge() {
  return (
    <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-900">
      Demo data
    </span>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <div className="empty-state">
      {text}
    </div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="section-title">{children}</h2>;
}
