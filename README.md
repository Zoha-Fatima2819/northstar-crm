# Northstar CRM

A real small-team CRM you can run yourself. **React 19 + Vite** frontend, **Express 5 + TypeScript** API, **PostgreSQL** storage, email/password authentication with team roles, and **Docker Compose** deployment on a VPS with automatic HTTPS via **Caddy**.

Everything a small team needs to stop juggling spreadsheets:

- **Companies** — accounts, industry, website, owner, open-pipeline value.
- **Contacts** — people, linked to companies, with email/phone and notes.
- **Deals** — pipeline stages (`lead → qualified → proposal → won/lost`), value, currency, close date, owner.
- **Activities** — calls, emails, meetings, notes, and tasks; due dates; completion toggles; linked to company/contact/deal.
- **Dashboard** — totals, pipeline by stage, recent deals, next follow-ups.
- **Team** — invite teammates, **admin** vs **member** roles, disable/re-enable accounts, reset passwords (with last-admin protection).
- **Settings** — edit your name, change your password (signs out other devices).

```
.
├── apps/
│   ├── api/                 # Express API (pg + migrations, sessions, CRM routes)
│   └── web/                 # React + Vite SPA (React Router + TanStack Query)
├── packages/
│   └── shared/              # Types shared by API and web
├── scripts/                 # backup.sh / restore.sh
├── .github/workflows/ci.yml # lint → typecheck → test → build → Docker
├── docker-compose.yml       # local/self-hosted stack (db + api + web)
├── docker-compose.prod.yml  # production stack (db + api + web + Caddy TLS)
├── Caddyfile                # HTTPS reverse proxy config
├── package.json             # npm workspaces + root scripts
```

## Prerequisites

- **Docker** + **Docker Compose v2** (recommended; no Node.js needed on the host)
- _Or_, for non-container development: **Node.js 22+**, **npm 10+**, and a **PostgreSQL 14+** database

## Quick start (Docker)

```bash
cp .env.example .env
# edit .env: set POSTGRES_PASSWORD and SESSION_SECRET (openssl rand -hex 32)

docker compose up --build
```

- Web: <http://localhost:8080>
- API: <http://localhost:3000/api/health/ready>

A PostgreSQL container starts automatically, migrations run at API startup, and a named volume (`db-data`) persists your data. Stop with `docker compose down` (add `-v` to wipe the database volume).

> On Windows PowerShell use `Copy-Item .env.example .env` instead of `cp`.

## First-run setup

1. Open the web app. With an empty database it shows **Create the owner account**.
2. The **first registered account becomes the administrator (owner)**. Use a strong password (≥ 10 chars).
3. Add your team. Two options:
   - **Recommended:** an admin opens **Team → Add member**, sets a temporary password, and shares it privately; teammates change it from **Settings** after signing in.
   - **Self-service invites:** set `SIGNUP_CODE` in `.env`. Anyone with the code can then register; they become a `member`. Leave it empty to close public registration entirely.
4. Promote a second admin from **Team** for redundancy. The app always keeps at least one active admin and prevents you from locking yourself out.

## CRM usage

| Area | What you do |
| ---- | ----------- |
| **Dashboard** | Totals, pipeline by stage, recent deals, next follow-ups. |
| **Companies** | Add/edit/delete accounts; see contact count and open pipeline; assign an owner. |
| **Contacts** | Add people; link to a company; email/phone; assign an owner. |
| **Deals** | Track value + currency; move stage inline or in the editor; set expected close date; link company + contact; assign an owner. |
| **Activities** | Log calls/emails/meetings/notes/tasks; set due dates; link to company/contact/deal; mark complete; filter open/completed/all. |
| **Team** (admin) | Add members, change role, disable/enable, reset passwords. |
| **Settings** | Change display name; change password. |

Money is stored as **integer cents**; the UI formats currency. Deleting a company/contact/deal keeps your CRM intact by unlinking related records (`on delete set null`).

## Local development (Node.js)

A local PostgreSQL is required. The fastest way is the bundled `db` service:

