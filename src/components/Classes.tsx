import { useState, type FormEvent } from 'react';
import { Card, Empty, SectionTitle } from './ui';
import { useStore } from '../store';
import { localDate } from '../workspace';
import { useClasses, type ClassInfo } from '../lib/classroom';

type Send = ReturnType<typeof useClasses>['send'];
const fields = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };
const count = (c: ClassInfo, id: string) => {
  const held = c.sessions.filter((s) => !s.open && s.roster!.includes(id));
  const got = held.filter((s) => s.present.includes(id)).length;
  return { got, held: held.length, pct: held.length ? (got / held.length) * 100 : null };
};
function download(c: ClassInfo) {
  const cell = (v: unknown) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const rows = [['Name', 'Email', 'Attended', 'Held', 'Percent'], ...c.students!.map((s) => { const n = count(c, s.id); return [s.name, s.email, n.got, n.held, n.pct?.toFixed(1) ?? '']; })];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
  a.download = `${c.code}-attendance.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function Managed({ c, send }: { c: ClassInfo; send: Send }) {
  const [picked, setPicked] = useState('');
  const session = c.sessions.find((s) => s.id === picked) || c.sessions[c.sessions.length - 1];
  const base = `/${c.id}/sessions`;
  return <Card>
    <SectionTitle>{c.name} · {c.code} {c.section}</SectionTitle>
    <p className="text-sm">Join code <b className="font-mono">{c.join}</b> · {c.students!.length} students · {c.teacher}</p>
    <form className="mt-3 flex flex-wrap gap-2" onSubmit={async (e) => { if (await send(base, 'POST', fields(e))) setPicked(''); }}>
      <input className="input max-w-xs" type="date" name="date" defaultValue={localDate()} required aria-label="Class date" />
      <button className="btn">Start attendance</button>
      <button type="button" className="btn-ghost" onClick={() => download(c)}>Export CSV</button>
    </form>
    {session && <div className="mt-3 space-y-2">
      <select className="input" aria-label="Session" value={session.id} onChange={(e) => setPicked(e.target.value)}>
        {c.sessions.map((s, i) => <option key={s.id} value={s.id}>Class {i + 1} · {s.date} · {s.present.length}/{s.roster!.length}</option>)}
      </select>
      {session.open && <p className="text-3xl font-semibold tracking-widest">{session.pin}</p>}
      {session.open && <button className="btn-ghost" onClick={() => send(`${base}/${session.id}`, 'PATCH', { close: true })}>Close check-in</button>}
      <button className="text-sm text-rose-500" onClick={() => window.confirm('Delete this class session?') && send(`${base}/${session.id}`, 'DELETE')}>Delete session</button>
    </div>}
    <ul className="mt-3">{c.students!.map((s) => {
      const n = count(c, s.id);
      return <li key={s.id} className="flex items-center justify-between gap-2 py-1 text-sm">
        <label className="flex gap-2">{session?.roster!.includes(s.id) && <input type="checkbox" checked={session.present.includes(s.id)}
          onChange={(e) => send(`${base}/${session.id}`, 'PATCH', { student: s.id, present: e.target.checked })} />}{s.name}</label>
        <span className={n.pct !== null && n.pct < 75 ? 'text-rose-500' : ''}>{n.got}/{n.held}{n.pct !== null && ` · ${n.pct.toFixed(0)}%`}</span>
      </li>;
    })}</ul>
    <form className="mt-3 flex flex-wrap gap-2" onSubmit={async (e) => { const form = e.currentTarget; if (await send(`/${c.id}/work`, 'POST', fields(e))) form.reset(); }}>
      <input className="input max-w-xs" name="title" placeholder="Assignment title" required aria-label="Assignment title" />
      <input className="input max-w-xs" name="due" type="datetime-local" required aria-label="Due date" />
      <button className="btn-ghost">Post to class ({c.work.length} posted)</button>
    </form>
  </Card>;
}

export default function Classes() {
  const staff = useStore().user!.role !== 'student';
  const { classes, error, send } = useClasses();
  return <>
    <Card>
      <form className="flex flex-wrap gap-2" onSubmit={async (e) => { const form = e.currentTarget; if (await send(staff ? '' : '/join', 'POST', fields(e))) form.reset(); }}>
        {staff ? <>
          <input className="input max-w-xs" name="name" placeholder="Subject name" required aria-label="Subject name" />
          <input className="input max-w-[9rem]" name="code" placeholder="Code" required aria-label="Subject code" />
          <input className="input max-w-[9rem]" name="section" placeholder="Section" aria-label="Section" />
        </> : <input className="input max-w-xs" name="join" placeholder="Class join code" required aria-label="Class join code" />}
        <button className="btn">{staff ? 'Create class' : 'Join class'}</button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-rose-500">{error}</p>}
    </Card>
    {classes && !classes.length && <Empty text="No classes yet." />}
    {classes?.map((c) => staff ? <Managed key={c.id} c={c} send={send} /> : <Card key={c.id}>
      <SectionTitle>{c.name} · {c.code} {c.section}</SectionTitle>
      <p className="text-sm">{c.teacher} · attended {c.sessions.filter((s) => s.present).length} of {c.sessions.length} · {c.work.length} assignments</p>
    </Card>)}
  </>;
}
