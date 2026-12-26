import { useState } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { useEffect } from 'react';
import { localDate, useWorkspace } from '../workspace';
import { occursOn } from '../lib/academic-math';

function CountUp({ to }: { to: number }) {
  const still = useReducedMotion();
  const [value, setValue] = useState(still ? to : 0);
  useEffect(() => {
    if (still) { setValue(to); return; }
    const controls = animate(0, to, { duration: 1.1, ease: 'easeOut', onUpdate: setValue });
    return () => controls.stop();
  }, [to, still]);
  return <>{value.toFixed(1)}</>;
}

export default function Insights() {
  const { data } = useWorkspace();
  const [picked, setPicked] = useState(localDate());
  const attended = data.subjects.reduce((n, s) => n + s.attended, 0);
  const held = data.subjects.reduce((n, s) => n + s.total, 0);
  const overall = held ? (attended / held) * 100 : 0;

  // Classes you can skip (positive) or must attend in a row (negative) to meet each target.
  const margins = data.subjects.filter((s) => s.total > 0).map((s) => {
    const t = Math.min(0.99, (s.attendanceTarget ?? data.preferences.attendanceTarget) / 100);
    const margin = s.attended / s.total >= t
      ? Math.floor(s.attended / (t || 0.01) - s.total + 1e-9)
      : -Math.ceil((t * s.total - s.attended) / (1 - t) - 1e-9);
    return { id: s.id, name: s.name, margin };
  }).sort((a, b) => a.margin - b.margin);

  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() + i);
    const iso = localDate(date);
    const events = [
      ...data.classes.filter((c) => c.kind === 'class' && occursOn(c, date)).map((c) => ({ kind: 'Class', title: `${data.subjects.find((s) => s.id === c.subjectId)?.name ?? c.subjectId}, ${c.start}` })),
      ...data.assignments.filter((a) => !a.done && a.due.slice(0, 10) === iso).map((a) => ({ kind: 'Due', title: a.title })),
      ...data.exams.filter((e) => e.date === iso).map((e) => ({ kind: 'Exam', title: e.title })),
    ];
    return { iso, date, events };
  });
  const day = week.find((d) => d.iso === picked) ?? week[0];

  return (
    <div className="mb-4 grid gap-4 lg:grid-cols-3">
      <div className="relative overflow-hidden rounded-xl bg-[#111736] p-6 text-white">
        <h2 className="text-sm text-blue-200">Overall attendance</h2>
        <div className="relative mx-auto mt-4 h-44 w-44">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="10" />
            <circle cx="60" cy="60" r="52" fill="none" strokeWidth="10" strokeLinecap="round" stroke={overall < data.preferences.attendanceTarget ? '#fbbf24' : '#6f8cf7'}
              className="ring-in" pathLength={100} strokeDasharray={`${overall} 100`} />
          </svg>
          <p className="absolute inset-0 grid place-items-center text-4xl font-semibold tabular-nums">{held ? <span><CountUp to={overall} />%</span> : '—'}</p>
        </div>
        <p className="mt-3 text-center text-sm text-blue-200">Target {data.preferences.attendanceTarget}%</p>
      </div>

      <div className="glass p-5">
        <h2 className="mb-3 text-sm font-semibold">Can I skip a class?</h2>
        {!margins.length && <p className="text-sm text-slate-500">Record attendance to see your margin for each subject.</p>}
        <ul className="max-h-56 space-y-2 overflow-y-auto">{margins.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 text-sm">
            <span className="truncate">{m.name}</span>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${m.margin < 0 ? 'bg-amber-500/15 text-amber-600' : 'bg-blue-500/10 text-blue-600'}`}>
              {m.margin < 0 ? `Attend next ${-m.margin}` : m.margin === 0 ? 'No margin' : `Can skip ${m.margin}`}
            </span>
          </li>))}
        </ul>
      </div>

      <div className="glass p-5">
        <h2 className="mb-3 text-sm font-semibold">Your next 7 days</h2>
        <div className="grid grid-cols-7 gap-1">{week.map((d) => (
          <button key={d.iso} onClick={() => setPicked(d.iso)} aria-pressed={d.iso === day.iso} aria-label={`${d.date.toDateString()}, ${d.events.length} items`}
            className={`rounded-lg py-2 text-center text-xs transition ${d.iso === day.iso ? 'bg-blue-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-white/5'}`}>
            {d.date.toLocaleDateString('en-IN', { weekday: 'narrow' })}
            <span className="block text-base font-semibold">{d.date.getDate()}</span>
            <span className={`mx-auto block h-1 w-1 rounded-full ${d.events.length ? 'bg-current' : ''}`} />
          </button>))}
        </div>
        <motion.ul key={day.iso} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 max-h-32 space-y-2 overflow-y-auto text-sm">
          {!day.events.length && <li className="text-slate-500">Nothing scheduled.</li>}
          {day.events.map((e, i) => <li key={i} className="border-l-2 border-blue-500 pl-3"><span className="text-xs text-slate-500">{e.kind}</span><br />{e.title}</li>)}
        </motion.ul>
      </div>
    </div>
  );
}
