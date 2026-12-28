# Free deployment: Vercel + Render + Neon

Use Render Free for the Node API and Neon Free for persistent data. Free plans
have usage limits. Render sleeps after inactivity and may take about a minute
to wake. Render Free local files are temporary, so configure Neon before use.

## 1. Database
Create a Free project at https://console.neon.tech/ and copy its PostgreSQL
connection string. Keep it private. The API creates its storage table on first
start. Use only one API instance with this storage adapter.

## 2. API
Create a Render Web Service from this GitHub repository. Select the Free
instance, Node runtime, build command `npm ci`, start command
`npm run backend:start`, and health check path `/api/health`. Alternatively,
use the included render.yaml Blueprint and confirm the Free plan.
Set these environment variables in Render:
- `ACADEMIA_DATABASE_URL` — Neon connection string
- `GROQ_API_KEY` — your Groq API key
- `GROQ_MODEL` — optional model override

Do not set ACADEMIA_DATA_DIR to a persistent disk path on Render Free.
After deployment, visit the service URL followed by `/api/health`. Expect
`ok: true` and `groqConfigured: true`.

## 3. Frontend
In the Vercel project settings set `ACADEMIA_BACKEND_URL` to the Render HTTPS
origin, without an /api suffix. Deploy the repository root using Vite.
The included vercel.mjs requires this variable at build time.
Redeploy and check /api/health on Vercel, then sign in, save a record, upload
a sample document and ask Copilot about it. Restart the API and confirm the
record and document remain available.

## Existing data
Local files are not automatically uploaded. Existing local platform.json and
knowledge-index.json remain untouched. If you need to import real records,
make a backup and arrange an explicit migration before importing anything.
The hosted database starts empty. Never commit .env or database URLs.

## Local development
Without ACADEMIA_DATABASE_URL the API continues to use the existing local
files. Run `npm run dev` as before. Free hosting and database quotas apply
independently of Groq usage limits.
