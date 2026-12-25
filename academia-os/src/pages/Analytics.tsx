import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { STUDY_HEATMAP, SUBJECTS } from '../data/demo';
import { GRADE_POINTS, attendancePct } from '../lib/calc';
import { Card, DemoBadge, PageHeader, SectionTitle } from '../components/ui';

type Level = 'low' | 'medium' | 'high';
interface Risk { id: string; name: string; factors: string[]; level: Level }

function computeRisks(): Risk[] {
  return SUBJECTS.map((s) => {
    const factors: string[] = [];
    const att = attendancePct(s.attended, s.total);
    const internalPct = (s.internal / s.maxInternal) * 100;
    if (att < 75) factors.push(`Attendance ${att.toFixed(0)}% is below 75%`);
    if (internalPct < 60) factors.push(`Internal marks ${internalPct.toFixed(0)}% are below 60%`);
    if ((GRADE_POINTS[s.grade] ?? 0) <= 6) factors.push(`Grade ${s.grade} is in the lower range`);
    const level: Level = factors.length >= 2 ? 'high' : factors.length === 1 ? 'medium' : 'low';
    return { id: s.id, name: s.name, factors, level };
  });
}

const levelStyle: Record<Level, string> = {
  low: 'bg-emerald-500/15 text-emerald-500',
  medium: 'bg-amber-500/15 text-amber-500',
  high: 'bg-rose-500/15 text-rose-500',
};

export default function Analytics() {
  const risks = computeRisks();
  const weeks = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'];
  const maxHours = Math.max(...Object.values(STUDY_HEATMAP).flat());

  return (
    <div>
      <PageHeader title="Learning Analytics" subtitle="Risk radar and study-time heatmap">
        <DemoBadge />
      </PageHeader>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <SectionTitle>Academic risk radar</SectionTitle>
          <p className="mb-4 text-xs text-slate-500">
            Rule-based flags from attendance, internal marks and grades. They show which factors contributed. They are not machine-learning predictions.
          </p>
          <div className="space-y-3">
            {risks.map((r) => (
              <div key={r.id} className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium">{r.name}</p>
                  <span className={`chip shrink-0 capitalize ${levelStyle[r.level]}`}>{r.level} risk</span>
                </div>
                {r.factors.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-xs text-slate-500">
                    {r.factors.map((f) => (
                      <li key={f} className="flex items-center gap-1.5"><ShieldAlert size={12} className="text-rose-500" /> {f}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                    <ShieldCheck size={12} className="text-emerald-500" /> No risk factors triggered
                  </p>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <SectionTitle>Study-time heatmap (hours per week)</SectionTitle>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500">
                  <th className="pb-2 text-left font-medium">Subject</th>
                  {weeks.map((w) => <th key={w} className="pb-2 text-center font-medium">{w}</th>)}
                </tr>
              </thead>
              <tbody>
                {SUBJECTS.map((s) => (
                  <tr key={s.id}>
                    <td className="py-1 pr-3 font-medium">{s.id}</td>
                    {(STUDY_HEATMAP[s.id] ?? []).map((h, i) => (
                      <td key={i} className="p-1">
                        <div
                          className="grid h-9 place-items-center rounded-lg bg-violet-500 font-medium text-white"
                          style={{ opacity: 0.15 + (h / maxHours) * 0.85 }}
                          title={`${h} hours`}
                        >
                          {h}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            Subjects with consistently low hours are candidates for extra revision. Demo values, not tracked sessions.
          </p>
        </Card>
      </div>
    </div>
  );
}
