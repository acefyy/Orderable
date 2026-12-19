# Orderable

Orderable helps small businesses in Pakistan review WhatsApp orders. Sellers link their WhatsApp via QR code or phone pairing code, monitor 1-to-1 customer chats (with per-chat mute toggles), review Groq AI-extracted orders alongside original messages, edit details, export CSVs, and copy or open suggested replies in WhatsApp. Orderable never sends replies automatically.

## Setup (Live Mode)

Use Node.js 22+ and npm.

1. Copy `.env.example` to `.env.local` and fill in your credentials:
   - `DATABASE_URL` — Neon PostgreSQL connection string
   - `BETTER_AUTH_SECRET` — random 32+ character string
   - `BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL` — e.g. `http://localhost:3000`
   - `GROQ_API_KEY` — server-only Groq API key for structured order extraction
   - `WORKER_INTERNAL_SECRET` — separate random 32+ character string shared between web & worker
2. Install dependencies and apply PostgreSQL migrations:

```sh
npm ci
npm run db:migrate
```

3. Start both the Next.js dashboard and the WhatsApp Baileys worker together:

```sh
npm run dev:all
```

4. Open `http://localhost:3000`, create your seller workspace at `/sign-up`, and link WhatsApp under **WhatsApp**.

## Project structure

| Directory | Contents |
| --- | --- |
| [app](app) | Next.js App Router pages and authenticated / internal API routes |
| [components/orderable](components/orderable) | Dashboard overview, order review drawer, WhatsApp linking, and chat monitoring |
| [components](components) | BoardUI primitives, data table, sidebar, and theme controls |
| [lib](lib) | Auth, session helpers, scoped PostgreSQL queries, Groq AI extraction, and ingestion pipeline |
| [drizzle](drizzle) | PostgreSQL migrations and schema snapshots |
| [worker](worker) | Standalone multi-seller Baileys WhatsApp worker HTTP service |
| [scripts](scripts) | Local multi-process dev runner (`dev-all.mjs`) |
| [styles](styles) | BoardUI theme tokens, typography, and global styles |
| [public/brand](public/brand) | Orderable logos and icons (light & dark variants) |

## Scripts

- `npm run dev` — Start the Next.js web app only.
- `npm run worker` — Start the Baileys WhatsApp worker only (port `4001` by default).
- `npm run dev:all` — Start both web app and WhatsApp worker together.
- `npm run db:generate` — Generate Drizzle SQL migrations after editing `lib/db/schema.ts`.
- `npm run db:migrate` — Apply migrations to `DATABASE_URL`.
- `npm run lint` — Run ESLint.
- `npm run typecheck` — Run Next.js typegen + TypeScript strict check.
- `npm run test` — Run the unit test suite (Node's built-in runner + tsx).
- `npm run db:seed` — Seed a demo seller (`demo@orderable.local` / `demo12345`) with sample orders. Requires `DATABASE_URL` and applied migrations.
- `npm run build` — Build for production.

## Deploying to Railway

The repo ships two services that share one codebase:

| Service | Config file | Start command | Health check |
| --- | --- | --- | --- |
| Web (Next.js) | `/railway.toml` | `npm run start` | `/api/health` |
| WhatsApp worker | `/railway.worker.toml` | `npm run worker` | `/health` |

1. Create a Neon PostgreSQL database and set `DATABASE_URL` on both services (the app uses Drizzle's Neon driver).
2. Deploy the **web** service from this repo. Railway reads `railway.toml`, runs `npm run db:migrate` as a pre-deploy step, then serves Next.js.
3. Add a second service from the same repo, and in its Settings set **Config-as-Code file** to `/railway.worker.toml`. The worker listens on Railway's injected `PORT` (falling back to `WORKER_PORT` locally).
4. Environment variables:
   - Both services: `DATABASE_URL`, `WORKER_INTERNAL_SECRET` (same value on both), `BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL` (public web URL).
   - Web only: `BETTER_AUTH_SECRET`, `GROQ_API_KEY`, `WORKER_URL` (the worker's private Railway URL, e.g. `http://orderable-worker.railway.internal:4001`).
   - Worker only: `WHATSAPP_AUTH_DIR` pointing at a mounted volume (e.g. `/data/whatsapp-auth`) so WhatsApp sessions survive redeploys.
5. Attach a persistent volume to the worker service and set `WHATSAPP_AUTH_DIR` to its mount path. Without it, every redeploy logs WhatsApp out and you must re-link.
6. Verify: the web `/api/health` returns 200, and the worker `/health` returns `{ "ok": true, "activeSessions": 0 }`.
