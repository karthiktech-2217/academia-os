import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useData } from '../data';
import { DAYS, findConflicts, slotLabel } from '../lib/schedule';
import { Card, DataGate, DemoBadge, Empty, Field, NeedSubjects, PageHeader, SectionTitle } from '../components/ui';

export default function Timetable() {
  const { subjects, slots, subjectById, actions } = useData();
  const conflicts = useMemo(() => findConflicts(slots), [slots]);
  const conflicted = useMemo(() => new Set(conflicts.flatMap((c) => [c.a.id, c.b.id])), [conflicts]);

  const [form, setForm] = useState({ subjectId: '', day: 'Mon', startTime: '09:00', endTime: '10:00', room: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const label = (id: number) => subjectById(id)?.code ?? '?';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const subjectId = Number(form.subjectId || subjects[0]?.id);
    if (!subjectId) return setError('Choose a subject');
    if (form.endTime <= form.startTime) return setError('End time must be after the start time');
    setError(null);
    setBusy(true);
    const ok = await actions.addSlot({ subjectId, day: form.day, startTime: form.startTime, endTime: form.endTime, room: form.room.trim() });
    setBusy(false);
    if (ok) setForm({ ...form, room: '' });
  };

  return (
    <div>
      <PageHeader title="Timetable" subtitle="Weekly schedule with clash and room conflict detection">
        <DemoBadge />
      </PageHeader>
      <DataGate>
        {subjects.length === 0 ? <NeedSubjects what="build your weekly timetable" /> : (
          <div className="space-y-6">
            <div
              role="status"
              className={`rounded-xl p-3 text-sm ${conflicts.length ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'}`}
            >
              {conflicts.length === 0 ? (
                <p className="flex items-center gap-2"><CheckCircle2 size={16} /> {slots.length ? 'No conflicts detected.' : 'No classes added yet.'}</p>
              ) : (
                <div>
                  <p className="flex items-center gap-2 font-medium"><AlertTriangle size={16} /> {conflicts.length} conflict{conflicts.length === 1 ? '' : 's'} found</p>
                  <ul className="mt-1 list-disc pl-6">
                    {conflicts.map((c) => (
                      <li key={`${c.a.id}-${c.b.id}`}>
                        {c.day}: {label(c.a.subjectId)} ({slotLabel(c.a)}) overlaps {label(c.b.subjectId)} ({slotLabel(c.b)})
                        {c.kind === 'room' ? ` and both use room ${c.a.room}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="grid gap-4 xl:grid-cols-4">
              <Card className="xl:col-span-3">
                <SectionTitle>Weekly schedule</SectionTitle>
                <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
                  {DAYS.map((d) => {
                    const day = slots.filter((s) => s.day === d).sort((a, b) => a.startTime.localeCompare(b.startTime));
                    return (
                      <div key={d}>
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{d}</p>
                        <div className="space-y-2">
                          {day.length === 0 && <p className="text-xs text-slate-400">Free</p>}
                          {day.map((s) => {
                            const sub = subjectById(s.subjectId);
                            const bad = conflicted.has(s.id);
                            return (
                              <div
                                key={s.id}
                                className={`group rounded-lg p-2 text-xs ${bad ? 'ring-2 ring-rose-500' : ''}`}
                                style={{ background: `${sub?.color ?? '#8b5cf6'}22`, borderLeft: `3px solid ${sub?.color ?? '#8b5cf6'}` }}
                              >
                                <div className="flex items-start justify-between gap-1">
                                  <p className="font-medium">{sub?.code}</p>
                                  <button onClick={() => void actions.removeSlot(s.id)} className="text-slate-400 hover:text-rose-500" aria-label={`Remove ${sub?.code} on ${d} at ${s.startTime}`}><Trash2 size={12} /></button>
                                </div>
                                <p className="text-slate-500">{slotLabel(s)}</p>
                                {s.room && <p className="text-slate-500">{s.room}</p>}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {slots.length === 0 && <div className="mt-4"><Empty text="Add your first class using the form." /></div>}
              </Card>

              <Card>
                <p className="mb-3 text-sm font-semibold">Add a class</p>
                <form onSubmit={submit} className="space-y-3" noValidate>
                  <Field label="Subject">
                    <select className="input" value={form.subjectId || subjects[0]?.id} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                      {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Day">
                    <select className="input" value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })}>
                      {DAYS.map((d) => <option key={d}>{d}</option>)}
                    </select>
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Start"><input type="time" className="input" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></Field>
                    <Field label="End"><input type="time" className="input" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></Field>
                  </div>
                  <Field label="Room (optional)"><input className="input" value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} /></Field>
                  {error && <p role="alert" className="text-xs text-rose-500">{error}</p>}
                  <button className="btn w-full" disabled={busy}><Plus size={15} /> Add class</button>
                </form>
              </Card>
            </div>
          </div>
        )}
      </DataGate>
    </div>
  );
}
