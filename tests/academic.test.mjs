import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../src/lib/academic-math.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const math = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const transcriptSource = await readFile(new URL('../src/lib/transcript.ts', import.meta.url), 'utf8');
const transcriptJs = ts.transpileModule(transcriptSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const transcript = await import('data:text/javascript;base64,' + Buffer.from(transcriptJs).toString('base64'));
test('years group semesters in pairs', () => {
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => transcript.yearForSemester(i + 1)), [1, 1, 2, 2, 3, 3, 4, 4]);
});
test('SGPA and cumulative CGPA are distinct and honor official overrides', () => {
  const row = { id: 'a', semester: 1, code: 'CS', subject: 'Computing', credits: 3, ia1: 18, ia2: 18, see: 90, ia1Max: 20, ia2Max: 20, seeMax: 100 };
  const data = { rows: [row, { ...row, id: 'b', semester: 2, credits: 4 }], results: [{ semester: 1, sgpa: 8, cgpa: null }, { semester: 2, sgpa: 10, cgpa: null }] };
  const values = transcript.transcriptAverages(data);
  assert.equal(values.semesters[0].sgpa, 8);
  assert.equal(values.semesters[1].sgpa, 10);
  assert.equal(values.years[0].cgpa, null);
  data.results[1].cgpa = 9.5;
  assert.equal(transcript.transcriptAverages(data).years[0].cgpa, 9.5);
});
test('incomplete marks do not produce a fabricated GPA', () => {
  const row = { semester: 2, credits: 3, ia1: null, ia2: 10, see: 50, ia1Max: 20, ia2Max: 20, seeMax: 100 };
  assert.equal(transcript.semesterAverage([row], 2, 50, { A: 80 }, { A: 9 }), null);
  const values = transcript.transcriptAverages({ rows: [row], results: [] });
  assert.equal(values.semesters[1].sgpa, null);
  assert.equal(values.years[0].cgpa, null);
});
test('yearly CGPA stays empty until entered and older entries migrate once', () => {
  const old = { rows: [], results: [{ semester: 1, sgpa: 8, cgpa: 8 }, { semester: 2, sgpa: 9, cgpa: 8.5 }] };
  const normalized = transcript.normalizeTranscript(old, [{ sem: 3, sgpa: 10, credits: 20 }]);
  assert.equal(normalized.years[0].cgpa, 8.5);
  assert.equal(normalized.results.length, 3);
  assert.equal(transcript.normalizeTranscript(normalized, [{ sem: 4, sgpa: 1, credits: 1 }]).results.length, 3);
  const data = { rows: [], results: [1, 2, 3, 4].map(semester => ({ semester, sgpa: semester + 5, credits: 10 })), normalized: true };
  const averages = transcript.transcriptAverages(data);
  assert.equal(averages.semesters[0].sgpa, 6);
  assert.equal(averages.years[0].cgpa, null);
  assert.equal(averages.years[1].cgpa, null);
  assert.equal(averages.years[2].cgpa, null);
});
test('weighted grade points exclude ungraded subjects', () => {
  assert.equal(math.weightedPoints([{ credits: 2, grade: 'A' }, { credits: 1, grade: 'B' }, { credits: 5, grade: '' }], { A: 10, B: 7 }), 9);
  assert.equal(math.weightedPoints([], { A: 10 }), null);
});
test('attendance planning handles reachable and impossible targets', () => {
  assert.deepEqual(math.attendancePlan(30, 40, 75, 10), { must: 8, canMiss: 2, reachable: true });
  assert.equal(math.attendancePlan(10, 40, 75, 5).reachable, false);
});
test('grade boundaries use the highest matching threshold', () => {
  assert.equal(math.gradeForPercent(84, { A: 80, B: 60, F: 0 }), 'A');
  assert.equal(math.gradeForPercent(59, { A: 80, B: 60 }), null);
});
test('timetable overlap and recurrence', () => {
  const slot = { day: 'Mon', start: '09:00', end: '10:00', startDate: '2026-12-21', everyWeeks: 2 };
  assert.equal(math.overlaps(slot, { ...slot, start: '09:30', end: '10:30' }), true);
  assert.equal(math.overlaps(slot, { ...slot, start: '10:00', end: '11:00' }), false);
  assert.equal(math.occursOn(slot, new Date('2026-12-21T12:00:00')), true);
  assert.equal(math.occursOn(slot, new Date('2026-12-28T12:00:00')), false);
  assert.equal(math.occursOn(slot, new Date('2027-01-04T12:00:00')), true);
});

test('latest marked semester ignores empty future records and includes partial marks', () => {
  const row = { id: 'a', semester: 2, code: 'CS', subject: 'Computing', credits: 3, ia1: 18, ia2: 16, see: 70, ia1Max: 20, ia2Max: 20, seeMax: 100 };
  const data = { rows: [row, { ...row, id: 'b', semester: 3, ia1: null, ia2: null, see: null }], results: [] };
  assert.equal(transcript.latestMarkedSemester(data).semester, 2);
  assert.equal(transcript.subjectMarkPercent(row, 50), 77.5);
  assert.equal(transcript.subjectMarkPercent({ ...row, see: null }, 50), null);
  assert.equal(transcript.subjectMarkPercent({ ...row, see: 0 }, 0), 0);
  assert.equal(transcript.latestMarkedSemester({ rows: [], results: [] }), null);
});
