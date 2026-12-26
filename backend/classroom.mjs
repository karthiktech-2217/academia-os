import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import express from 'express';

const text = (v, n = 80) => String(v ?? '').trim().slice(0, n);
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v);

export function mountClassroom(app, db, save, auth) {
  db.classes ||= [];
  const r = express.Router();
  const json = express.json({ limit: '64kb' });
  const fail = (res, code, error) => res.status(code).json({ error });
  const manages = (u, c) => u.role === 'hod' || (u.role === 'faculty' && c.teacherId === u.id);
  const isOpen = (s) => s.expires > Date.now();

  const view = (user, c) => {
    const base = { id: c.id, name: c.name, code: c.code, section: c.section, teacher: c.teacher, work: c.work };
    if (manages(user, c)) return { ...base, join: c.join, sessions: c.sessions.map((s) => ({ ...s, open: isOpen(s) })),
      students: c.students.map((id) => db.users.find((u) => u.id === id)).filter(Boolean).map(({ id, name, email }) => ({ id, name, email })) };
    // A student sees only their own marks and never the check-in code.
    // An open session is not counted as absent until it closes.
    const sessions = c.sessions.filter((s) => s.roster.includes(user.id) && (!isOpen(s) || s.present.includes(user.id)))
      .map((s) => ({ id: s.id, date: s.date, present: s.present.includes(user.id) }));
    return { ...base, sessions };
  };
  const list = (user) => db.classes.filter((c) => manages(user, c) || c.students.includes(user.id)).map((c) => view(user, c));
  const done = (res, user) => { save(); res.json({ classes: list(user) }); };

  r.use(auth);
  r.get('/', (req, res) => res.json({ classes: list(req.user) }));

  r.post('/', json, (req, res) => {
    if (req.user.role === 'student') return fail(res, 403, 'Staff access only.');
    const name = text(req.body?.name), code = text(req.body?.code, 20), section = text(req.body?.section, 20);
    if (!name || !code) return fail(res, 400, 'Enter a subject name and code.');
    db.classes.push({ id: randomUUID(), name, code, section, teacher: req.user.name, teacherId: req.user.id,
      join: randomBytes(4).toString('hex').toUpperCase(), students: [], sessions: [], work: [] });
    done(res, req.user);
  });

  const tries = new Map();
  const limit = (req, res, next) => {
    const recent = (tries.get(req.user.id) || []).filter((t) => Date.now() - t < 6e4);
    if (recent.length >= 8) return fail(res, 429, 'Too many tries. Wait a minute.');
    tries.set(req.user.id, [...recent, Date.now()]);
    next();
  };

  r.post('/join', limit, json, (req, res) => {
    const c = db.classes.find((x) => x.join === text(req.body?.join).toUpperCase());
    if (req.user.role !== 'student' || !c) return fail(res, 404, 'No class has that join code.');
    if (!c.students.includes(req.user.id)) c.students.push(req.user.id);
    done(res, req.user);
  });

  r.post('/checkin', limit, json, (req, res) => {
    for (const c of db.classes) {
      const s = c.sessions.find((x) => isOpen(x) && x.pin === text(req.body?.pin) && x.roster.includes(req.user.id));
      if (!s) continue;
      if (!s.present.includes(req.user.id)) s.present.push(req.user.id);
      return done(res, req.user);
    }
    fail(res, 404, 'That code is wrong or has expired.');
  });

  const own = (req, res, next) => {
    req.cls = db.classes.find((c) => c.id === req.params.id);
    if (!req.cls || !manages(req.user, req.cls)) return fail(res, 403, 'Not your class.');
    next();
  };

  r.post('/:id/sessions', own, json, (req, res) => {
    const date = String(req.body?.date);
    if (!isDate(date)) return fail(res, 400, 'Pick a date.');
    if (!req.cls.students.length) return fail(res, 400, 'No students have joined yet.');
    let pin;
    do pin = String(randomInt(100000, 1000000));
    while (db.classes.some((c) => c.sessions.some((s) => isOpen(s) && s.pin === pin)));
    req.cls.sessions.push({ id: randomUUID(), date, pin, expires: Date.now() + 5 * 60000, roster: [...req.cls.students], present: [] });
    done(res, req.user);
  });

  r.patch('/:id/sessions/:sid', own, json, (req, res) => {
    const s = req.cls.sessions.find((x) => x.id === req.params.sid);
    if (!s) return fail(res, 404, 'Session not found.');
    const { student, present, close } = req.body ?? {};
    if (s.roster.includes(student)) s.present = present ? [...new Set([...s.present, student])] : s.present.filter((x) => x !== student);
    if (close) s.expires = 0;
    done(res, req.user);
  });
  r.delete('/:id/sessions/:sid', own, (req, res) => {
    req.cls.sessions = req.cls.sessions.filter((s) => s.id !== req.params.sid);
    done(res, req.user);
  });

  r.post('/:id/work', own, json, (req, res) => {
    const title = text(req.body?.title, 120), due = String(req.body?.due);
    if (!title || Number.isNaN(Date.parse(due))) return fail(res, 400, 'Add a title and due date.');
    req.cls.work.push({ id: randomUUID(), title, due });
    done(res, req.user);
  });

  app.use('/api/classes', r);
}
