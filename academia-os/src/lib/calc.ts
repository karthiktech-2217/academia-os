export const GRADE_POINTS: Record<string, number> = {
  O: 10, 'A+': 9, A: 8, 'B+': 7, B: 6, C: 5, P: 4, F: 0,
};
export const GRADE_OPTIONS = Object.keys(GRADE_POINTS);

/** Credit-weighted grade point average for a set of courses. */
export function sgpa(items: { credits: number; grade: string }[]): number {
  const credits = items.reduce((s, i) => s + i.credits, 0);
  if (!credits) return 0;
  const points = items.reduce((s, i) => s + i.credits * (GRADE_POINTS[i.grade] ?? 0), 0);
  return points / credits;
}

/** Credit-weighted CGPA across semesters. */
export function cgpa(semesters: { credits: number; sgpa: number }[]): number {
  const credits = semesters.reduce((s, x) => s + x.credits, 0);
  if (!credits) return 0;
  return semesters.reduce((s, x) => s + x.credits * x.sgpa, 0) / credits;
}

export function attendancePct(attended: number, total: number): number {
  return total ? (attended / total) * 100 : 0;
}

/**
 * How many of the remaining classes can be missed while still reaching `required` %.
 * Negative means the target is unreachable even if every remaining class is attended.
 */
export function classesCanMiss(attended: number, total: number, required: number, remaining: number): number {
  return Math.floor(attended + remaining - (required / 100) * (total + remaining) + 1e-9);
}

/**
 * How many of the remaining classes must be attended to reach `required` %.
 * If the result is greater than `remaining`, the target is unreachable.
 */
export function classesMustAttend(attended: number, total: number, required: number, remaining: number): number {
  return Math.max(0, Math.ceil((required / 100) * (total + remaining) - attended - 1e-9));
}

export function daysUntil(iso: string): number {
  return (new Date(iso).getTime() - Date.now()) / 86400000;
}

/** Simple, explainable priority: heavier assignments and closer deadlines rank higher. Overdue ranks top. */
export function priorityScore(weight: number, days: number): number {
  const urgency = days < 0 ? 50 : Math.max(0, 14 - days) * 4;
  return Math.round(weight * 3 + urgency);
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
