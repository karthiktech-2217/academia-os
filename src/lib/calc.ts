import { formatDate as fmt, parseLocal } from './dates';

export const GRADE_POINTS: Record<string, number> = {
  O: 10, 'A+': 9, A: 8, 'B+': 7, B: 6, C: 5, P: 4, F: 0,
};
export const GRADE_OPTIONS = Object.keys(GRADE_POINTS);

/**
 * Credit-weighted grade point average. Subjects without a recognised grade
 * (not graded yet) are excluded rather than counted as zero.
 */
export function sgpa(items: { credits: number; grade: string }[]): number | null {
  const graded = items.filter((i) => i.grade in GRADE_POINTS);
  const credits = graded.reduce((s, i) => s + i.credits, 0);
  if (!credits) return null;
  return graded.reduce((s, i) => s + i.credits * GRADE_POINTS[i.grade], 0) / credits;
}

/** Credit-weighted CGPA across semesters. Null when there is no credit data. */
export function cgpa(semesters: { credits: number; sgpa: number }[]): number | null {
  const credits = semesters.reduce((s, x) => s + x.credits, 0);
  if (!credits) return null;
  return semesters.reduce((s, x) => s + x.credits * x.sgpa, 0) / credits;
}

export function daysUntil(iso: string): number {
  return (parseLocal(iso).getTime() - Date.now()) / 86400000;
}

/** Simple, explainable priority: heavier assignments and closer deadlines rank higher. Overdue ranks top. */
export function priorityScore(weight: number, days: number): number {
  const urgency = days < 0 ? 50 : Math.max(0, 14 - days) * 4;
  return Math.round(weight * 3 + urgency);
}

export const formatDate = fmt;
export const fixed = (n: number | null, digits = 2, fallback = '–') => (n === null ? fallback : n.toFixed(digits));
