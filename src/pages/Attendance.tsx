import { useState } from 'react';
import CheckIn from '../components/CheckIn';
import { Card, Empty, PageHeader, Progress, SectionTitle } from '../components/ui';
import { Field, NumberField } from '../components/fields';
import { attendancePct } from '../lib/calc';
import { attendancePlan } from '../lib/academic-math';
import { localDate, uid, useWorkspace } from '../workspace';
export default function Attendance() {
  const { data, update } = useWorkspace();
  const [subjectId, setSubjectId] = useState(data.subjects[0]?.id || '');
  const [date, setDate] = useState(localDate());
  const [present, setPresent] = useState(true);
  const [remaining, setRemaining] = useState(10);
  const manual = data.subjects.filter(s => !s.id.startsWith('cls-'));
  const subject = data.subjects.find(s => s.id === subjectId) || data.subjects[0];
  const target = subject?.attendanceTarget ?? data.preferences.attendanceTarget;
  const plan = subject && attendancePlan(subject.attended, subject.total, target, remaining);
  return <div>
    <PageHeader title="Attendance" subtitle="Record classes and plan toward your own attendance targets." />
    {!subject ? <><CheckIn /><Empty text="Add subjects in My Academics, or join a class on the Department page." /></> : <div className="attendance-grid grid gap-4 lg:grid-cols-2">
      {data.subjects.map(s => {
        const pct = attendancePct(s.attended, s.total), required = s.attendanceTarget ?? data.preferences.attendanceTarget;
        return <Card key={s.id} className="attendance-subject">
          <SectionTitle>{s.name}</SectionTitle>
          <p className="text-sm">{s.attended} / {s.total} classes · {s.total ? pct.toFixed(1) + '%' : 'No classes recorded'}</p>
          <p className="attendance-status">{!s.total ? 'No records' : pct >= required ? 'On target' : 'Below target'}</p>
          <div className="my-3"><Progress value={pct} color={s.total && pct < required ? 'var(--color-danger)' : s.color} /></div>
          <NumberField label="Attendance target (%)" min={1} value={required} onChange={n => update(p => ({ ...p, subjects: p.subjects.map(x => x.id === s.id ? { ...x, attendanceTarget: n } : x) }))} />
          <button className="mt-3 text-sm text-violet-500" onClick={() => setSubjectId(s.id)}>Use in calculator</button>
        </Card>;
      })}
      <CheckIn />
      {subject && !subject.id.startsWith('cls-') && <Card>
        <SectionTitle>Record a class</SectionTitle>
        <form className="space-y-3" onSubmit={e => {
          e.preventDefault();
          update(p => ({ ...p, subjects: p.subjects.map(s => s.id === subject.id ? { ...s, total: s.total + 1, attended: s.attended + Number(present) } : s),
            attendanceRecords: [...p.attendanceRecords, { id: uid(), subjectId: subject.id, date, present }] }));
        }}>
          <Field label="Subject"><select className="input" value={subject.id} onChange={e => setSubjectId(e.target.value)}>{manual.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Date"><input className="input" type="date" required value={date} onChange={e => setDate(e.target.value)} /></Field>
          <Field label="Status"><select className="input" value={String(present)} onChange={e => setPresent(e.target.value === 'true')}><option value="true">Present</option><option value="false">Absent</option></select></Field>
          <button className="btn" type="submit">Record attendance</button>
        </form>
      </Card>}
      <Card>
        <SectionTitle>Attendance planner</SectionTitle>
        <p className="mb-3 text-sm">{subject.name} · target {target}%</p>
        <NumberField label="Classes remaining" max={1000} value={remaining} onChange={setRemaining} />
        <p className="mt-3 text-sm">{plan && (plan.reachable ? `Attend at least ${plan.must} of ${remaining} remaining classes. You can miss up to ${plan.canMiss}.` : 'The target is unreachable with the classes remaining.')}</p>
        <p className="mt-2 text-xs text-slate-500">Based on recorded attendance and the number of remaining classes you enter.</p>
      </Card>
      <Card className="lg:col-span-2">
        <SectionTitle>Recorded classes</SectionTitle>
        {!data.attendanceRecords.length && <Empty text="New class records will appear here." />}
        {[...data.attendanceRecords].reverse().map(r => <div key={r.id} className="flex items-center justify-between gap-2 border-t py-2 dark:border-white/10">
          <span className="text-sm">{data.subjects.find(s => s.id === r.subjectId)?.name} · {r.date}</span>
          <button className="btn-ghost" onClick={() => update(p => ({ ...p,
            attendanceRecords: p.attendanceRecords.map(x => x.id === r.id ? { ...x, present: !x.present } : x),
            subjects: p.subjects.map(s => s.id === r.subjectId ? { ...s, attended: Math.max(0, Math.min(s.total, s.attended + (r.present ? -1 : 1))) } : s),
          }))}>{r.present ? 'Present' : 'Absent'} · Change</button>
          <button className="text-rose-500" onClick={() => {
            if (window.confirm('Delete this attendance record and adjust the class totals?')) update(p => ({ ...p,
              attendanceRecords: p.attendanceRecords.filter(x => x.id !== r.id),
              subjects: p.subjects.map(s => {
                if (s.id !== r.subjectId) return s;
                const total = Math.max(0, s.total - 1);
                return { ...s, total, attended: Math.max(0, Math.min(total, s.attended - Number(r.present))) };
              }),
            }));
          }}>Delete</button>
        </div>)}
      </Card>
    </div>}
  </div>;
}
