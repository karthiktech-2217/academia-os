import { bind, tx } from './lib/db.js';
import { HttpError, sendJson, readJson } from './lib/http.js';
import { opt, parse, v } from './lib/validate.js';
import { buildDemo } from './demo.js';

const snake = (k) => k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
const GRADES = ['', 'O', 'A+', 'A', 'B+', 'B', 'C', 'P', 'F'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const toMinutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export function userOut(u) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    program: u.program,
    semester: u.semester,
    section: u.section,
    rollNo: u.roll_no,
    programCredits: u.program_credits,
    attendanceThreshold: u.attendance_threshold,
    condonationThreshold: u.condonation_threshold,
    hasDemo: Boolean(u.has_demo),
  };
}

/** Resource definitions: API key -> validator. Column = snake_case(key). */
const RESOURCES = {
  subjects: {
    table: 'subjects',
    fields: {
      code: v.str({ min: 1, max: 20 }),
      name: v.str({ min: 1, max: 120 }),
      credits: v.num({ min: 0, max: 40 }),
      grade: opt(v.oneOf(GRADES), ''),
      internal: opt(v.num({ min: 0, max: 1000 }), 0),
      maxInternal: opt(v.num({ min: 1, max: 1000 }), 50),
      color: opt(v.color(), '#8b5cf6'),
      faculty: opt(v.str({ max: 100 }), ''),
      attendanceThreshold: opt(v.nullable(v.num({ min: 0, max: 100 })), null),
      baseAttended: opt(v.num({ min: 0, max: 10000, int: true }), 0),
      baseTotal: opt(v.num({ min: 0, max: 10000, int: true }), 0),
    },
    check: (d) => {
      const e = {};
      if (d.baseAttended > d.baseTotal) e.baseAttended = 'Cannot exceed classes conducted';
      if (d.internal > d.maxInternal) e.internal = 'Cannot exceed the maximum';
      return e;
    },
  },
  attendance: {
    table: 'attendance_records',
    refs: { subjectId: 'subjects' },
    fields: {
      subjectId: v.num({ int: true, min: 1 }),
      date: v.date(),
      status: v.oneOf(['present', 'absent']),
    },
    check: (d) => {
      const limit = new Date(Date.now() + 36 * 3600 * 1000).toISOString().slice(0, 10);
      return d.date > limit ? { date: 'Attendance cannot be recorded for a future date' } : {};
    },
    noUpdate: true,
  },
  semesters: {
    table: 'semesters',
    fields: {
      sem: v.num({ int: true, min: 1, max: 20 }),
      credits: v.num({ min: 0, max: 60 }),
      sgpa: v.num({ min: 0, max: 10 }),
    },
    unique: 'A record for this semester already exists',
  },
  assignments: {
    table: 'assignments',
    refs: { subjectId: 'subjects' },
    fields: {
      subjectId: v.num({ int: true, min: 1 }),
      title: v.str({ min: 3, max: 200 }),
      due: v.datetime(),
      weight: opt(v.num({ min: 0, max: 100 }), 5),
      submitted: opt(v.bool(), false),
    },
  },
  exams: {
    table: 'exams',
    refs: { subjectId: 'subjects' },
    fields: {
      subjectId: v.num({ int: true, min: 1 }),
      date: v.date(),
      time: opt(v.time(), '10:00'),
      hall: opt(v.str({ max: 100 }), ''),
    },
  },
  timetable: {
    table: 'timetable_slots',
    refs: { subjectId: 'subjects' },
    fields: {
      subjectId: v.num({ int: true, min: 1 }),
      day: v.oneOf(DAYS),
      startTime: v.time(),
      endTime: v.time(),
      room: opt(v.str({ max: 50 }), ''),
    },
    check: (d) => (toMinutes(d.endTime) <= toMinutes(d.startTime) ? { endTime: 'End time must be after the start time' } : {}),
  },
  tasks: {
    table: 'tasks',
    fields: {
      title: v.str({ min: 1, max: 200 }),
      done: opt(v.bool(), false),
    },
  },
};

const rowOut = (row, fields) => {
  const o = { id: row.id };
  for (const [k, spec] of Object.entries(fields)) {
    const validator = typeof spec === 'function' ? spec : spec.validator;
    const val = row[snake(k)];
    o[k] = validator.kind === 'bool' ? Boolean(val) : val;
  }
  return o;
};

