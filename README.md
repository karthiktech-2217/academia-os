# Academia OS

A personalized academic workspace built with React, TypeScript, Vite, Tailwind and a Node/Express study backend.

## Run locally

Install Node.js 20 or newer, then run `npm install` in the project folder.

Run `npm run dev`. It starts the backend and the website together and creates `.env` with staff invite codes on first run. Open the address printed by Vite. For a single-server build, run `npm start` and open http://localhost:8787.

For AI answers, configure `GROQ_API_KEY` and optionally `GROQ_MODEL` in the local `.env` file, then restart the backend. Library uploads accept readable PDF, TXT and Markdown files up to 8 MB. Scanned PDFs need OCR before upload. Long summaries may make multiple Groq requests.

## Student workspace

Open Student Settings to configure the academic profile, grading points and boundaries, attendance targets, assessment types, appearance, dashboard widgets, quick actions, reminders and study preferences.

Add subjects in My Academics before entering assignments, classes or exams. Attendance supports dated records and a target calculator. The timetable offers weekly templates, daily views and a dated weekly calendar. The planner suggests sessions using preferred study days and availability, with a preview before saving.

The dashboard and analytics use recorded data. Sample records live in a separate workspace accessible from Student Settings. Existing custom assignments and tasks are imported from the older browser storage when a workspace is first created.

## Storage and limitations

Sign in needs the backend. Accounts and synced workspaces are stored in `backend/data/platform.json` (or `ACADEMIA_DATA_DIR`), with a browser copy for offline edits. Each account has its own study library.

To allow staff sign-up, set `FACULTY_INVITE_CODE` and `HOD_INVITE_CODE` in `.env`. Attendance is managed through classes (see below). Use HTTPS before putting this on a network.

AI responses require a working Groq configuration. Document summaries process consecutive passages in batches and combine the results. General questions use keyword retrieval within the selected document when applicable.

Reminders appear inside the application. Email, background push, institutional integrations and OCR are not implemented. Timetable overlap checks conservatively flag overlapping times on the same weekday, including different recurrence patterns.

## Checks

Run `npm test`, `npm run typecheck` and `npm run build`. Tests use temporary library data and a simulated AI response. They do not call Groq.

See `PHASE2.md` for the implementation checklist and remaining work.

## Classes and attendance

Faculty or HOD create a class on the Department page and give students its join code. "Start attendance" shows a 6-digit code valid for 5 minutes; students enter it on the Attendance page. Faculty can correct any mark, export CSV and post assignments. A code can still be passed to an absent friend, so check the headcount before closing.
