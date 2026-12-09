import { useMemo } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useStore } from '../store';
import { useData } from '../data';
import { summarize } from '../lib/attendance';
import { GRADE_POINTS } from '../lib/calc';
import { Card, DataGate, DemoBadge, NeedSubjects, PageHeader, SectionTitle } from '../components/ui';

type Level = 'low' | 'medium' | 'high';
const levelStyle: Record<Level, string> = {
  low: 'bg-emerald-500/15 text-emerald-500',
  medium: 'bg-amber-500/15 text-amber-500',
  high: 'bg-rose-500/15 text-rose-500',
};

export default function Analytics() {
  const { user } = useStore();
  const { subjects, records } = useData();
  const rules = { threshold: user?.attendanceThreshold ?? 75, condonation: user?.condonationThreshold ?? null };

  const risks = useMemo(() => subjects.map((s) => {
    const factors: string[] = [];
    const att = summarize(s, records, rules);
    const internalPct = (s.internal / s.maxInternal) * 100;
    if (att.status === 'shortage') factors.push(`Attendance ${att.pct?.toFixed(0)}% is below the ${att.threshold}% requirement`);
    if (att.status === 'condonable') factors.push(`Attendance ${att.pct?.toFixed(0)}% is below ${att.threshold}% (condonation range)`);
    if (s.internal > 0 && internalPct < 60) factors.push(`Internal marks ${internalPct.toFixed(0)}% are below 60%`);
    if (s.grade in GRADE_POINTS && GRADE_POINTS[s.grade] <= 6) factors.push(`Grade ${s.grade} is in the lower range`);
    const level: Level = factors.length >= 2 ? 'high' : factors.length === 1 ? 'medium' : 'low';
    return { id: s.id, code: s.code, name: s.name, factors, level };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [subjects, records, rules.threshold, rules.condonation]);

  return (
    <div>
      <PageHeader title="Learning Analytics" subtitle="Rule-based academic risk review">
        <DemoBadge />
      </PageHeader>
      <DataGate>
        {subjects.length === 0 ? <NeedSubjects what="see your risk review" /> : (
          <Card>
            <SectionTitle>Academic risk radar</SectionTitle>
            <p className="mb-4 text-xs text-slate-500">
              Flags are computed from your attendance, internal marks and grades using fixed rules, and each one shows which factor triggered it.
              They describe your current standing; they are not predictions. Trend analysis and projections arrive with the Predictive Academic Intelligence module.
            </p>
            <div className="grid gap-3 xl:grid-cols-2">
              {risks.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium">{r.code} · {r.name}</p>
                    <span className={`chip shrink-0 capitalize ${levelStyle[r.level]}`}>{r.level} risk</span>
                  </div>
                  {r.factors.length > 0 ? (
                    <ul className="mt-2 space-y-1 text-xs text-slate-500">
                      {r.factors.map((f) => <li key={f} className="flex items-center gap-1.5"><ShieldAlert size={12} className="shrink-0 text-rose-500" /> {f}</li>)}
                    </ul>
                  ) : (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500"><ShieldCheck size={12} className="text-emerald-500" /> No risk factors triggered</p>
                  )}
                </div>
              ))}
            </div>
          </Card>
        )}
      </DataGate>
    </div>
  );
}
