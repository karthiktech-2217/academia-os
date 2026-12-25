export interface MarkRow {
  id: string; semester: number; code: string; subject: string; credits: number;
  ia1: number | null; ia2: number | null; see: number | null;
  ia1Max: number; ia2Max: number; seeMax: number;
}
// The optional cgpa field is read only when migrating older semester entries.
export interface SemesterResult { semester: number; sgpa: number | null; cgpa?: number | null; credits?: number | null }
export interface YearResult { year: number; cgpa: number | null }
export interface Transcript { rows: MarkRow[]; results: SemesterResult[]; years?: YearResult[]; normalized?: boolean }
export const yearForSemester = (semester: number) => Math.ceil(semester / 2);

export function normalizeTranscript(input: Transcript | undefined, legacy: { sem: number; credits: number; sgpa: number }[] = []): Transcript {
  const source = input ?? { rows: [], results: [] };
  if (source.normalized) return source;
  const results = source.results.map(r => ({ semester: r.semester, sgpa: r.sgpa, credits: r.credits }));
  for (const old of legacy) {
    if (old.sem >= 1 && old.sem <= 8 && !results.some(r => r.semester === old.sem)) {
      results.push({ semester: old.sem, sgpa: old.sgpa, credits: old.credits });
    }
  }
  const years = [...(source.years ?? [])];
  for (const old of [...source.results].sort((a, b) => b.semester - a.semester)) {
    const year = yearForSemester(old.semester);
    if (old.cgpa != null && !years.some(y => y.year === year)) years.push({ year, cgpa: old.cgpa });
  }
  return { ...source, results, years, normalized: true };
}
export function subjectGradePoints(row: MarkRow, internalWeight: number, boundaries: Record<string, number>, points: Record<string, number>): number | null {
  if (row.ia1 === null || row.ia2 === null || row.see === null || row.ia1Max <= 0 || row.ia2Max <= 0 || row.seeMax <= 0) return null;
  const internal = (row.ia1 / row.ia1Max + row.ia2 / row.ia2Max) / 2 * 100;
  const percent = internal * internalWeight / 100 + row.see / row.seeMax * 100 * (1 - internalWeight / 100);
  const grade = Object.entries(boundaries).sort((a, b) => b[1] - a[1]).find(([, minimum]) => percent >= minimum)?.[0];
  return grade === undefined ? null : points[grade] ?? null;
}
export function semesterAverage(rows: MarkRow[], semester: number, weight: number, boundaries: Record<string, number>, points: Record<string, number>): number | null {
  const subjects = rows.filter(r => r.semester === semester);
  if (!subjects.length) return null;
  const grades = subjects.map(r => subjectGradePoints(r, weight, boundaries, points));
  if (grades.some(g => g === null)) return null;
  const credits = subjects.reduce((n, r) => n + r.credits, 0);
  return credits ? subjects.reduce((n, r, i) => n + r.credits * (grades[i] ?? 0), 0) / credits : null;
}
export function transcriptAverages(input: Transcript) {
  const transcript = normalizeTranscript(input);
  const results = new Map(transcript.results.map(r => [r.semester, r]));
  const semesters = Array.from({ length: 8 }, (_, i) => {
    const semester = i + 1;
    const sgpa = results.get(semester)?.sgpa ?? null;
    const credits = results.get(semester)?.credits ?? transcript.rows.filter(r => r.semester === semester).reduce((n, r) => n + r.credits, 0);
    return { semester, sgpa, credits };
  });
  const years = Array.from({ length: 4 }, (_, i) => {
    const year = i + 1;
    const cgpa = transcript.years?.find(y => y.year === year)?.cgpa ?? null;
    return { year, cgpa };
  });
  return { semesters, years };
}
export function latestTranscript(input: Transcript | undefined, legacy: { sem: number; credits: number; sgpa: number }[]) {
  const transcript = normalizeTranscript(input, legacy);
  const semester = Math.max(0, ...transcript.rows.map(r => r.semester), ...transcript.results.map(r => r.semester));
  const year = Math.max(semester ? yearForSemester(semester) : 0, ...(transcript.years ?? []).filter(y => y.cgpa !== null).map(y => y.year));
  if (!year) return null;
  const { semesters, years } = transcriptAverages(transcript);
  return { semester: semester || null, sgpa: semesters[semester - 1]?.sgpa ?? null, year, yearCgpa: years[year - 1]?.cgpa ?? null };
}
