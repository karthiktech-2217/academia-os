import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Award, BookOpen, CalendarCheck, Clock, Flame, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store';
import { ANNOUNCEMENTS, EXAMS, PAST_SEMESTERS, PROGRAM_CREDITS, STUDENT, SUBJECTS, TIMETABLE } from '../data/demo';
import { attendancePct, cgpa, daysUntil, formatDate, priorityScore, sgpa } from '../lib/calc';
import { Card, DemoBadge, Empty, PageHeader, Progress, SectionTitle, Stat } from '../components/ui';

const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const tooltipStyle = { background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12 };

export default function Overview() {
  const { user, assignments, submitted, tasks, addTask, toggleTask, removeTask } = useStore();
  const [newTask, setNewTask] = useState('');

  const currentSgpa = sgpa(SUBJECTS);
  const earnedCredits = PAST_SEMESTERS.reduce((s, x) => s + x.credits, 0);
  const inProgressCredits = SUBJECTS.reduce((s, x) => s + x.credits, 0);
  const overallCgpa = cgpa(PAST_SEMESTERS);
  const totalAtt = SUBJECTS.reduce((s, x) => s + x.attended, 0);
  const totalClasses = SUBJECTS.reduce((s, x) => s + x.total, 0);
  const attPct = attendancePct(totalAtt, totalClasses);

  const trend = [
    ...PAST_SEMESTERS.map((s) => ({ name: `Sem ${s.sem}`, sgpa: s.sgpa })),
    { name: `Sem ${STUDENT.semester}`, sgpa: Number(currentSgpa.toFixed(2)) },
  ];
  const subjectBars = SUBJECTS.map((s) => ({ name: s.id, internal: Math.round((s.internal / s.maxInternal) * 100) }));

  const pending = assignments
    .filter((a) => !submitted.includes(a.id))
    .map((a) => ({ ...a, days: daysUntil(a.due) }))
    .sort((a, b) => priorityScore(b.weight, b.days) - priorityScore(a.weight, a.days));

  const todayKey = DAY_KEYS[new Date().getDay()];
  const todaySlots = TIMETABLE[todayKey] ?? [];
  const subjectName = (id: string) => SUBJECTS.find((s) => s.id === id)?.name ?? id;
  const nextExam = [...EXAMS].sort((a, b) => a.date.localeCompare(b.date))[0];
  const firstName = (user?.name ?? STUDENT.name).split(' ')[0];

  return (
    <div>
      <PageHeader title={`Good morning, ${firstName}`} subtitle={`${STUDENT.program} · Semester ${STUDENT.semester} · Section ${STUDENT.section}`}>
        <div className="flex items-center gap-2">
          <DemoBadge />
          <span className="chip flex items-center gap-1.5 bg-orange-500/10 text-orange-500">
            <Flame size={14} /> {STUDENT.streakDays}-day streak
          </span>
        </div>
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Current SGPA" value={currentSgpa.toFixed(2)} hint={`Semester ${STUDENT.semester}, in progress`} icon={Award} />
        <Stat label="CGPA" value={overallCgpa.toFixed(2)} hint="Across completed semesters" icon={Award} accent="#3b82f6" />
        <Stat
          label="Attendance"
          value={`${attPct.toFixed(1)}%`}
          hint={attPct < 75 ? 'Below 75% requirement' : 'Meets 75% requirement'}
          icon={CalendarCheck}
          accent={attPct < 75 ? '#f43f5e' : '#10b981'}
        />
        <Stat
          label="Credits earned"
          value={`${earnedCredits}/${PROGRAM_CREDITS}`}
          hint={`${inProgressCredits} in progress · ${PROGRAM_CREDITS - earnedCredits - inProgressCredits} remaining`}
          icon={BookOpen}
          accent="#06b6d4"
        />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <SectionTitle>Academic performance</SectionTitle>
            <Link to="/academics" className="text-xs text-violet-500 hover:underline">Details</Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="sgpaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                <YAxis domain={[6, 10]} stroke="#64748b" fontSize={12} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="sgpa" stroke="#8b5cf6" strokeWidth={2.5} fill="url(#sgpaFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <SectionTitle>Upcoming deadlines</SectionTitle>
          <div className="space-y-3">
            {pending.length === 0 && <Empty text="All assignments submitted." />}
            {pending.slice(0, 4).map((a) => (
              <div key={a.id} className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium">{a.title}</p>
                  <span className={`chip shrink-0 ${a.days < 3 ? 'bg-rose-500/15 text-rose-500' : 'bg-violet-500/15 text-violet-500'}`}>
                    {a.days < 0 ? 'Overdue' : `${Math.ceil(a.days)}d`}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{subjectName(a.subjectId)} · due {formatDate(a.due)}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <Card>
          <SectionTitle>Internal marks by subject</SectionTitle>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectBars}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} unit="%" />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="internal" radius={[6, 6, 0, 0]} fill="#8b5cf6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <SectionTitle>Today's classes</SectionTitle>
          {todaySlots.length === 0 && (
            <Empty text={todayKey === 'Sat' || todayKey === 'Sun' ? 'Weekend. No classes scheduled.' : 'No classes scheduled today.'} />
          )}
          <div className="space-y-2">
            {todaySlots.map((s) => (
              <div key={s.time + s.subjectId} className="flex items-center gap-3 rounded-xl bg-slate-100 p-3 dark:bg-white/5">
                <Clock size={16} className="shrink-0 text-violet-500" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{subjectName(s.subjectId)}</p>
                  <p className="text-xs text-slate-500">{s.time} · {s.room}</p>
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
            onSubmit={(e) => {
              e.preventDefault();
              if (newTask.trim()) {
                addTask(newTask.trim());
                setNewTask('');
              }
            }}
          >
            <input className="input" placeholder="Add a task..." value={newTask} onChange={(e) => setNewTask(e.target.value)} />
            <button type="submit" className="btn !px-3" aria-label="Add task"><Plus size={16} /></button>
          </form>
          <div className="space-y-1">
            {tasks.length === 0 && <Empty text="No tasks yet. Add one above." />}
            {tasks.map((t) => (
              <div key={t.id} className="flex items-center gap-3 rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-white/5">
                <input type="checkbox" checked={t.done} onChange={() => toggleTask(t.id)} className="h-4 w-4 accent-violet-600" />
                <span className={`flex-1 text-sm ${t.done ? 'text-slate-400 line-through' : ''}`}>{t.title}</span>
                <button onClick={() => removeTask(t.id)} className="text-slate-400 hover:text-rose-500" aria-label="Delete task">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <Card>
          <SectionTitle>Next examination</SectionTitle>
          {nextExam ? (
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-medium">{subjectName(nextExam.subjectId)}</p>
                <p className="mt-1 text-xs text-slate-500">{formatDate(nextExam.date)} · {nextExam.time} · {nextExam.hall}</p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-semibold text-violet-500">{Math.max(0, Math.ceil(daysUntil(nextExam.date)))}</p>
                <p className="text-xs text-slate-500">days to go</p>
              </div>
            </div>
          ) : <Empty text="No examinations scheduled." />}
        </Card>

        <Card>
          <SectionTitle>Announcements</SectionTitle>
          <div className="space-y-3">
            {ANNOUNCEMENTS.map((a) => (
              <div key={a.id}>
                <p className="text-sm font-medium">{a.title}</p>
                <p className="text-xs text-slate-500">{a.body}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-6">
        <Card>
          <SectionTitle>Attendance snapshot</SectionTitle>
          <div className="grid gap-4 md:grid-cols-3">
            {SUBJECTS.slice(0, 3).map((s) => {
              const pct = attendancePct(s.attended, s.total);
              return (
                <div key={s.id}>
                  <div className="mb-1 flex justify-between gap-2 text-xs">
                    <span className="truncate">{s.name}</span>
                    <span className={pct < 75 ? 'text-rose-500' : 'text-slate-500'}>{pct.toFixed(0)}%</span>
                  </div>
                  <Progress value={pct} color={pct < 75 ? '#f43f5e' : s.color} />
                </div>
              );
            })}
          </div>
        </Card>
      </div>
      <p className="mt-6 text-center text-xs text-slate-500">
        {submitted.length} of {assignments.length} assignments submitted
      </p>
    </div>
  );
}
