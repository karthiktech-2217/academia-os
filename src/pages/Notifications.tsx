import { Link } from 'react-router-dom';
import { Card, Empty, PageHeader, SectionTitle } from '../components/ui';
import { attendancePct, daysUntil } from '../lib/calc';
import { useWorkspace } from '../workspace';
export default function Notifications() {
  const { data } = useWorkspace();
  const reminders = data.preferences.reminders ? data.assignments.filter(a => !a.done && daysUntil(a.due) <= a.reminderDays)
    .sort((a, b) => a.due.localeCompare(b.due)) : [];
  const exams = data.preferences.reminders ? data.exams.filter(e => daysUntil(e.date + 'T23:59:59') >= 0 && daysUntil(e.date + 'T23:59:59') <= data.preferences.reminderDays + 1) : [];
  const alerts = data.preferences.attendanceAlerts ? data.subjects.filter(s => s.total && attendancePct(s.attended, s.total) < (s.attendanceTarget ?? data.preferences.attendanceTarget)) : [];
  return <div>
    <PageHeader title="Notifications" subtitle="Current reminders from your academic records." />
    <Card>
      <SectionTitle>Reminders and alerts</SectionTitle>
      {!reminders.length && !exams.length && !alerts.length && <Empty text="No reminders right now. Adjust reminder preferences in Settings." />}
      {reminders.map(a => <Link key={a.id} to="/assignments" className="block border-t border-slate-200 py-3 dark:border-white/10"><p className="font-medium">{a.title}</p><p className="text-xs text-slate-500">{daysUntil(a.due) < 0 ? 'Overdue' : 'Deadline approaching'} · {a.due.slice(0, 10)}</p></Link>)}
      {exams.map(e => <Link key={e.id} to="/examinations" className="block border-t border-slate-200 py-3 dark:border-white/10"><p className="font-medium">{e.title}</p><p className="text-xs text-slate-500">Exam on {e.date}</p></Link>)}
      {alerts.map(s => <Link key={s.id} to="/attendance" className="block border-t border-slate-200 py-3 dark:border-white/10"><p className="font-medium">{s.name} attendance</p><p className="text-xs text-slate-500">{attendancePct(s.attended, s.total).toFixed(1)}% is below your target.</p></Link>)}
    </Card>
  </div>;
}
