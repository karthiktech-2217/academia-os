import { useEffect, useState } from 'react';
import Insights from '../components/Insights';
import { CalendarCheck, ClipboardList, FileText, GraduationCap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, Empty, PageHeader, Progress, SectionTitle } from '../components/ui';
import { useWorkspace, type Widget } from '../workspace';
import { useStore } from '../store';
import { attendancePct, formatDate } from '../lib/calc';
import { occursOn } from '../lib/academic-math';
import { latestTranscript } from '../lib/transcript';
export default function Overview() {
  const { data, mode } = useWorkspace();
  const { user } = useStore();
  const [materials, setMaterials] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/knowledge/documents', { signal: controller.signal }).then(r => r.ok ? r.json() : null)
      .then((body: { documents?: unknown[] } | null) => { if (body?.documents) setMaterials(body.documents.length); }).catch(() => {});
    return () => controller.abort();
  }, []);
  const today = new Date(), subject = (id: string) => data.subjects.find(s => s.id === id)?.name || id;
  const deadlines = data.assignments.filter(a => !a.done).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5);
  const classes = data.classes.filter(s => s.kind === 'class' && occursOn(s, today)).sort((a, b) => a.start.localeCompare(b.start));
  const exams = data.exams.filter(e => new Date(e.date + 'T23:59:59') >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  const warnings = data.subjects.filter(s => s.total > 0 && attendancePct(s.attended, s.total) < (s.attendanceTarget ?? data.preferences.attendanceTarget));
  const minutes = data.sessions.filter(s => s.done).reduce((n, s) => n + s.minutes, 0);
  const marks = latestTranscript(data.transcript, data.semesters);
  const widgets: Record<Widget, { title: string; to: string; body: React.ReactNode }> = {
    performance: { title: 'Academic performance', to: '/academics', body: marks
      ? <>{marks.semester && <p>Semester {marks.semester} SGPA · {marks.sgpa ?? '—'}</p>}<p>Year {marks.year} CGPA · {marks.yearCgpa ?? '—'}</p></>
      : <p>Enter your SGPA and CGPA in My Academics.</p> },
    deadlines: { title: 'Upcoming assignments', to: '/assignments', body: deadlines.length ? deadlines.map(a => <p key={a.id} className="py-1">{a.title} · {formatDate(a.due)}</p>) : <Empty text="No pending assignments." /> },
    classes: { title: "Today's classes", to: '/timetable', body: classes.length ? classes.map(s => <p key={s.id} className="py-1">{subject(s.subjectId)} · {s.start}–{s.end}</p>) : <Empty text="No classes scheduled today." /> },
    attendance: { title: 'Attendance alerts', to: '/attendance', body: warnings.length ? warnings.map(s => <p key={s.id} className="py-1">{s.name} · {attendancePct(s.attended, s.total).toFixed(1)}% below target</p>) : <Empty text="No recorded attendance below target." /> },
    exams: { title: 'Upcoming exams', to: '/examinations', body: exams.length ? exams.map(e => <p key={e.id} className="py-1">{e.title} · {subject(e.subjectId)} · {formatDate(e.date)}</p>) : <Empty text="No upcoming exams." /> },
    study: { title: 'Study progress', to: '/planner', body: <><p>{minutes} minutes completed</p><Progress value={minutes ? 100 * data.sessions.filter(s => s.done).length / Math.max(1, data.sessions.length) : 0} /></> },
    goals: { title: 'Study goals', to: '/planner', body: data.goals.length ? data.goals.map(g => <div key={g.id} className="py-1"><p>{g.title} · {minutes}/{g.targetMinutes} min</p><Progress value={100 * minutes / g.targetMinutes} /></div>) : <Empty text="Set a study goal in the planner." /> },
    materials: { title: 'Study library', to: '/copilot', body: <p>{materials === null ? 'Open the library to view your materials.' : materials + ' documents in the local library'}</p> },
  };
  const attended = data.subjects.reduce((n, x) => n + x.attended, 0), held = data.subjects.reduce((n, x) => n + x.total, 0);
  const overall = held ? attendancePct(attended, held) : null;
  const target = data.preferences.attendanceTarget;
  const days = exams[0] ? Math.max(0, Math.ceil((new Date(exams[0].date + 'T00:00:00').getTime() - new Date().setHours(0, 0, 0, 0)) / 864e5)) : null;
  const kpis: [string, string, string, typeof CalendarCheck, string][] = [
    ['Attendance', overall === null ? '—' : overall.toFixed(1) + '%', held ? `${attended} of ${held} classes` : 'No classes recorded', CalendarCheck, '/attendance'],
    ['Pending assignments', String(data.assignments.filter(a => !a.done).length), deadlines[0] ? 'Next due ' + formatDate(deadlines[0].due) : 'Nothing due', ClipboardList, '/assignments'],
    ['Next exam', days === null ? '—' : days === 0 ? 'Today' : days === 1 ? '1 day' : days + ' days', exams[0]?.title || 'None scheduled', FileText, '/examinations'],
    ['CGPA', String(marks?.yearCgpa ?? '—'), marks ? 'Year ' + marks.year : 'Add your results', GraduationCap, '/academics'],
  ];
  const visible = data.preferences.widgets.filter(w => w !== 'performance' && !data.preferences.hiddenWidgets.includes(w) && (w !== 'attendance' || data.preferences.attendanceAlerts));
  return <div>
    <PageHeader title={'Welcome, ' + (data.preferences.name || user?.name || 'student')} subtitle={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}>
      <div className="flex flex-wrap gap-2">
        {data.preferences.quickActions.map(path => <Link key={path} className="btn-ghost capitalize" to={path}>{path.slice(1)}</Link>)}
        <Link className="btn" to="/settings">Customize</Link>
      </div>
    </PageHeader>
    {!data.subjects.length && <Card className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm">Add your subjects to fill this dashboard.</p><Link className="btn" to="/academics">Add subjects</Link></Card>}
    <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {kpis.map(([label, value, hint, Icon, to]) => <Link key={label} to={to} className="kpi">
        <div className="flex items-center justify-between text-sm font-medium text-white/90">{label}<span className="rounded-xl bg-white/20 p-2.5"><Icon size={16} /></span></div>
        <p className="mt-2 text-4xl font-bold tabular-nums">{value}</p><p className="mt-1 truncate text-xs text-white/80">{hint}</p>
      </Link>)}
    </div>
    <Insights />
    <div className="grid gap-4 lg:grid-cols-3">
      {data.subjects.length > 0 && <Card className="lg:col-span-3">
        <div className="flex justify-between"><SectionTitle>Attendance by subject</SectionTitle><span className="text-xs text-slate-500">Marker shows your target</span></div>
        <div className="grid gap-x-8 gap-y-4 md:grid-cols-2">{data.subjects.map(x => {
          const p = x.total ? attendancePct(x.attended, x.total) : 0, goal = x.attendanceTarget ?? target;
          return <div key={x.id}>
            <div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="truncate">{x.name}</span><span className={`tabular-nums ${x.total && p < goal ? 'font-semibold text-amber-600' : ''}`}>{x.total ? p.toFixed(0) + '%' : '—'}</span></div>
            <div className="relative h-2 rounded-full bg-slate-100 dark:bg-slate-800">
              <div className={`grow-x h-full rounded-full ${p < goal ? 'bg-amber-500' : 'bg-blue-500'}`} style={{ width: `${Math.min(100, p)}%` }} />
              <span className="absolute -top-1 h-4 w-0.5 bg-slate-400" style={{ left: `${Math.min(100, goal)}%` }} />
            </div>
          </div>;
        })}</div>
      </Card>}
      {visible.map(w => {
        const item = widgets[w];
        return <Card key={w} className="lift flex flex-col">
          <div className="flex justify-between"><SectionTitle>{item.title}</SectionTitle><Link className="text-xs font-medium text-blue-600" to={item.to}>View all</Link></div>
          <div className="text-sm [&>p]:border-b [&>p]:border-slate-100 [&>p]:py-2.5 [&>p:last-child]:border-0 dark:[&>p]:border-slate-800">{item.body}</div>
        </Card>;
      })}
    </div>
  </div>;
}
