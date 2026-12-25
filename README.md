# ACADEMIA OS - Phase 1 (Student Experience)

A premium academic dashboard built with React, Vite, TypeScript, Tailwind CSS,
Recharts, Framer Motion and React Router.

## Run it in VS Code

1. Unzip the folder and open it in VS Code (File > Open Folder).
2. Open the terminal (Ctrl + `) and run:

   ```bash
   npm install
   npm run dev
   ```

3. Open http://localhost:5173 (it may open automatically).

**Login:** enter any valid email and a password of 6+ characters. This is a
demo login only; real authentication (Supabase) is planned for Phase 2.

## Run the Groq backend

The AI Study Copilot sends chat requests to the local Express backend. The Groq
API key stays server-side and is never exposed through a `VITE_` variable.

1. Create a key at https://console.groq.com/keys.
2. Add `GROQ_API_KEY`, `GROQ_MODEL=openai/gpt-oss-20b`, and `PORT=8787` to your
   existing `.env` file. Keep the key private.
3. Start or restart the backend with `npm run backend:dev`; run the website with
   `npm run dev`. Vite forwards `/api` calls to the backend.

The existing demo login, student data, and localStorage persistence are not
server authentication or a database.

## Copilot study library (RAG)

In the AI Study Copilot, choose **Add study material** and upload a PDF, TXT or
Markdown file (maximum 8 MB). The backend extracts readable text and keeps it in
`backend/data/knowledge-index.json` on this computer. At question time, local
keyword retrieval selects relevant sections; Groq receives those sections and
generates a cited answer. Document upload and search do not call Gemini or any
embedding API. Scanned image PDFs need OCR first. This starter retriever uses
keyword matching, so it may miss a relevant passage when the question uses very
different wording. The library is single-computer storage with no sign-in,
per-student permissions, or cloud backup.

## What is in Phase 1

- Overview dashboard with SGPA/CGPA, attendance, credits, deadlines, timetable,
  tasks (add / complete / delete) and announcements
- Academics: SGPA calculator, CGPA what-if slider, subject comparison chart,
  semester history, printable transcript
- Attendance: per-subject tracking, shortage warnings and a "can I miss / must
  attend" calculator
- Timetable: weekly grid, daily schedule and conflict detection
- Assignments: search, filters, smart priority ranking, submission tracking,
  create and delete
- Examinations: countdown list
- AI Study Copilot: Groq-backed chat with academic context and local study-note retrieval
- Learning Analytics: subject risk radar (rule-based, explained) and study-hours heatmap
- Ctrl + K command palette, dark/light mode, collapsible sidebar, responsive layout

All numbers come from `src/data/demo.ts` and are labeled "Demo data" in the UI.
Replace that file with a real API later.

## Project structure

```
src/
  data/demo.ts        Demo student data (swap for API calls later)
  lib/calc.ts         SGPA/CGPA, attendance math, priority scoring
  store.tsx           Global state (persisted to localStorage)
  components/         Layout, command palette, UI primitives
  pages/              One file per section
  nav.ts              Navigation definition
  App.tsx             Routes and auth gate
```

## Roadmap

- Phase 2: Faculty portal, Admin/HOD portal, Supabase auth and Postgres,
  Express API, file uploads to Supabase storage
- Phase 2: Faculty portal, Admin/HOD portal, Supabase auth and Postgres,
  multi-user document storage/permissions, OCR, QR and geolocation attendance,
  timetable auto-generation, real-time messaging with Socket.IO, PWA support