```bash
docker compose up db -d            # just PostgreSQL on :5432
cp .env.example .env               # set DATABASE_URL + SESSION_SECRET
npm install
npm run dev                        # API :3000 + web :5173 (hot reload)
```

- Web: <http://localhost:5173> (Vite proxies `/api` → API)
- API: <http://localhost:3000/api/health>

## Scripts

| Command | Description |
| ------- | ----------- |
| `npm run dev` | Build shared types, run API + web with hot reload |
| `npm run build` | Build shared, API, and web for production |
| `npm run typecheck` | TypeScript checks across all workspaces |
| `npm run lint` | ESLint across the repo |
| `npm test` | Vitest suites (API integration + web) |
| `npm start` | Run the compiled API (`apps/api/dist/index.js`) |

## Configuration

Copy `.env.example` to `.env`. In containers, variables are supplied through Compose or your orchestrator. Environment is validated with Zod at startup — the process exits with a clear error if anything is invalid. **`SESSION_SECRET` is mandatory in production** and must not be the dev default.

| Variable | Default | Description |
| -------- | ------- | ----------- |
| `NODE_ENV` | `development` | `development`, `test`, or `production` |
| `PORT` | `3000` | API listen port |
| `HOST` | `0.0.0.0` | API bind address |
| `LOG_LEVEL` | `info` | Pino log level |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated allowed origins, or `*` |
| `APP_VERSION` | `1.0.0` | Version reported by health endpoints |
| `DATABASE_URL` | `postgres://crm:crm@localhost:5432/crm` | PostgreSQL connection string |
| `RUN_MIGRATIONS` | `true` | Apply embedded migrations at startup |
| `SESSION_SECRET` | _(dev default)_ | **Required in production.** `openssl rand -hex 32` |
| `SESSION_TTL_DAYS` | `30` | Session lifetime |
| `COOKIE_NAME` | `crm_session` | Session cookie name |
| `COOKIE_SECURE` | `false` | `true` when serving over HTTPS |
| `SIGNUP_CODE` | _(empty)_ | Invite code for post-owner registration; empty = closed |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `crm` / `crm` / `crm` | Compose `db` container + connection |

## API endpoints

All routes are under `/api`. Authenticated routes require a session cookie; `*` = admin only.

### Health

| Method | Path | Purpose |
| ------ | ---- | ------- |
| GET | `/api/health` | Liveness |
| GET | `/api/health/ready` | Readiness (checks database) |
| GET | `/healthz` | Alias → `/api/health` |

### Auth

| Method | Path | Purpose |
| ------ | ---- | ------- |
| GET | `/api/auth/setup` | `{ needsSetup }` — first account pending |
| POST | `/api/auth/register` | Create account (first = admin; others need `SIGNUP_CODE`) |
| POST | `/api/auth/login` | Email + password → session cookie |
| POST | `/api/auth/logout` | Destroy session |
| GET | `/api/auth/me` | Current user |
| PUT | `/api/auth/profile` | Update own name |
| POST | `/api/auth/change-password` | Change own password (signs out other devices) |

### CRM (authenticated)

| Resource | Endpoints |
| -------- | --------- |
| Companies | `GET/POST /api/companies`, `PUT/DELETE /api/companies/:id`, `?search=` |
| Contacts | `GET/POST /api/contacts`, `PUT/DELETE /api/contacts/:id`, `?search=` |
| Deals | `GET/POST /api/deals`, `PUT/DELETE /api/deals/:id`, `?search=&stage=` |
| Activities | `GET/POST /api/activities`, `PUT/DELETE /api/activities/:id`, `PATCH /api/activities/:id/complete`, `?filter=open\|completed\|all&search=` |
| Dashboard | `GET /api/dashboard` |

### Team (authenticated; `*` admin)

| Method | Path | Purpose |
| ------ | ---- | ------- |
| GET | `/api/users` | List team members |
| POST | `/api/users` * | Create member (name, email, password, role) |
| PATCH | `/api/users/:id` * | Change role / active / reset password (last-admin protected) |

## Security

