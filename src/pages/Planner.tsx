import { useState } from 'react';
import { Card, Empty, PageHeader, Progress, SectionTitle } from '../components/ui';
import { Field, NumberField } from '../components/fields';
import { DAYS, localDate, uid, useWorkspace, type StudySession } from '../workspace';
import { generatePlan } from '../lib/study-plan';
export default function Planner() {
  const { data, update } = useWorkspace();
  const [start, setStart] = useState(localDate());
  const [minutes, setMinutes] = useState(data.preferences.sessionMinutes);
  const [subject, setSubject] = useState(data.subjects[0]?.id || '');
  const [goal, setGoal] = useState('');
  const [target, setTarget] = useState(300);
  const [task, setTask] = useState('');
  const [preview, setPreview] = useState<StudySession[]>([]);
  const completed = data.sessions.filter(s => s.done).reduce((n, s) => n + s.minutes, 0);
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject) return;
    update(p => ({ ...p, sessions: [...p.sessions, { id: uid(), subjectId: subject, date: start, minutes, done: false }] }));
  };
  return <div>
    <PageHeader title="Study planner" subtitle="Plan and adjust study sessions around your goals." />
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <SectionTitle>Plan sessions</SectionTitle>
        <form onSubmit={add} className="space-y-3">
          <Field label="Date"><input required type="date" className="input" value={start} onChange={e => setStart(e.target.value)} /></Field>
          <Field label="Subject"><select required className="input" value={subject} onChange={e => setSubject(e.target.value)}><option value="">Choose subject</option>{data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <NumberField label="Minutes" min={1} max={480} value={minutes} onChange={setMinutes} />
          <button type="submit" className="btn">Add session</button>
        </form>
        <button className="btn-ghost mt-4" disabled={!data.subjects.length || !data.preferences.studyDays.length} onClick={() => setPreview(generatePlan(data, start))}>Suggest a 7-day plan</button>
        {preview.length > 0 && <div className="mt-3 space-y-2">
          {preview.map((s, i) => <p key={s.id} className="text-sm">{s.date} · {data.subjects.find(x => x.id === s.subjectId)?.name} · {s.minutes} min
            <button className="ml-2 text-violet-500" onClick={() => setPreview(p => p.filter((_, j) => j !== i))}>Exclude</button></p>)}
          <button className="btn" onClick={() => { update(p => ({ ...p, sessions: [...p.sessions, ...preview] })); setPreview([]); }}>Accept plan</button>
        </div>}
        <p className="mt-3 text-xs text-slate-500">Suggestions use your preferred study days, session length, breaks and daily availability. Review before saving.</p>
      </Card>
      <Card>
        <SectionTitle>Sessions</SectionTitle>
        {!data.sessions.length && <Empty text="Add a session or generate a plan." />}
        {[...data.sessions].sort((a, b) => a.date.localeCompare(b.date)).map(s => <div key={s.id} className="border-t border-slate-200 py-3 dark:border-white/10">
          <label className="flex items-center gap-2"><input type="checkbox" checked={s.done} onChange={e => update(p => ({ ...p, sessions: p.sessions.map(x => x.id === s.id ? { ...x, done: e.target.checked } : x) }))} />
            {data.subjects.find(x => x.id === s.subjectId)?.name} · {s.minutes} min</label>
          <input aria-label="Reschedule session" type="date" className="input mt-2" value={s.date} onChange={e => { if (e.target.value) update(p => ({ ...p, sessions: p.sessions.map(x => x.id === s.id ? { ...x, date: e.target.value } : x) })); }} />
          <div className="mt-2 flex items-end gap-2">
            <NumberField label="Minutes" min={1} max={480} value={s.minutes} onChange={n => update(p => ({ ...p, sessions: p.sessions.map(x => x.id === s.id ? { ...x, minutes: n } : x) }))} />
            <button className="btn-ghost" onClick={() => { if (window.confirm('Remove this study session?')) update(p => ({ ...p, sessions: p.sessions.filter(x => x.id !== s.id) })); }}>Remove</button>
          </div>
        </div>)}
        <p className="mt-3 text-sm">{completed} minutes completed</p>
      </Card>
      <Card>
        <SectionTitle>Study goals</SectionTitle>
        <form className="space-y-3" onSubmit={e => { e.preventDefault(); if (goal.trim()) { update(p => ({ ...p, goals: [...p.goals, { id: uid(), title: goal.trim(), targetMinutes: target }] })); setGoal(''); } }}>
          <Field label="Goal"><input required className="input" value={goal} onChange={e => setGoal(e.target.value)} /></Field>
          <NumberField label="Target minutes" min={1} max={100000} value={target} onChange={setTarget} />
          <button className="btn" type="submit">Add goal</button>
        </form>
        {data.goals.map(g => <div key={g.id} className="mt-3"><p className="text-sm">{g.title} · {completed}/{g.targetMinutes} total minutes</p><Progress value={completed / g.targetMinutes * 100} />
          <NumberField label="Goal target minutes" min={1} max={100000} value={g.targetMinutes} onChange={n => update(p => ({ ...p, goals: p.goals.map(x => x.id === g.id ? { ...x, targetMinutes: n } : x) }))} />
          <button className="mt-2 text-rose-500" onClick={() => { if (window.confirm('Delete this study goal?')) update(p => ({ ...p, goals: p.goals.filter(x => x.id !== g.id) })); }}>Delete goal</button>
        </div>)}
      </Card>
      <Card>
        <SectionTitle>Personal tasks</SectionTitle>
        <form className="flex gap-2" onSubmit={e => {
          e.preventDefault();
          if (task.trim()) { update(p => ({ ...p, tasks: [...p.tasks, { id: uid(), title: task.trim(), done: false }] })); setTask(''); }
        }}>
          <input required className="input" placeholder="Add a task" value={task} onChange={e => setTask(e.target.value)} />
          <button type="submit" className="btn">Add</button>
        </form>
        {!data.tasks.length && <p className="mt-3 text-xs text-slate-500">No personal tasks yet.</p>}
        {data.tasks.map(t => <div key={t.id} className="mt-3 flex justify-between gap-2 text-sm">
          <label className="flex gap-2"><input type="checkbox" checked={t.done} onChange={e => update(p => ({ ...p, tasks: p.tasks.map(x => x.id === t.id ? { ...x, done: e.target.checked } : x) }))} />{t.title}</label>
          <button className="text-rose-500" onClick={() => { if (window.confirm('Delete this task?')) update(p => ({ ...p, tasks: p.tasks.filter(x => x.id !== t.id) })); }}>Delete</button>
        </div>)}
      </Card>
    </div>
  </div>;
}
