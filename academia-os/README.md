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

## Enable the AI Study Copilot (optional)

1. Copy `.env.example` to `.env`.
2. Paste a Gemini API key into `VITE_GEMINI_API_KEY`.
3. Restart `npm run dev`.

Without a key the Copilot shows a clear "not configured" state. It never
fabricates answers.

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
- AI Study Copilot: Gemini-backed chat with your academic context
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
- Phase 3: RAG over uploaded notes with embeddings, QR and geolocation attendance,
  timetable auto-generation, real-time messaging with Socket.IO, PWA support
