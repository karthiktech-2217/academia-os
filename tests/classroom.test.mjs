import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import { mountPlatform } from '../backend/platform.mjs';

test('faculty session, student check-in, manual override', async () => {
  process.env.FACULTY_INVITE_CODE = 'fac';
  const dir = mkdtempSync(path.join(tmpdir(), 'cls-'));
  const app = express();
  mountPlatform(app, dir);
  const server = app.listen(0);
  const call = async (url, token, method = 'GET', body) => {
    const r = await fetch(`http://127.0.0.1:${server.address().port}/api${url}`, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
    return { status: r.status, ...(await r.json()) };
  };
  const signup = (email, extra) => call('/auth/register', '', 'POST', { name: email, email, password: 'password123', ...extra });
  const f = (await signup('f@x.in', { role: 'faculty', inviteCode: 'fac' })).token;
  const s = await signup('s@x.in');
  const [c] = (await call('/classes', f, 'POST', { name: 'DSA', code: 'IS301' })).classes;
  await call('/classes/join', s.token, 'POST', { join: c.join });
  const [session] = (await call(`/classes/${c.id}/sessions`, f, 'POST', { date: '2026-12-26' })).classes[0].sessions;
  assert.equal((await call('/classes', s.token)).classes[0].sessions.length, 0);
  assert.equal((await call(`/classes/${c.id}/sessions`, s.token, 'POST', { date: '2026-12-26' })).status, 403);
  const marked = (await call('/classes/checkin', s.token, 'POST', { pin: session.pin })).classes[0];
  assert.equal(marked.sessions[0].present, true);
  assert.equal(marked.join, undefined);
  await call(`/classes/${c.id}/sessions/${session.id}`, f, 'PATCH', { student: s.user.id, present: false, close: true });
  assert.equal((await call('/classes', s.token)).classes[0].sessions[0].present, false);
  assert.equal((await call('/classes/checkin', s.token, 'POST', { pin: session.pin })).status, 404);
  server.close();
  rmSync(dir, { recursive: true });
});
