import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { promisify } from 'node:util';
import path from 'node:path';
import express from 'express';
import { mountClassroom } from './classroom.mjs';

const derive = promisify(scrypt);
const sha = (v) => createHash('sha256').update(v).digest('hex');
const WEEK = 7 * 864e5;

export function mountPlatform(app, dataDir, onSave = () => {}) {
  const file = path.join(dataDir, 'platform.json');
  let db = { users: [], sessions: {}, workspaces: {}, notices: [] };
  try { db = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const save = () => {
    mkdirSync(dataDir, { recursive: true });
    const contents = JSON.stringify(db);
    writeFileSync(file + '.tmp', contents, { mode: 0o600 });
    renameSync(file + '.tmp', file);
    onSave(contents);
  };
  const view = ({ id, name, email, role, share }) => ({ id, name, email, role, share });
  const fail = (res, code, error) => res.status(code).json({ error });
  const open = (user) => {
    const token = randomBytes(32).toString('hex');
    for (const [k, s] of Object.entries(db.sessions)) if (s.expires < Date.now()) delete db.sessions[k];
    db.sessions[sha(token)] = { userId: user.id, expires: Date.now() + WEEK };
    save();
    return { token, user: view(user) };
  };

  const attempts = new Map();
  const limit = (req, res, next) => {
    const now = Date.now();
    const recent = (attempts.get(req.ip) || []).filter((t) => now - t < 6e5);
    if (recent.length >= 30) return fail(res, 429, 'Too many attempts. Try again in a few minutes.');
    attempts.set(req.ip, [...recent, now]);
    next();
  };
  const small = express.json({ limit: '16kb' });

  app.post('/api/auth/register', limit, small, async (req, res) => {
    const { name, password, role = 'student', inviteCode, share } = req.body ?? {};
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!String(name || '').trim() || !/^\S+@\S+\.\S+$/.test(email) || typeof password !== 'string' || password.length < 8 || password.length > 200)
      return fail(res, 400, 'Enter your name, a valid email and a password of 8 or more characters.');
    if (!['student', 'faculty', 'hod'].includes(role)) return fail(res, 400, 'Unknown role.');
    const code = { faculty: process.env.FACULTY_INVITE_CODE, hod: process.env.HOD_INVITE_CODE }[role];
    if (role !== 'student' && (!code || inviteCode !== code)) return fail(res, 403, 'That staff invite code is not valid.');
    const salt = randomBytes(16).toString('hex');
    const hash = (await derive(password, salt, 64)).toString('hex');
    if (db.users.some((u) => u.email === email)) return fail(res, 409, 'An account with this email already exists.');
    const user = { id: randomUUID(), name: String(name).trim().slice(0, 80), email, role, salt, hash, share: role === 'student' && share === true };
    db.users.push(user);
    res.status(201).json(open(user));
  });

  app.post('/api/auth/login', limit, small, async (req, res) => {
    const user = db.users.find((u) => u.email === String(req.body?.email || '').trim().toLowerCase());
    const hash = await derive(String(req.body?.password || '').slice(0, 200), user?.salt || 'none', 64);
    if (!user || !timingSafeEqual(hash, Buffer.from(user.hash, 'hex'))) return fail(res, 401, 'Email or password is incorrect.');
    res.json(open(user));
  });

  const auth = (req, res, next) => {
    const key = sha(String(req.headers.authorization || '').replace(/^Bearer /, ''));
    const session = db.sessions[key];
    const user = session && session.expires > Date.now() && db.users.find((u) => u.id === session.userId);
    if (!user) return fail(res, 401, 'Please sign in again.');
    req.user = user; req.sessionKey = key;
    next();
  };
  const staff = (req, res, next) => (req.user.role === 'student' ? fail(res, 403, 'Staff access only.') : next());
  app.use(['/api/knowledge', '/api/chat', '/api/workspace', '/api/notices', '/api/staff', '/api/me'], auth);

  mountClassroom(app, db, save, auth);

  app.post('/api/me/logout', (req, res) => { delete db.sessions[req.sessionKey]; save(); res.json({ ok: true }); });
  app.patch('/api/me', small, (req, res) => {
    req.user.share = req.user.role === 'student' && req.body?.share === true;
    save();
    res.json({ user: view(req.user) });
  });
  app.get('/api/me', (req, res) => res.json({ user: view(req.user) }));

  app.get('/api/workspace', (req, res) => res.json(db.workspaces[req.user.id] || { rev: 0, data: null }));
  app.put('/api/workspace', express.json({ limit: '2mb' }), (req, res) => {
    const current = db.workspaces[req.user.id] || { rev: 0 };
    const { rev, data } = req.body ?? {};
    if (!data?.student?.subjects || !Array.isArray(data.student.subjects)) return fail(res, 400, 'Invalid workspace.');
    if (rev !== current.rev) return fail(res, 409, 'This workspace changed on another device.');
    db.workspaces[req.user.id] = { rev: rev + 1, data };
    save();
    res.json({ rev: rev + 1 });
  });

  // Optional: set SMTP_URL and MAIL_FROM to email notices to students.
  const email = async (subject, text, author) => {
    const to = db.users.filter((u) => u.role === 'student').map((u) => u.email);
    if (!process.env.SMTP_URL || !to.length) return;
    try {
      const { default: mailer } = await import('nodemailer');
      await mailer.createTransport(process.env.SMTP_URL).sendMail({ from: process.env.MAIL_FROM, bcc: to, subject, text: `${text}\n\n${author}` });
    } catch (error) { console.error('Notice email failed:', error.message); }
  };

  app.get('/api/notices', (_req, res) => res.json({ notices: db.notices }));
  app.post('/api/notices', staff, small, (req, res) => {
    const title = String(req.body?.title || '').trim().slice(0, 120);
    const body = String(req.body?.body || '').trim().slice(0, 1000);
    if (!title) return fail(res, 400, 'Add a title.');
    db.notices.unshift({ id: randomUUID(), title, body, author: req.user.name, authorId: req.user.id, at: new Date().toISOString() });
    db.notices = db.notices.slice(0, 100);
    save();
    void email(title, body, req.user.name);
    res.status(201).json({ notices: db.notices });
  });
  app.delete('/api/notices/:id', staff, (req, res) => {
    const notice = db.notices.find((n) => n.id === req.params.id);
    if (!notice) return fail(res, 404, 'Notice not found.');
    if (req.user.role !== 'hod' && notice.authorId !== req.user.id) return fail(res, 403, 'Only the author or HOD can remove this.');
    db.notices = db.notices.filter((n) => n !== notice);
    save();
    res.json({ notices: db.notices });
  });

  // Only students who opted in; only attendance totals leave the server.
  app.get('/api/staff/students', staff, (_req, res) => {
    const students = db.users.filter((u) => u.role === 'student' && u.share).map((u) => {
      const subjects = (db.workspaces[u.id]?.data?.student.subjects || []).map((s) => ({
        name: String(s.name), attended: Number(s.attended) || 0, total: Number(s.total) || 0,
      }));
      return { id: u.id, name: u.name, email: u.email, subjects };
    });
    res.json({ students });
  });
}
