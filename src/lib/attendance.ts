import { weekStart, formatShort } from './dates';

/**
 * Attendance mathematics. Thresholds are percentages (e.g. 75 or 72.5). All comparisons use
 * integer arithmetic on hundredths of a percent, so boundary cases such as exactly 75% are exact.
 */

const scale = (pct: number) => Math.round(pct * 100); // percent -> hundredths of a percent
const ceilDiv = (n: number, d: number) => Math.ceil(n / d);

export function percentage(attended: number, total: number): number | null {
  return total > 0 ? (attended / total) * 100 : null;
}

/** True when attended/total >= threshold%. Zero classes conducted never "meets" a threshold. */
export function meetsThreshold(attended: number, total: number, threshold: number): boolean {
  return total > 0 && attended * 10000 >= scale(threshold) * total;
}

/**
 * Consecutive classes that must be attended (with no further absences) to reach the threshold.
 * 0 if already met. null if it can never be reached (threshold of 100% after any absence).
 */
export function classesToReach(attended: number, total: number, threshold: number): number | null {
  const t = scale(threshold);
  const need = t * total - 10000 * attended;
  if (need <= 0) return 0;
  const denom = 10000 - t;
  if (denom <= 0) return null;
  return ceilDiv(need, denom);
}

/**
 * Most classes that could be missed in a row, starting now, while staying at or above the threshold.
 * 0 if already below. Infinity if the threshold is 0.
 */
export function maxConsecutiveMisses(attended: number, total: number, threshold: number): number {
  const t = scale(threshold);
  if (t === 0) return Infinity;
  const slack = 10000 * attended - t * total;
  return slack < 0 ? 0 : Math.floor(slack / t);
}

export interface RemainingPlan {
  remaining: number;
  /** Fewest of the remaining classes that must be attended to finish at or above the threshold. */
  minAttend: number;
  /** Most of the remaining classes that can be missed. null if the threshold cannot be reached. */
  maxMiss: number | null;
  reachable: boolean;
  /** True when no classes have been conducted and none remain: there is nothing to calculate. */
  noClasses: boolean;
}

export function planRemaining(attended: number, total: number, threshold: number, remaining: number): RemainingPlan {
  const r = Math.max(0, Math.floor(remaining));
  if (total + r === 0) return { remaining: 0, minAttend: 0, maxMiss: null, reachable: false, noClasses: true };
  const need = scale(threshold) * (total + r) - 10000 * attended;
  const minAttend = Math.max(0, ceilDiv(need, 10000));
  const reachable = minAttend <= r;
  return { remaining: r, minAttend, maxMiss: reachable ? r - minAttend : null, reachable, noClasses: false };
}

/** Percentage after `planned` more classes of which `plannedAttended` are attended. */
export function project(attended: number, total: number, planned: number, plannedAttended: number): number | null {
  const att = Math.min(plannedAttended, planned);
  return percentage(attended + att, total + planned);
}

export type AttendanceStatus = 'no-data' | 'eligible' | 'condonable' | 'shortage';

export interface AttendanceSummary {
  attended: number;
  total: number;
  pct: number | null;
  threshold: number;
  condonation: number | null;
  status: AttendanceStatus;
  /** Consecutive classes that could be missed right now (0 when below threshold). */
  canMissNow: number;
  /** Consecutive classes to attend to reach the threshold (0 when met, null if impossible). */
  toReach: number | null;
}

interface SubjectLike { id: number; attendanceThreshold: number | null; baseAttended: number; baseTotal: number }
interface RecordLike { subjectId: number; status: 'present' | 'absent' }
export interface Rules { threshold: number; condonation: number | null }

export function summarize(subject: SubjectLike, records: RecordLike[], rules: Rules): AttendanceSummary {
  let attended = subject.baseAttended;
  let total = subject.baseTotal;
  for (const r of records) {
    if (r.subjectId !== subject.id) continue;
    total += 1;
    if (r.status === 'present') attended += 1;
  }
  const threshold = subject.attendanceThreshold ?? rules.threshold;
  const condonation = rules.condonation !== null && rules.condonation < threshold ? rules.condonation : null;
  let status: AttendanceStatus;
  if (total === 0) status = 'no-data';
  else if (meetsThreshold(attended, total, threshold)) status = 'eligible';
  else if (condonation !== null && meetsThreshold(attended, total, condonation)) status = 'condonable';
  else status = 'shortage';
  return {
    attended, total, pct: percentage(attended, total), threshold, condonation, status,
    canMissNow: total > 0 ? maxConsecutiveMisses(attended, total, threshold) : 0,
    toReach: total > 0 ? classesToReach(attended, total, threshold) : 0,
  };
}

export interface TrendPoint { label: string; week: string; pct: number; attended: number; total: number }

/** Cumulative attendance at the end of each week that has recorded classes. */
export function weeklyTrend(
  baseAttended: number,
  baseTotal: number,
  records: { date: string; status: 'present' | 'absent' }[],
): TrendPoint[] {
  const byWeek = new Map<string, { att: number; tot: number }>();
  for (const r of [...records].sort((a, b) => a.date.localeCompare(b.date))) {
    const w = weekStart(r.date);
    const cur = byWeek.get(w) ?? { att: 0, tot: 0 };
    cur.tot += 1;
    if (r.status === 'present') cur.att += 1;
    byWeek.set(w, cur);
  }
  const points: TrendPoint[] = [];
  let a = baseAttended;
  let t = baseTotal;
  if (t > 0 && byWeek.size) points.push({ label: 'Before', week: '', pct: (a / t) * 100, attended: a, total: t });
  for (const w of [...byWeek.keys()].sort()) {
    const cur = byWeek.get(w)!;
    a += cur.att;
    t += cur.tot;
    if (t > 0) points.push({ label: formatShort(w), week: w, pct: (a / t) * 100, attended: a, total: t });
  }
  return points;
}
