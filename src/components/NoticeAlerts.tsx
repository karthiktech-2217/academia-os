import { useEffect, useState } from 'react';
import { api } from '../lib/api';

// Desktop alerts for new department notices while the app is open.
export default function NoticeAlerts() {
  const supported = 'Notification' in window;
  const [permission, setPermission] = useState(supported ? Notification.permission : 'denied');
  useEffect(() => {
    if (permission !== 'granted' || localStorage.getItem('academia.token') === 'local') return;
    const check = async () => {
      try {
        const { notices } = await api<{ notices: { id: string; title: string; body: string }[] }>('/api/notices');
        const latest = notices[0];
        if (!latest || localStorage.getItem('academia.lastNotice') === latest.id) return;
        localStorage.setItem('academia.lastNotice', latest.id);
        new Notification(latest.title, { body: latest.body });
      } catch { /* Try again on the next check. */ }
    };
    void check();
    const timer = window.setInterval(check, 30000);
    return () => clearInterval(timer);
  }, [permission]);
  if (!supported || permission !== 'default') return null;
  return <button className="btn fixed bottom-4 right-4 z-40" onClick={() => void Notification.requestPermission().then(setPermission)}>Turn on notice alerts</button>;
}
