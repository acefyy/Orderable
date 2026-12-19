# Orderable

Orderable helps small businesses in Pakistan review WhatsApp orders. Sellers link their WhatsApp via QR code or phone pairing code, monitor 1-to-1 customer chats (with per-chat mute toggles), review Groq AI-extracted orders alongside original messages, edit details, export CSVs, and copy or open suggested replies in WhatsApp. Orderable never sends replies automatically.

## Local setup

Use Node.js 22+ and npm.

1. Copy `.env.example` to `.env.local` and fill in your credentials. For local development set `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` to `http://localhost:3000`.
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
| [deploy/nginx](deploy/nginx) | Nginx reverse-proxy config for `orderable.acefy.dev` |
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

## Deploying on a VPS (PM2 + Nginx)

Production target: `https://orderable.acefy.dev`, Node.js 22, existing Neon PostgreSQL, no Docker, no self-hosted PostgreSQL.

| Process | Managed by | Bind address | Port | Health check |
| --- | --- | --- | --- | --- |
| Next.js web | PM2 `orderable-web` | `127.0.0.1` | `3000` | `/api/health` |
| WhatsApp worker | PM2 `orderable-worker` | `127.0.0.1` | `4001` | `/health` (loopback only) |

Nginx terminates HTTPS and proxies public traffic to `127.0.0.1:3000`. `/api/internal/` is blocked at the edge; the worker calls the web app directly over loopback via `WEB_INTERNAL_URL`.

### 1. Prepare the server

```sh
# Node.js 22
node -v   # should be v22.x

# Clone and install
cd /var/www/orderable
git clone https://github.com/acefyy/Orderable.git .
npm ci
cp .env.example .env.local
```

Edit `.env.local` with the production values (Neon `DATABASE_URL`, `BETTER_AUTH_SECRET`, `GROQ_API_KEY`, and one shared `WORKER_INTERNAL_SECRET` of 32+ characters). Keep `BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL` as `https://orderable.acefy.dev`, `WORKER_URL=http://127.0.0.1:4001`, `WEB_INTERNAL_URL=http://127.0.0.1:3000`, and `WHATSAPP_AUTH_DIR=.worker-auth`. Restrict permissions:

```sh
chmod 600 .env.local
mkdir -p .worker-auth
chmod 700 .worker-auth
```

### 2. Build and migrate

```sh
npm run db:migrate
npm run build
```

### 3. Start the two Orderable processes with PM2

`ecosystem.config.cjs` defines only `orderable-web` and `orderable-worker`. It never modifies other PM2 apps (such as Flamey). **Do not run `pm2 delete all` / `pm2 reload all` on a shared PM2 daemon** — target the Orderable names explicitly.

```sh
pm2 start ecosystem.config.cjs
pm2 save
pm2 status
```

Useful commands:

```sh
pm2 logs orderable-web
pm2 logs orderable-worker
pm2 reload ecosystem.config.cjs --only orderable-web
pm2 restart ecosystem.config.cjs --only orderable-worker
```

The worker is single-instance: it takes a PID lock at `.worker-auth/.worker.lock` and refuses to start a second copy, and it binds only to `127.0.0.1:4001`.

### 4. Nginx + HTTPS

```sh
sudo cp deploy/nginx/orderable.acefy.dev.conf /etc/nginx/sites-available/orderable.acefy.dev.conf
sudo ln -sf /etc/nginx/sites-available/orderable.acefy.dev.conf /etc/nginx/sites-enabled/
sudo mkdir -p /var/www/certbot
sudo certbot certonly --webroot -w /var/www/certbot -d orderable.acefy.dev
sudo nginx -t && sudo systemctl reload nginx
```

Ensure DNS for `orderable.acefy.dev` points to the VPS and ports 80/443 are open.

### 5. Verify

```sh
curl -fsS http://127.0.0.1:3000/api/health
curl -fsS http://127.0.0.1:4001/health          # worker is loopback-only
curl -fsS https://orderable.acefy.dev/api/health
```

Then open `https://orderable.acefy.dev`, create the seller account, and link WhatsApp under **WhatsApp**.

### Updating the deployment

```sh
cd /var/www/orderable
git pull
npm ci
npm run db:migrate
npm run build
pm2 reload ecosystem.config.cjs --only orderable-web
pm2 restart ecosystem.config.cjs --only orderable-worker
```

Keep `.worker-auth/` on disk (it is gitignored) so linked WhatsApp sessions survive updates and restarts. Do not run two workers for the same `.worker-auth` directory.

## Railway deployment (optional)

The repo also retains `railway.toml` and `railway.worker.toml` for Railway deployments (two services sharing one codebase, `npm run db:migrate` as a pre-deploy step, `/health` on the worker).
