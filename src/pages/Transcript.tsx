import { useState } from 'react';
import { Card } from '../components/ui';
import { Field, NumberField } from '../components/fields';
import { uid, useWorkspace, type StudentSubject } from '../workspace';
import { normalizeTranscript, transcriptAverages, yearForSemester, type MarkRow, type SemesterResult, type Transcript as TranscriptData } from '../lib/transcript';

const display = (n: number | null) => n === null ? '—' : String(n);
const fresh = (semester: number): MarkRow => ({
  id: '', semester, code: '', subject: '', credits: 3, ia1: null, ia2: null, see: null, ia1Max: 20, ia2Max: 20, seeMax: 100,
});
function OptionalMark({ label, value, max, onChange }: { label: string; value: number | null; max: number; onChange: (n: number | null) => void }) {
  return <Field label={label}><input type="number" className="input" min={0} max={max} step="any" value={value ?? ''}
    placeholder="Not entered" onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))} /></Field>;
}
export default function Transcript() {
  const { data, update } = useWorkspace();
  const transcript = normalizeTranscript(data.transcript, data.semesters);
  const prefs = data.preferences;
  const { semesters: averages, years } = transcriptAverages(transcript);
  const used = averages.filter(a => transcript.rows.some(r => r.semester === a.semester) || transcript.results.some(r => r.semester === a.semester));
  const latest = used[used.length - 1];
  const latestYear = Math.max(latest ? yearForSemester(latest.semester) : 0, ...(transcript.years ?? []).filter(y => y.cgpa !== null).map(y => y.year)) || null;
  const updateTranscript = (fn: (p: TranscriptData) => TranscriptData) => update(p => ({
    ...p, transcript: fn(normalizeTranscript(p.transcript, p.semesters)),
  }));
  return <div>
    <Card className="mb-4">
      <div className="academic-summary grid gap-3 sm:grid-cols-3">
        <div><p className="text-xs text-slate-500">Latest semester</p><p className="text-xl font-semibold">{latest ? 'Sem ' + latest.semester : 'No records'}</p></div>
        <div><p className="text-xs text-slate-500">SGPA · latest semester</p><p className="text-xl font-semibold">{display(latest?.sgpa ?? null)}</p></div>
        <div><p className="text-xs text-slate-500">CGPA · {latestYear ? 'Year ' + latestYear : 'yearly'}</p><p className="text-xl font-semibold">{display(latestYear ? years[latestYear - 1].cgpa : null)}</p></div>
      </div>
      <p className="mt-3 text-xs text-slate-500">Enter SGPA in each semester and CGPA in the year heading. Only your saved values are displayed.</p>
    </Card>
    <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1" aria-label="Year and semester records">
      {[1, 2, 3, 4].map(year => <Card key={year}>
        <YearHeading year={year} cgpa={years[year - 1].cgpa} official={transcript.years?.find(y => y.year === year)?.cgpa ?? null}
          maxGpa={Math.max(1, ...Object.values(prefs.gradePoints))} updateTranscript={updateTranscript} />
        {[year * 2 - 1, year * 2].map(semester => <SemesterPanel key={semester} semester={semester} transcript={transcript}
          subjects={data.subjects}
          average={averages[semester - 1]} maxGpa={Math.max(1, ...Object.values(prefs.gradePoints))}
          updateTranscript={updateTranscript} />)}
      </Card>)}
    </div>
  </div>;
}
function YearHeading({ year, cgpa, official, maxGpa, updateTranscript }: {
  year: number; cgpa: number | null; official: number | null; maxGpa: number;
  updateTranscript: (fn: (p: TranscriptData) => TranscriptData) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState<number | null>(null);
  return <div className="mb-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-semibold">Year {year} · CGPA {display(cgpa)}</h2>
      <button className="btn-ghost" onClick={() => { setValue(official); setEditing(true); }}>Enter yearly CGPA</button>
    </div>
    {editing && <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={e => {
      e.preventDefault();
      updateTranscript(p => ({ ...p, years: [...(p.years ?? []).filter(y => y.year !== year), { year, cgpa: value }] }));
      setEditing(false);
    }}>
      <OptionalMark label={'Official CGPA through year ' + year} max={maxGpa} value={value} onChange={setValue} />
      <button className="btn" type="submit">Save CGPA</button>
      <button className="btn-ghost" type="button" onClick={() => setEditing(false)}>Cancel</button>
      {official !== null && <button className="btn-ghost text-rose-500" type="button" onClick={() => {
        if (window.confirm('Clear the official CGPA for year ' + year + '?')) {
          updateTranscript(p => ({ ...p, years: (p.years ?? []).filter(y => y.year !== year) })); setEditing(false);
        }
      }}>Clear override</button>}
    </form>}
  </div>;
}
function SemesterPanel({ semester, transcript, subjects, average, maxGpa, updateTranscript }: {
  semester: number; transcript: TranscriptData; average: ReturnType<typeof transcriptAverages>['semesters'][number]; maxGpa: number;
  subjects: StudentSubject[];
  updateTranscript: (fn: (p: TranscriptData) => TranscriptData) => void;
}) {
  const [row, setRow] = useState<MarkRow | null>(null);
  const [result, setResult] = useState<SemesterResult | null>(null);
  const [error, setError] = useState('');
  const rows = transcript.rows.filter(r => r.semester === semester);
  const change = <K extends keyof MarkRow>(key: K, value: MarkRow[K]) => setRow(p => p ? { ...p, [key]: value } : p);
  const saveRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!row) return;
    const code = row.code.trim().toUpperCase(), subject = row.subject.trim();
    if (!code || !subject || rows.some(r => r.code === code && r.id !== row.id) ||
      [[row.ia1, row.ia1Max], [row.ia2, row.ia2Max], [row.see, row.seeMax]].some(([n, max]) => max === null || max <= 0 || (n !== null && (n < 0 || n > max)))) {
      setError('Enter a unique subject code and marks within each maximum.'); return;
    }
    const saved = { ...row, code, subject, id: row.id || uid() };
    updateTranscript(p => ({ ...p, rows: row.id ? p.rows.map(r => r.id === row.id ? saved : r) : [...p.rows, saved] }));
    setRow(null); setError('');
  };
  return <section className="border-t border-slate-200 py-3 dark:border-white/10">
    <details open={semester === 1 || rows.length > 0 || transcript.results.some(r => r.semester === semester) ? true : undefined}>
      <summary className="semester-summary cursor-pointer font-semibold">Semester {semester} · SGPA {display(average.sgpa)}</summary>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-ghost" onClick={() => { setRow(fresh(semester)); setError(''); }}>Add subject</button>
        {subjects.some(s => !rows.some(r => r.code === s.id)) && <button className="btn-ghost" onClick={() => {
          const additions = subjects.filter(s => !rows.some(r => r.code === s.id)).map(s => ({
            ...fresh(semester), id: uid(), code: s.id, subject: s.name, credits: s.credits,
          }));
          updateTranscript(p => ({ ...p, rows: [...p.rows, ...additions] }));
        }}>Import current subjects</button>}
        <button className="btn-ghost" onClick={() => setResult(transcript.results.find(r => r.semester === semester) || { semester, sgpa: null })}>Enter SGPA</button>
        {(rows.length > 0 || transcript.results.some(r => r.semester === semester)) && <button className="btn-ghost text-rose-500" onClick={() => {
          if (window.confirm('Remove all marks and GPA values for semester ' + semester + '?')) {
            updateTranscript(p => ({ ...p, rows: p.rows.filter(r => r.semester !== semester), results: p.results.filter(r => r.semester !== semester) }));
            setRow(null); setResult(null); setError('');
          }
        }}>Remove semester records</button>}
      </div>
      {rows.length > 0 && <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="text-xs text-slate-500"><tr>{['Year', 'Sem', 'Subject code', 'Subject', 'Credits', 'IA-1', 'IA-2', 'SEE', 'SGPA', 'Actions'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead>
          <tbody>{rows.map(r => <tr key={r.id} className="border-t border-slate-200 dark:border-white/10">
            <td className="p-2">{yearForSemester(r.semester)}</td><td className="p-2">{r.semester}</td>
            <td className="p-2">{r.code}</td><td className="p-2">{r.subject}</td><td className="p-2">{r.credits}</td>
            <td className="p-2">{r.ia1 ?? '—'}/{r.ia1Max}</td><td className="p-2">{r.ia2 ?? '—'}/{r.ia2Max}</td><td className="p-2">{r.see ?? '—'}/{r.seeMax}</td>
            <td className="p-2">{display(average.sgpa)}</td>
            <td className="p-2"><div className="flex gap-2"><button className="text-violet-500" onClick={() => { setRow(r); setError(''); }}>Edit</button>
              <button className="text-rose-500" onClick={() => { if (window.confirm('Remove ' + r.subject + ' marks?')) { updateTranscript(p => ({ ...p, rows: p.rows.filter(x => x.id !== r.id) })); if (row?.id === r.id) setRow(null); } }}>Delete</button></div></td>
          </tr>)}</tbody>
        </table>
      </div>}
      {row && <form onSubmit={saveRow} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Subject code"><input required className="input" value={row.code} onChange={e => change('code', e.target.value)} /></Field>
        <Field label="Subject name"><input required className="input" value={row.subject} onChange={e => change('subject', e.target.value)} /></Field>
        <NumberField label="Credits" min={1} max={100} value={row.credits} onChange={n => change('credits', n)} />
        <OptionalMark label="IA-1 marks" value={row.ia1} max={row.ia1Max} onChange={n => change('ia1', n)} />
        <OptionalMark label="IA-2 marks" value={row.ia2} max={row.ia2Max} onChange={n => change('ia2', n)} />
        <OptionalMark label="SEE marks" value={row.see} max={row.seeMax} onChange={n => change('see', n)} />
        <NumberField label="IA-1 maximum" min={1} max={10000} value={row.ia1Max} onChange={n => change('ia1Max', n)} />
        <NumberField label="IA-2 maximum" min={1} max={10000} value={row.ia2Max} onChange={n => change('ia2Max', n)} />
        <NumberField label="SEE maximum" min={1} max={10000} value={row.seeMax} onChange={n => change('seeMax', n)} />
        {error && <p role="alert" className="text-rose-500">{error}</p>}
        <button className="btn" type="submit">Save marks</button><button className="btn-ghost" type="button" onClick={() => setRow(null)}>Cancel</button>
      </form>}
      {result && <form className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={e => {
        e.preventDefault(); updateTranscript(p => ({ ...p, results: [...p.results.filter(r => r.semester !== semester), result] })); setResult(null);
      }}>
        <OptionalMark label="Official SGPA" max={maxGpa} value={result.sgpa} onChange={n => setResult({ ...result, sgpa: n })} />
        <button className="btn" type="submit">Save GPA values</button><button className="btn-ghost" type="button" onClick={() => setResult(null)}>Cancel</button>
        <button className="btn-ghost text-rose-500" type="button" onClick={() => {
          if (window.confirm('Clear manually entered GPA values for this semester?')) { updateTranscript(p => ({ ...p, results: p.results.filter(r => r.semester !== semester) })); setResult(null); }
        }}>Clear GPA overrides</button>
      </form>}
    </details>
  </section>;
}
