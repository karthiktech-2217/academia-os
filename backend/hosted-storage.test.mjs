import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openHostedStorage } from './hosted-storage.mjs';

test('hosted storage restores and persists application files', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'academia-storage-test-'));
  const rows = new Map([['platform.json', '{"users":[]}']]);
  const pool = {
    async query(sql, args) {
      if (sql.startsWith('SELECT')) return { rows: [...rows].map(([name, contents]) => ({ name, contents })) };
      if (sql.startsWith('INSERT')) rows.set(args[0], args[1]);
      return { rows: [] };
    },
    async end() {},
  };
  try {
    const storage = await openHostedStorage('test', dir, () => pool);
    assert.equal(await readFile(path.join(dir, 'platform.json'), 'utf8'), '{"users":[]}');
    storage.savePlatform('{"users":[1]}');
    await storage.flushPlatform();
    await storage.write('knowledge-index.json', '{"documents":[]}');
    assert.equal(rows.get('platform.json'), '{"users":[1]}');
    assert.equal(rows.get('knowledge-index.json'), '{"documents":[]}');
    await storage.close();
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('local mode does not open a database', async () => {
  assert.equal(await openHostedStorage('', '', () => { throw new Error('unexpected'); }), null);
});
