import {
  createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode,
} from 'react';
import { api, messageOf } from './lib/api';
import { useStore } from './store';
import type {
  Assignment, AttendanceRecord, Bootstrap, Exam, Profile, Semester, Slot, Subject, Task,
} from './types';

type SubjectInput = Omit<Subject, 'id'>;
type AssignmentInput = Pick<Assignment, 'subjectId' | 'title' | 'due' | 'weight'>;
type ExamInput = Omit<Exam, 'id'>;
type SlotInput = Omit<Slot, 'id'>;
type SemesterInput = Omit<Semester, 'id'>;
type ProfileInput = Partial<Omit<Profile, 'id' | 'email' | 'hasDemo'>>;

interface Actions {
  /** Every action resolves to true on success, false on failure (an error toast is shown). */
  saveProfile: (p: ProfileInput) => Promise<boolean>;
  addSubject: (s: SubjectInput) => Promise<boolean>;
  updateSubject: (id: number, s: Partial<SubjectInput>) => Promise<boolean>;
  removeSubject: (id: number) => Promise<boolean>;
  markAttendance: (subjectId: number, date: string, status: 'present' | 'absent') => Promise<boolean>;
  removeRecord: (id: number) => Promise<boolean>;
  addAssignment: (a: AssignmentInput) => Promise<boolean>;
  setSubmitted: (id: number, submitted: boolean) => Promise<boolean>;
  removeAssignment: (id: number) => Promise<boolean>;
  addExam: (e: ExamInput) => Promise<boolean>;
  removeExam: (id: number) => Promise<boolean>;
  addSlot: (s: SlotInput) => Promise<boolean>;
  removeSlot: (id: number) => Promise<boolean>;
  addSemester: (s: SemesterInput) => Promise<boolean>;
  removeSemester: (id: number) => Promise<boolean>;
  addTask: (title: string) => Promise<boolean>;
  toggleTask: (t: Task) => Promise<boolean>;
  removeTask: (id: number) => Promise<boolean>;
  loadSampleData: () => Promise<boolean>;
  clearAllData: () => Promise<boolean>;
}

interface DataValue {
  loading: boolean;
  error: string | null;
  subjects: Subject[];
  records: AttendanceRecord[];
  semesters: Semester[];
  assignments: Assignment[];
  exams: Exam[];
  slots: Slot[];
  tasks: Task[];
  subjectById: (id: number) => Subject | undefined;
  reload: () => Promise<void>;
  actions: Actions;
}

const EMPTY: Omit<Bootstrap, 'user'> = { subjects: [], records: [], semesters: [], assignments: [], exams: [], slots: [], tasks: [] };
const DataContext = createContext<DataValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { setUser, toast } = useStore();
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const { user, ...rest } = await api<Bootstrap>('GET', '/api/bootstrap');
      setData(rest);
      setUser(user);
      setError(null);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setLoading(false);
    }
  }, [setUser]);

  useEffect(() => { void reload(); }, [reload]);

  const run = useCallback(async (fn: () => Promise<unknown>, success?: string) => {
    try {
      await fn();
      await reload();
      if (success) toast(success);
      return true;
    } catch (e) {
      toast(messageOf(e), 'error');
      return false;
    }
  }, [reload, toast]);

  const actions = useMemo<Actions>(() => ({
    saveProfile: (p) => run(() => api('PATCH', '/api/profile', p), 'Saved'),
    addSubject: (s) => run(() => api('POST', '/api/subjects', s), 'Subject added'),
    updateSubject: (id, s) => run(() => api('PUT', `/api/subjects/${id}`, s), 'Subject updated'),
    removeSubject: (id) => run(() => api('DELETE', `/api/subjects/${id}`), 'Subject and its records deleted'),
    markAttendance: (subjectId, date, status) => run(() => api('POST', '/api/attendance', { subjectId, date, status }), status === 'present' ? 'Marked present' : 'Marked absent'),
    removeRecord: (id) => run(() => api('DELETE', `/api/attendance/${id}`), 'Record removed'),
    addAssignment: (a) => run(() => api('POST', '/api/assignments', a), 'Assignment added'),
    setSubmitted: (id, submitted) => run(() => api('PUT', `/api/assignments/${id}`, { submitted }), submitted ? 'Marked as submitted' : 'Marked as not submitted'),
    removeAssignment: (id) => run(() => api('DELETE', `/api/assignments/${id}`), 'Assignment removed'),
    addExam: (e) => run(() => api('POST', '/api/exams', e), 'Examination added'),
    removeExam: (id) => run(() => api('DELETE', `/api/exams/${id}`), 'Examination removed'),
    addSlot: (s) => run(() => api('POST', '/api/timetable', s), 'Class added'),
    removeSlot: (id) => run(() => api('DELETE', `/api/timetable/${id}`), 'Class removed'),
    addSemester: (s) => run(() => api('POST', '/api/semesters', s), 'Semester added'),
    removeSemester: (id) => run(() => api('DELETE', `/api/semesters/${id}`), 'Semester removed'),
    addTask: (title) => run(() => api('POST', '/api/tasks', { title }), 'Task added'),
    toggleTask: (t) => run(() => api('PUT', `/api/tasks/${t.id}`, { done: !t.done })),
    removeTask: (id) => run(() => api('DELETE', `/api/tasks/${id}`)),
    loadSampleData: () => run(() => api('POST', '/api/demo/load'), 'Sample data loaded'),
    clearAllData: () => run(() => api('DELETE', '/api/data'), 'All academic data cleared'),
  }), [run]);

  const value = useMemo<DataValue>(() => ({
    loading,
    error,
    ...data,
    subjectById: (id) => data.subjects.find((s) => s.id === id),
    reload,
    actions,
  }), [loading, error, data, reload, actions]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
