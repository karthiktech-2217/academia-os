import { useState, type FormEvent } from 'react';
import { Card, Empty, PageHeader, SectionTitle } from '../components/ui';
import { Field, NumberField } from '../components/fields';
import { formatDate, daysUntil } from '../lib/calc';
import { uid, useWorkspace, type WorkAssignment } from '../workspace';
const fresh = (subjectId: string, reminderDays: number): WorkAssignment => ({
  id: '', title: '', subjectId, due: '', weight: 5, done: false, priority: 'normal', subtasks: [], reminderDays,
});
export default function Assignments() {
  const { data, update } = useWorkspace();
  const [draft, setDraft] = useState(() => fresh(data.subjects[0]?.id || '', data.preferences.reminderDays));
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const change = <K extends keyof WorkAssignment>(key: K, value: WorkAssignment[K]) => setDraft(p => ({ ...p, [key]: value }));
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim() || !draft.subjectId) return;
    const assignment = { ...draft, title: draft.title.trim(), id: draft.id || uid() };
    update(p => ({ ...p, assignments: draft.id ? p.assignments.map(a => a.id === draft.id ? assignment : a) : [...p.assignments, assignment] }));
    setDraft(fresh(data.subjects[0]?.id || '', data.preferences.reminderDays));
  };
  const rows = data.assignments.filter(a => (filter === 'all' || (filter === 'done' ? a.done : !a.done)) && a.title.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due));
  return <div>
    <PageHeader title="Assignments" subtitle="Track deadlines, priorities and subtasks." />
    <div className="grid gap-4 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <h2 className="section-title">Assignment list</h2>
        <div className="mb-4 flex gap-2">
          <input className="input" placeholder="Search assignments" value={query} onChange={e => setQuery(e.target.value)} />
          <select className="input !w-auto" value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All</option><option value="pending">Pending</option><option value="done">Completed</option></select>
        </div>
        {!rows.length && <Empty text="No matching assignments." />}
        {rows.map(a => <div key={a.id} className="record-row border-t border-slate-200 py-3 dark:border-white/10">
          <div className="flex items-center gap-3">
            <input type="checkbox" aria-label={'Complete ' + a.title} checked={a.done} onChange={e => update(p => ({ ...p, assignments: p.assignments.map(x => x.id === a.id ? { ...x, done: e.target.checked } : x) }))} />
            <div className="flex-1"><p className={a.done ? 'line-through' : 'font-medium'}>{a.title}</p><p className="text-xs text-slate-500">{a.subjectId} · {formatDate(a.due)} · {a.priority} · {a.weight}%</p></div>
            <button className="btn-ghost" onClick={() => setDraft(a)}>Edit</button>
          </div>
          {a.subtasks.map(t => <label key={t.id} className="ml-7 mt-2 flex gap-2 text-sm"><input type="checkbox" checked={t.done} onChange={e => update(p => ({ ...p, assignments: p.assignments.map(x => x.id === a.id ? { ...x, subtasks: x.subtasks.map(s => s.id === t.id ? { ...s, done: e.target.checked } : s) } : x) }))} />{t.title}</label>)}
          {!a.done && daysUntil(a.due) < 0 && <p className="mt-1 text-xs text-rose-500">Overdue</p>}
        </div>)}
      </Card>
      <Card>
        <SectionTitle>{draft.id ? 'Edit assignment' : 'Add assignment'}</SectionTitle>
        <form className="space-y-3" onSubmit={save}>
          <Field label="Title"><input required className="input" value={draft.title} onChange={e => change('title', e.target.value)} /></Field>
          <Field label="Subject"><select required className="input" value={draft.subjectId} onChange={e => change('subjectId', e.target.value)}><option value="">Choose subject</option>{data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Deadline"><input required type="date" className="input" value={draft.due.slice(0, 10)} onChange={e => change('due', e.target.value + 'T23:59:00')} /></Field>
          <NumberField label="Grade weight (%)" value={draft.weight} onChange={n => change('weight', n)} />
          <Field label="Priority"><select className="input" value={draft.priority} onChange={e => change('priority', e.target.value as WorkAssignment['priority'])}><option>low</option><option>normal</option><option>high</option></select></Field>
          <NumberField label="Remind days before" max={30} value={draft.reminderDays} onChange={n => change('reminderDays', n)} />
          <Field label="Subtasks, one per line"><textarea className="input" value={draft.subtasks.map(s => s.title).join('\n')} onChange={e => {
            const lines = e.target.value.split('\n');
            change('subtasks', lines.map((title, i) => ({ id: draft.subtasks[i]?.id || uid(), title, done: draft.subtasks[i]?.done || false })));
          }} /></Field>
          <button type="submit" className="btn">Save assignment</button>
          {draft.id && <button type="button" className="btn-ghost" onClick={() => setDraft(fresh(data.subjects[0]?.id || '', data.preferences.reminderDays))}>Cancel</button>}
          {draft.id && <button type="button" className="btn-ghost text-rose-500" onClick={() => {
            if (window.confirm('Remove this assignment and its subtasks?')) {
              update(p => ({ ...p, assignments: p.assignments.filter(a => a.id !== draft.id) }));
              setDraft(fresh(data.subjects[0]?.id || '', data.preferences.reminderDays));
            }
          }}>Remove assignment</button>}
        </form>
      </Card>
    </div>
  </div>;
}
