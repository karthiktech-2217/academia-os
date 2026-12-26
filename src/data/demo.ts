import palette from '../theme-palette.json';
// DEMO DATA ONLY. Not real institutional records.
// Replace with API calls in Phase 2.

export interface Subject {
  id: string;
  name: string;
  credits: number;
  grade: string;
  attended: number;
  total: number;
  internal: number;
  maxInternal: number;
  color: string;
  faculty: string;
}

export interface Assignment {
  id: string;
  title: string;
  subjectId: string;
  due: string; // ISO date-time
  weight: number; // percent of subject grade
}

export interface Exam {
  id: string;
  subjectId: string;
  date: string;
  time: string;
  hall: string;
}

export interface Slot {
  time: string;
  subjectId: string;
  room: string;
}

export const STUDENT = {
  name: 'Aarav Sharma',
  program: 'B.Tech Computer Science',
  semester: 5,
  section: 'A',
  rollNo: 'CS22-024',
  streakDays: 6,
};

export const SUBJECTS: Subject[] = [
  { id: 'CS501', name: 'Data Structures & Algorithms', credits: 4, grade: 'A+', attended: 34, total: 40, internal: 43, maxInternal: 50, color: palette["primary"], faculty: 'Dr. R. Menon' },
  { id: 'CS502', name: 'Database Systems', credits: 4, grade: 'A', attended: 31, total: 40, internal: 40, maxInternal: 50, color: palette["primary-hover"], faculty: 'Prof. S. Iyer' },
  { id: 'CS503', name: 'Operating Systems', credits: 3, grade: 'B+', attended: 26, total: 36, internal: 33, maxInternal: 50, color: palette["sidebar"], faculty: 'Dr. K. Rao' },
  { id: 'CS504', name: 'Computer Networks', credits: 3, grade: 'B', attended: 22, total: 36, internal: 29, maxInternal: 50, color: palette["accent"], faculty: 'Prof. A. Nair' },
  { id: 'MA501', name: 'Probability & Statistics', credits: 3, grade: 'A', attended: 35, total: 40, internal: 41, maxInternal: 50, color: palette["success"], faculty: 'Dr. P. Gupta' },
  { id: 'CS505', name: 'Web Engineering Lab', credits: 2, grade: 'O', attended: 12, total: 14, internal: 46, maxInternal: 50, color: palette["danger"], faculty: 'Ms. L. Joseph' },
];

export const PAST_SEMESTERS = [
  { sem: 1, credits: 20, sgpa: 7.6 },
  { sem: 2, credits: 22, sgpa: 8.0 },
  { sem: 3, credits: 22, sgpa: 8.2 },
  { sem: 4, credits: 22, sgpa: 8.5 },
];

export const PROGRAM_CREDITS = 160;

export const ASSIGNMENTS: Assignment[] = [
  { id: 'a1', title: 'Red-Black tree implementation', subjectId: 'CS501', due: '2026-12-08T23:59:00', weight: 10 },
  { id: 'a2', title: 'ER diagram and normalization case study', subjectId: 'CS502', due: '2026-12-10T23:59:00', weight: 5 },
  { id: 'a3', title: 'Process scheduling simulator', subjectId: 'CS503', due: '2026-12-04T23:59:00', weight: 10 },
  { id: 'a4', title: 'Subnetting lab report', subjectId: 'CS504', due: '2026-12-12T23:59:00', weight: 5 },
  { id: 'a5', title: 'Hypothesis testing problem set', subjectId: 'MA501', due: '2026-12-15T23:59:00', weight: 5 },
];

export const DEFAULT_SUBMITTED = ['a3'];

export const EXAMS: Exam[] = [
  { id: 'e1', subjectId: 'CS502', date: '2026-12-18', time: '10:00', hall: 'Block C, Hall 204' },
  { id: 'e2', subjectId: 'CS501', date: '2026-12-21', time: '14:00', hall: 'Block A, Hall 101' },
  { id: 'e3', subjectId: 'MA501', date: '2026-12-24', time: '10:00', hall: 'Block B, Hall 310' },
];

export const TIMETABLE: Record<string, Slot[]> = {
  Mon: [
    { time: '09:00 - 10:00', subjectId: 'CS501', room: 'A-101' },
    { time: '10:00 - 11:00', subjectId: 'CS502', room: 'C-204' },
    { time: '11:15 - 12:15', subjectId: 'MA501', room: 'B-310' },
    { time: '14:00 - 16:00', subjectId: 'CS505', room: 'LAB-2' },
  ],
  Tue: [
    { time: '09:00 - 10:00', subjectId: 'CS503', room: 'A-102' },
    { time: '10:00 - 11:00', subjectId: 'CS501', room: 'A-101' },
    { time: '13:15 - 14:15', subjectId: 'CS504', room: 'C-201' },
  ],
  Wed: [
    { time: '09:00 - 10:00', subjectId: 'CS502', room: 'C-204' },
    { time: '11:15 - 12:15', subjectId: 'CS503', room: 'A-102' },
    { time: '14:00 - 15:00', subjectId: 'MA501', room: 'B-310' },
  ],
  Thu: [
    { time: '10:00 - 11:00', subjectId: 'CS504', room: 'C-201' },
    { time: '11:15 - 12:15', subjectId: 'CS501', room: 'A-101' },
    { time: '14:00 - 16:00', subjectId: 'CS505', room: 'LAB-2' },
  ],
  Fri: [
    { time: '09:00 - 10:00', subjectId: 'MA501', room: 'B-310' },
    { time: '10:00 - 11:00', subjectId: 'CS503', room: 'A-102' },
    { time: '13:15 - 14:15', subjectId: 'CS502', room: 'C-204' },
  ],
};

export const ANNOUNCEMENTS = [
  { id: 'n1', title: 'Mid-semester results published', body: 'Internal marks for CS501 and CS502 are now visible in My Academics.' },
  { id: 'n2', title: 'Lab-2 closed on Thursday', body: 'Web Engineering lab moved to LAB-3 for this week only.' },
  { id: 'n3', title: 'Hall tickets open soon', body: 'Hall ticket download opens 7 days before the first examination.' },
];

// Study hours per subject across the last 6 weeks (demo values).
export const STUDY_HEATMAP: Record<string, number[]> = {
  CS501: [5, 7, 6, 9, 8, 4],
  CS502: [4, 3, 5, 4, 6, 7],
  CS503: [2, 3, 2, 1, 3, 2],
  CS504: [1, 2, 1, 2, 1, 1],
  MA501: [3, 4, 5, 4, 3, 5],
  CS505: [6, 5, 7, 6, 8, 6],
};
