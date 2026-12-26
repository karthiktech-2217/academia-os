import { useEffect, useState } from 'react';
import { api } from './api';

export interface ClassInfo {
  id: string; name: string; code: string; section: string; teacher: string; join?: string;
  work: { id: string; title: string; due: string }[];
  sessions: { id: string; date: string; present: any; pin?: string; open?: boolean; roster?: string[] }[];
  students?: { id: string; name: string; email: string }[];
}
const EVENT = 'academia.classes';

// One shared list: any change is broadcast, and it refreshes every 10 seconds.
export function useClasses() {
  const [classes, setClasses] = useState<ClassInfo[] | null>(null);
  const [error, setError] = useState('');
  const send = async (path = '', method = 'GET', body?: unknown) => {
    try {
      const r = await api<{ classes: ClassInfo[] }>('/api/classes' + path, method, body);
      setError('');
      if (method === 'GET') setClasses(r.classes);
      else window.dispatchEvent(new CustomEvent(EVENT, { detail: r.classes }));
      return true;
    } catch (e) { setError((e as Error).message); return false; }
  };
  useEffect(() => {
    const on = (e: Event) => setClasses((e as CustomEvent).detail);
    window.addEventListener(EVENT, on);
    void send();
    const timer = setInterval(() => void send(), 10000);
    return () => { window.removeEventListener(EVENT, on); clearInterval(timer); };
  }, []);
  return { classes, error, send };
}
