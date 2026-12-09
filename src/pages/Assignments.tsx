import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { useData } from '../data';
import { daysUntil, formatDate, priorityScore } from '../lib/calc';
import { Card, DataGate, DemoBadge, Empty, Field, NeedSubjects, PageHeader } from '../components/ui';

type Filter = 'all' | 'pending' | 'submitted';

export default function Assignments() {
  const { subjects, assignments, subjectById, actions } = useData();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState({ title: '', subjectId: '', due: '', weight: '5' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => assignments
    .map((a) => {
      const days = daysUntil(a.due);
      return { ...a, days, score: priorityScore(a.weight, days) };
    })
    .filter((a) => (filter === 'all' ? true : filter === 'pending' ? !a.submitted : a.submitted))
    .filter((a) => {
      const q = query.trim().toLowerCase();
      const sub = subjectById(a.subjectId);
      return !q || a.title.toLowerCase().includes(q) || (sub?.name.toLowerCase().includes(q) ?? false) || (sub?.code.toLowerCase().includes(q) ?? false);
    })
    .sort((a, b) => Number(a.submitted) - Number(b.submitted) || b.score - a.score),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [assignments, subjects, filter, query]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    const weight = Number(form.weight);
    if (form.title.trim().length < 3) next.title = 'Title needs at least 3 characters';
    if (!form.due) next.due = 'Choose a due date';
    if (!(weight >= 0 && weight <= 100)) next.weight = 'Weight must be between 0 and 100';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    const ok = await actions.addAssignment({
      title: form.title.trim(), subjectId: Number(form.subjectId || subjects[0]?.id), due: `${form.due}T23:59:00`, weight,
    });
    setBusy(false);
    if (ok) setForm({ ...form, title: '', due: '' });
  };

  return (
    <div>
      <PageHeader title="Assignments" subtitle="Ranked by urgency and weight, with submission tracking">
        <DemoBadge />
      </PageHeader>
      <DataGate>
        {subjects.length === 0 ? <NeedSubjects what="track assignments" /> : (
          <div className="grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <div className="relative min-w-[200px] flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input className="input !pl-9" placeholder="Search assignments..." aria-label="Search assignments" value={query} onChange={(e) => setQuery(e.target.value)} />
                </div>
                <div className="flex gap-1">
                  {(['all', 'pending', 'submitted'] as Filter[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => setFilter(f)}
                      aria-pressed={filter === f}
                      className={`chip capitalize ${filter === f ? 'bg-violet-600 text-white' : 'bg-slate-200/70 text-slate-600 dark:bg-white/5 dark:text-slate-300'}`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {rows.length === 0 && <Empty text={assignments.length ? 'No assignments match these filters.' : 'No assignments yet. Add one using the form.'} />}
                {rows.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-white/10">
                    <input
                      type="checkbox"
                      checked={a.submitted}
                      onChange={() => void actions.setSubmitted(a.id, !a.submitted)}
                      className="h-4 w-4 shrink-0 accent-violet-600"
                      aria-label={`Mark "${a.title}" as submitted`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-medium ${a.submitted ? 'text-slate-400 line-through' : ''}`}>{a.title}</p>
                      <p className="text-xs text-slate-500">{subjectById(a.subjectId)?.name} · {a.weight}% weight · due {formatDate(a.due)}</p>
                    </div>
                    {!a.submitted && (
                      <span className={`chip shrink-0 ${a.days < 0 ? 'bg-rose-500/15 text-rose-500' : a.days < 3 ? 'bg-amber-500/15 text-amber-500' : 'bg-violet-500/15 text-violet-500'}`}>
                        {a.days < 0 ? 'Overdue' : `${Math.ceil(a.days)}d left`}
                      </span>
                    )}
                    <button onClick={() => void actions.removeAssignment(a.id)} className="text-slate-400 hover:text-rose-500" aria-label={`Delete "${a.title}"`}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[11px] text-slate-500">Priority = weight x 3 plus an urgency bonus that grows as the deadline nears. Overdue items rank first.</p>
            </Card>

            <Card>
              <p className="mb-4 text-sm font-semibold">Add assignment</p>
              <form onSubmit={submit} className="space-y-3" noValidate>
                <Field label="Title" error={errors.title}><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
                <Field label="Subject">
                  <select className="input" value={form.subjectId || subjects[0]?.id} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                    {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
                  </select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Due date" error={errors.due}><input type="date" className="input" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} /></Field>
                  <Field label="Weight %" error={errors.weight}><input type="number" className="input" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} /></Field>
                </div>
                <button type="submit" className="btn w-full" disabled={busy}><Plus size={15} /> Add assignment</button>
              </form>
            </Card>
          </div>
        )}
      </DataGate>
    </div>
  );
}
