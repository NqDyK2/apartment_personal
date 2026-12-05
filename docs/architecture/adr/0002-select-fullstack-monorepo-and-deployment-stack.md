# ADR-0002: Select Fullstack Monorepo and Deployment Stack

- **Status**: Accepted
- **Date**: 2026-12-02
- **Deciders**: Project Owner (Harness Engineer)

## Context
We need a cohesive, production-ready, and agent-verifiable technology stack for the Motel Management System that satisfies:
1. **Frontend**: Next.js (modern App Router UI, responsive mobile/desktop experience for landlords and tenants).
2. **Backend**: Node.js & Express.js (explicit REST APIs, Clean Architecture separation for billing/lease invariants).
3. **Database**: Local PostgreSQL during development, with seamless migration and production portability.
4. **Deployment & Operations**: Frictionless local development (`1` command startup) and straightforward production deployment (VPS Docker Compose or Cloud PaaS like Vercel + Render/Railway).

## Options Considered
1. **Separate Repositories (`motel-web` + `motel-api`)**:
   - *Pros*: Independent git history.
   - *Cons*: High context-drift risk for AI agents; API DTO changes require manual sync across repos; harder atomic verification.
2. **NPM Workspaces Monorepo (`apps/web`, `apps/api`, `packages/shared`)**:
   - *Pros*: Native to `npm` (zero global tool installation); `@motel/shared` guarantees compile-time contract safety via **Zod + TypeScript**; one `node scripts/harness.mjs verify` command validates the entire system atomically.

## Decision
We adopt an **NPM Workspaces TypeScript Monorepo**:
- **Monorepo Layout**:
  - `packages/shared` (`@motel/shared`): Pure TypeScript + **Zod** schemas, DTO contracts, and integer `VND` domain primitives.
  - `apps/api` (`@motel/api`): **Node.js + Express 4/5-ready TypeScript** structured by Clean Architecture (`domain`, `application`, `infrastructure`, `presentation`), secured with `helmet`, `cors`, structured `pino` logs, and `zod` request validation.
  - `apps/web` (`@motel/web`): **Next.js (App Router + Tailwind CSS)** configured with `output: "standalone"` for lightweight container builds.
- **Database & Migrations**: **PostgreSQL** accessed via **Drizzle ORM (`drizzle-orm` + `pg` + `drizzle-kit`)** for SQL transparency, native integer/bigint `VND` precision, zero Windows binary-locking issues, and fast test execution.
- **Verification Toolchain**:
  - **Vitest** + **Supertest** for fast deterministic unit & API integration tests.
  - **TypeScript (`tsc`)** in strict mode across all workspaces.
  - **ESLint 9 (Flat Config)** across all workspaces.
- **Deployment & DevOps**:
  - Multi-stage `Dockerfile`s (`apps/api/Dockerfile`, `apps/web/Dockerfile`) + `docker-compose.prod.yml` (one-command fullstack + PostgreSQL production deployment with healthchecks) + `docker-compose.dev-db.yml` (optional fallback DB).
  - `.github/workflows/ci.yml` running `node scripts/harness.mjs verify` on every push/PR.

## Harness Impact (Crucial for Harness Engineering)
- [x] Set `project.stackSelected = true` and wire `lint`, `typecheck`, `test`, `build` in [harness.config.json](../../../harness.config.json).
- [x] Upgrade [harness-lib.mjs](../../../scripts/harness-lib.mjs) and [stop-verifier.mjs](../../../.agents/hooks/stop-verifier.mjs) to enforce multi-workspace file-size caps and cross-layer/cross-app import boundaries (`domain` cannot import `express`/`drizzle-orm`/`pg`; `web` cannot import `api` internals).
- [x] Synchronize [overview.md](../overview.md) with the monorepo layout.

## Consequences
- **Positive**: End-to-end type safety between Express and Next.js, sub-second domain tests, zero codegen lockups on Windows, and production Docker portability from day one.
- **Trade-offs**: Shared dependencies live at root `node_modules`; workspace package imports must go through `@motel/shared` public exports.
