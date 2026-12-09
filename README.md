# ACADEMIA OS (Phase 2, work in progress)

A student academic management app: React + Vite + TypeScript + Tailwind on the front end,
and a small Node API with SQLite on the back end. No AI services or API keys are used anywhere.
All "intelligence" is plain algorithms and arithmetic.

## Run it in VS Code

Requires **Node 20 or newer** (Node 22.13+ recommended: it has SQLite built in, so nothing native is compiled).

```bash
npm install
npm run dev
```

`npm run dev` starts the API on http://localhost:3001 and the web app on http://localhost:5173 (opens automatically).
Create an account on the sign-in screen, then either add your subjects in **My Subjects** or press
**Load sample data** on any empty page to explore with generated data (clearly labelled "Sample data").

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Server API tests (Node test runner) and client logic tests (tsx) |
| `npm run typecheck` | TypeScript check |
| `npm run build` then `npm start` | Production build, served together with the API on http://localhost:3001 |

Configuration (environment variables, all optional): `PORT` (3001), `SESSION_SECRET` (32+ characters; otherwise a random
key is generated once and kept in `server/data/session.key`), `ALLOWED_ORIGINS` (default: the Vite dev origins),
`NODE_ENV=production` (marks the session cookie `Secure`; use only behind HTTPS).

## Architecture

```
server/
  start.js, app.js      HTTP server, auth endpoints, security checks, static hosting of dist/
  routes.js             Resource CRUD (generated from validator definitions), bootstrap, profile, sample data
  demo.js               Sample-data generator (dates are relative to today)
  lib/                  db (driver + migrations), auth (scrypt, signed cookie sessions), http, validate
  migrations/*.sql      Versioned schema; applied automatically at start-up and recorded in schema_migrations
  test/                 API tests: auth, validation, isolation between users, cascades, rate limit
  data/                 SQLite file and session key (created at first run, git-ignored)
src/
  lib/attendance.ts     Attendance mathematics (integer arithmetic; exact at boundaries)
  lib/schedule.ts       Overlap and room-conflict detection
  lib/calc.ts           SGPA / CGPA / priority score
  data.tsx, store.tsx   Server data provider; auth, theme and toasts
  pages/                One file per section
tests/                  Unit tests for the calculation libraries
```

Security and data model: passwords are hashed with scrypt; sessions are HttpOnly, SameSite=Lax signed cookies;
every row belongs to a user and every query is scoped to the signed-in user; all input is validated on the server;
login attempts are rate limited; cross-origin writes are rejected. `localStorage` holds only the theme preference.

## Status against the Phase 2 roadmap

| Stage | State |
| --- | --- |
| 1. Audit and foundation (backend, auth, database, remove Copilot, real editable data) | **Done** |
| 2. Smart Attendance Intelligence | **Done** |
| 3. Smart Timetable and Deadline Engine | Partial: weekly timetable CRUD and conflict detection. Missing: calendar views, recurring events, event reminders, exam calendar and workload view |
| 4. Predictive Academic Intelligence | Not started (the rule-based risk radar from Phase 1 is kept) |
| 5. Adaptive Study Planner | Not started |
| 6. Productivity Suite | Not started (a basic task list exists on the Overview page) |
| 7. Document Intelligence | Not started |
| 8. Learning Knowledge Graph | Not started |
| 9. Dashboard integration | Partial: Overview now reads live data and shows rule-based alerts |
| 10. Testing and optimisation | Ongoing: see "Testing" |

### Changes from Phase 1
Removed: the Gemini AI Copilot (page, route, nav entry, API key setup), and the fabricated study-hours heatmap,
announcements and "6-day streak" which were hardcoded demo values. The SGPA calculator now ignores ungraded
subjects instead of counting them as zero. Buttons and the logo no longer use gradients.

### Attendance (Stage 2) in brief
Per-subject counts = the totals you enter when creating a subject plus the individual present/absent records you mark.
Configurable minimum (per institution and per subject) and an optional condonation limit give four statuses:
eligible, condonation range, shortage, no data. The planner answers "how many of the remaining classes can I miss",
"how many must I attend", "is the target still reachable" and shows a clearly labelled projection. A weekly cumulative
trend chart is drawn from recorded history only. Zero-class cases are handled explicitly.

## Testing

- `npm run test:server` (9 tests): auth, cookie flags, validation, uniqueness, user-to-user isolation, cascade deletes,
  future-date rejection, origin check, rate limiting, sample data load/clear.
- `npm run test:client` (10 tests): attendance formulas verified against brute-force enumeration over thousands of
  combinations, trend grouping, conflict detection, SGPA/CGPA.
- Not covered by automated tests: the React screens (verified only by TypeScript checking and code review so far).
  Please click through each page after `npm install` and report anything broken.

## Known limitations
- Not yet run in a browser by the author of this change set; UI behaviour is unverified beyond type checking.
- The `better-sqlite3` fallback (used only on Node versions without built-in SQLite) is untested.
- Account recovery (forgotten password), email verification and password change are not implemented.
- Sessions last 7 days and cannot be revoked server-side other than by rotating the session key.
- Phase 1 placeholder pages (Library, Placement, Campus, Messages, Notifications, Profile, Settings) are still "coming soon".

## Next implementation task
Finish Stage 3: add a calendar (month and week navigation) that merges timetable classes, exams and assignment deadlines;
an `events` table (title, date, start/end, recurrence rule, reminder offset) with a migration `002_events.sql`;
recurrence expansion in `src/lib/schedule.ts` with tests; an in-app deadline notification centre; and a workload view
(hours committed per day).
