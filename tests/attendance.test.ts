import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classesToReach, maxConsecutiveMisses, meetsThreshold, percentage, planRemaining, project, summarize, weeklyTrend,
} from '../src/lib/attendance';
import { findConflicts, overlaps } from '../src/lib/schedule';
import { cgpa, sgpa } from '../src/lib/calc';

test('percentage and zero classes', () => {
  assert.equal(percentage(0, 0), null);
  assert.equal(percentage(3, 4), 75);
  assert.equal(meetsThreshold(0, 0, 75), false);
  assert.equal(meetsThreshold(0, 0, 0), false);
});

test('exact boundary is eligible, one class short is not', () => {
  assert.equal(meetsThreshold(15, 20, 75), true);
  assert.equal(meetsThreshold(14, 20, 75), false);
  assert.equal(meetsThreshold(29, 40, 72.5), true); // 72.5% exactly
  assert.equal(meetsThreshold(28, 40, 72.5), false);
});

test('classesToReach is minimal and sufficient', () => {
  assert.equal(classesToReach(30, 50, 75), 30); // 60/80 = 75%
  assert.equal(classesToReach(15, 20, 75), 0);
  assert.equal(classesToReach(0, 0, 75), 0);
  assert.equal(classesToReach(9, 10, 100), null);
  assert.equal(classesToReach(10, 10, 100), 0);
  for (const [a, t, th] of [[7, 20, 75], [31, 40, 80], [1, 9, 66.5]] as const) {
    const x = classesToReach(a, t, th)!;
    assert.ok(meetsThreshold(a + x, t + x, th));
    if (x > 0) assert.ok(!meetsThreshold(a + x - 1, t + x - 1, th));
  }
});

test('maxConsecutiveMisses is the exact maximum', () => {
  assert.equal(maxConsecutiveMisses(34, 40, 75), 5); // 34/45 = 75.6%, 34/46 = 73.9%
  assert.equal(maxConsecutiveMisses(15, 20, 75), 0);
  assert.equal(maxConsecutiveMisses(10, 20, 75), 0);
  assert.equal(maxConsecutiveMisses(5, 5, 0), Infinity);
  for (const [a, t, th] of [[34, 40, 75], [18, 20, 60], [45, 50, 85]] as const) {
    const m = maxConsecutiveMisses(a, t, th);
    assert.ok(meetsThreshold(a, t + m, th));
    assert.ok(!meetsThreshold(a, t + m + 1, th));
  }
});

test('planRemaining: can miss / must attend / unreachable agree with brute force', () => {
  for (let a = 0; a <= 12; a += 1) {
    for (let t = a; t <= 14; t += 1) {
      for (const th of [50, 60, 72.5, 75, 100]) {
        for (let r = 0; r <= 8; r += 1) {
          const p = planRemaining(a, t, th, r);
          if (t + r === 0) { assert.equal(p.noClasses, true); continue; }
          let bestMiss: number | null = null;
          for (let miss = 0; miss <= r; miss += 1) {
            if (meetsThreshold(a + r - miss, t + r, th)) bestMiss = miss;
          }
          assert.equal(p.maxMiss, bestMiss, `a=${a} t=${t} th=${th} r=${r}`);
          assert.equal(p.reachable, bestMiss !== null);
          if (bestMiss !== null) assert.equal(p.minAttend, r - bestMiss);
        }
      }
    }
  }
});

test('project', () => {
  assert.equal(project(30, 40, 10, 10), 80);
  assert.equal(project(30, 40, 10, 0), 60);
  assert.equal(project(0, 0, 0, 0), null);
  assert.equal(project(30, 40, 10, 99), 80); // attended capped at planned
});

const rules = { threshold: 75, condonation: 65 };
test('summarize combines base counts with records and respects overrides and condonation', () => {
  const sub = { id: 1, attendanceThreshold: null, baseAttended: 14, baseTotal: 20 };
  const recs = [
    { subjectId: 1, status: 'present' as const },
    { subjectId: 1, status: 'absent' as const },
    { subjectId: 2, status: 'absent' as const }, // other subject ignored
  ];
  const s = summarize(sub, recs, rules);
  assert.deepEqual([s.attended, s.total], [15, 22]);
  assert.equal(s.status, 'condonable'); // 68.2%
  assert.equal(summarize(sub, [], { threshold: 70, condonation: null }).status, 'eligible');
  assert.equal(summarize({ ...sub, attendanceThreshold: 80 }, [], rules).threshold, 80);
  assert.equal(summarize({ id: 1, attendanceThreshold: null, baseAttended: 1, baseTotal: 10 }, [], rules).status, 'shortage');
  const empty = summarize({ id: 9, attendanceThreshold: null, baseAttended: 0, baseTotal: 0 }, [], rules);
  assert.equal(empty.status, 'no-data');
  assert.equal(empty.pct, null);
});

test('weeklyTrend is cumulative and week-grouped', () => {
  const pts = weeklyTrend(8, 10, [
    { date: '2025-01-06', status: 'present' }, // Monday
    { date: '2025-01-08', status: 'absent' },
    { date: '2025-01-14', status: 'absent' }, // next week
  ]);
  assert.equal(pts.length, 3);
  assert.deepEqual([pts[0].attended, pts[0].total], [8, 10]);
  assert.deepEqual([pts[1].attended, pts[1].total], [9, 12]);
  assert.deepEqual([pts[2].attended, pts[2].total], [9, 13]);
  assert.deepEqual(weeklyTrend(0, 0, []), []);
});

test('timetable conflicts: overlap vs back-to-back, rooms', () => {
  assert.equal(overlaps('09:00', '10:00', '10:00', '11:00'), false);
  assert.equal(overlaps('09:00', '10:30', '10:00', '11:00'), true);
  const base = { subjectId: 1, day: 'Mon', room: 'A1' };
  const slots = [
    { ...base, id: 1, startTime: '09:00', endTime: '10:00' },
    { ...base, id: 2, startTime: '10:00', endTime: '11:00' },
    { ...base, id: 3, subjectId: 2, startTime: '10:30', endTime: '11:30', room: 'a1' },
    { ...base, id: 4, day: 'Tue', startTime: '10:30', endTime: '11:30' },
  ];
  const c = findConflicts(slots);
  assert.equal(c.length, 1);
  assert.deepEqual([c[0].a.id, c[0].b.id, c[0].kind], [2, 3, 'room']);
});

test('sgpa/cgpa ignore ungraded subjects and empty data', () => {
  assert.equal(sgpa([]), null);
  assert.equal(sgpa([{ credits: 4, grade: '' }]), null);
  assert.equal(sgpa([{ credits: 4, grade: 'A' }, { credits: 2, grade: 'B' }, { credits: 3, grade: '' }]), (4 * 8 + 2 * 6) / 6);
  assert.equal(sgpa([{ credits: 3, grade: 'F' }]), 0);
  assert.equal(cgpa([]), null);
  assert.equal(cgpa([{ credits: 20, sgpa: 8 }, { credits: 20, sgpa: 9 }]), 8.5);
});
