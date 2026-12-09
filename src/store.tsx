import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import { api, messageOf, setUnauthorizedHandler } from './lib/api';
import type { Profile } from './types';

interface Toast { id: number; message: string; kind: 'success' | 'error' }

interface StoreValue {
  user: Profile | null;
  authReady: boolean;
  setUser: (u: Profile | null) => void;
  /** Each returns an error message, or null on success. */
  login: (email: string, password: string) => Promise<string | null>;
  register: (name: string, email: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  toasts: Toast[];
  toast: (message: string, kind?: Toast['kind']) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

// Only UI preferences live in localStorage. All academic data is stored by the server.
function loadTheme(): 'dark' | 'light' {
  try { return localStorage.getItem('academia.theme') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(loadTheme);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try { localStorage.setItem('academia.theme', theme); } catch { /* storage unavailable */ }
  }, [theme]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => clearTimeout(t));
  }, []);

  const toast = useCallback((message: string, kind: Toast['kind'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, kind }]);
    timers.current.push(window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 5000 : 2800));
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<Profile | null>('GET', '/api/auth/me')
      .then((u) => { if (!cancelled) setUser(u); })
      .catch(() => { /* server unreachable: show the login screen, which reports the error on submit */ })
      .finally(() => { if (!cancelled) setAuthReady(true); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => { setUser(null); toast('Your session expired. Please sign in again.', 'error'); });
    return () => setUnauthorizedHandler(null);
  }, [toast]);

  const value = useMemo<StoreValue>(() => ({
    user,
    authReady,
    setUser,
    login: async (email, password) => {
      try {
        const u = await api<Profile>('POST', '/api/auth/login', { email, password });
        setUser(u);
        return null;
      } catch (e) { return messageOf(e); }
    },
    register: async (name, email, password) => {
      try {
        const u = await api<Profile>('POST', '/api/auth/register', { name, email, password });
        setUser(u);
        return null;
      } catch (e) { return messageOf(e); }
    },
    logout: async () => {
      try { await api('POST', '/api/auth/logout'); } finally { setUser(null); }
    },
    theme,
    toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
    toasts,
    toast,
  }), [user, authReady, theme, toasts, toast]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
