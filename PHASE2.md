# Phase 2 implementation checklist

## Baseline
- Existing React pages provide demo academic views, assignment and task storage, and a Groq Copilot with local document retrieval.
- Messages, settings, profile and notifications were placeholders.
- Timetables, subjects, examinations and most analytics used fixed sample records.

## Implementation stages
- [x] Browser-local student workspace, separate sample workspace and editable profile.
- [x] Editable subjects, grading scale, attendance, timetable, examinations and assignments.
- [x] Configurable dashboard, appearance and in-app reminders.
- [x] Study planning, analytics and personalized Copilot context.
- [x] Study material organization, summaries, revision prompts and document actions.
- [x] Automated calculation, retrieval and library tests, build and usage notes.

## Remaining work
- Production student accounts, server-side academic records and cross-device synchronization.
- Per-student document storage. The current local library is shared by the backend instance.
- Email and background push delivery, OCR, institutional integrations and official grade imports.
- Browser-based interaction and mobile layout verification.
- Full live Groq verification with a configured account.

## Scope
The existing login and storage are browser-local prototypes. A production multi-user service and institutional integrations require a separate backend design.

## Phase 2 update
- [x] Server accounts (scrypt-hashed passwords, expiring sessions) with student, faculty and HOD roles.
- [x] Server-side workspace storage with cross-device sync and conflict detection.
- [x] Per-student document library.
- [x] Department page: opt-in attendance overview, CSV export, notices.

Still open: email/push delivery, OCR, institutional integrations, official grade imports, a hosted database, HTTPS deployment and live Groq verification.
This supersedes the earlier notes on browser-local sign-in and the shared library. Documents uploaded before accounts existed have no owner and are hidden.

## Later additions
- [x] OCR for PNG/JPG notes (English; scanned PDFs are not covered).
- [x] Notice email when SMTP is configured; desktop alerts while the app is open.
- [x] CSV marks import.

Still open: background push, institutional integrations, hosted database and deployment. This replaces the earlier "still open" list.
