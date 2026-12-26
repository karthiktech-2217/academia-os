// Starts the backend and the website together; creates .env on first run.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const code = () => randomBytes(6).toString('hex');
let env = existsSync('.env') ? readFileSync('.env', 'utf8') : 'GROQ_API_KEY=\nGROQ_MODEL=openai/gpt-oss-20b\nPORT=8787\n';
for (const key of ['FACULTY_INVITE_CODE', 'HOD_INVITE_CODE']) {
  if (!new RegExp(`^${key}=.+$`, 'm').test(env)) env = env.replace(new RegExp(`^${key}=.*\\n?`, 'm'), '').trimEnd() + `\n${key}=${code()}\n`;
}
writeFileSync('.env', env);
console.log('\nStaff invite codes are in the .env file.\n');

const run = (args) => spawn(process.execPath, args, { stdio: 'inherit' });
const children = [run(['--watch', 'backend/server.js']), run(['node_modules/vite/bin/vite.js'])];
const stop = () => { children.forEach((c) => c.kill()); process.exit(); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
children[1].on('exit', stop);
