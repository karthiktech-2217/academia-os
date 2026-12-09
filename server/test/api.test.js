import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../app.js';

let app;
let base;
let dir;

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'academia-'));
  app = await createApp({ dbPath: path.join(dir, 'test.db'), dataDir: dir });
  await new Promise((r) => app.server.listen(0, r));
  base = `http://localhost:${app.server.address().port}`;
});
after(async () => { await app.close(); fs.rmSync(dir, { recursive: true, force: true }); });

/** Tiny client with its own cookie jar. */
function client() {
  let cookie = '';
  return async (method, url, body, headers = {}) => {
    const res = await fetch(base + url, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : null, setCookie: set };
  };
}

async function signedIn(email) {
  const c = client();
  const r = await c('POST', '/api/auth/register', { name: 'Test User', email, password: 'password123' });
  assert.equal(r.status, 201);
  return c;
}

test('auth: cookie is HttpOnly, me works, logout clears, bad login rejected', async () => {
  const c = await signedIn('auth@example.com');
  const reg = await c('POST', '/api/auth/login', { email: 'AUTH@example.com', password: 'password123' });
  assert.equal(reg.status, 200);
  assert.match(reg.setCookie, /HttpOnly/);
  assert.match(reg.setCookie, /SameSite=Lax/);
  assert.equal((await c('GET', '/api/auth/me')).json.email, 'auth@example.com');
  assert.equal((await c('POST', '/api/auth/login', { email: 'auth@example.com', password: 'wrongpassword' })).status, 401);
  assert.equal((await c('POST', '/api/auth/login', { email: 'nobody@example.com', password: 'wrongpassword' })).status, 401);
  assert.equal((await client()('GET', '/api/auth/me')).json, null);
});

test('auth: validation, duplicates, tampered token, no password hash leaked', async () => {
  const c = client();
  const bad = await c('POST', '/api/auth/register', { name: '', email: 'nope', password: 'short' });
  assert.equal(bad.status, 400);
  assert.ok(bad.json.fields.name && bad.json.fields.password);
  const ok = await c('POST', '/api/auth/register', { name: 'Dup', email: 'dup@example.com', password: 'password123' });
  assert.equal(ok.status, 201);
  assert.equal(JSON.stringify(ok.json).includes('hash'), false);
  assert.equal((await client()('POST', '/api/auth/register', { name: 'Dup', email: 'DUP@example.com', password: 'password123' })).status, 409);
  const forged = await fetch(`${base}/api/bootstrap`, { headers: { Cookie: 'academia_session=eyJ1aWQiOjEsImV4cCI6OTk5OTk5OTk5OX0.forged' } });
  assert.equal(forged.status, 401);
});

