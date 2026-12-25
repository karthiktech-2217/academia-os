import { Card, Empty, PageHeader, Progress, SectionTitle } from '../components/ui';
import { attendancePct } from '../lib/calc';
import { gradeForPercent } from '../lib/academic-math';
import { localDate, useWorkspace } from '../workspace';
import { latestTranscript } from '../lib/transcript';
export default function Analytics() {
  const { data } = useWorkspace();
  const marks = latestTranscript(data.transcript, data.semesters);
  const weeks = Array.from({ length: 6 }, (_, i) => {
    const end = new Date(); end.setDate(end.getDate() - (5 - i) * 7);
    const start = new Date(end); start.setDate(start.getDate() - 6);
    return { start: localDate(start), end: localDate(end) };
  });
  const minutes = (start: string, end: string) => data.sessions.filter(s => s.done && s.date >= start && s.date <= end).reduce((n, s) => n + s.minutes, 0);
  const done = data.assignments.filter(a => a.done).length;
  return <div>
    <PageHeader title="Learning analytics" subtitle="Insights from your recorded academic activity." />
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <SectionTitle>Subject performance</SectionTitle>
        {!data.subjects.length && <Empty text="Add subjects to see performance." />}
        {data.subjects.map(s => {
          const attendance = attendancePct(s.attended, s.total);
          const exams = data.exams.filter(e => e.subjectId === s.id && e.marks !== undefined && e.maxMarks);
          const examPct = exams.length ? exams.reduce((n, e) => n + (e.marks || 0) / (e.maxMarks || 1) * 100, 0) / exams.length : null;
          const weight = data.preferences.internalWeight / 100;
          const projection = examPct === null ? null : (s.internal / s.maxInternal * 100 * weight + examPct * (1 - weight));
          return <div key={s.id} className="border-t border-slate-200 py-3 dark:border-white/10">
            <p className="font-medium">{s.name}</p>
            <p className="my-2 text-xs text-slate-500">Attendance · {s.total ? attendance.toFixed(1) + '%' : 'No records'}</p>
            <Progress value={attendance} color={s.color} />
            <p className="mt-2 text-xs text-slate-500">Internal · {(s.internal / s.maxInternal * 100).toFixed(1)}% · {s.grade || 'Ungraded'}</p>
            {projection !== null && <p className="mt-1 text-xs">Estimated combined mark · {projection.toFixed(1)}% · {gradeForPercent(projection, data.preferences.gradeBoundaries) || 'Below configured grades'}</p>}
          </div>;
        })}
        <p className="text-xs text-slate-500">Estimates combine the internal percentage with the mean recorded exam percentage using your configured weight.</p>
      </Card>
      <Card>
        <SectionTitle>Study activity</SectionTitle>
        {weeks.map(w => <div key={w.start} className="mb-3">
          <p className="mb-1 text-xs text-slate-500">{w.start} – {w.end} · {minutes(w.start, w.end)} min</p>
          <Progress value={minutes(w.start, w.end) / (data.preferences.dailyMinutes * 7) * 100} />
        </div>)}
        <p className="text-sm">Assignments completed · {done}/{data.assignments.length}</p>
        <Progress value={done / Math.max(1, data.assignments.length) * 100} />
        {marks && <p className="mt-2 text-sm">My Academics · {marks.semester ? 'Sem ' + marks.semester + ' SGPA ' + (marks.sgpa ?? '—') + ' · ' : ''}Year {marks.year} CGPA {marks.yearCgpa ?? '—'}</p>}
      </Card>
      <Card>
        <SectionTitle>Attendance and deadline trends</SectionTitle>
        {weeks.map(w => {
          const records = data.attendanceRecords.filter(r => r.date >= w.start && r.date <= w.end);
          const present = records.filter(r => r.present).length;
          const assignments = data.assignments.filter(a => a.due.slice(0, 10) >= w.start && a.due.slice(0, 10) <= w.end);
          return <div key={w.start} className="border-t border-slate-200 py-2 dark:border-white/10">
            <p className="text-xs text-slate-500">{w.start} – {w.end}</p>
            <p className="text-sm">Classes present · {present}/{records.length} · Assignments completed · {assignments.filter(a => a.done).length}/{assignments.length}</p>
          </div>;
        })}
        <p className="text-xs text-slate-500">Attendance trends use dated class records. Assignment totals are grouped by deadline.</p>
      </Card>
      <Card>
        <SectionTitle>Exam readiness</SectionTitle>
        {!data.exams.length && <Empty text="Add examinations and record preparation progress." />}
        {data.exams.map(e => <div key={e.id} className="mb-3"><p className="text-sm">{e.title} · {e.preparation}% prepared</p><Progress value={e.preparation} /></div>)}
      </Card>
    </div>
  </div>;
}
