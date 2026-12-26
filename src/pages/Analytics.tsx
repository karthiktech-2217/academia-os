import { Card, Empty, PageHeader, Progress, SectionTitle } from '../components/ui';
import { attendancePct } from '../lib/calc';
import { gradeForPercent } from '../lib/academic-math';
import { latestMarkedSemester, normalizeTranscript, subjectMarkPercent, transcriptAverages } from '../lib/transcript';
import { localDate, useWorkspace } from '../workspace';

export default function Analytics() {
  const { data } = useWorkspace();
  const latest = latestMarkedSemester(data.transcript, data.semesters);
  const averages = transcriptAverages(normalizeTranscript(data.transcript, data.semesters));
  const scored = (latest?.rows ?? []).map(row => ({ row, percent: subjectMarkPercent(row, data.preferences.internalWeight) }));
  const complete = scored.filter((item): item is typeof item & { percent: number } => item.percent !== null && item.row.credits > 0);
  const credits = complete.reduce((sum, item) => sum + item.row.credits, 0);
  const average = credits ? complete.reduce((sum, item) => sum + item.percent * item.row.credits, 0) / credits : null;
  const weeks = Array.from({ length: 6 }, (_, i) => {
    const end = new Date(); end.setDate(end.getDate() - (5 - i) * 7);
    const start = new Date(end); start.setDate(start.getDate() - 6);
    return { start: localDate(start), end: localDate(end) };
  });
  const minutes = (start: string, end: string) => data.sessions.filter(s => s.done && s.date >= start && s.date <= end).reduce((n, s) => n + s.minutes, 0);
  const done = data.assignments.filter(a => a.done).length;
  const sgpa = latest ? averages.semesters[latest.semester - 1]?.sgpa : null;
  return <div>
    <PageHeader title="Learning analytics" subtitle="Insights from your recorded academic activity." />
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="lg:col-span-2">
        <SectionTitle>Latest semester performance</SectionTitle>
        {!latest ? <Empty text="Enter IA-1, IA-2 or SEE marks in My Academics → Year records to see your performance." /> : <>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <div><p className="text-xs text-slate-500">Semester</p><p className="text-xl font-semibold">{latest.semester}</p></div>
            <div><p className="text-xs text-slate-500">Recorded SGPA</p><p className="text-xl font-semibold">{sgpa ?? 'Not entered'}</p></div>
            <div><p className="text-xs text-slate-500">Credit-weighted mark</p><p className="text-xl font-semibold">{average === null ? 'Incomplete' : average.toFixed(1) + '%'}</p></div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="text-xs text-slate-500"><tr>{['Subject', 'IA-1', 'IA-2', 'SEE', 'Combined', 'Grade'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead>
              <tbody>{scored.map(({ row, percent }) => {
                const grade = percent === null ? null : gradeForPercent(percent, data.preferences.gradeBoundaries);
                return <tr key={row.id} className="border-t border-slate-200 dark:border-white/10">
                  <td className="p-2 font-medium">{row.subject} <span className="text-xs text-slate-500">{row.code}</span></td>
                  <td className="p-2">{row.ia1 ?? '—'}/{row.ia1Max}</td>
                  <td className="p-2">{row.ia2 ?? '—'}/{row.ia2Max}</td>
                  <td className="p-2">{row.see ?? '—'}/{row.seeMax}</td>
                  <td className="p-2">{percent === null ? 'Incomplete' : percent.toFixed(1) + '%'}</td>
                  <td className="p-2">{grade ?? '—'}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">Showing the latest semester with entered marks. Combined marks use your internal assessment weight of {data.preferences.internalWeight}%. The average includes only complete subjects with credits ({complete.length}/{scored.length}). SGPA remains your manually entered value.</p>
        </>}
      </Card>
      <Card>
        <SectionTitle>Subject attendance</SectionTitle>
        {!data.subjects.length && <Empty text="Add subjects to see attendance." />}
        {data.subjects.map(s => <div key={s.id} className="border-t border-slate-200 py-3 dark:border-white/10">
          <p className="font-medium">{s.name}</p>
          <p className="my-2 text-xs text-slate-500">Attendance · {s.total ? attendancePct(s.attended, s.total).toFixed(1) + '%' : 'No records'}</p>
          <Progress value={attendancePct(s.attended, s.total)} color={s.color} />
        </div>)}
      </Card>
      <Card>
        <SectionTitle>Study activity</SectionTitle>
        {weeks.map(w => <div key={w.start} className="mb-3">
          <p className="mb-1 text-xs text-slate-500">{w.start} – {w.end} · {minutes(w.start, w.end)} min</p>
          <Progress value={minutes(w.start, w.end) / Math.max(1, data.preferences.dailyMinutes * 7) * 100} />
        </div>)}
        <p className="text-sm">Assignments completed · {done}/{data.assignments.length}</p>
        <Progress value={done / Math.max(1, data.assignments.length) * 100} />
      </Card>
      <Card>
        <SectionTitle>Attendance and deadline trends</SectionTitle>
        {weeks.map(w => {
          const records = data.attendanceRecords.filter(r => r.date >= w.start && r.date <= w.end);
          const assignments = data.assignments.filter(a => a.due.slice(0, 10) >= w.start && a.due.slice(0, 10) <= w.end);
          return <div key={w.start} className="border-t border-slate-200 py-2 dark:border-white/10">
            <p className="text-xs text-slate-500">{w.start} – {w.end}</p>
            <p className="text-sm">Classes present · {records.filter(r => r.present).length}/{records.length} · Assignments completed · {assignments.filter(a => a.done).length}/{assignments.length}</p>
          </div>;
        })}
      </Card>
      <Card>
        <SectionTitle>Exam readiness</SectionTitle>
        {!data.exams.length && <Empty text="Add examinations and record preparation progress." />}
        {data.exams.map(e => <div key={e.id} className="mb-3"><p className="text-sm">{e.title} · {e.preparation}% prepared</p><Progress value={e.preparation} /></div>)}
      </Card>
    </div>
  </div>;
}
