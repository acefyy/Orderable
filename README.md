# Orderable

Orderable helps small businesses in Pakistan review WhatsApp orders. Sellers link their WhatsApp via QR code or phone pairing code, monitor 1-to-1 customer chats (with per-chat mute toggles), review Groq AI-extracted orders alongside original messages, edit details, export CSVs, and copy or open suggested replies in WhatsApp. Orderable never sends replies automatically. See the app's [privacy information](app/privacy/page.tsx) for what it stores, sends to Groq, and how account deletion works.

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

Email verification is optional. To enable it, create/configure a Resend sender and set both `RESEND_API_KEY` and `EMAIL_FROM` in `.env.local`. Leave both blank to run without email delivery; readiness does not require email.

## Project structure

| Directory | Contents |
| --- | --- |
| [app](app) | Next.js App Router pages and authenticated / internal API routes, including `/privacy` |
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
- `npm run db:seed` — Seed sample orders only after setting `SEED_DEMO_ALLOWED=true`, a separate disposable `SEED_DEMO_DATABASE_URL`, and a unique `SEED_DEMO_PASSWORD` of at least 12 characters. It refuses production and refuses to replace an existing demo account. Never point it at production or a shared database; retire any shared demo account manually after disconnecting its WhatsApp session.
- `npm run build` — Build for production.

## Deploying on a VPS (PM2 + Nginx)

Production target: `https://orderable.acefy.dev`, Node.js 22, existing Neon PostgreSQL, no Docker, no self-hosted PostgreSQL.

| Process | Managed by | Bind address | Port | Endpoint |
| --- | --- | --- | --- | --- |
| Next.js web | PM2 `orderable-web` | `127.0.0.1` | `3000` | Liveness `/api/health`; readiness `/api/ready` |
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

Edit `.env.local` with production values: Neon `DATABASE_URL`, `BETTER_AUTH_SECRET` (at least 32 characters), `GROQ_API_KEY`, and one shared `WORKER_INTERNAL_SECRET` (at least 32 characters). Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` to `https://orderable.acefy.dev`, `WORKER_URL=http://127.0.0.1:4001`, `WEB_INTERNAL_URL=http://127.0.0.1:3000`, and `WHATSAPP_AUTH_DIR=.worker-auth`. Email is optional: to enable verification email delivery, set both `RESEND_API_KEY` and `EMAIL_FROM` using a verified sender configured with Resend. If either is missing, email delivery is unavailable; email is not a readiness requirement. Restrict permissions:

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
curl -fsS http://127.0.0.1:3000/api/health        # process liveness only
curl -fsS http://127.0.0.1:3000/api/ready         # required config + live DB and worker
curl -fsS http://127.0.0.1:4001/health             # worker is loopback-only
curl -fsS https://orderable.acefy.dev/api/health
curl -i https://orderable.acefy.dev/api/ready      # 200 ready; 503 reports sanitized status checks
```

Then open `https://orderable.acefy.dev`, create the seller account, and link WhatsApp under **WhatsApp**.

## Release, backups, and recovery

Before each schema-changing release, take a database backup using the provider's supported snapshot or `pg_dump` path and store it outside the checkout in access-controlled storage. For a direct PostgreSQL connection, for example:

```sh
install -d -m 700 /var/backups/orderable
pg_dump "$DATABASE_URL" --format=custom --file="/var/backups/orderable/predeploy-$(date -u +%Y%m%dT%H%M%SZ).dump"
```

Check that the backup completed and periodically restore a copy into an isolated database. Keep backups out of the repository so they cannot be accidentally committed or included in a release snapshot. Backups may contain WhatsApp message text, customer details, account records, and order data; restrict access and apply the retention policy for your deployment.

To recover the worker, restart only `orderable-worker`, confirm its loopback `/health` endpoint responds, then check `/api/ready`. Keep `.worker-auth/` on persistent storage and do not run two workers against the same directory; it holds WhatsApp session credentials. Restore that directory only from a protected backup if it was lost, or reconnect WhatsApp if the session needs to be re-established.

For an application rollback, deploy the previous known-good revision and verify liveness, readiness, and worker status. A code rollback does not reverse database migrations. If a migration is incompatible with the previous release, restore the pre-deploy database backup to a controlled database restore target and follow your provider's recovery procedure before routing traffic back. Never test a restore against the live database.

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

## CI checks

GitHub Actions runs lint, typecheck, unit tests, migrations, and a production build. The migration job applies the committed Drizzle migrations to a fresh disposable PostgreSQL service using PostgreSQL wire protocol. The application runtime uses Neon’s HTTP adapter, so that service verifies migration DDL only; it does not stand in for or validate the Neon HTTP runtime path. Never point CI migration credentials at a shared or production database.

## Railway deployment (optional)

The repo also retains `railway.toml` and `railway.worker.toml` for Railway deployments (two services sharing one codebase, `npm run db:migrate` as a pre-deploy step, `/health` on the worker).
