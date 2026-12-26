import { useEffect, useState, type ReactNode } from 'react';
import { api } from '../lib/api';

export default function CloudSync({ email, children }: { email: string; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const key = 'academia.workspace.v2.' + email.toLowerCase();
    const revKey = key + '.rev', syncedKey = key + '.synced';
    let stopped = false, busy = false, conflict = false, timer = 0;

    const push = async () => {
      const local = localStorage.getItem(key);
      if (busy || conflict || !local || local === localStorage.getItem(syncedKey)) return;
      busy = true;
      try {
        const { rev } = await api<{ rev: number }>('/api/workspace', 'PUT', { rev: Number(localStorage.getItem(revKey) || 0), data: JSON.parse(local) });
        localStorage.setItem(revKey, String(rev));
        localStorage.setItem(syncedKey, local);
        setNotice('');
      } catch (e) {
        const message = (e as Error).message;
        conflict = message.includes('another device');
        setNotice(conflict ? message + ' Reload to get the latest copy.' : 'Offline. Changes are saved here and will sync later.');
      } finally { busy = false; }
    };

    if (localStorage.getItem('academia.token') === 'local') { setReady(true); return; }

    (async () => {
      try {
        const remote = await api<{ rev: number; data: unknown }>('/api/workspace');
        if (remote.data && remote.rev > Number(localStorage.getItem(revKey) || 0)) {
          const local = localStorage.getItem(key);
          if (local && local !== localStorage.getItem(syncedKey)) localStorage.setItem(key + '.backup', local);
          const next = JSON.stringify(remote.data);
          localStorage.setItem(key, next);
          localStorage.setItem(syncedKey, next);
          localStorage.setItem(revKey, String(remote.rev));
        }
      } catch { setNotice('Offline. Showing the copy saved on this device.'); }
      if (stopped) return;
      setReady(true);
      timer = window.setInterval(push, 3000);
    })();
    return () => { stopped = true; clearInterval(timer); void push(); };
  }, [email]);

  if (!ready) return <p className="grid min-h-screen place-items-center text-sm text-slate-500">Loading your workspace…</p>;
  return <>{children}{notice && <p role="status" className="fixed bottom-4 left-4 z-50 rounded-xl bg-amber-400 px-4 py-2 text-sm text-slate-900 shadow-lg">{notice}</p>}</>;
}
