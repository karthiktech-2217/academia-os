import type { ClassSlot, StudentSubject } from '../workspace';
export function weightedPoints(subjects: StudentSubject[], scale: Record<string, number>) {
  const graded = subjects.filter(s => Object.prototype.hasOwnProperty.call(scale, s.grade));
  const credits = graded.reduce((n, s) => n + s.credits, 0);
  return credits ? graded.reduce((n, s) => n + s.credits * scale[s.grade], 0) / credits : null;
}
export function overlaps(a: ClassSlot, b: ClassSlot) {
  return a.day === b.day && a.start < b.end && b.start < a.end;
}
export function occursOn(slot: ClassSlot, date: Date) {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  if (days[date.getDay()] !== slot.day) return false;
  if (!slot.startDate) return true;
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const start = Date.parse(slot.startDate + 'T00:00:00Z');
  return day >= start && Math.floor((day - start) / 604800000) % Math.max(1, slot.everyWeeks) === 0;
}
export function attendancePlan(attended: number, total: number, target: number, remaining: number) {
  const must = Math.max(0, Math.ceil(target / 100 * (total + remaining) - attended - 1e-9));
  return { must, canMiss: Math.max(0, remaining - must), reachable: must <= remaining };
}
export function gradeForPercent(percent: number, boundaries: Record<string, number>) {
  return Object.entries(boundaries).sort((a, b) => b[1] - a[1]).find(([, minimum]) => percent >= minimum)?.[0] ?? null;
}
