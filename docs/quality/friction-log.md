# Harness Friction & Evolution Log (Nhật ký Cải tiến Harness)

> **Golden Principle of Harness Engineering**:
> *"Never correct an agent twice in chat for the same class of mistake. Every agent error is a signal that our Harness is missing a rule, a skill step, a test, or a mechanical check."*

Use `node scripts/harness.mjs log-friction "<short summary>"` or invoke the `harness-doctor` skill whenever an agent hallucinates, drifts from requirements, breaks boundaries, or wastes turns.

---

## Log Entries

### [2026-12-02] FRIC-000 — Baseline Harness Initialization (Example Entry)
- **Symptom (Hiện tượng)**: Raw coding agents tend to mix VND currency floats, skip edge cases in utility billing, and bloat root instruction files.
- **Root Cause Category**: `Missing Feedforward Constraint` | `Missing Verification Loop`
- **Harness Upgrade Applied (Giải pháp đóng gói vào Kit)**:
  - Enforced `<= 150` line cap on `AGENTS.md` via `scripts/harness.mjs`.
  - Documented Integer VND & Immutable Tariff invariants in [glossary-and-invariants.md](../domain/glossary-and-invariants.md).
  - Installed `PreToolUse` and `Stop` hooks in `.agents/hooks.json`.
- **Verification**: `node scripts/harness.mjs verify` passes.

### [2026-12-02] FRIC-001 — Stop Hook Fired While Background Verification Was Still Running
- **Symptom (Hiện tượng)**: When `node scripts/harness.mjs verify` ran asynchronously as a background task (`fullyIdle: false`), the `Stop` hook interrupted the wait turn because `dirty.json` had not been cleared yet.
- **Root Cause Category**: `Hook Gap`
- **Harness Upgrade Applied (Giải pháp đóng gói vào Kit)**:
  - Updated [stop-verifier.mjs](../../.agents/hooks/stop-verifier.mjs) to allow pausing when `payload.fullyIdle === false` so background verification tasks can complete naturally.
- **Verification**: `node scripts/harness.mjs verify` passes cleanly.

### [2026-12-02] FRIC-002 — Sandbox Socket & Windows Standalone Build Friction
- **Symptom (Hiện tượng)**: Inside the zero-network Windows terminal sandbox, TCP loopback socket binding (`supertest`) threw `connect EACCES 127.0.0.1` and Next.js `output: "standalone"` hit `EPERM: operation not permitted, mkdir` copying nested `node_modules`.
- **Root Cause Category**: `Mechanical Check Gap` | `Sandbox Compatibility`
- **Harness Upgrade Applied (Giải pháp đóng gói vào Kit)**:
  - Built in-memory Express HTTP test adapter (`apps/api/src/presentation/__tests__/test-http.ts`) so API integration tests run in `< 10ms` with zero TCP port binding inside any sandbox.
  - Scoped `output: "standalone"` to `NEXT_STANDALONE=true` in `apps/web/Dockerfile` while adding transient Windows `EPERM mkdir` retry in `scripts/harness-lib.mjs`.
- **Verification**: `node scripts/harness.mjs verify` passes 100% inside the sandbox.

### [2026-12-05] FRIC-003 — Room Payment Toggle Matched ENDED Tenancy Invoice by roomId
- **Symptom (Hiện tượng)**: After multiple tenant turnovers on Room `P1` in the same month, clicking "Chưa đóng / Đã đóng" on the room map updated an invoice belonging to an old `ENDED` tenancy instead of the current `ACTIVE` tenant's invoice.
- **Root Cause Category**: `Mechanical Check Gap` | `Query Scoping Bug`
- **Harness Upgrade Applied (Giải pháp đóng gói vào Kit)**:
  - Scoped `listMonthlyInvoicesForLandlord` strictly to `tenancies.status = 'ACTIVE'` and keyed UI lookups by `tenancyId` instead of `roomId`.
  - Added regression test `FRIC-003 regression` in `apps/api/src/presentation/__tests__/billing-and-payment.test.ts`.
- **Verification**: `node scripts/harness.mjs verify` passes.

### [2026-12-06] FRIC-004 — `harness verify` (`next build`) Overwrote Live `next dev` `.next` Directory
- **Symptom (Hiện tượng)**: After agent edits + `node scripts/harness.mjs verify`, refreshing the browser while `npm run dev` was running got stuck on `"Đang tải hóa đơn phòng của bạn..."` because `next build` overwrote `.next/` chunk manifests underneath the active `next dev` process, preventing client hydration.
- **Root Cause Category**: `Harness Verification Side-Effect` | `Client-Only Data Fetching`
- **Harness Upgrade Applied (Giải pháp đóng gói vào Kit)**:
  - Configured `distDir: process.env.NEXT_DIST_DIR || '.next'` in `apps/web/next.config.mjs` and injected `NEXT_DIST_DIR=.next-verify` inside `scripts/harness-lib.mjs` so verification builds never collide with a running `next dev` server.
  - Upgraded `/tenant/invoices` (`page.tsx`) to fetch initial data server-side via `cookies()`, eliminating the client loading flash completely.
- **Verification**: `node scripts/harness.mjs verify` passes cleanly into `.next-verify/`.
