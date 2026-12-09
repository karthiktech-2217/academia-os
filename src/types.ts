export interface Profile {
  id: number;
  email: string;
  name: string;
  program: string;
  semester: number;
  section: string;
  rollNo: string;
  programCredits: number;
  attendanceThreshold: number;
  condonationThreshold: number | null;
  hasDemo: boolean;
}

export interface Subject {
  id: number;
  code: string;
  name: string;
  credits: number;
  grade: string;
  internal: number;
  maxInternal: number;
  color: string;
  faculty: string;
  attendanceThreshold: number | null;
  baseAttended: number;
  baseTotal: number;
}

export interface AttendanceRecord { id: number; subjectId: number; date: string; status: 'present' | 'absent' }
export interface Semester { id: number; sem: number; credits: number; sgpa: number }
export interface Assignment { id: number; subjectId: number; title: string; due: string; weight: number; submitted: boolean }
export interface Exam { id: number; subjectId: number; date: string; time: string; hall: string }
export interface Slot { id: number; subjectId: number; day: string; startTime: string; endTime: string; room: string }
export interface Task { id: number; title: string; done: boolean }

export interface Bootstrap {
  user: Profile;
  subjects: Subject[];
  records: AttendanceRecord[];
  semesters: Semester[];
  assignments: Assignment[];
  exams: Exam[];
  slots: Slot[];
  tasks: Task[];
}
