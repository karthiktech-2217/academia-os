import palette from '../theme-palette.json';
import { useState, type FormEvent } from 'react';
import { Card, Empty, SectionTitle } from '../components/ui';
import MarksImport from '../components/MarksImport';
import { Field, NumberField } from '../components/fields';
import { uid, useWorkspace, type StudentSubject } from '../workspace';

const fresh = (): StudentSubject => ({ id: '', name: '', credits: 3, grade: '', attended: 0, total: 0, internal: 0, maxInternal: 100, color: palette["primary"], faculty: '' });
export default function AcademicSubjects() {
  const { data, update } = useWorkspace();
  const [draft, setDraft] = useState<StudentSubject>(fresh);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState('');
  const change = <K extends keyof StudentSubject>(key: K, value: StudentSubject[K]) => setDraft(p => ({ ...p, [key]: value }));
  const save = (e: FormEvent) => {
    e.preventDefault();
    const id = draft.id.trim().toUpperCase();
    if (!id || !draft.name.trim() || draft.attended > draft.total || draft.internal > draft.maxInternal ||
      data.subjects.some(s => s.id === id && s.id !== editing)) { setError('Use a unique code, a name, and valid attendance and marks.'); return; }
    const subject = { ...draft, id, name: draft.name.trim() };
    update(p => ({ ...p, subjects: editing ? p.subjects.map(s => s.id === editing ? subject : s) : [...p.subjects, subject] }));
    setDraft(fresh()); setEditing(null); setError('');
  };
  const removeSubject = (id: string) => {
    const linked = data.assignments.filter(x => x.subjectId === id).length + data.exams.filter(x => x.subjectId === id).length +
      data.classes.filter(x => x.subjectId === id).length + data.sessions.filter(x => x.subjectId === id).length +
      data.attendanceRecords.filter(x => x.subjectId === id).length;
    if (!window.confirm('Delete subject ' + id + ' and its ' + linked + ' linked assignments, exams, timetable slots, study sessions and attendance records? Year records and library files are kept.')) return;
    update(p => ({ ...p, subjects: p.subjects.filter(s => s.id !== id), assignments: p.assignments.filter(x => x.subjectId !== id),
      exams: p.exams.filter(x => x.subjectId !== id), classes: p.classes.filter(x => x.subjectId !== id),
      sessions: p.sessions.filter(x => x.subjectId !== id), attendanceRecords: p.attendanceRecords.filter(x => x.subjectId !== id) }));
    if (editing === id) { setEditing(null); setDraft(fresh()); }
  };
  return <div>
    <MarksImport />
    <p className="mb-4 text-sm text-slate-500">Manage current subjects for attendance, scheduling and planning. Import them into a semester from the Year records tab.</p>
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <SectionTitle>Current subjects</SectionTitle>
        <p className="mb-3 text-sm text-slate-500">Enter official SGPA in Year records.</p>
        {!data.subjects.length && <Empty text="Add your first subject to get started." />}
        {data.subjects.map(s => <div key={s.id} className="flex items-center justify-between gap-3 border-t border-slate-200 py-3 dark:border-white/10">
          <div><p className="font-medium">{s.name}</p><p className="text-xs text-slate-500">{s.id} · {s.credits} credits · {s.grade || 'Ungraded'}</p></div>
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={() => { setDraft(s); setEditing(s.id); setError(''); }}>Edit</button>
            <button className="btn-ghost text-rose-500" onClick={() => removeSubject(s.id)}>Delete</button>
          </div>
        </div>)}
      </Card>
      <Card>
        <SectionTitle>{editing ? 'Edit subject' : 'Add subject'}</SectionTitle>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={save}>
          <Field label="Subject code"><input className="input" required disabled={!!editing} value={draft.id} onChange={e => change('id', e.target.value)} /></Field>
          <Field label="Subject name"><input className="input" required value={draft.name} onChange={e => change('name', e.target.value)} /></Field>
          <NumberField label="Credits" min={1} max={100} value={draft.credits} onChange={v => change('credits', v)} />
          <Field label="Grade"><select className="input" value={draft.grade} onChange={e => change('grade', e.target.value)}>
            <option value="">Ungraded</option>{Object.keys(data.preferences.gradePoints).map(g => <option key={g}>{g}</option>)}
          </select></Field>
          <NumberField label="Classes attended" max={10000} value={draft.attended} onChange={v => change('attended', v)} />
          <NumberField label="Classes held" max={10000} value={draft.total} onChange={v => change('total', v)} />
          <NumberField label="Internal marks" max={10000} value={draft.internal} onChange={v => change('internal', v)} />
          <NumberField label="Maximum internal marks" min={1} max={10000} value={draft.maxInternal} onChange={v => change('maxInternal', v)} />
          <Field label="Faculty"><input className="input" value={draft.faculty} onChange={e => change('faculty', e.target.value)} /></Field>
          <Field label="Subject color"><input type="color" className="input" value={draft.color} onChange={e => change('color', e.target.value)} /></Field>
          {error && <p role="alert" className="text-rose-500 sm:col-span-2">{error}</p>}
          <button className="btn" type="submit">{editing ? 'Save subject' : 'Add subject'}</button>
          {editing && <button type="button" className="btn-ghost" onClick={() => { setEditing(null); setDraft(fresh()); setError(''); }}>Cancel</button>}
        </form>
      </Card>
    </div>
  </div>;
}
