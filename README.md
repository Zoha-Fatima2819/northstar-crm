# Fullstack TypeScript Base

A production-oriented full-stack starter: **React 19 + Vite** on the frontend, **Express + TypeScript** on the API, shared contract types, and a complete **Docker + GitHub Actions** delivery setup.

```
.
├── apps/
│   ├── api/                 # Express API (health probes, logging, graceful shutdown)
│   │   ├── src/
│   │   ├── test/
│   │   └── Dockerfile
│   └── web/                 # React + Vite SPA
│       ├── src/
│       └── Dockerfile
├── packages/
│   └── shared/              # Types shared by API and web
├── .github/
│   ├── workflows/ci.yml     # Lint → typecheck → test → build → Docker
│   └── dependabot.yml
├── docker-compose.yml
└── package.json             # npm workspaces + root scripts
```

## Prerequisites

- Node.js **20+** (22 recommended)
- npm **10+**
- Docker Desktop / Docker Engine with Compose v2 (for container workflows)
- Git

## Local development

```bash
npm install
cp .env.example .env        # Windows: Copy-Item .env.example .env
npm run dev
```

- Web: <http://localhost:5173>
- API: <http://localhost:3000/api/health>

Vite proxies `/api` requests to the API, so the browser stays on one origin in development.

### API endpoints

| Method | Path                | Purpose                              |
| ------ | ------------------- | ------------------------------------ |
| GET    | `/api/health`       | Liveness probe                       |
| GET    | `/api/health/ready` | Readiness probe (extend with checks) |
| GET    | `/api/hello`        | Sample JSON endpoint                 |
| GET    | `/healthz`          | Alias that redirects to `/api/health`|

## Scripts

| Command              | Description                                        |
| -------------------- | -------------------------------------------------- |
| `npm run dev`        | Build shared types, run API and web with hot reload |
| `npm run build`      | Build shared package, API, and web for production  |
| `npm run typecheck`  | TypeScript checks across all workspaces            |
| `npm run lint`       | ESLint across the repo                             |
| `npm test`           | Vitest suite (API + web)                           |
| `npm run test:coverage -w @fullstack/api` | API tests with coverage           |
| `npm start`          | Run the compiled API (`apps/api/dist/index.js`)    |

## Docker

Build and run the full stack:

```bash
docker compose up --build
```

- Web (Nginx): <http://localhost:8080>
- API: <http://localhost:3000/api/health>

Both images use multi-stage builds:

- **API** — compiles TypeScript, prunes dev dependencies, runs as the non-root `node` user, ships a container healthcheck.
- **Web** — builds static assets, serves them from Nginx, proxies `/api` to the `api` service, adds cache and security headers.

Stop and remove:

```bash
docker compose down
```

## Configuration

Copy `.env.example` to `.env` for local runs. In containers, variables are supplied through Compose or your orchestrator.

| Variable      | Default                  | Description                                  |
| ------------- | ------------------------ | -------------------------------------------- |
| `NODE_ENV`    | `development`            | `development`, `test`, or `production`       |
| `PORT`        | `3000`                   | API listen port                              |
| `HOST`        | `0.0.0.0`                | API bind address                             |
| `LOG_LEVEL`   | `info`                   | Pino log level                               |
| `CORS_ORIGIN` | `http://localhost:5173`  | Comma-separated allowed origins, or `*`      |
| `APP_VERSION` | `1.0.0`                  | Version reported by health endpoints         |

Environment variables are validated with Zod at startup — the process exits with a clear error if configuration is invalid.

## CI/CD (GitHub Actions)

`.github/workflows/ci.yml` runs on every PR to `main`, on pushes to `main`, and on `v*.*.*` tags:

1. **verify** — `npm ci`, lint, typecheck, tests, production build.
2. **docker** — builds both images on every run (catches Dockerfile regressions on PRs) and pushes to GHCR only for non-PR events.

Pushed images are named:

```
ghcr.io/<owner>/<repo>-api:<tag>
ghcr.io/<owner>/<repo>-web:<tag>
```

Tags include the branch, PR number (built only), semantic versions (`v1.2.3` → `1.2.3`, `1.2`), `sha-<short>`, and `latest` on the default branch.

**First push checklist**

1. Create the repository on GitHub and push `main`.
2. Let the workflow run once; confirm both packages appear under **Packages** in the repo/org.
3. If packages should be pullable outside Actions, set package visibility to public or configure access.
4. Recommended: protect `main` and require the **verify** and **docker** checks before merge.

Pinned action versions can be kept current automatically by Dependabot (see `.github/dependabot.yml`).

## Production hardening checklist

Already included:

- Non-root API container, minimal Alpine runtime image
- Helmet security headers, CORS allow-list, body size limit
- Structured JSON logs (Pino) with request IDs and secret redaction
- Zod environment validation, graceful SIGTERM shutdown with timeout
- Separate liveness/readiness probes, container healthchecks
- Immutable asset caching and SPA fallback in Nginx

Next steps when you move to a real environment:

- Add a database/cache and implement dependency checks in `/api/health/ready`
- Store secrets in your platform's secret manager (never in the image)
- Add TLS termination and a WAF/CDN in front of the web container
- Add image scanning (Trivy/Grype) and signed images (cosign) to CI
- Add Kubernetes/Terraform manifests, or deploy the Compose stack to a single host
- Configure centralized logs, metrics, and alerting

## Testing

- API: `supertest` integration tests against the Express app (health, hello, request IDs, 404 shape)
- Web: Vitest + Testing Library (success and error states)

```bash
npm test
```

## License

MIT — use this base freely in commercial projects.