test('protected routes require a session; non-JSON and foreign origins are refused', async () => {
  assert.equal((await client()('GET', '/api/bootstrap')).status, 401);
  assert.equal((await client()('POST', '/api/subjects', { code: 'X' })).status, 401);
  const c = await signedIn('csrf@example.com');
  assert.equal((await c('POST', '/api/subjects', { code: 'X', name: 'X', credits: 1 }, { Origin: 'http://evil.example' })).status, 403);
  const res = await fetch(`${base}/api/tasks`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' });
  assert.ok([401, 415].includes(res.status));
});

test('subjects: validation, uniqueness, update, delete cascade', async () => {
  const c = await signedIn('subj@example.com');
  const invalid = await c('POST', '/api/subjects', { code: '', name: 'A', credits: -1, baseAttended: 5, baseTotal: 3 });
  assert.equal(invalid.status, 400);
  assert.ok(invalid.json.fields.code && invalid.json.fields.credits);
  const over = await c('POST', '/api/subjects', { code: 'A1', name: 'A', credits: 3, baseAttended: 5, baseTotal: 3 });
  assert.equal(over.status, 400);
  assert.ok(over.json.fields.baseAttended);

  const a = await c('POST', '/api/subjects', { code: 'A1', name: 'Alpha', credits: 3, baseAttended: 8, baseTotal: 10 });
  assert.equal(a.status, 201);
  assert.equal(a.json.color, '#8b5cf6');
  assert.equal((await c('POST', '/api/subjects', { code: 'A1', name: 'Again', credits: 3 })).status, 409);

  const upd = await c('PUT', `/api/subjects/${a.json.id}`, { grade: 'A', attendanceThreshold: 80 });
  assert.equal(upd.json.grade, 'A');
  assert.equal(upd.json.attendanceThreshold, 80);
  assert.equal((await c('PUT', `/api/subjects/${a.json.id}`, { baseAttended: 11 })).status, 400); // 11 > baseTotal 10 (merged check)

  await c('POST', '/api/attendance', { subjectId: a.json.id, date: '2025-01-06', status: 'present' });
  await c('POST', '/api/assignments', { subjectId: a.json.id, title: 'Essay', due: '2030-01-01T10:00' });
  assert.equal((await c('DELETE', `/api/subjects/${a.json.id}`)).status, 204);
  const boot = (await c('GET', '/api/bootstrap')).json;
  assert.equal(boot.subjects.length, 0);
  assert.equal(boot.records.length, 0);
  assert.equal(boot.assignments.length, 0);
});

test('data isolation: one user cannot read, edit, delete or reference another user\'s rows', async () => {
  const a = await signedIn('iso-a@example.com');
  const b = await signedIn('iso-b@example.com');
  const subj = (await a('POST', '/api/subjects', { code: 'S1', name: 'Secret', credits: 3 })).json;
  const task = (await a('POST', '/api/tasks', { title: 'private task' })).json;

  assert.equal((await b('PUT', `/api/subjects/${subj.id}`, { name: 'hacked' })).status, 404);
  assert.equal((await b('DELETE', `/api/subjects/${subj.id}`)).status, 404);
  assert.equal((await b('DELETE', `/api/tasks/${task.id}`)).status, 404);
  const ref = await b('POST', '/api/attendance', { subjectId: subj.id, date: '2025-01-06', status: 'present' });
  assert.equal(ref.status, 400);
  const boot = (await b('GET', '/api/bootstrap')).json;
  assert.deepEqual([boot.subjects.length, boot.tasks.length], [0, 0]);
  assert.equal((await a('GET', '/api/bootstrap')).json.subjects[0].name, 'Secret');
});

test('attendance: future dates rejected, bad status rejected', async () => {
  const c = await signedIn('att@example.com');
  const s = (await c('POST', '/api/subjects', { code: 'S1', name: 'S', credits: 3 })).json;
  assert.equal((await c('POST', '/api/attendance', { subjectId: s.id, date: '2999-01-01', status: 'present' })).status, 400);
  assert.equal((await c('POST', '/api/attendance', { subjectId: s.id, date: '2025-02-30', status: 'present' })).status, 400);
  assert.equal((await c('POST', '/api/attendance', { subjectId: s.id, date: '2025-02-03', status: 'late' })).status, 400);
  const ok = await c('POST', '/api/attendance', { subjectId: s.id, date: '2025-02-03', status: 'absent' });
  assert.equal(ok.status, 201);
  assert.equal((await c('DELETE', `/api/attendance/${ok.json.id}`)).status, 204);
});

test('timetable: end must be after start; semesters unique; tasks toggle; profile rules', async () => {
  const c = await signedIn('misc@example.com');
  const s = (await c('POST', '/api/subjects', { code: 'S1', name: 'S', credits: 3 })).json;
  assert.equal((await c('POST', '/api/timetable', { subjectId: s.id, day: 'Mon', startTime: '10:00', endTime: '09:00' })).status, 400);
  assert.equal((await c('POST', '/api/timetable', { subjectId: s.id, day: 'Sun', startTime: '09:00', endTime: '10:00' })).status, 400);
  assert.equal((await c('POST', '/api/timetable', { subjectId: s.id, day: 'Mon', startTime: '09:00', endTime: '10:00', room: 'A1' })).status, 201);

  assert.equal((await c('POST', '/api/semesters', { sem: 1, credits: 20, sgpa: 8 })).status, 201);
  assert.equal((await c('POST', '/api/semesters', { sem: 1, credits: 20, sgpa: 9 })).status, 409);
  assert.equal((await c('POST', '/api/semesters', { sem: 2, credits: 20, sgpa: 11 })).status, 400);

  const t = (await c('POST', '/api/tasks', { title: 'do it' })).json;
  assert.equal((await c('PUT', `/api/tasks/${t.id}`, { done: true })).json.done, true);

  const p = await c('PATCH', '/api/profile', { attendanceThreshold: 80, condonationThreshold: 70, semester: 3 });
  assert.equal(p.json.attendanceThreshold, 80);
  assert.equal(p.json.semester, 3);
  assert.equal((await c('PATCH', '/api/profile', { condonationThreshold: 85 })).status, 400);
  assert.equal((await c('PATCH', '/api/profile', { condonationThreshold: null })).json.condonationThreshold, null);
});

test('sample data: loads once into an empty account, flags the account, can be cleared', async () => {
  const c = await signedIn('demo@example.com');
  assert.equal((await c('GET', '/api/auth/me')).json.hasDemo, false);
  assert.equal((await c('POST', '/api/demo/load')).status, 200);
  const boot = (await c('GET', '/api/bootstrap')).json;
  assert.equal(boot.user.hasDemo, true);
  assert.equal(boot.subjects.length, 6);
  assert.equal(boot.slots.length, 16);
  assert.ok(boot.records.length > 20);
  assert.equal(boot.semesters.length, 4);
  assert.ok(boot.exams.every((e) => e.date > new Date().toISOString().slice(0, 10)));
  assert.equal((await c('POST', '/api/demo/load')).status, 409);
  assert.equal((await c('DELETE', '/api/data')).status, 200);
  const after = (await c('GET', '/api/bootstrap')).json;
  assert.equal(after.subjects.length, 0);
  assert.equal(after.user.hasDemo, false);
});

test('login rate limit kicks in after repeated failures', async () => {
  await signedIn('rate@example.com');
  const c = client();
  let last;
  for (let i = 0; i < 11; i += 1) last = await c('POST', '/api/auth/login', { email: 'rate@example.com', password: 'wrongpassword' });
  assert.equal(last.status, 429);
});
