import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import { ASSIGNMENTS as BASE_ASSIGNMENTS, DEFAULT_SUBMITTED, type Assignment } from './data/demo';

export interface User { id: string; name: string; email: string; role: 'student' | 'faculty' | 'hod'; share: boolean }
export interface Task { id: string; title: string; done: boolean }
interface Toast { id: number; message: string }

interface StoreValue {
  user: User | null;
  login: (user: User, token: string) => void;
  setUser: (user: User) => void;
  logout: () => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  assignments: Assignment[];
  submitted: string[];
  toggleSubmitted: (id: string) => void;
  addAssignment: (a: Omit<Assignment, 'id'>) => void;
  removeAssignment: (id: string) => void;
  tasks: Task[];
  addTask: (title: string) => void;
  toggleTask: (id: string) => void;
  removeTask: (id: string) => void;
  toasts: Toast[];
  toast: (message: string) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);
  return [value, setValue] as const;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = usePersisted<User | null>('academia.user', null);
  const [theme, setTheme] = usePersisted<'dark' | 'light'>('academia.theme.v2', 'light');
  const [submitted, setSubmitted] = usePersisted<string[]>('academia.submitted', DEFAULT_SUBMITTED);
  const [custom, setCustom] = usePersisted<Assignment[]>('academia.assignments', []);
  const [tasks, setTasks] = usePersisted<Task[]>('academia.tasks', [
    { id: 't1', title: 'Revise B-trees before Thursday', done: false },
    { id: 't2', title: 'Submit lab journal', done: true },
  ]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => clearTimeout(t));
  }, []);

  const toast = useCallback((message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message }]);
    const timer = window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
    timers.current.push(timer);
  }, []);

  const value = useMemo<StoreValue>(() => ({
    user,
    login: (next, token) => {
      localStorage.setItem('academia.token', token);
      setUser(next);
      toast(`Welcome, ${next.name}`);
    },
    logout: () => {
      void fetch('/api/me/logout', { method: 'POST' }).finally(() => { localStorage.removeItem('academia.token'); setUser(null); });
    },
    setUser,
    theme,
    toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
    assignments: [...BASE_ASSIGNMENTS, ...custom],
    submitted,
    toggleSubmitted: (id) => {
      const isDone = submitted.includes(id);
      setSubmitted(isDone ? submitted.filter((x) => x !== id) : [...submitted, id]);
      toast(isDone ? 'Marked as not submitted' : 'Assignment marked as submitted');
    },
    addAssignment: (a) => {
      setCustom([...custom, { ...a, id: `c${Date.now()}` }]);
      toast('Assignment added');
    },
    removeAssignment: (id) => {
      setCustom(custom.filter((a) => a.id !== id));
      toast('Assignment removed');
    },
    tasks,
    addTask: (title) => {
      setTasks([{ id: `t${Date.now()}`, title, done: false }, ...tasks]);
      toast('Task added');
    },
    toggleTask: (id) => setTasks(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t))),
    removeTask: (id) => setTasks(tasks.filter((t) => t.id !== id)),
    toasts,
    toast,
  }), [user, theme, submitted, custom, tasks, toasts, toast, setUser, setTheme, setSubmitted, setCustom, setTasks]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
