import { useState, type FormEvent } from 'react';
import { Card, Empty, PageHeader, Progress, SectionTitle } from '../components/ui';
import { Field, NumberField } from '../components/fields';
import { daysUntil, formatDate } from '../lib/calc';
import { uid, useWorkspace, type WorkExam } from '../workspace';
export default function Examinations() {
  const { data, update } = useWorkspace();
  const fresh = (): WorkExam => ({ id: '', title: '', subjectId: data.subjects[0]?.id || '', date: '', time: '09:00', hall: '', preparation: 0, type: data.preferences.assessmentTypes[0] || 'Exam' });
  const [draft, setDraft] = useState<WorkExam>(fresh);
  const change = <K extends keyof WorkExam>(key: K, value: WorkExam[K]) => setDraft(p => ({ ...p, [key]: value }));
  const [error, setError] = useState('');
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (draft.marks !== undefined && (!draft.maxMarks || draft.marks > draft.maxMarks)) { setError('Marks must not exceed the maximum.'); return; }
    const exam = { ...draft, id: draft.id || uid() };
    update(p => ({ ...p, exams: draft.id ? p.exams.map(x => x.id === draft.id ? exam : x) : [...p.exams, exam] }));
    setDraft(fresh()); setError('');
  };
  return <div>
    <PageHeader title="Examinations" subtitle="Plan assessments and track preparation." />
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <SectionTitle>Exam schedule</SectionTitle>
        {!data.exams.length && <Empty text="Add an exam to track your preparation." />}
        {[...data.exams].sort((a, b) => a.date.localeCompare(b.date)).map(exam => <div key={exam.id} className="record-row border-t border-slate-200 py-3 dark:border-white/10">
          <div className="flex items-center justify-between gap-2"><div><p className="font-medium">{exam.title}</p>
            <p className="text-xs text-slate-500">{data.subjects.find(s => s.id === exam.subjectId)?.name} · {formatDate(exam.date)} {exam.time} · {exam.hall || 'Location not set'}</p></div>
            <button className="btn-ghost" onClick={() => setDraft(exam)}>Edit</button>
          </div>
          <p className="my-2 text-xs text-slate-500">{Math.ceil(daysUntil(exam.date))} days from today · {exam.preparation}% prepared</p>
          <Progress value={exam.preparation} />
        </div>)}
      </Card>
      <Card>
        <SectionTitle>{draft.id ? 'Edit examination' : 'Add examination'}</SectionTitle>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          <Field label="Title"><input required className="input" value={draft.title} onChange={e => change('title', e.target.value)} /></Field>
          <Field label="Subject"><select required className="input" value={draft.subjectId} onChange={e => change('subjectId', e.target.value)}><option value="">Choose subject</option>{data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Assessment type"><select className="input" value={draft.type} onChange={e => change('type', e.target.value)}>{data.preferences.assessmentTypes.map(t => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Date"><input required type="date" className="input" value={draft.date} onChange={e => change('date', e.target.value)} /></Field>
          <Field label="Time"><input required type="time" className="input" value={draft.time} onChange={e => change('time', e.target.value)} /></Field>
          <Field label="Location"><input className="input" value={draft.hall} onChange={e => change('hall', e.target.value)} /></Field>
          <NumberField label="Preparation (%)" value={draft.preparation} onChange={n => change('preparation', n)} />
          <Field label="Marks earned (optional)"><input type="number" min="0" className="input" value={draft.marks ?? ''} onChange={e => change('marks', e.target.value === '' ? undefined : Number(e.target.value))} /></Field>
          <Field label="Maximum marks"><input type="number" min="1" className="input" value={draft.maxMarks ?? ''} onChange={e => change('maxMarks', e.target.value === '' ? undefined : Number(e.target.value))} /></Field>
          {error && <p role="alert" className="text-rose-500">{error}</p>}
          <button type="submit" className="btn">Save examination</button>
          {draft.id && <button type="button" className="btn-ghost" onClick={() => setDraft(fresh())}>Cancel</button>}
          {draft.id && <button type="button" className="btn-ghost text-rose-500" onClick={() => {
            if (window.confirm('Remove this examination?')) {
              update(p => ({ ...p, exams: p.exams.filter(x => x.id !== draft.id) }));
              setDraft(fresh()); setError('');
            }
          }}>Remove examination</button>}
        </form>
      </Card>
    </div>
  </div>;
}
