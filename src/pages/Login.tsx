import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../store';

export default function Login() {
  const { login, register } = useStore();
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (mode === 'register' && !name.trim()) next.name = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter a valid email address';
    if (password.length < 8) next.password = 'Password must be at least 8 characters';
    setErrors(next);
    setServerError(null);
    if (Object.keys(next).length) return;
    setBusy(true);
    const err = mode === 'signin' ? await login(email.trim(), password) : await register(name.trim(), email.trim(), password);
    setBusy(false);
    if (err) setServerError(err);
  };

  const switchMode = () => { setMode(mode === 'signin' ? 'register' : 'signin'); setErrors({}); setServerError(null); };

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <motion.form
        onSubmit={submit}
        noValidate
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass w-full max-w-md space-y-5 p-8"
      >
        <div className="text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-violet-600 text-lg font-bold text-white">A</div>
          <h1 className="text-2xl font-semibold tracking-tight">ACADEMIA OS</h1>
          <p className="mt-1 text-sm text-slate-500">{mode === 'signin' ? 'Sign in to your academic workspace' : 'Create your academic workspace'}</p>
        </div>

        {mode === 'register' && (
          <div>
            <label htmlFor="name" className="mb-1 block text-xs font-medium text-slate-500">Full name</label>
            <input id="name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            {errors.name && <p className="mt-1 text-xs text-rose-500">{errors.name}</p>}
          </div>
        )}
        <div>
          <label htmlFor="email" className="mb-1 block text-xs font-medium text-slate-500">Email</label>
          <input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@college.edu" />
          {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email}</p>}
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-xs font-medium text-slate-500">Password</label>
          <input id="password" type="password" className="input" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />
          {errors.password && <p className="mt-1 text-xs text-rose-500">{errors.password}</p>}
        </div>

        {serverError && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-500">{serverError}</p>}

        <button type="submit" disabled={busy} className="btn w-full">
          {busy ? 'Please wait...' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
        <p className="text-center text-sm text-slate-500">
          {mode === 'signin' ? 'New here?' : 'Already have an account?'}{' '}
          <button type="button" onClick={switchMode} className="text-violet-500 hover:underline">
            {mode === 'signin' ? 'Create an account' : 'Sign in'}
          </button>
        </p>
      </motion.form>
    </div>
  );
}
