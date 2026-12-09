import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { AlertTriangle, Database } from 'lucide-react';
import { useStore } from '../store';
import { useData } from '../data';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`glass p-5 ${className}`}>{children}</div>;
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function Stat({ label, value, hint, icon: Icon, accent = '#8b5cf6' }: {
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

export function Progress({ value, color = '#8b5cf6' }: { value: number; color?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10" role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${v}%`, background: color }} />
    </div>
  );
}

/** Shown only when the account actually contains the generated sample data. */
export function DemoBadge() {
  const { user } = useStore();
  if (!user?.hasDemo) return null;
  return (
    <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-amber-500">
      Sample data
    </span>
  );
}

export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
      <p>{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{children}</h2>;
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200 dark:bg-white/10 ${className}`} aria-hidden="true" />;
}

export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <Skeleton className="mb-6 h-9 w-64" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
      </div>
      <Skeleton className="mt-6 h-64" />
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-500" role="alert">
      <p className="flex items-center gap-2 font-medium"><AlertTriangle size={16} /> Could not load your data</p>
      <p className="mt-1">{message}</p>
      {onRetry && <button onClick={onRetry} className="btn-ghost mt-3">Try again</button>}
    </div>
  );
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-500">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-rose-500">{error}</span>}
    </label>
  );
}

export function SampleDataButton() {
  const { actions } = useData();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn-ghost"
      disabled={busy}
      onClick={async () => { setBusy(true); await actions.loadSampleData(); setBusy(false); }}
    >
      <Database size={15} /> Load sample data
    </button>
  );
}

/** Empty state for modules that need at least one subject. */
export function NeedSubjects({ what }: { what: string }) {
  return (
    <Card>
      <Empty
        text={`Add your subjects first, then ${what}.`}
        action={(
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link to="/subjects" className="btn">Add subjects</Link>
            <SampleDataButton />
          </div>
        )}
      />
    </Card>
  );
}

/** Wraps a page: skeleton while loading, error state on failure. */
export function DataGate({ children }: { children: ReactNode }) {
  const { loading, error, reload } = useData();
  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void reload()} />;
  return <>{children}</>;
}
