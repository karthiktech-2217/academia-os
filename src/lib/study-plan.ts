import { DAYS, localDate, uid, type Day, type StudySession, type Workspace } from '../workspace';
import { attendancePct } from './calc';
import { latestMarkedSemester, subjectMarkPercent } from './transcript';
export function generatePlan(data: Workspace, start: string): StudySession[] {
  if (!data.subjects.length || !start) return [];
  const p = data.preferences;
  const latest = latestMarkedSemester(data.transcript, data.semesters);
  const scores = new Map((latest?.rows ?? []).map(r => [r.code.trim().toUpperCase(), subjectMarkPercent(r, p.internalWeight)]));
  const subjects = [...data.subjects].sort((a, b) => {
    const risk = (s: typeof a) => (s.total ? Math.max(0, (s.attendanceTarget ?? p.attendanceTarget) - attendancePct(s.attended, s.total)) : 0)
      + (scores.get(s.id.trim().toUpperCase()) != null ? 100 - scores.get(s.id.trim().toUpperCase())! : 0);
    return risk(b) - risk(a);
  });
  const result: StudySession[] = [];
  for (let offset = 0; offset < 7; offset++) {
    const date = new Date(start + 'T12:00:00'); date.setDate(date.getDate() + offset);
    const day = ['Sun', ...DAYS.slice(0, 6)][date.getDay()] as Day;
    if (!p.studyDays.includes(day)) continue;
    const key = localDate(date);
    const existing = data.sessions.filter(s => s.date === key);
    const used = existing.reduce((n, s) => n + s.minutes, 0) + Math.max(0, existing.length - 1) * p.breakMinutes;
    let available = Math.max(0, Math.min(p.dailyMinutes, p.availableHours * 60) - used);
    for (let i = 0; available > 0 && i < 12; i++) {
      const breakCost = existing.length + i > 0 ? p.breakMinutes : 0;
      if (available <= breakCost) break;
      const minutes = Math.min(p.sessionMinutes, available - breakCost);
      result.push({ id: uid(), subjectId: subjects[(offset + i) % subjects.length].id, date: key, minutes, done: false });
      available -= minutes + breakCost;
    }
  }
  return result;
}