- **Passwords**: `scrypt` (salted, constant-time verify). Passwords are never stored in plaintext or logged.
- **Sessions**: opaque random tokens; only a SHA-256 hash is stored in Postgres; `HttpOnly`, `SameSite=Lax`, `Secure` (when `COOKIE_SECURE=true`); sessions invalidated on logout, password change, disable, or admin reset.
- **Rate limiting** on `/api/auth/register` + `/api/auth/login`.
- **Helmet** security headers, CORS allow-list, 1 MB body limit, Zod validation on every input, non-root container, production `SESSION_SECRET` guard.

## Deploy on a VPS (Docker Compose + Caddy HTTPS)

A single Linux server running Docker. Example:

```bash
# 1. DNS: point crm.example.com at your server's public IP (A/AAAA record).

# 2. Install Docker + Compose v2 (see https://docs.docker.com/engine/install/).

# 3. Fetch the project
git clone <your-repo> /srv/northstar-crm && cd /srv/northstar-crm

# 4. Configure
cp .env.production.example .env.production
#   edit DOMAIN, POSTGRES_PASSWORD, SESSION_SECRET (openssl rand -hex 32), SIGNUP_CODE

# 5. Open ports 80 + 443 on your firewall/security group.

# 6. Build and start
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build

# 7. Watch logs
docker compose -f docker-compose.prod.yml --env-file .env.production logs -f
```

**Caddy** automatically provisions and renews Let's Encrypt TLS for `DOMAIN`. Only Caddy publishes ports (80/443); the API and PostgreSQL stay on the internal Docker network. `COOKIE_SECURE=true` is set for you. The app is then reachable at `https://crm.example.com`. Create your owner account on first visit.

**Update** to a new version:

```bash
git pull
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
# migrations run automatically at API startup
```

**Zero-downtime-ish / safe rollouts**: run `scripts/backup.sh` before upgrading (below).

## Backups & restore

The `db-data` volume holds your data. Backups are plain gzipped SQL dumps.

```bash
# Manual backup (writes backups/crm-<timestamp>.sql.gz, prunes >14 days)
./scripts/backup.sh

# Restore (stop the API first for a clean restore)
docker compose -f docker-compose.prod.yml --env-file .env.production stop api
./scripts/restore.sh backups/crm-20260101-023000.sql.gz
docker compose -f docker-compose.prod.yml --env-file .env.production start api
```

Automate daily backups with cron on the VPS:

```cron
30 2 * * * cd /srv/northstar-crm && ./scripts/backup.sh >> backups/backup.log 2>&1
```

Copy backups off the server (e.g. `rclone`, `rsync`, or object storage). Scripts honor `COMPOSE_FILE` / `ENV_FILE` overrides; they default to `docker-compose.prod.yml` + `.env.production`.

## CI/CD (GitHub Actions)

`.github/workflows/ci.yml` runs on PRs to `main`, pushes to `main`, and `v*.*.*` tags:

1. **verify** — spins up a real **PostgreSQL** service, then `npm ci`, lint, typecheck, **integration tests**, production build.
2. **docker** — builds both images (catches Dockerfile regressions) and pushes to GHCR on non-PR events.

## Testing

```bash
npm test
```

- **API**: Vitest + Supertest integration tests against a **real PostgreSQL** test database (`DATABASE_URL`, default `postgres://crm:crm@localhost:5432/crm_test`). The suite runs migrations, then exercises auth, invite/role logic, last-admin protection, all CRM endpoints, validation, and dashboard totals.
  Locally: `docker compose up db -d`, create a `crm_test` database, then `npm test`.
- **Web**: Vitest + Testing Library (auth gate + dashboard).

## Production hardening checklist

Already included: non-root API container, multi-stage Alpine images, Helmet, CORS allow-list, body limit, Pino JSON logs with request IDs + secret redaction, Zod env validation, graceful shutdown, separate liveness/readiness probes, container healthchecks, advisory-locked migrations, Caddy HTTPS + security headers, CSP-ready nginx for the SPA.

When hardening further: scan images (Trivy/Grype) in CI, store secrets in a secret manager, add centralized logs/metrics/alerting, and test your backup restore regularly.

## License

MIT.
