import { useState, type FormEvent } from 'react';
import { useStore, type User } from '../store';
import { api } from '../lib/api';

const ROLES = [['student', 'Student'], ['faculty', 'Faculty'], ['hod', 'HOD']] as const;

export default function Login() {
  const { login } = useStore();
  const [isNew, setNew] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student', inviteCode: '', share: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const r = await api<{ user: User; token: string }>(`/api/auth/${isNew ? 'register' : 'login'}`, 'POST', form);
      login(r.user, r.token);
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };
  const offline = () => {
    const email = form.email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter your email first, then continue offline.');
    login({ id: 'local-' + email, email, name: form.name || email.split('@')[0], role: 'student', share: false }, 'local');
  };
  const field = (k: 'name' | 'email' | 'password' | 'inviteCode', label: string, type = 'text') => (
    <label className="block text-sm font-medium">{label}
      <input className="input mt-1" type={type} required value={form[k]} onChange={(e) => set(k, e.target.value)} />
    </label>
  );
  return (
    <div className="login-layout grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <aside className="login-intro hidden flex-col justify-between bg-[#111736] p-12 text-white lg:flex">
        <p className="font-semibold">Academia OS</p>
        <div>
          <h2 className="max-w-lg text-4xl font-semibold leading-tight">Run your semester from one clear dashboard.</h2>
          <p className="mt-3 max-w-md text-blue-200">Attendance, assignments, exams and study notes, synced across your devices.</p>
          <div className="mt-10 max-w-md rounded-xl border border-white/10 bg-white/5 p-5" aria-hidden="true">
            <p className="mb-4 text-xs text-blue-200">Example: attendance by subject</p>
            {[['Data Structures', 88], ['Mathematics', 79], ['Digital Design', 68]].map(([name, v]) => (
              <div key={name} className="mb-3">
                <div className="mb-1 flex justify-between text-sm"><span>{name}</span><span className="tabular-nums">{v}%</span></div>
                <div className="h-1.5 rounded-full bg-white/10"><div className={`grow-x h-full rounded-full ${Number(v) < 75 ? 'bg-amber-400' : 'bg-blue-400'}`} style={{ width: `${v}%` }} /></div>
              </div>))}
          </div>
        </div>
        <p className="text-xs text-blue-300">Built for students, faculty and HODs.</p>
      </aside>
      <main className="login-form-pane grid place-items-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight">{isNew ? 'Create your account' : 'Sign in to Academia OS'}</h1>
          {isNew && <>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200 p-1 dark:bg-white/10" role="group" aria-label="Role">
              {ROLES.map(([v, l]) => <button type="button" key={v} aria-pressed={form.role === v} onClick={() => set('role', v)} className={`rounded-lg py-2 text-sm ${form.role === v ? 'bg-violet-600 text-white' : ''}`}>{l}</button>)}
            </div>
            {field('name', 'Full name')}
          </>}
          {field('email', 'Email', 'email')}
          {field('password', 'Password', 'password')}
          {isNew && (form.role === 'student'
            ? <p className="text-sm">Join your classes from the Department page after signing in.</p>
            : field('inviteCode', 'Staff invite code', 'password'))}
          {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
          <button className="btn w-full" disabled={busy}>{busy ? 'Please wait…' : isNew ? 'Create account' : 'Sign in'}</button>
          <button type="button" className="w-full text-sm text-violet-500" onClick={() => { setNew(!isNew); setError(''); }}>{isNew ? 'I already have an account' : 'Create a new account'}</button>
          <button type="button" className="btn-ghost w-full" onClick={offline}>Continue offline on this device</button>
        </form>
      </main>
    </div>
  );
}