export function listAll(db, userId) {
  const list = (res, order = 'id') => db
    .prepare(`SELECT * FROM ${res.table} WHERE user_id = ? ORDER BY ${order}`)
    .all(userId).map((r) => rowOut(r, res.fields));
  return {
    subjects: list(RESOURCES.subjects, 'code'),
    records: list(RESOURCES.attendance, 'date, id'),
    semesters: list(RESOURCES.semesters, 'sem'),
    assignments: list(RESOURCES.assignments, 'due'),
    exams: list(RESOURCES.exams, 'date, time'),
    slots: list(RESOURCES.timetable, 'day, start_time'),
    tasks: list(RESOURCES.tasks, 'id DESC'),
  };
}

function ownsRef(db, table, id, userId) {
  return Boolean(db.prepare(`SELECT 1 FROM ${table} WHERE id = ? AND user_id = ?`).get(id, userId));
}

function writeError(err) {
  const msg = String(err?.message ?? '');
  if (msg.includes('UNIQUE constraint failed')) return new HttpError(409, 'That record already exists');
  return err;
}

function registerCrud(router, db, name, res) {
  const keys = Object.keys(res.fields);
  const validateRefs = (data, userId) => {
    for (const [key, table] of Object.entries(res.refs ?? {})) {
      if (data[key] !== undefined && !ownsRef(db, table, data[key], userId)) {
        throw new HttpError(400, 'Validation failed', { [key]: 'Unknown item' });
      }
    }
  };
  const runCheck = (merged) => {
    const errors = res.check ? res.check(merged) : {};
    if (Object.keys(errors).length) throw new HttpError(400, 'Validation failed', errors);
  };

  router.add('POST', `/api/${name}`, async ({ req, res: out, user }) => {
    const data = parse(await readJson(req), res.fields);
    validateRefs(data, user.id);
    runCheck(data);
    try {
      const cols = ['user_id', ...keys.map(snake)];
      const info = db.prepare(`INSERT INTO ${res.table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
        .run(user.id, ...keys.map((k) => bind(data[k])));
      const row = db.prepare(`SELECT * FROM ${res.table} WHERE id = ?`).get(Number(info.lastInsertRowid));
      sendJson(out, 201, rowOut(row, res.fields));
    } catch (err) { throw res.unique && String(err.message).includes('UNIQUE') ? new HttpError(409, res.unique) : writeError(err); }
  });

  if (!res.noUpdate) {
    router.add('PUT', `/api/${name}/:id`, async ({ req, res: out, user, params }) => {
      const existing = db.prepare(`SELECT * FROM ${res.table} WHERE id = ? AND user_id = ?`).get(Number(params.id), user.id);
      if (!existing) throw new HttpError(404, 'Not found');
      const data = parse(await readJson(req), res.fields, { partial: true });
      validateRefs(data, user.id);
      runCheck({ ...rowOut(existing, res.fields), ...data });
      const changed = Object.keys(data);
      if (changed.length) {
        try {
          db.prepare(`UPDATE ${res.table} SET ${changed.map((k) => `${snake(k)} = ?`).join(', ')} WHERE id = ? AND user_id = ?`)
            .run(...changed.map((k) => bind(data[k])), existing.id, user.id);
        } catch (err) { throw res.unique && String(err.message).includes('UNIQUE') ? new HttpError(409, res.unique) : writeError(err); }
      }
      const row = db.prepare(`SELECT * FROM ${res.table} WHERE id = ?`).get(existing.id);
      sendJson(out, 200, rowOut(row, res.fields));
    });
  }

  router.add('DELETE', `/api/${name}/:id`, ({ res: out, user, params }) => {
    const info = db.prepare(`DELETE FROM ${res.table} WHERE id = ? AND user_id = ?`).run(Number(params.id), user.id);
    if (!info.changes) throw new HttpError(404, 'Not found');
    sendJson(out, 204);
  });
}

const PROFILE_FIELDS = {
  name: v.str({ min: 1, max: 100 }),
  program: v.str({ max: 120 }),
  semester: v.num({ int: true, min: 1, max: 20 }),
  section: v.str({ max: 20 }),
  rollNo: v.str({ max: 40 }),
  programCredits: v.num({ int: true, min: 1, max: 500 }),
  attendanceThreshold: v.num({ min: 1, max: 100 }),
  condonationThreshold: v.nullable(v.num({ min: 1, max: 100 })),
};

export function registerDataRoutes(router, db) {
  for (const [name, res] of Object.entries(RESOURCES)) registerCrud(router, db, name, res);

  router.add('GET', '/api/bootstrap', ({ res, user }) => {
    sendJson(res, 200, { user: userOut(user), ...listAll(db, user.id) });
  });

  router.add('PATCH', '/api/profile', async ({ req, res, user }) => {
    const data = parse(await readJson(req), PROFILE_FIELDS, { partial: true });
    const merged = {
      attendanceThreshold: user.attendance_threshold,
      condonationThreshold: user.condonation_threshold,
      ...data,
    };
    if (merged.condonationThreshold !== null && merged.condonationThreshold >= merged.attendanceThreshold) {
      throw new HttpError(400, 'Validation failed', { condonationThreshold: 'Must be lower than the attendance requirement' });
    }
    const keys = Object.keys(data);
    if (keys.length) {
      db.prepare(`UPDATE users SET ${keys.map((k) => `${snake(k)} = ?`).join(', ')} WHERE id = ?`)
        .run(...keys.map((k) => bind(data[k])), user.id);
    }
    sendJson(res, 200, userOut(db.prepare('SELECT * FROM users WHERE id = ?').get(user.id)));
  });

  router.add('POST', '/api/demo/load', ({ res, user }) => {
    const hasData = db.prepare('SELECT 1 FROM subjects WHERE user_id = ?').get(user.id);
    if (hasData) throw new HttpError(409, 'Sample data can only be loaded into an empty account');
    const demo = buildDemo(new Date());
    tx(db, () => {
      const ids = {};
      for (const s of demo.subjects) {
        const info = db.prepare(
          `INSERT INTO subjects (user_id, code, name, credits, grade, internal, max_internal, color, faculty, base_attended, base_total)
           VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        ).run(user.id, s.code, s.name, s.credits, s.grade, s.internal, s.maxInternal, s.color, s.faculty, s.baseAttended, s.baseTotal);
        ids[s.code] = Number(info.lastInsertRowid);
      }
      for (const r of demo.records) {
        db.prepare('INSERT INTO attendance_records (user_id, subject_id, date, status) VALUES (?,?,?,?)').run(user.id, ids[r.code], r.date, r.status);
      }
      for (const s of demo.semesters) db.prepare('INSERT INTO semesters (user_id, sem, credits, sgpa) VALUES (?,?,?,?)').run(user.id, s.sem, s.credits, s.sgpa);
      for (const a of demo.assignments) db.prepare('INSERT INTO assignments (user_id, subject_id, title, due, weight, submitted) VALUES (?,?,?,?,?,?)').run(user.id, ids[a.code], a.title, a.due, a.weight, a.submitted ? 1 : 0);
      for (const e of demo.exams) db.prepare('INSERT INTO exams (user_id, subject_id, date, time, hall) VALUES (?,?,?,?,?)').run(user.id, ids[e.code], e.date, e.time, e.hall);
      for (const t of demo.slots) db.prepare('INSERT INTO timetable_slots (user_id, subject_id, day, start_time, end_time, room) VALUES (?,?,?,?,?,?)').run(user.id, ids[t.code], t.day, t.startTime, t.endTime, t.room);
      db.prepare('UPDATE users SET has_demo = 1, program = ?, semester = ?, section = ?, program_credits = ? WHERE id = ?')
        .run(demo.profile.program, demo.profile.semester, demo.profile.section, demo.profile.programCredits, user.id);
    });
    sendJson(res, 200, { ok: true });
  });

  router.add('DELETE', '/api/data', ({ res, user }) => {
    tx(db, () => {
      for (const t of ['attendance_records', 'assignments', 'exams', 'timetable_slots', 'tasks', 'semesters', 'subjects']) {
        db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id);
      }
      db.prepare('UPDATE users SET has_demo = 0 WHERE id = ?').run(user.id);
    });
    sendJson(res, 200, { ok: true });
  });
}
