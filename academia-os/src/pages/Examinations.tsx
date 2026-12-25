import { CalendarDays, MapPin } from 'lucide-react';
import { EXAMS, SUBJECTS } from '../data/demo';
import { daysUntil, formatDate } from '../lib/calc';
import { Card, DemoBadge, PageHeader } from '../components/ui';

export default function Examinations() {
  const exams = [...EXAMS].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div>
      <PageHeader title="Examinations" subtitle="Your upcoming examination schedule">
        <DemoBadge />
      </PageHeader>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {exams.map((e) => {
          const subject = SUBJECTS.find((s) => s.id === e.subjectId);
          const days = Math.max(0, Math.ceil(daysUntil(e.date)));
          return (
            <Card key={e.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{subject?.name}</p>
                  <p className="text-xs text-slate-500">{e.subjectId}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-semibold" style={{ color: subject?.color }}>{days}</p>
                  <p className="text-[11px] text-slate-500">days</p>
                </div>
              </div>
              <div className="mt-4 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                <p className="flex items-center gap-2"><CalendarDays size={14} /> {formatDate(e.date)} at {e.time}</p>
                <p className="flex items-center gap-2"><MapPin size={14} /> {e.hall}</p>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
