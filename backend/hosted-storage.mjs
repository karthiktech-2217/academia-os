import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const files = ['platform.json', 'knowledge-index.json'];

export async function openHostedStorage(connectionString, dataDir, createPool) {
  if (!connectionString) return null;
  const pool = createPool(connectionString);
  await pool.query('CREATE TABLE IF NOT EXISTS academia_files (name text PRIMARY KEY, contents text NOT NULL)');
  await mkdir(dataDir, { recursive: true });
  const result = await pool.query('SELECT name, contents FROM academia_files');
  for (const row of result.rows) {
    if (files.includes(row.name)) await writeFile(path.join(dataDir, row.name), row.contents, { mode: 0o600 });
  }
  let platformWrite = Promise.resolve();
  let queue = Promise.resolve();
  function write(name, contents) {
    if (!files.includes(name)) throw new Error('Unknown storage file');
    const task = queue.catch(() => {}).then(() => pool.query(
      'INSERT INTO academia_files (name, contents) VALUES ($1, $2) ON CONFLICT (name) DO UPDATE SET contents = EXCLUDED.contents',
      [name, contents],
    ));
    queue = task;
    void task.catch(() => {});
    return task;
  }
  return {
    write,
    savePlatform(contents) { platformWrite = write('platform.json', contents); },
    flushPlatform() { return platformWrite; },
    close() { return pool.end(); },
  };
}
