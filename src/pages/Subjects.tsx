import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../store';
import { useData } from '../data';
import { GRADE_OPTIONS } from '../lib/calc';
import { Card, DataGate, DemoBadge, Empty, Field, PageHeader, SampleDataButton, SectionTitle } from '../components/ui';
import type { Subject } from '../types';

const COLORS = ['#8b5cf6', '#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#64748b'];

interface Form {
  code: string; name: string; credits: string; grade: string; internal: string; maxInternal: string;
  faculty: string; color: string; threshold: string; baseAttended: string; baseTotal: string;
}
const blank = (): Form => ({
  code: '', name: '', credits: '3', grade: '', internal: '0', maxInternal: '50', faculty: '',
  color: COLORS[0], threshold: '', baseAttended: '0', baseTotal: '0',
});
const fromSubject = (s: Subject): Form => ({
  code: s.code, name: s.name, credits: String(s.credits), grade: s.grade, internal: String(s.internal),
  maxInternal: String(s.maxInternal), faculty: s.faculty, color: s.color,
  threshold: s.attendanceThreshold === null ? '' : String(s.attendanceThreshold),
  baseAttended: String(s.baseAttended), baseTotal: String(s.baseTotal),
});

function ProfileCard() {
  const { user } = useStore();
  const { actions } = useData();
  const [f, setF] = useState({ name: '', program: '', semester: '1', section: '', rollNo: '', programCredits: '160' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) setF({
      name: user.name, program: user.program, semester: String(user.semester), section: user.section,
      rollNo: user.rollNo, programCredits: String(user.programCredits),
    });
  }, [user]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await actions.saveProfile({
      name: f.name, program: f.program, semester: Number(f.semester), section: f.section,
      rollNo: f.rollNo, programCredits: Number(f.programCredits),
    });
    setBusy(false);
  };

  return (
    <Card>
      <SectionTitle>Academic profile</SectionTitle>
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-3">
        <Field label="Name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Program"><input className="input" placeholder="B.Tech Computer Science" value={f.program} onChange={(e) => setF({ ...f, program: e.target.value })} /></Field>
        <Field label="Current semester"><input type="number" min={1} max={20} className="input" value={f.semester} onChange={(e) => setF({ ...f, semester: e.target.value })} /></Field>
        <Field label="Section"><input className="input" value={f.section} onChange={(e) => setF({ ...f, section: e.target.value })} /></Field>
        <Field label="Roll number"><input className="input" value={f.rollNo} onChange={(e) => setF({ ...f, rollNo: e.target.value })} /></Field>
        <Field label="Total program credits"><input type="number" min={1} className="input" value={f.programCredits} onChange={(e) => setF({ ...f, programCredits: e.target.value })} /></Field>
        <div className="md:col-span-3"><button className="btn" disabled={busy}>Save profile</button></div>
      </form>
    </Card>
  );
}

