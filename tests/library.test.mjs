import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

test('library upload, organization and multi-section summary with a mock AI', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'academia-test-'));
  const listener = createServer();
  listener.listen(0, '127.0.0.1'); await once(listener, 'listening');
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  const mock = `const original = globalThis.fetch;
    globalThis.fetch = async (url, options) => {
      if (String(url).startsWith('https://api.groq.com/')) {
        const request = JSON.parse(options.body);
        const content = request.messages.map(m => m.content).join(' ');
        return Response.json({ choices: [{ message: { content: content.includes('END_MARKER') ? 'END_MARKER covered' : 'Section summary' } }] });
      }
      return original(url, options);
    };`;
  const preload = 'data:text/javascript;base64,' + Buffer.from(mock).toString('base64');
  const server = spawn(process.execPath, ['--import', preload, fileURLToPath(new URL('../backend/server.js', import.meta.url))], {
    env: { ...process.env, PORT: String(port), ACADEMIA_DATA_DIR: dir, GROQ_API_KEY: 'fixture' }, stdio: 'ignore',
  });
  try {
    const base = 'http://127.0.0.1:' + port;
    let ready = false;
    for (let i = 0; i < 100; i++) {
      try { ready = (await fetch(base + '/api/health')).ok; } catch {}
      if (ready) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(ready, 'backend started');
    const account = await (await fetch(base + '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'A', email: 'a@x.in', password: 'password123' }) })).json();
    const other = await (await fetch(base + '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'B', email: 'b@x.in', password: 'password123' }) })).json();
    assert.equal((await fetch(base + '/api/knowledge/documents')).status, 401);
    const raw = globalThis.fetch;
    const authed = (token) => (url, o = {}) => raw(url, { ...o, headers: { ...o.headers, Authorization: 'Bearer ' + token } });
    const fetchA = authed(account.token), fetchB = authed(other.token);
    assert.equal((await fetchA(base + '/api/staff/students')).status, 403);
    const put = (rev) => fetchA(base + '/api/workspace', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rev, data: { student: { subjects: [] } } }) });
    assert.equal((await put(0)).status, 200);
    assert.equal((await put(0)).status, 409);
    const upload = await fetchA(base + '/api/knowledge/documents?name=notes.txt&subjectId=BIO', {
      method: 'POST', headers: { 'Content-Type': 'application/octet-stream' },
      body: ('Cell biology study notes. '.repeat(400)) + ' END_MARKER',
    });
    assert.equal(upload.status, 201);
    const { document } = await upload.json();
    assert.ok(document.chunks > 6);
    const rename = await fetchA(base + '/api/knowledge/documents/' + document.id, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Biology notes', subjectId: 'BIO' }),
    });
    assert.equal(rename.status, 200);
    const list = await (await fetchA(base + '/api/knowledge/documents')).json();
    assert.equal(list.documents[0].name, 'Biology notes');
    assert.equal(list.documents[0].subjectId, 'BIO');
    assert.equal((await (await fetchB(base + '/api/knowledge/documents')).json()).documents.length, 0);
    assert.equal((await fetchB(base + '/api/knowledge/documents/' + document.id, { method: 'DELETE' })).status, 404);
    const summary = await fetchA(base + '/api/knowledge/documents/' + document.id + '/summary', { method: 'POST' });
    assert.equal(summary.status, 200);
    assert.match((await summary.json()).text, /END_MARKER/);
  } finally {
    if (server.exitCode === null) { server.kill(); await once(server, 'exit'); }
    await rm(dir, { recursive: true, force: true });
  }
});
