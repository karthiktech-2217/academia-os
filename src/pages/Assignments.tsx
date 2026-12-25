import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { useStore } from '../store';
import { SUBJECTS } from '../data/demo';
import { daysUntil, formatDate, priorityScore } from '../lib/calc';
import { Card, DemoBadge, Empty, PageHeader } from '../components/ui';

type Filter = 'all' | 'pending' | 'submitted';
const subjectName = (id: string) => SUBJECTS.find((s) => s.id === id)?.name ?? id;

export default function Assignments() {
  const { assignments, submitted, toggleSubmitted, addAssignment, removeAssignment } = useStore();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState({ title: '', subjectId: SUBJECTS[0].id, due: '', weight: 5 });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const rows = useMemo(() => assignments
    .map((a) => {
      const days = daysUntil(a.due);
      return { ...a, days, done: submitted.includes(a.id), score: priorityScore(a.weight, days) };
    })
    .filter((a) => (filter === 'all' ? true : filter === 'pending' ? !a.done : a.done))
    .filter((a) => {
      const q = query.trim().toLowerCase();
      return !q || a.title.toLowerCase().includes(q) || subjectName(a.subjectId).toLowerCase().includes(q);
    })
    .sort((a, b) => Number(a.done) - Number(b.done) || b.score - a.score),
  [assignments, submitted, filter, query]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (form.title.trim().length < 3) next.title = 'Title needs at least 3 characters';
    if (!form.due) next.due = 'Choose a due date';
    if (!(form.weight >= 1 && form.weight <= 100)) next.weight = 'Weight must be between 1 and 100';
    setErrors(next);
    if (Object.keys(next).length) return;
    addAssignment({ title: form.title.trim(), subjectId: form.subjectId, due: `${form.due}T23:59:00`, weight: form.weight });
    setForm({ ...form, title: '', due: '' });
  };

  return (
    <div>
      <PageHeader title="Assignments" subtitle="Ranked by urgency and weight, with submission tracking">
        <DemoBadge />
      </PageHeader>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input className="input !pl-9" placeholder="Search assignments..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <div className="flex gap-1">
              {(['all', 'pending', 'submitted'] as Filter[]).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`chip capitalize ${filter === f ? 'bg-violet-600 text-white' : 'bg-slate-200/70 text-slate-600 dark:bg-white/5 dark:text-slate-300'}`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {rows.length === 0 && <Empty text="No assignments match these filters." />}
            {rows.map((a) => (
              <div key={a.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-white/10">
                <input
                  type="checkbox"
                  checked={a.done}
                  onChange={() => toggleSubmitted(a.id)}
                  className="h-4 w-4 shrink-0 accent-violet-600"
                  aria-label="Mark as submitted"
                />
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm font-medium ${a.done ? 'text-slate-400 line-through' : ''}`}>{a.title}</p>
                  <p className="text-xs text-slate-500">{subjectName(a.subjectId)} · {a.weight}% weight · due {formatDate(a.due)}</p>
                </div>
                {!a.done && (
                  <span className={`chip shrink-0 ${a.days < 0 ? 'bg-rose-500/15 text-rose-500' : a.days < 3 ? 'bg-amber-500/15 text-amber-500' : 'bg-violet-500/15 text-violet-500'}`}>
                    {a.days < 0 ? 'Overdue' : `${Math.ceil(a.days)}d left`}
                  </span>
                )}
                {a.id.startsWith('c') && (
                  <button onClick={() => removeAssignment(a.id)} className="text-slate-400 hover:text-rose-500" aria-label="Delete assignment">
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <p className="mb-4 text-sm font-semibold">Add assignment</p>
          <form onSubmit={submit} className="space-y-3">
            <div>
              <input className="input" placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              {errors.title && <p className="mt-1 text-xs text-rose-500">{errors.title}</p>}
            </div>
            <select className="input" value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
              {SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <input type="date" className="input" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} />
                {errors.due && <p className="mt-1 text-xs text-rose-500">{errors.due}</p>}
              </div>
              <div>
                <input
                  type="number" className="input" placeholder="Weight %" value={form.weight}
                  onChange={(e) => setForm({ ...form, weight: Number(e.target.value) })}
                />
                {errors.weight && <p className="mt-1 text-xs text-rose-500">{errors.weight}</p>}
              </div>
            </div>
            <button type="submit" className="btn w-full"><Plus size={15} /> Add assignment</button>
          </form>
          <p className="mt-4 text-[11px] text-slate-500">Assignments you add are saved in this browser only.</p>
        </Card>
      </div>
    </div>
  );
}
