import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ASSIGNMENTS, EXAMS, PAST_SEMESTERS, STUDENT, SUBJECTS, TIMETABLE, type Assignment, type Exam, type Subject } from './data/demo';
import { GRADE_POINTS } from './lib/calc';
import type { Transcript } from './lib/transcript';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export type Day = typeof DAYS[number];
export const WIDGETS = ['performance', 'deadlines', 'classes', 'attendance', 'exams', 'study', 'goals', 'materials'] as const;
export type Widget = typeof WIDGETS[number];
export const QUICK_ACTIONS = ['/assignments', '/attendance', '/planner', '/copilot', '/academics', '/timetable'] as const;
export type StudentSubject = Subject & { attendanceTarget?: number };
export type WorkAssignment = Assignment & { done: boolean; priority: 'low' | 'normal' | 'high'; subtasks: { id: string; title: string; done: boolean }[]; reminderDays: number };
export type WorkExam = Exam & { title: string; preparation: number; marks?: number; maxMarks?: number; type: string };
export interface ClassSlot { id: string; day: Day; start: string; end: string; subjectId: string; room: string; kind: 'class' | 'study' | 'break'; everyWeeks: number; startDate: string }
export interface StudySession { id: string; subjectId: string; date: string; minutes: number; done: boolean }
export interface Goal { id: string; title: string; targetMinutes: number }
export interface AttendanceRecord { id: string; subjectId: string; date: string; present: boolean }
export interface WorkspaceTask { id: string; title: string; done: boolean }
export interface Activity { id: string; kind: 'placement' | 'campus'; title: string; date: string; notes: string; status: 'planned' | 'in progress' | 'complete' }
export interface Preferences {
  name: string; institution: string; program: string; semester: string; academicYear: string;
  termStart: string; termEnd: string; programCredits: number; gradePoints: Record<string, number>;
  gradeBoundaries: Record<string, number>;
  attendanceTarget: number; internalWeight: number; assessmentTypes: string[];
  widgets: Widget[]; hiddenWidgets: Widget[]; defaultPage: string;
  quickActions: string[];
  accent: 'violet' | 'blue' | 'teal'; density: 'comfortable' | 'compact';
  reminders: boolean; attendanceAlerts: boolean; reminderDays: number;
  dailyMinutes: number; sessionMinutes: number; breakMinutes: number; studyDays: Day[]; availableHours: number;
  explanation: 'beginner' | 'concise' | 'detailed' | 'exam-focused';
}
export interface Workspace {
  preferences: Preferences; subjects: StudentSubject[]; assignments: WorkAssignment[]; exams: WorkExam[];
  classes: ClassSlot[]; semesters: { sem: number; credits: number; sgpa: number }[];
  sessions: StudySession[]; goals: Goal[];
  attendanceRecords: AttendanceRecord[];
  tasks: WorkspaceTask[];
  activities: Activity[];
  transcript?: Transcript;
}
interface Saved { version: 2; mode: 'student' | 'sample'; student: Workspace; sample: Workspace }
interface WorkspaceContextValue {
  data: Workspace; update: (fn: (previous: Workspace) => Workspace) => void;
  mode: Saved['mode']; setMode: (mode: Saved['mode']) => void; storageError: boolean;
}
const Context = createContext<WorkspaceContextValue | null>(null);
export const uid = () => globalThis.crypto.randomUUID();
export const localDate = (date = new Date()) => {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
};
function blank(): Workspace {
  return {
    preferences: {
      name: '', institution: '', program: '', semester: '', academicYear: '', termStart: '', termEnd: '',
      programCredits: 0, gradePoints: { ...GRADE_POINTS }, gradeBoundaries: { O: 90, 'A+': 85, A: 80, 'B+': 70, B: 60, C: 50, P: 40, F: 0 }, attendanceTarget: 75, internalWeight: 50,
      assessmentTypes: ['Internal', 'External'], widgets: [...WIDGETS], hiddenWidgets: [], defaultPage: '/',
      quickActions: ['/assignments', '/planner', '/copilot'], accent: 'violet', density: 'comfortable', reminders: true, attendanceAlerts: true, reminderDays: 3,
      dailyMinutes: 60, sessionMinutes: 25, breakMinutes: 5, studyDays: [...DAYS.slice(0, 5)], availableHours: 2,
      explanation: 'beginner',
    },
    subjects: [], assignments: [], exams: [], classes: [], semesters: [], sessions: [], goals: [], attendanceRecords: [], tasks: [], activities: [],
  };
}
function sample(): Workspace {
  const data = blank();
  data.preferences = { ...data.preferences, name: STUDENT.name, program: STUDENT.program, semester: String(STUDENT.semester), programCredits: 160 };
  data.subjects = SUBJECTS.map(s => ({ ...s }));
  data.assignments = ASSIGNMENTS.map(a => ({ ...a, done: a.id === 'a3', priority: 'normal', subtasks: [], reminderDays: 3 }));
  data.exams = EXAMS.map(e => ({ ...e, title: 'Examination', preparation: 0, type: 'External' }));
  data.semesters = PAST_SEMESTERS.map(s => ({ ...s }));
  data.classes = DAYS.flatMap(day => (TIMETABLE[day] || []).map((slot, i) => {
    const [start, end] = slot.time.split(' - ');
    return { id: day + i, day, start, end, subjectId: slot.subjectId, room: slot.room, kind: 'class' as const, everyWeeks: 1, startDate: '' };
  }));
  return data;
}
function initial(): Saved {
  const student = blank();
  try {
    const legacy = JSON.parse(localStorage.getItem('academia.assignments') || '[]') as Assignment[];
    const done = JSON.parse(localStorage.getItem('academia.submitted') || '[]') as string[];
    if (Array.isArray(legacy)) student.assignments = legacy.map(a => ({ ...a, done: done.includes(a.id), priority: 'normal', subtasks: [], reminderDays: 3 }));
    const tasks = JSON.parse(localStorage.getItem('academia.tasks') || '[]') as WorkspaceTask[];
    if (Array.isArray(tasks)) student.tasks = tasks.filter(t => t.id !== 't1' && t.id !== 't2');
  } catch { /* Keep the existing legacy keys untouched. */ }
  return { version: 2, mode: 'student', student, sample: sample() };
}
export function WorkspaceProvider({ email, children }: { email: string; children: ReactNode }) {
  const key = 'academia.workspace.v2.' + email.toLowerCase();
  const storageBlocked = useRef(false);
  const [saved, setSaved] = useState<Saved>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as Saved;
        if (parsed.version === 2 && parsed.student?.preferences?.gradeBoundaries && parsed.sample?.preferences?.gradeBoundaries &&
          Array.isArray(parsed.student.subjects) && Array.isArray(parsed.sample.subjects) && ['student', 'sample'].includes(parsed.mode)) return parsed;
        storageBlocked.current = true;
      }
    } catch { storageBlocked.current = true; }
    return initial();
  });
  const [storageError, setStorageError] = useState(storageBlocked.current);
  useEffect(() => {
    if (storageBlocked.current) return;
    try { localStorage.setItem(key, JSON.stringify(saved)); setStorageError(false); }
    catch { setStorageError(true); }
  }, [key, saved]);
  useEffect(() => {
    document.documentElement.dataset.accent = saved[saved.mode].preferences.accent;
    document.documentElement.dataset.density = saved[saved.mode].preferences.density;
    return () => {
      delete document.documentElement.dataset.accent;
      delete document.documentElement.dataset.density;
    };
  }, [saved.mode, saved.student.preferences.accent, saved.student.preferences.density, saved.sample.preferences.accent, saved.sample.preferences.density, saved]);
  const update = (fn: (previous: Workspace) => Workspace) => setSaved(previous => ({
    ...previous, [previous.mode]: fn(previous[previous.mode]),
  }));
  return <Context.Provider value={{ data: saved[saved.mode], update, mode: saved.mode, setMode: mode => setSaved(p => ({ ...p, mode })), storageError }}>
    {children}
  </Context.Provider>;
}
export function useWorkspace() {
  const context = useContext(Context);
  if (!context) throw new Error('WorkspaceProvider is required');
  return context;
}
