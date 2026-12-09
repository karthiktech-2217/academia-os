import { useMemo, useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Plus, Printer, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { useData } from '../data';
import { GRADE_OPTIONS, cgpa, fixed, sgpa } from '../lib/calc';
import { Card, DataGate, DemoBadge, Empty, Field, NeedSubjects, PageHeader, Progress, SectionTitle } from '../components/ui';

const tooltipStyle = { background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12, color: '#e2e8f0' };

export default function Academics() {
  const { user } = useStore();
  const { subjects, semesters, actions } = useData();
  const [overrides, setOverrides] = useState<Record<number, string>>({});
  const [target, setTarget] = useState(8.5);
  const [semForm, setSemForm] = useState({ sem: '', credits: '', sgpa: '' });
  const [semError, setSemError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const programCredits = user?.programCredits ?? 160;
  const gradeOf = (id: number, fallback: string) => overrides[id] ?? fallback;
  const liveSgpa = sgpa(subjects.map((s) => ({ credits: s.credits, grade: gradeOf(s.id, s.grade) })));
  const earnedCredits = semesters.reduce((s, x) => s + x.credits, 0);
  const currentCredits = subjects.reduce((s, x) => s + x.credits, 0);
  const earnedCgpa = cgpa(semesters);
  const projectedCgpa = cgpa([...semesters, { credits: currentCredits, sgpa: target }]);
  const compare = useMemo(
    () => subjects.map((s) => ({ name: s.code, internal: Math.round((s.internal / s.maxInternal) * 100) })),
    [subjects],
  );
  const failed = subjects.filter((s) => s.grade === 'F');

  const addSemester = async (e: FormEvent) => {
    e.preventDefault();
    const sem = Number(semForm.sem);
    const credits = Number(semForm.credits);
    const value = Number(semForm.sgpa);
    if (!Number.isInteger(sem) || sem < 1) return setSemError('Enter the semester number');
    if (!(credits > 0)) return setSemError('Enter the credits');
    if (!(value >= 0 && value <= 10) || semForm.sgpa === '') return setSemError('SGPA must be between 0 and 10');
    setSemError(null);
    setBusy(true);
    const ok = await actions.addSemester({ sem, credits, sgpa: value });
    setBusy(false);
    if (ok) setSemForm({ sem: '', credits: '', sgpa: '' });
  };

  return (
    <div>
      <PageHeader title="My Academics" subtitle="Grades, SGPA and CGPA calculators, and academic history">
        <div className="flex items-center gap-2">
          <DemoBadge />
          <button onClick={() => window.print()} className="btn-ghost"><Printer size={15} /> Print transcript</button>
        </div>
      </PageHeader>
      <DataGate>
        <div className="space-y-6">
          {subjects.length === 0 ? <NeedSubjects what="calculate your SGPA" /> : (
            <div className="grid gap-4 xl:grid-cols-3">
              <Card className="xl:col-span-2">
                <div className="mb-3 flex items-center justify-between">
                  <SectionTitle>Current semester subjects</SectionTitle>
                  <Link to="/subjects" className="text-xs text-violet-500 hover:underline">Edit subjects</Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs uppercase text-slate-500">
                      <tr>
                        <th className="pb-2 font-medium">Subject</th>
                        <th className="pb-2 font-medium">Credits</th>
                        <th className="pb-2 font-medium">Internal</th>
                        <th className="pb-2 font-medium">Grade</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subjects.map((s) => (
                        <tr key={s.id} className="border-t border-slate-200 dark:border-white/10">
                          <td className="py-3">
                            <p className="font-medium">{s.name}</p>
                            <p className="text-xs text-slate-500">{s.code}{s.faculty && ` · ${s.faculty}`}</p>
                          </td>
                          <td className="py-3">{s.credits}</td>
                          <td className="w-40 py-3">
                            <div className="mb-1 text-xs text-slate-500">{s.internal}/{s.maxInternal}</div>
                            <Progress value={(s.internal / s.maxInternal) * 100} color={s.color} />
                          </td>
                          <td className="py-3 font-semibold">{s.grade || <span className="text-xs font-normal text-slate-400">not set</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card>
                <SectionTitle>SGPA calculator</SectionTitle>
                <p className="mb-3 text-xs text-slate-500">Change a grade to see how SGPA moves. This does not change your saved grades.</p>
                <div className="space-y-2">
                  {subjects.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{s.code} <span className="text-xs text-slate-500">({s.credits} cr)</span></span>
                      <select
                        className="input !w-28 !py-1.5"
                        aria-label={`Grade for ${s.code}`}
                        value={gradeOf(s.id, s.grade)}
                        onChange={(e) => setOverrides({ ...overrides, [s.id]: e.target.value })}
                      >
                        <option value="">None</option>
                        {GRADE_OPTIONS.map((g) => <option key={g} value={g}>{g}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
                <div className="mt-4 rounded-xl bg-violet-500/10 p-4 text-center">
                  <p className="text-xs uppercase tracking-wider text-slate-500">Calculated SGPA</p>
                  <p className="text-3xl font-semibold text-violet-500">{fixed(liveSgpa)}</p>
                  <p className="mt-1 text-[11px] text-slate-500">Credit-weighted. Subjects without a grade are left out.</p>
                </div>
              </Card>
            </div>
          )}

          {subjects.length > 0 && (
            <div className="grid gap-4 xl:grid-cols-3">
              <Card className="xl:col-span-2">
                <SectionTitle>Internal assessment comparison</SectionTitle>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={compare}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                      <YAxis stroke="#64748b" fontSize={12} unit="%" domain={[0, 100]} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="internal" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card>
                <SectionTitle>CGPA what-if</SectionTitle>
                {semesters.length === 0 ? (
                  <Empty text="Add your completed semesters below to see how this semester could change your CGPA." />
                ) : (
                  <>
                    <p className="text-xs text-slate-500">If this semester's SGPA ends at:</p>
                    <div className="mt-3 flex items-center gap-3">
                      <input type="range" min={5} max={10} step={0.1} value={target} onChange={(e) => setTarget(Number(e.target.value))} className="w-full accent-violet-600" aria-label="Target SGPA" />
                      <span className="w-12 text-right font-semibold">{target.toFixed(1)}</span>
                    </div>
                    <div className="mt-6 grid grid-cols-2 gap-3 text-center">
                      <div className="rounded-xl bg-slate-100 p-3 dark:bg-white/5">
                        <p className="text-[11px] uppercase text-slate-500">Recorded CGPA</p>
                        <p className="text-xl font-semibold">{fixed(earnedCgpa)}</p>
                      </div>
                      <div className="rounded-xl bg-violet-500/10 p-3">
                        <p className="text-[11px] uppercase text-slate-500">Projected CGPA</p>
                        <p className="text-xl font-semibold text-violet-500">{fixed(projectedCgpa)}</p>
                      </div>
                    </div>
                    <p className="mt-3 text-[11px] text-slate-500">
                      Estimate only: assumes this semester's {currentCredits} credits are weighted like earlier ones and end at the SGPA you pick. Not an official figure.
                    </p>
                  </>
                )}
              </Card>
            </div>
          )}

          <div className="grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <SectionTitle>Academic history</SectionTitle>
              {semesters.length === 0 ? <Empty text="No completed semesters recorded yet." /> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs uppercase text-slate-500">
                      <tr><th className="pb-2 font-medium">Semester</th><th className="pb-2 font-medium">Credits</th><th className="pb-2 font-medium">SGPA</th><th className="pb-2" /></tr>
                    </thead>
                    <tbody>
                      {semesters.map((s) => (
                        <tr key={s.id} className="border-t border-slate-200 dark:border-white/10">
                          <td className="py-2.5">Semester {s.sem}</td>
                          <td className="py-2.5">{s.credits}</td>
                          <td className="py-2.5 font-semibold">{s.sgpa.toFixed(2)}</td>
                          <td className="py-2.5 text-right print:hidden">
                            <button onClick={() => void actions.removeSemester(s.id)} className="text-slate-400 hover:text-rose-500" aria-label={`Delete semester ${s.sem}`}><Trash2 size={14} /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-4 text-xs text-slate-500">Credits completed: {earnedCredits} of {programCredits}</p>
              <div className="mt-2"><Progress value={(earnedCredits / programCredits) * 100} color="#06b6d4" /></div>

              <form onSubmit={addSemester} className="mt-5 grid gap-3 border-t border-slate-200 pt-4 dark:border-white/10 md:grid-cols-4 print:hidden" noValidate>
                <Field label="Semester no."><input type="number" min={1} className="input" value={semForm.sem} onChange={(e) => setSemForm({ ...semForm, sem: e.target.value })} /></Field>
                <Field label="Credits"><input type="number" min={0} className="input" value={semForm.credits} onChange={(e) => setSemForm({ ...semForm, credits: e.target.value })} /></Field>
                <Field label="SGPA"><input type="number" step="0.01" min={0} max={10} className="input" value={semForm.sgpa} onChange={(e) => setSemForm({ ...semForm, sgpa: e.target.value })} /></Field>
                <div className="flex items-end"><button className="btn w-full" disabled={busy}><Plus size={15} /> Add semester</button></div>
                {semError && <p role="alert" className="text-xs text-rose-500 md:col-span-4">{semError}</p>}
              </form>
            </Card>

            <Card>
              <SectionTitle>Backlogs</SectionTitle>
              {failed.length === 0 ? <Empty text="No subjects with grade F in this semester." /> : (
                <ul className="space-y-2 text-sm">
                  {failed.map((s) => <li key={s.id} className="rounded-xl bg-rose-500/10 p-3 text-rose-500">{s.code} · {s.name}</li>)}
                </ul>
              )}
            </Card>
          </div>
        </div>
      </DataGate>
    </div>
  );
}
