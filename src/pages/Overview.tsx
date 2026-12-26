import { useEffect, useState } from 'react';
import Insights from '../components/Insights';
import { Link } from 'react-router-dom';
import { GraduationCap, ClipboardList, CalendarDays, CalendarCheck, FileText, BookOpen, Target, Library } from 'lucide-react';
import { NAV } from '../nav';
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
  const widgetIcons = { performance: GraduationCap, deadlines: ClipboardList, classes: CalendarDays, attendance: CalendarCheck, exams: FileText, study: BookOpen, goals: Target, materials: Library };
  return <div>
    <PageHeader title={'Welcome, ' + (data.preferences.name || user?.name || 'student')} subtitle={[data.preferences.program, data.preferences.semester && 'Semester ' + data.preferences.semester].filter(Boolean).join(' · ') || 'Your academic workspace'}>
      <Link className="btn-ghost" to="/settings">Customize dashboard</Link>
    </PageHeader>
    {mode === 'sample' && <p className="mb-4 text-sm text-amber-500">Sample workspace</p>}
    <div className="quick-actions">{data.preferences.quickActions.map(path => <Link key={path} className="btn-ghost capitalize" to={path}>{NAV.find(n => n.to === path)?.label || path.slice(1)}</Link>)}</div>
    {!data.subjects.length && <Card className="mb-4"><p className="mb-2">Start by adding your subjects and academic preferences.</p><Link className="btn" to="/academics">Add subjects</Link></Card>}
    <Insights />
    <div className="dashboard-grid">
      {data.preferences.widgets.filter(w => !data.preferences.hiddenWidgets.includes(w) && (w !== 'attendance' || data.preferences.attendanceAlerts)).map(w => {
        const item = widgets[w];
        const Icon = widgetIcons[w];
        return <Card key={w} className="dashboard-widget"><div className="widget-heading"><span className="widget-icon"><Icon size={18} /></span><SectionTitle>{item.title}</SectionTitle></div><div className="widget-body">{item.body}</div><Link className="widget-link" to={item.to}>Open section →</Link></Card>;
      })}
    </div>
  </div>;
}
