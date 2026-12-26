import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../store';

export default function Login() {
  const { login } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: { email?: string; password?: string } = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) next.email = 'Enter a valid email address';
    if (password.length < 6) next.password = 'Password must be at least 6 characters';
    setErrors(next);
    if (Object.keys(next).length === 0) login(email);
  };

  return (
    <div className="login-screen relative grid min-h-screen place-items-center overflow-hidden p-4">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-violet-600/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-blue-600/30 blur-3xl" />
      <motion.form
        onSubmit={submit}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass relative w-full max-w-md space-y-5 p-8"
      >
        <div className="text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 text-lg font-bold text-white shadow-lg shadow-violet-600/30">A</div>
          <h1 className="text-2xl font-semibold tracking-tight">ACADEMIA OS</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in to your academic workspace</p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Email</label>
          <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@college.edu" />
          {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email}</p>}
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Password</label>
          <input type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
          {errors.password && <p className="mt-1 text-xs text-rose-500">{errors.password}</p>}
        </div>

        <button type="submit" className="btn w-full">Sign in</button>

        <p className="rounded-xl bg-amber-400/10 p-3 text-center text-xs text-amber-600 dark:text-amber-300">
          Local prototype sign-in. Use any email and a 6+ character password to open a browser-local workspace.
        </p>
      </motion.form>
    </div>
  );
}
