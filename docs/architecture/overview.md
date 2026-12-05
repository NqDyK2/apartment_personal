# Architecture Overview & Agent Guardrails

## 1. Design Philosophy: Fullstack TypeScript Monorepo
This repository uses **NPM Workspaces** (`apps/*`, `packages/*`) optimized for **high-autonomy AI agent execution** and **one-command production deployment** (see [ADR-0002](./adr/0002-select-fullstack-monorepo-and-deployment-stack.md)).

```text
motel/
├── packages/
│   └── shared/                 # @motel/shared — Zod API contracts, VND money primitives, shared enums
├── apps/
│   ├── api/                    # @motel/api — Node.js + Express.js + Drizzle ORM (PostgreSQL)
│   │   └── src/
│   │       ├── domain/         # Pure entities, tariff calculators, lease & billing invariants
│   │       ├── application/    # Use-cases, ports (interfaces)
│   │       ├── infrastructure/ # PostgreSQL Drizzle schemas/repos, env config, logger
│   │       └── presentation/   # Express app, routes, controllers, error & validation middlewares
│   └── web/                    # @motel/web — Next.js App Router + Tailwind CSS (standalone build)
│       └── src/
│           ├── app/            # Next.js routes, layouts, server/client pages
│           ├── components/     # Reusable UI components
│           └── lib/            # Typed API client consuming @motel/shared contracts
├── docker-compose.prod.yml     # Production stack (PostgreSQL + API + Web + Healthchecks)
└── .github/workflows/ci.yml    # Automated CI running `node scripts/harness.mjs verify`
```

## 2. Dependency Direction Rules (Mechanically Enforced)
`scripts/harness.mjs verify` parses imports across workspaces against `architecture` rules in [harness.config.json](../../harness.config.json):

```text
apps/web  ────────────────────────▶  @motel/shared
apps/api/presentation ──▶ application ──▶ domain ──▶ @motel/shared (pure types/money only)
apps/api/infrastructure ─▶ application ──▶ domain
```

- **`apps/api/src/domain`**: Zero external framework/DB imports (`express`, `drizzle-orm`, `pg` are forbidden). 100% unit-testable in milliseconds without PostgreSQL running.
- **`apps/api/src/application`**: Orchestrates `domain` logic via abstract repository ports.
- **`apps/web`**: Communicates with `apps/api` strictly over HTTP using DTO schemas from `@motel/shared` (never imports internal files from `apps/api`).
- **`packages/shared`**: Pure contracts & VND primitives; cannot import from `apps/api` or `apps/web`.

## 3. File & Module Constraints
- **Max Source File Length**: `400` lines (`guardrails.maxSourceFileLines`). Split large routers, schemas, or pages by feature capability.
- **Root `AGENTS.md` Budget**: `150` lines max (`guardrails.maxAgentsMdLines`). Add scoped `AGENTS.md` inside `apps/api/` or `apps/web/` only when stack-specific instructions grow.

## 4. Local Development & Deployment Commands
- `npm run dev` — Starts both Express API (`http://localhost:4000`) and Next.js Web (`http://localhost:3000`) concurrently.
- `npm run db:generate` / `npm run db:migrate` — Generates and applies SQL migrations to local PostgreSQL (`DATABASE_URL` in `.env`).
- `node scripts/harness.mjs verify` — Runs structural checks + `lint` + `typecheck` + `test` + `build`.
- `docker compose -f docker-compose.prod.yml up -d --build` — Deploys the full containerized stack in production.
