import { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { SUBJECTS } from '../data/demo';
import { attendancePct, classesCanMiss, classesMustAttend } from '../lib/calc';
import { Card, DemoBadge, PageHeader, Progress, SectionTitle } from '../components/ui';

const REQUIRED_DEFAULT = 75;

export default function Attendance() {
  const [subjectId, setSubjectId] = useState(SUBJECTS[0].id);
  const [required, setRequired] = useState(REQUIRED_DEFAULT);
  const [remaining, setRemaining] = useState(10);
  const subject = SUBJECTS.find((s) => s.id === subjectId) ?? SUBJECTS[0];

  const pct = attendancePct(subject.attended, subject.total);
  const canMiss = classesCanMiss(subject.attended, subject.total, required, remaining);
  const mustAttend = classesMustAttend(subject.attended, subject.total, required, remaining);
  const unreachable = mustAttend > remaining;

  let outcome: { tone: 'ok' | 'bad'; text: string };
  if (unreachable) {
    outcome = { tone: 'bad', text: `Reaching ${required}% is not possible with ${remaining} classes left, even if you attend every one.` };
  } else if (canMiss >= 0) {
    outcome = { tone: 'ok', text: `You can miss up to ${canMiss} of the ${remaining} remaining classes and still stay at or above ${required}%.` };
  } else {
    outcome = { tone: 'bad', text: `You must attend at least ${mustAttend} of the ${remaining} remaining classes to reach ${required}%.` };
  }

  return (
    <div>
      <PageHeader title="Attendance" subtitle="Subject-wise tracking, shortage warnings and a planning calculator">
        <DemoBadge />
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {SUBJECTS.map((s) => {
          const p = attendancePct(s.attended, s.total);
          const short = p < REQUIRED_DEFAULT;
          return (
            <Card key={s.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{s.name}</p>
                  <p className="text-xs text-slate-500">{s.attended} of {s.total} classes attended</p>
                </div>
                <span className={`chip shrink-0 ${short ? 'bg-rose-500/15 text-rose-500' : 'bg-emerald-500/15 text-emerald-500'}`}>
                  {p.toFixed(1)}%
                </span>
              </div>
              <div className="mt-4"><Progress value={p} color={short ? '#f43f5e' : s.color} /></div>
              {short && (
                <p className="mt-3 flex items-center gap-1.5 text-xs text-rose-500">
                  <AlertTriangle size={13} /> Below the {REQUIRED_DEFAULT}% requirement
                </p>
              )}
              <button onClick={() => setSubjectId(s.id)} className="mt-3 text-xs text-violet-500 hover:underline">
                Use in calculator
              </button>
            </Card>
          );
        })}
      </div>

      <div className="mt-6">
        <Card>
          <SectionTitle>Attendance calculator</SectionTitle>
          <div className="grid gap-4 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs text-slate-500">Subject</label>
              <select className="input" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                {SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.id} · {s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">Required %</label>
              <input
                type="number" min={1} max={100} className="input" value={required}
                onChange={(e) => setRequired(Math.min(100, Math.max(1, Number(e.target.value) || 0)))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">Classes remaining this term</label>
              <input
                type="number" min={0} max={200} className="input" value={remaining}
                onChange={(e) => setRemaining(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>
            <div className="flex items-end">
              <p className="text-sm text-slate-500">Current: <span className="font-semibold text-slate-900 dark:text-white">{pct.toFixed(1)}%</span></p>
            </div>
          </div>

          <div className={`mt-6 rounded-xl p-5 ${outcome.tone === 'ok' ? 'bg-emerald-500/10' : 'bg-rose-500/10'}`}>
            <p className={`flex items-start gap-2 text-sm ${outcome.tone === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
              {outcome.tone === 'ok' ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0" />}
              {outcome.text}
            </p>
            <p className="mt-2 text-[11px] text-slate-500">
              Calculated from demo attendance. Confirm against your institution's official records.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
