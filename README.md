# Academia OS

A personalized academic workspace built with React, TypeScript, Vite, Tailwind and a Node/Express study backend.

## Run locally

Install Node.js 20 or newer, then run `npm install` in the project folder.

Start the backend with `npm run backend:dev` and the frontend in another terminal with `npm run dev`. Open the address printed by Vite.

For AI answers, configure `GROQ_API_KEY` and optionally `GROQ_MODEL` in the local `.env` file, then restart the backend. Library uploads accept readable PDF, TXT and Markdown files up to 8 MB. Scanned PDFs need OCR before upload. Long summaries may make multiple Groq requests.

## Student workspace

Open Student Settings to configure the academic profile, grading points and boundaries, attendance targets, assessment types, appearance, dashboard widgets, quick actions, reminders and study preferences.

Add subjects in My Academics before entering assignments, classes or exams. Attendance supports dated records and a target calculator. The timetable offers weekly templates, daily views and a dated weekly calendar. The planner suggests sessions using preferred study days and availability, with a preview before saving.

The dashboard and analytics use recorded data. Sample records live in a separate workspace accessible from Student Settings. Existing custom assignments and tasks are imported from the older browser storage when a workspace is first created.

## Storage and limitations

Student records and preferences are saved in the current browser's local storage. The prototype sign-in selects a browser-local workspace by email. It does not provide a production account service or sync records across devices.

Study documents are stored on the backend computer in `backend/data/knowledge-index.json` by default. Set `ACADEMIA_DATA_DIR` to use a different directory. The library is shared by this local backend instance, including sample mode. It does not provide separate student accounts or cloud storage.

AI responses require a working Groq configuration. Document summaries process consecutive passages in batches and combine the results. General questions use keyword retrieval within the selected document when applicable.

Reminders appear inside the application. Email, background push, institutional integrations and OCR are not implemented. Timetable overlap checks conservatively flag overlapping times on the same weekday, including different recurrence patterns.

## Checks

Run `npm test`, `npm run typecheck` and `npm run build`. Tests use temporary library data and a simulated AI response. They do not call Groq.

See `PHASE2.md` for the implementation checklist and remaining work.
