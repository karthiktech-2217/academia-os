import { useState, type FormEvent } from 'react';
import { Card, Empty, PageHeader, SectionTitle } from '../components/ui';
import { Field, NumberField } from '../components/fields';
import { DAYS, localDate, uid, useWorkspace, type ClassSlot, type Day } from '../workspace';
import { occursOn, overlaps } from '../lib/academic-math';
const fresh = (subjectId: string): ClassSlot => ({ id: '', day: 'Mon', start: '09:00', end: '10:00', subjectId, room: '', kind: 'class', everyWeeks: 1, startDate: '' });
export default function Timetable() {
  const { data, update } = useWorkspace();
  const [draft, setDraft] = useState<ClassSlot>(() => fresh(data.subjects[0]?.id || ''));
  const [error, setError] = useState('');
  const [view, setView] = useState<'weekly' | 'daily' | 'calendar'>('weekly');
  const [date, setDate] = useState(localDate());
  const change = <K extends keyof ClassSlot>(key: K, value: ClassSlot[K]) => setDraft(p => ({ ...p, [key]: value }));
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (draft.start >= draft.end || (draft.kind === 'class' && !draft.subjectId)) { setError('Choose a subject and an end time after the start.'); return; }
    if (draft.startDate && ['Sun', ...DAYS.slice(0, 6)].indexOf(draft.day) !== new Date(draft.startDate + 'T12:00:00').getDay()) {
      setError('The start date must match the selected weekday.'); return;
    }
    if (data.classes.some(s => s.id !== draft.id && overlaps(s, draft))) { setError('This overlaps another slot on the same weekday. Choose another time.'); return; }
    const slot = { ...draft, id: draft.id || uid(), subjectId: draft.kind === 'class' ? draft.subjectId : '' };
    update(p => ({ ...p, classes: draft.id ? p.classes.map(s => s.id === draft.id ? slot : s) : [...p.classes, slot] }));
    setDraft(fresh(data.subjects[0]?.id || '')); setError('');
  };
  const renderSlot = (slot: ClassSlot) => <div key={slot.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-100 p-3 dark:bg-white/5">
    <div><p className="font-medium">{slot.kind === 'class' ? data.subjects.find(s => s.id === slot.subjectId)?.name || slot.subjectId : slot.kind}</p>
      <p className="text-xs text-slate-500">{slot.start}–{slot.end} · {slot.room || 'No room'} · every {slot.everyWeeks} week(s)</p></div>
    <button className="btn-ghost" onClick={() => { setDraft(slot); setError(''); }}>Edit</button>
  </div>;
  const chosenDate = new Date(date + 'T12:00:00');
  const weekStart = new Date(chosenDate);
  weekStart.setDate(weekStart.getDate() - (weekStart.getDay() + 6) % 7);
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(weekStart); d.setDate(d.getDate() + i); return d; });
  const shiftWeek = (amount: number) => { const d = new Date(chosenDate); d.setDate(d.getDate() + amount * 7); setDate(localDate(d)); };
  return <div>
    <PageHeader title="Timetable" subtitle="Manage weekly classes, study periods and breaks." />
    <div className="grid gap-4 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <div className="mb-4 flex flex-wrap gap-2">{(['weekly', 'daily', 'calendar'] as const).map(v => <button key={v} className={v === view ? 'btn' : 'btn-ghost'} onClick={() => setView(v)}>{v}</button>)}</div>
        {view !== 'weekly' && <Field label="Choose date"><input type="date" className="input mb-3" value={date} onChange={e => { if (e.target.value) setDate(e.target.value); }} /></Field>}
        {view === 'daily' ? <div className="space-y-2">
          {data.classes.filter(s => occursOn(s, chosenDate)).sort((a, b) => a.start.localeCompare(b.start)).map(renderSlot)}
          {!data.classes.some(s => occursOn(s, chosenDate)) && <Empty text="No slots on this date." />}
        </div> : view === 'calendar' ? <div>
          <div className="mb-3 flex justify-between"><button className="btn-ghost" onClick={() => shiftWeek(-1)}>Previous week</button><button className="btn-ghost" onClick={() => shiftWeek(1)}>Next week</button></div>
          {week.map(d => <div key={localDate(d)} className="mb-3 space-y-2"><SectionTitle>{d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</SectionTitle>
            {data.classes.filter(s => occursOn(s, d)).sort((a, b) => a.start.localeCompare(b.start)).map(renderSlot)}
          </div>)}
        </div> : DAYS.map(day => {
          const slots = data.classes.filter(s => s.day === day).sort((a, b) => a.start.localeCompare(b.start));
          return <div key={day} className="mb-4 space-y-2"><SectionTitle>{day}</SectionTitle>
            {slots.map(renderSlot)}
          </div>;
        })}
      </Card>
      <Card>
        <SectionTitle>{draft.id ? 'Edit slot' : 'Add slot'}</SectionTitle>
        <form className="space-y-3" onSubmit={save}>
          <Field label="Type"><select className="input" value={draft.kind} onChange={e => change('kind', e.target.value as ClassSlot['kind'])}><option value="class">Class</option><option value="study">Study period</option><option value="break">Break</option></select></Field>
          {draft.kind === 'class' && <Field label="Subject"><select className="input" value={draft.subjectId} required onChange={e => change('subjectId', e.target.value)}><option value="">Choose subject</option>{data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>}
          <Field label="Day"><select className="input" value={draft.day} onChange={e => change('day', e.target.value as Day)}>{DAYS.map(d => <option key={d}>{d}</option>)}</select></Field>
          <Field label="Start"><input required type="time" className="input" value={draft.start} onChange={e => change('start', e.target.value)} /></Field>
          <Field label="End"><input required type="time" className="input" value={draft.end} onChange={e => change('end', e.target.value)} /></Field>
          <Field label="Room"><input className="input" value={draft.room} onChange={e => change('room', e.target.value)} /></Field>
          <NumberField label="Repeat every N weeks" min={1} max={12} value={draft.everyWeeks} onChange={n => change('everyWeeks', n)} />
          <Field label="First date (optional)"><input type="date" className="input" required={draft.everyWeeks > 1} value={draft.startDate} onChange={e => change('startDate', e.target.value)} /></Field>
          {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
          <button className="btn" type="submit">Save slot</button>
          {draft.id && <button type="button" className="btn-ghost" onClick={() => { setDraft(fresh(data.subjects[0]?.id || '')); setError(''); }}>Cancel</button>}
          {draft.id && <button type="button" className="btn-ghost text-rose-500" onClick={() => {
            if (window.confirm('Remove this timetable slot?')) {
              update(p => ({ ...p, classes: p.classes.filter(s => s.id !== draft.id) }));
              setDraft(fresh(data.subjects[0]?.id || '')); setError('');
            }
          }}>Remove slot</button>}
        </form>
      </Card>
    </div>
  </div>;
}
