import { useEffect, useState, type FormEvent } from 'react';
import { Card, Empty, PageHeader } from '../components/ui';
import { useStore } from '../store';
import { api } from '../lib/api';
import Classes from '../components/Classes';

interface Notice { id: string; title: string; body: string; author: string; authorId: string; at: string }
export default function Department() {
  const { user } = useStore();
  const staff = user!.role !== 'student';
  const [notices, setNotices] = useState<Notice[]>([]);
  const [draft, setDraft] = useState({ title: '', body: '' });
  const [error, setError] = useState('');
  const run = (p: Promise<unknown>) => p.then(() => setError('')).catch((e: Error) => setError(e.message));

  useEffect(() => {
    run(api<{ notices: Notice[] }>('/api/notices').then((r) => setNotices(r.notices)));
  }, []);

  const publish = (e: FormEvent) => {
    e.preventDefault();
    run(api<{ notices: Notice[] }>('/api/notices', 'POST', draft).then((r) => { setNotices(r.notices); setDraft({ title: '', body: '' }); }));
  };
  return (
    <div className="space-y-5">
      <PageHeader title={user!.role === 'hod' ? 'HOD dashboard' : staff ? 'Faculty dashboard' : 'Department'} subtitle={staff ? 'Classes, attendance and notices.' : 'Your classes and notices.'} />
      {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
      <Classes />
      {staff && <>
        <Card><form onSubmit={publish} className="space-y-3">
          <input className="input" aria-label="Notice title" placeholder="Notice title" required maxLength={120} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <textarea className="input" aria-label="Notice details" placeholder="Details" rows={3} maxLength={1000} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          <button className="btn">Publish notice</button>
        </form></Card>
      </>}
      {!notices.length && <Empty text="No notices yet." />}
      {notices.map((n) => <Card key={n.id} className="border-l-4 !border-l-violet-500">
        <h2 className="font-semibold">{n.title}</h2>
        <p className="whitespace-pre-wrap text-sm">{n.body}</p>
        <p className="mt-2 text-xs text-slate-500">{n.author}, {new Date(n.at).toLocaleDateString('en-IN')}</p>
        {staff && (user!.role === 'hod' || n.authorId === user!.id) && <button className="mt-2 text-xs text-rose-500" onClick={() => run(api<{ notices: Notice[] }>('/api/notices/' + n.id, 'DELETE').then((r) => setNotices(r.notices)))}>Delete notice</button>}
      </Card>)}
    </div>
  );
}
