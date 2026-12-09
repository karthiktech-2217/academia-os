import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './lib/db.js';
import { HttpError, Router, parseCookies, readJson, sendJson } from './lib/http.js';
import {
  COOKIE_NAME, RateLimiter, clearCookie, createToken, hashPassword, loadSecret,
  sessionCookie, verifyPassword, verifyToken,
} from './lib/auth.js';
import { parse, v } from './lib/validate.js';
import { registerDataRoutes, userOut } from './routes.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(here, '..', 'dist');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2', '.map': 'application/json',
};
const DUMMY_HASH = 'scrypt$AAAAAAAAAAAAAAAAAAAAAA==$' + Buffer.alloc(64).toString('base64');

export async function createApp({ dbPath, dataDir, production = process.env.NODE_ENV === 'production' } = {}) {
  const dir = dataDir ?? path.join(here, 'data');
  const db = await openDb(dbPath ?? path.join(dir, 'academia.db'));
  const secret = loadSecret(dir);
  const router = new Router();
  const loginLimiter = new RateLimiter(10, 15 * 60 * 1000);
  const allowedOrigins = new Set(
    (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173').split(',').map((s) => s.trim()),
  );
  const secure = production;

  const issue = (res, userId) => ({ 'Set-Cookie': sessionCookie(createToken(userId, secret), { secure }) });
  const credentials = {
    email: v.str({ min: 3, max: 254 }),
    password: v.str({ min: 8, max: 200 }),
  };

  router.add('POST', '/api/auth/register', async ({ req, res }) => {
    const data = parse(await readJson(req), { name: v.str({ min: 1, max: 100 }), ...credentials });
    if (!/^\S+@\S+\.\S+$/.test(data.email)) throw new HttpError(400, 'Validation failed', { email: 'Enter a valid email address' });
    const body = data;
    const exists = db.prepare('SELECT 1 FROM users WHERE email = ?').get(body.email);
    if (exists) throw new HttpError(409, 'An account with this email already exists');
    const hash = await hashPassword(body.password);
    const info = db.prepare('INSERT INTO users (email, name, password_hash) VALUES (?,?,?)').run(body.email, body.name, hash);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
    sendJson(res, 201, userOut(user), issue(res, user.id));
  }, { auth: false });

  router.add('POST', '/api/auth/login', async ({ req, res, ip }) => {
    const data = parse(await readJson(req), credentials);
    const key = `${ip}|${data.email.toLowerCase()}`;
    if (!loginLimiter.check(key)) throw new HttpError(429, 'Too many attempts. Try again in a few minutes.');
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(data.email);
    const ok = await verifyPassword(data.password, user?.password_hash ?? DUMMY_HASH);
    if (!user || !ok) {
      loginLimiter.record(key);
      throw new HttpError(401, 'Incorrect email or password');
    }
    loginLimiter.reset(key);
    sendJson(res, 200, userOut(user), issue(res, user.id));
  }, { auth: false });

  router.add('POST', '/api/auth/logout', ({ res }) => {
    sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearCookie({ secure }) });
  }, { auth: false });

  router.add('GET', '/api/auth/me', ({ res, user }) => {
    sendJson(res, 200, user ? userOut(user) : null);
  }, { auth: false });

  registerDataRoutes(router, db);

  function originAllowed(req) {
    const origin = req.headers.origin;
    if (!origin) return true; // non-browser clients; browsers always send Origin on cross-site POSTs
    if (allowedOrigins.has(origin)) return true;
    try { return new URL(origin).host === req.headers.host; } catch { return false; }
  }

  function serveStatic(req, res, pathname) {
    if (!fs.existsSync(DIST)) {
      sendJson(res, 404, { error: 'Not found. Run "npm run dev" for development or "npm run build" first.' });
      return;
    }
    const safe = path.normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
    let file = path.join(DIST, safe);
    if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (!url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed');
        serveStatic(req, res, url.pathname);
        return;
      }
      if (req.method !== 'GET' && !originAllowed(req)) throw new HttpError(403, 'Origin not allowed');

      const { route, params, pathMatched } = router.match(req.method, url.pathname);
      if (!route) throw new HttpError(pathMatched ? 405 : 404, pathMatched ? 'Method not allowed' : 'Not found');

      const uid = verifyToken(parseCookies(req.headers.cookie)[COOKIE_NAME], secret);
      const user = uid ? db.prepare('SELECT * FROM users WHERE id = ?').get(uid) : null;
      if (route.auth && !user) throw new HttpError(401, 'Please sign in');

      await route.handler({ req, res, user, params, ip: req.socket.remoteAddress ?? 'unknown' });
    } catch (err) {
      if (err instanceof HttpError) {
        sendJson(res, err.status, { error: err.message, fields: err.fields });
      } else {
        console.error(err);
        sendJson(res, 500, { error: 'Something went wrong on the server' });
      }
    }
  });

  return {
    server,
    db,
    close: () => new Promise((resolve) => { server.close(() => { db.close(); resolve(); }); }),
  };
}
