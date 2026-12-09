import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { AlertTriangle, Award, BookOpen, CalendarCheck, Clock, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store';
import { useData } from '../data';
import { summarize } from '../lib/attendance';
import { cgpa, daysUntil, fixed, formatDate, priorityScore, sgpa } from '../lib/calc';
import { slotLabel } from '../lib/schedule';
import { Card, DataGate, DemoBadge, Empty, PageHeader, Progress, SampleDataButton, SectionTitle, Stat } from '../components/ui';

const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const tooltipStyle = { background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12, color: '#e2e8f0' };

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Overview() {
  const { user } = useStore();
  const { subjects, records, semesters, assignments, exams, slots, tasks, subjectById, actions } = useData();
  const [newTask, setNewTask] = useState('');
  const rules = { threshold: user?.attendanceThreshold ?? 75, condonation: user?.condonationThreshold ?? null };

  const view = useMemo(() => {
    const summaries = subjects.map((s) => ({ subject: s, sum: summarize(s, records, rules) }));
    let a = 0; let t = 0;
    summaries.forEach(({ sum }) => { a += sum.attended; t += sum.total; });
    const currentSgpa = sgpa(subjects);
    const trend = [
      ...semesters.map((s) => ({ name: `Sem ${s.sem}`, sgpa: s.sgpa })),
      ...(currentSgpa !== null ? [{ name: `Sem ${user?.semester ?? ''}`, sgpa: Number(currentSgpa.toFixed(2)) }] : []),
    ];
    const pending = assignments
      .filter((x) => !x.submitted)
      .map((x) => ({ ...x, days: daysUntil(x.due) }))
      .sort((p, q) => priorityScore(q.weight, q.days) - priorityScore(p.weight, p.days));
    const upcomingExams = exams.filter((e) => daysUntil(`${e.date}T${e.time}`) >= 0);
    return {
      summaries,
      overallPct: t > 0 ? (a / t) * 100 : null,
      currentSgpa,
      trend,
      pending,
      nextExam: upcomingExams[0],
      shortage: summaries.filter((x) => x.sum.status === 'shortage'),
      overdue: pending.filter((x) => x.days < 0),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjects, records, semesters, assignments, exams, rules.threshold, rules.condonation, user?.semester]);

  const earnedCredits = semesters.reduce((s, x) => s + x.credits, 0);
  const inProgressCredits = subjects.reduce((s, x) => s + x.credits, 0);
  const programCredits = user?.programCredits ?? 160;
  const todayKey = DAY_KEYS[new Date().getDay()];
  const todaySlots = slots.filter((s) => s.day === todayKey).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const firstName = (user?.name ?? '').split(' ')[0];
  const subtitle = [user?.program, user?.semester ? `Semester ${user.semester}` : '', user?.section ? `Section ${user.section}` : ''].filter(Boolean).join(' · ');
  const alerts = [
    ...view.shortage.map(({ subject, sum }) => `${subject.code}: attendance ${sum.pct?.toFixed(1)}% is below the ${sum.threshold}% requirement`),
    ...view.overdue.map((a) => `Overdue: ${a.title}`),
  ];
  const internalBars = subjects.map((s) => ({ name: s.code, internal: Math.round((s.internal / s.maxInternal) * 100) }));

  return (
    <div>
      <PageHeader title={`${greeting()}${firstName ? `, ${firstName}` : ''}`} subtitle={subtitle || 'Set up your profile in My Subjects'}>
        <DemoBadge />
      </PageHeader>
      <DataGate>
        {subjects.length === 0 ? (
          <Card>
            <Empty
              text="Your workspace is empty. Add your subjects to unlock attendance, timetable, deadlines and grade tracking, or explore with generated sample data."
              action={<div className="flex flex-wrap justify-center gap-2"><Link to="/subjects" className="btn">Add subjects</Link><SampleDataButton /></div>}
            />
          </Card>
        ) : (
          <>
            {alerts.length > 0 && (
              <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-500" role="status">
                <p className="mb-1 flex items-center gap-2 font-medium"><AlertTriangle size={16} /> Needs attention</p>
                <ul className="list-disc space-y-0.5 pl-6">{alerts.map((a) => <li key={a}>{a}</li>)}</ul>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <Stat label="Current SGPA" value={fixed(view.currentSgpa)} hint={view.currentSgpa === null ? 'Add grades to see this' : 'Graded subjects, credit-weighted'} icon={Award} />
              <Stat label="CGPA" value={fixed(cgpa(semesters))} hint={semesters.length ? `Across ${semesters.length} completed semester${semesters.length === 1 ? '' : 's'}` : 'Add completed semesters in My Academics'} icon={Award} accent="#3b82f6" />
              <Stat
                label="Attendance"
                value={view.overallPct === null ? '–' : `${view.overallPct.toFixed(1)}%`}
                hint={view.shortage.length ? `${view.shortage.length} subject${view.shortage.length === 1 ? '' : 's'} in shortage` : view.overallPct === null ? 'No classes recorded' : 'No subject in shortage'}
                icon={CalendarCheck}
                accent={view.shortage.length ? '#f43f5e' : '#10b981'}
              />
              <Stat
                label="Credits earned"
                value={`${earnedCredits}/${programCredits}`}
                hint={`${inProgressCredits} in progress`}
                icon={BookOpen}
                accent="#06b6d4"
              />
            </div>

            <div className="mt-6 grid gap-4 xl:grid-cols-3">
              <Card className="xl:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <SectionTitle>Academic performance (SGPA by semester)</SectionTitle>
                  <Link to="/academics" className="text-xs text-violet-500 hover:underline">Details</Link>
                </div>
                {view.trend.length < 2 ? (
                  <Empty text="A trend needs at least two semesters. Add completed semesters and grades in My Academics." />
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={view.trend}>
                        <defs>
                          <linearGradient id="sgpaFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.35} />
                            <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                        <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                        <YAxis domain={[0, 10]} stroke="#64748b" fontSize={12} />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Area type="monotone" dataKey="sgpa" stroke="#8b5cf6" strokeWidth={2.5} fill="url(#sgpaFill)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card>
                <SectionTitle>Upcoming deadlines</SectionTitle>
                <div className="space-y-3">
                  {view.pending.length === 0 && <Empty text={assignments.length ? 'All assignments submitted.' : 'No assignments yet.'} />}
                  {view.pending.slice(0, 4).map((a) => (
                    <div key={a.id} className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium">{a.title}</p>
                        <span className={`chip shrink-0 ${a.days < 3 ? 'bg-rose-500/15 text-rose-500' : 'bg-violet-500/15 text-violet-500'}`}>
                          {a.days < 0 ? 'Overdue' : `${Math.ceil(a.days)}d`}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{subjectById(a.subjectId)?.name} · due {formatDate(a.due)}</p>
                    </div>
                  ))}
                </div>
                <Link to="/assignments" className="mt-3 inline-block text-xs text-violet-500 hover:underline">All assignments</Link>
              </Card>
            </div>

            <div className="mt-6 grid gap-4 xl:grid-cols-3">
              <Card>
                <SectionTitle>Internal marks by subject</SectionTitle>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={internalBars}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                      <YAxis stroke="#64748b" fontSize={12} unit="%" domain={[0, 100]} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="internal" radius={[6, 6, 0, 0]} fill="#8b5cf6" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card>
                <SectionTitle>Today's classes</SectionTitle>
                {todaySlots.length === 0 && (
                  <Empty text={slots.length === 0 ? 'No timetable yet. Add classes in Timetable.' : todayKey === 'Sat' || todayKey === 'Sun' ? 'No classes scheduled today.' : 'No classes scheduled today.'} />
                )}
                <div className="space-y-2">
                  {todaySlots.map((s) => (
                    <div key={s.id} className="flex items-center gap-3 rounded-xl bg-slate-100 p-3 dark:bg-white/5">
                      <Clock size={16} className="shrink-0 text-violet-500" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{subjectById(s.subjectId)?.name}</p>
                        <p className="text-xs text-slate-500">{slotLabel(s)}{s.room && ` · ${s.room}`}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <Link to="/timetable" className="mt-3 inline-block text-xs text-violet-500 hover:underline">Full timetable</Link>
              </Card>

              <Card>
                <SectionTitle>Tasks</SectionTitle>
                <form
                  className="mb-3 flex gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newTask.trim()) return;
                    if (await actions.addTask(newTask.trim())) setNewTask('');
                  }}
                >
                  <input className="input" placeholder="Add a task..." aria-label="New task" value={newTask} onChange={(e) => setNewTask(e.target.value)} />
                  <button type="submit" className="btn !px-3" aria-label="Add task"><Plus size={16} /></button>
                </form>
                <div className="space-y-1">
                  {tasks.length === 0 && <Empty text="No tasks yet. Add one above." />}
                  {tasks.map((t) => (
                    <div key={t.id} className="flex items-center gap-3 rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-white/5">
                      <input type="checkbox" checked={t.done} onChange={() => void actions.toggleTask(t)} className="h-4 w-4 accent-violet-600" aria-label={`Complete "${t.title}"`} />
                      <span className={`flex-1 text-sm ${t.done ? 'text-slate-400 line-through' : ''}`}>{t.title}</span>
                      <button onClick={() => void actions.removeTask(t.id)} className="text-slate-400 hover:text-rose-500" aria-label={`Delete "${t.title}"`}><Trash2 size={14} /></button>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            <div className="mt-6 grid gap-4 xl:grid-cols-2">
              <Card>
                <SectionTitle>Next examination</SectionTitle>
                {view.nextExam ? (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium">{subjectById(view.nextExam.subjectId)?.name}</p>
                      <p className="mt-1 text-xs text-slate-500">{formatDate(view.nextExam.date)} · {view.nextExam.time}{view.nextExam.hall && ` · ${view.nextExam.hall}`}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-3xl font-semibold text-violet-500">{Math.ceil(daysUntil(`${view.nextExam.date}T${view.nextExam.time}`))}</p>
                      <p className="text-xs text-slate-500">days to go</p>
                    </div>
                  </div>
                ) : <Empty text="No upcoming examinations." />}
              </Card>

              <Card>
                <SectionTitle>Attendance snapshot</SectionTitle>
                <div className="space-y-3">
                  {view.summaries.map(({ subject, sum }) => (
                    <div key={subject.id}>
                      <div className="mb-1 flex justify-between gap-2 text-xs">
                        <span className="truncate">{subject.name}</span>
                        <span className={sum.status === 'shortage' ? 'text-rose-500' : 'text-slate-500'}>{sum.pct === null ? '–' : `${sum.pct.toFixed(0)}%`}</span>
                      </div>
                      <Progress value={sum.pct ?? 0} color={sum.status === 'shortage' ? '#f43f5e' : subject.color} />
                    </div>
                  ))}
                </div>
                <Link to="/attendance" className="mt-3 inline-block text-xs text-violet-500 hover:underline">Open attendance</Link>
              </Card>
            </div>
            <p className="mt-6 text-center text-xs text-slate-500">
              {assignments.filter((a) => a.submitted).length} of {assignments.length} assignments submitted
            </p>
          </>
        )}
      </DataGate>
    </div>
  );
}