export default function Subjects() {
  const { user } = useStore();
  const { subjects, actions } = useData();
  const [form, setForm] = useState<Form>(blank);
  const [editing, setEditing] = useState<number | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [busy, setBusy] = useState(false);

  const startEdit = (s: Subject) => { setEditing(s.id); setForm(fromSubject(s)); setErrors({}); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const reset = () => { setEditing(null); setForm(blank()); setErrors({}); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    const credits = Number(form.credits);
    const internal = Number(form.internal);
    const maxInternal = Number(form.maxInternal);
    const baseAttended = Number(form.baseAttended);
    const baseTotal = Number(form.baseTotal);
    if (!form.code.trim()) next.code = 'Required';
    if (!form.name.trim()) next.name = 'Required';
    if (!(credits >= 0 && credits <= 40)) next.credits = 'Enter 0 to 40';
    if (!(maxInternal >= 1)) next.maxInternal = 'Must be at least 1';
    if (!(internal >= 0 && internal <= maxInternal)) next.internal = 'Between 0 and the maximum';
    if (!Number.isInteger(baseTotal) || baseTotal < 0) next.baseTotal = 'Whole number, 0 or more';
    if (!Number.isInteger(baseAttended) || baseAttended < 0 || baseAttended > baseTotal) next.baseAttended = 'Whole number, at most the classes held';
    if (form.threshold !== '' && !(Number(form.threshold) >= 1 && Number(form.threshold) <= 100)) next.threshold = 'Enter 1 to 100, or leave empty';
    setErrors(next);
    if (Object.keys(next).length) return;

    const payload = {
      code: form.code.trim(), name: form.name.trim(), credits, grade: form.grade, internal, maxInternal,
      color: form.color, faculty: form.faculty.trim(),
      attendanceThreshold: form.threshold === '' ? null : Number(form.threshold),
      baseAttended, baseTotal,
    };
    setBusy(true);
    const ok = editing === null ? await actions.addSubject(payload) : await actions.updateSubject(editing, payload);
    setBusy(false);
    if (ok) reset();
  };

  const remove = async (s: Subject) => {
    if (!window.confirm(`Delete ${s.code} - ${s.name}? Its attendance records, assignments, exams and timetable classes are deleted too.`)) return;
    await actions.removeSubject(s.id);
    if (editing === s.id) reset();
  };

  const set = (k: keyof Form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <PageHeader title="My Subjects" subtitle="The subjects every other module is built on">
        <DemoBadge />
      </PageHeader>
      <DataGate>
        <div className="space-y-6">
          <ProfileCard />

          <div className="grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <SectionTitle>Current semester subjects</SectionTitle>
              {subjects.length === 0 ? (
                <Empty text="No subjects yet. Add your first one using the form, or load sample data to explore." action={<SampleDataButton />} />
              ) : (
                <div className="space-y-2">
                  {subjects.map((s) => (
                    <div key={s.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-white/10">
                      <span className="h-10 w-1 shrink-0 rounded-full" style={{ background: s.color }} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{s.code} · {s.name}</p>
                        <p className="text-xs text-slate-500">
                          {s.credits} credits · grade {s.grade || 'not set'} · internal {s.internal}/{s.maxInternal}
                          {s.attendanceThreshold !== null && ` · attendance rule ${s.attendanceThreshold}%`}
                        </p>
                      </div>
                      <button onClick={() => startEdit(s)} className="text-slate-400 hover:text-violet-500" aria-label={`Edit ${s.code}`}><Pencil size={15} /></button>
                      <button onClick={() => void remove(s)} className="text-slate-400 hover:text-rose-500" aria-label={`Delete ${s.code}`}><Trash2 size={15} /></button>
                    </div>
                  ))}
                </div>
              )}
              {subjects.length > 0 && user?.hasDemo && (
                <button className="btn-ghost mt-4" onClick={() => { if (window.confirm('Remove ALL academic data (subjects, attendance, assignments, exams, timetable, semesters, tasks)?')) void actions.clearAllData(); }}>
                  Clear all sample data
                </button>
              )}
            </Card>

            <Card>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-semibold">{editing === null ? 'Add subject' : 'Edit subject'}</p>
                {editing !== null && <button onClick={reset} className="text-slate-400 hover:text-slate-600" aria-label="Cancel editing"><X size={16} /></button>}
              </div>
              <form onSubmit={submit} className="space-y-3" noValidate>
                <div className="grid grid-cols-3 gap-3">
                  <Field label="Code" error={errors.code}><input className="input" value={form.code} onChange={set('code')} /></Field>
                  <div className="col-span-2"><Field label="Name" error={errors.name}><input className="input" value={form.name} onChange={set('name')} /></Field></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Credits" error={errors.credits}><input type="number" step="0.5" className="input" value={form.credits} onChange={set('credits')} /></Field>
                  <Field label="Grade (if known)">
                    <select className="input" value={form.grade} onChange={set('grade')}>
                      <option value="">Not graded yet</option>
                      {GRADE_OPTIONS.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </Field>
                  <Field label="Internal marks" error={errors.internal}><input type="number" step="0.5" className="input" value={form.internal} onChange={set('internal')} /></Field>
                  <Field label="Out of" error={errors.maxInternal}><input type="number" className="input" value={form.maxInternal} onChange={set('maxInternal')} /></Field>
                </div>
                <Field label="Faculty"><input className="input" value={form.faculty} onChange={set('faculty')} /></Field>
                <div>
                  <span className="mb-1 block text-xs font-medium text-slate-500">Colour</span>
                  <div className="flex gap-2">
                    {COLORS.map((c) => (
                      <button
                        type="button" key={c} onClick={() => setForm({ ...form, color: c })} aria-label={`Colour ${c}`} aria-pressed={form.color === c}
                        className={`h-6 w-6 rounded-full ring-offset-2 ring-offset-white dark:ring-offset-[#0b1020] ${form.color === c ? 'ring-2 ring-violet-500' : ''}`}
                        style={{ background: c }}
                      />
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-100 p-3 dark:bg-white/5">
                  <p className="mb-2 text-xs font-medium text-slate-500">Attendance so far (before you start marking it here)</p>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Classes held" error={errors.baseTotal}><input type="number" className="input" value={form.baseTotal} onChange={set('baseTotal')} /></Field>
                    <Field label="Classes attended" error={errors.baseAttended}><input type="number" className="input" value={form.baseAttended} onChange={set('baseAttended')} /></Field>
                  </div>
                  <div className="mt-3">
                    <Field label="Subject-specific requirement % (optional)" error={errors.threshold}>
                      <input type="number" step="0.5" className="input" placeholder={`Default ${user?.attendanceThreshold ?? 75}%`} value={form.threshold} onChange={set('threshold')} />
                    </Field>
                  </div>
                </div>
                <button className="btn w-full" disabled={busy}><Plus size={15} /> {editing === null ? 'Add subject' : 'Save changes'}</button>
              </form>
            </Card>
          </div>
        </div>
      </DataGate>
    </div>
  );
}
