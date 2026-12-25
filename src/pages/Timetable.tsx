import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { SUBJECTS, TIMETABLE } from '../data/demo';
import { Card, DemoBadge, PageHeader, SectionTitle } from '../components/ui';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;
type Day = (typeof DAYS)[number];

function findRoomConflicts(): string[] {
  const problems: string[] = [];
  for (const day of DAYS) {
    const seen = new Map<string, string>();
    for (const slot of TIMETABLE[day] ?? []) {
      const key = `${slot.time}|${slot.room}`;
      if (seen.has(key)) problems.push(`${day}: room ${slot.room} is double-booked at ${slot.time}`);
      seen.set(key, slot.subjectId);
    }
  }
  return problems;
}

export default function Timetable() {
  const [day, setDay] = useState<Day>('Mon');
  const conflicts = useMemo(findRoomConflicts, []);
  const subjectName = (id: string) => SUBJECTS.find((s) => s.id === id)?.name ?? id;
  const subjectColor = (id: string) => SUBJECTS.find((s) => s.id === id)?.color ?? '#8b5cf6';
  const timeSlots = Array.from(new Set(DAYS.flatMap((d) => (TIMETABLE[d] ?? []).map((s) => s.time)))).sort();

  return (
    <div>
      <PageHeader title="Timetable" subtitle="Weekly schedule with room conflict detection">
        <DemoBadge />
      </PageHeader>

      <div
        className={`mb-6 flex items-center gap-2 rounded-xl p-3 text-sm ${conflicts.length ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'}`}
      >
        {conflicts.length ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
        {conflicts.length ? conflicts.join(' · ') : 'No timetable conflicts detected.'}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {DAYS.map((d) => (
          <button
            key={d}
            onClick={() => setDay(d)}
            className={`chip ${day === d ? 'bg-violet-600 text-white' : 'bg-slate-200/70 text-slate-600 dark:bg-white/5 dark:text-slate-300'}`}
          >
            {d}
          </button>
        ))}
      </div>

      <Card className="mb-6">
        <SectionTitle>{day} schedule</SectionTitle>
        <div className="space-y-2">
          {(TIMETABLE[day] ?? []).map((s) => (
            <div key={s.time + s.subjectId} className="flex items-center gap-4 rounded-xl bg-slate-100 p-3 dark:bg-white/5">
              <span className="h-10 w-1 rounded-full" style={{ background: subjectColor(s.subjectId) }} />
              <div>
                <p className="font-medium">{subjectName(s.subjectId)}</p>
                <p className="text-xs text-slate-500">{s.time} · Room {s.room}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle>Weekly grid</SectionTitle>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="text-slate-500">
                <th className="pb-2 font-medium">Time</th>
                {DAYS.map((d) => <th key={d} className="pb-2 font-medium">{d}</th>)}
              </tr>
            </thead>
            <tbody>
              {timeSlots.map((t) => (
                <tr key={t} className="border-t border-slate-200 dark:border-white/10">
                  <td className="whitespace-nowrap py-2 pr-3 text-slate-500">{t}</td>
                  {DAYS.map((d) => {
                    const slot = (TIMETABLE[d] ?? []).find((s) => s.time === t);
                    return (
                      <td key={d} className="py-2 pr-2 align-top">
                        {slot && (
                          <div
                            className="rounded-lg p-2"
                            style={{ background: `${subjectColor(slot.subjectId)}22`, borderLeft: `3px solid ${subjectColor(slot.subjectId)}` }}
                          >
                            <p className="font-medium">{slot.subjectId}</p>
                            <p className="text-slate-500">{slot.room}</p>
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
