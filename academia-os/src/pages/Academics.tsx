import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Printer } from 'lucide-react';
import { GRADE_OPTIONS, cgpa, sgpa } from '../lib/calc';
import { PAST_SEMESTERS, PROGRAM_CREDITS, SUBJECTS } from '../data/demo';
import { Card, DemoBadge, Empty, PageHeader, Progress, SectionTitle } from '../components/ui';

export default function Academics() {
  const [grades, setGrades] = useState<Record<string, string>>(
    () => Object.fromEntries(SUBJECTS.map((s) => [s.id, s.grade])),
  );
  const [target, setTarget] = useState(8.5);

  const liveSgpa = sgpa(SUBJECTS.map((s) => ({ credits: s.credits, grade: grades[s.id] ?? s.grade })));
  const earnedCredits = PAST_SEMESTERS.reduce((s, x) => s + x.credits, 0);
  const currentCredits = SUBJECTS.reduce((s, x) => s + x.credits, 0);
  const earnedCgpa = cgpa(PAST_SEMESTERS);
  const projectedCgpa = cgpa([...PAST_SEMESTERS, { credits: currentCredits, sgpa: target }]);
  const compare = SUBJECTS.map((s) => ({ name: s.id, internal: Math.round((s.internal / s.maxInternal) * 100) }));

  return (
    <div>
      <PageHeader title="My Academics" subtitle="Grades, SGPA and CGPA calculators, and academic history">
        <div className="flex items-center gap-2">
          <DemoBadge />
          <button onClick={() => window.print()} className="btn-ghost"><Printer size={15} /> Print transcript</button>
        </div>
      </PageHeader>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <SectionTitle>Current semester subjects</SectionTitle>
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
                {SUBJECTS.map((s) => (
                  <tr key={s.id} className="border-t border-slate-200 dark:border-white/10">
                    <td className="py-3">
                      <p className="font-medium">{s.name}</p>
                      <p className="text-xs text-slate-500">{s.id} · {s.faculty}</p>
                    </td>
                    <td className="py-3">{s.credits}</td>
                    <td className="w-40 py-3">
                      <div className="mb-1 text-xs text-slate-500">{s.internal}/{s.maxInternal}</div>
                      <Progress value={(s.internal / s.maxInternal) * 100} color={s.color} />
                    </td>
                    <td className="py-3 font-semibold">{s.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <SectionTitle>SGPA calculator</SectionTitle>
          <p className="mb-3 text-xs text-slate-500">Change a grade to see how SGPA moves.</p>
          <div className="space-y-2">
            {SUBJECTS.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">{s.id} <span className="text-xs text-slate-500">({s.credits} cr)</span></span>
                <select
                  className="input !w-24 !py-1.5"
                  value={grades[s.id]}
                  onChange={(e) => setGrades({ ...grades, [s.id]: e.target.value })}
                >
                  {GRADE_OPTIONS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl bg-violet-500/10 p-4 text-center">
            <p className="text-xs uppercase tracking-wider text-slate-500">Calculated SGPA</p>
            <p className="text-3xl font-semibold text-violet-500">{liveSgpa.toFixed(2)}</p>
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <SectionTitle>Internal assessment comparison</SectionTitle>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={compare}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} unit="%" />
                <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12 }} />
                <Bar dataKey="internal" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <SectionTitle>CGPA what-if</SectionTitle>
          <p className="text-xs text-slate-500">If this semester's SGPA ends at:</p>
          <div className="mt-3 flex items-center gap-3">
            <input type="range" min={5} max={10} step={0.1} value={target} onChange={(e) => setTarget(Number(e.target.value))} className="w-full accent-violet-600" />
            <span className="w-12 text-right font-semibold">{target.toFixed(1)}</span>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl bg-slate-100 p-3 dark:bg-white/5">
              <p className="text-[11px] uppercase text-slate-500">Earned CGPA</p>
              <p className="text-xl font-semibold">{earnedCgpa.toFixed(2)}</p>
            </div>
            <div className="rounded-xl bg-violet-500/10 p-3">
              <p className="text-[11px] uppercase text-slate-500">Projected CGPA</p>
              <p className="text-xl font-semibold text-violet-500">{projectedCgpa.toFixed(2)}</p>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-slate-500">
            Estimate only. Assumes all current credits count toward the CGPA. Not an official figure.
          </p>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <SectionTitle>Academic history</SectionTitle>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr>
                  <th className="pb-2 font-medium">Semester</th>
                  <th className="pb-2 font-medium">Credits</th>
                  <th className="pb-2 font-medium">SGPA</th>
                </tr>
              </thead>
              <tbody>
                {PAST_SEMESTERS.map((s) => (
                  <tr key={s.sem} className="border-t border-slate-200 dark:border-white/10">
                    <td className="py-2.5">Semester {s.sem}</td>
                    <td className="py-2.5">{s.credits}</td>
                    <td className="py-2.5 font-semibold">{s.sgpa.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-slate-500">Credits completed: {earnedCredits} of {PROGRAM_CREDITS}</p>
          <div className="mt-2"><Progress value={(earnedCredits / PROGRAM_CREDITS) * 100} color="#06b6d4" /></div>
        </Card>

        <Card>
          <SectionTitle>Backlogs</SectionTitle>
          <Empty text="No backlogs recorded in this demo profile." />
        </Card>
      </div>
    </div>
  );
}
