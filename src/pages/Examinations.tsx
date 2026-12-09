import { useState, type FormEvent } from 'react';
import { CalendarDays, MapPin, Plus, Trash2 } from 'lucide-react';
import { useData } from '../data';
import { daysUntil, formatDate } from '../lib/calc';
import { Card, DataGate, DemoBadge, Empty, Field, NeedSubjects, PageHeader } from '../components/ui';

export default function Examinations() {
  const { subjects, exams, subjectById, actions } = useData();
  const [form, setForm] = useState({ subjectId: '', date: '', time: '10:00', hall: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const subjectId = Number(form.subjectId || subjects[0]?.id);
    if (!form.date) return setError('Choose the exam date');
    setError(null);
    setBusy(true);
    const ok = await actions.addExam({ subjectId, date: form.date, time: form.time || '10:00', hall: form.hall.trim() });
    setBusy(false);
    if (ok) setForm({ ...form, date: '', hall: '' });
  };

  return (
    <div>
      <PageHeader title="Examinations" subtitle="Your examination schedule with a live countdown">
        <DemoBadge />
      </PageHeader>
      <DataGate>
        {subjects.length === 0 ? <NeedSubjects what="add your examinations" /> : (
          <div className="grid gap-4 xl:grid-cols-4">
            <div className="grid gap-4 md:grid-cols-2 xl:col-span-3">
              {exams.length === 0 && <div className="md:col-span-2"><Empty text="No examinations scheduled. Add one using the form." /></div>}
              {exams.map((e) => {
                const subject = subjectById(e.subjectId);
                const d = daysUntil(`${e.date}T${e.time}`);
                const past = d < 0;
                return (
                  <Card key={e.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{subject?.name}</p>
                        <p className="text-xs text-slate-500">{subject?.code}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-semibold" style={{ color: past ? '#94a3b8' : subject?.color }}>{past ? 'Done' : Math.ceil(d)}</p>
                        {!past && <p className="text-[11px] text-slate-500">days</p>}
                      </div>
                    </div>
                    <div className="mt-4 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                      <p className="flex items-center gap-2"><CalendarDays size={14} /> {formatDate(e.date)} at {e.time}</p>
                      {e.hall && <p className="flex items-center gap-2"><MapPin size={14} /> {e.hall}</p>}
                    </div>
                    <button onClick={() => void actions.removeExam(e.id)} className="mt-3 flex items-center gap-1 text-xs text-slate-400 hover:text-rose-500" aria-label={`Remove ${subject?.code} exam`}>
                      <Trash2 size={13} /> Remove
                    </button>
                  </Card>
                );
              })}
            </div>
            <Card>
              <p className="mb-3 text-sm font-semibold">Add examination</p>
              <form onSubmit={submit} className="space-y-3" noValidate>
                <Field label="Subject">
                  <select className="input" value={form.subjectId || subjects[0]?.id} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                    {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
                  </select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Date"><input type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
                  <Field label="Time"><input type="time" className="input" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></Field>
                </div>
                <Field label="Hall (optional)"><input className="input" value={form.hall} onChange={(e) => setForm({ ...form, hall: e.target.value })} /></Field>
                {error && <p role="alert" className="text-xs text-rose-500">{error}</p>}
                <button className="btn w-full" disabled={busy}><Plus size={15} /> Add examination</button>
              </form>
            </Card>
          </div>
        )}
      </DataGate>
    </div>
  );
}
