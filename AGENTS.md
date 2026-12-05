# AGENTS.md — Motel Management System (Agent Harness Entrypoint)

> **Role of this file**: Navigation map & non-negotiable invariants. Keep under **150 lines** (`harness.config.json`). Detailed procedures live in `.agents/skills/` and domain/system docs live in `docs/`.

## 1. Project Context
- **Domain**: Quản lý kinh doanh phòng trọ tại Việt Nam (Residential Rental & Motel Operations).
- **Stage**: Fullstack Monorepo active (`Next.js` + `Node.js/Express` + `PostgreSQL/Drizzle` + `@motel/shared`, locked in [ADR-0002](./docs/architecture/adr/0002-select-fullstack-monorepo-and-deployment-stack.md)).
- **Language Policy**:
  - Technical instructions, code identifiers, commit messages, and architecture rules: **English**.
  - User communication, UI labels, domain examples, and business explanations: **Vietnamese** (preserving exact domain terminology in [glossary-and-invariants.md](./docs/domain/glossary-and-invariants.md)).

## 2. Standard Agent Operating Loop
1. **Orient**: Run `node scripts/harness.mjs status` or inspect [backlog.json](./docs/specs/backlog.json) to understand active specs and stack configuration.
2. **Specify Before Coding**: Never implement non-trivial business logic without an approved Spec in `docs/specs/` (use the `spec-driven-feature` skill).
3. **Deliver in Verifiable Slices**: Follow Red -> Green -> Refactor (use the `tdd-delivery` skill). Keep source files modular (`<= 400` lines).
4. **Verify Deterministically**: Always run `node scripts/harness.mjs verify` after modifying code, rules, skills, or docs before ending a turn.
5. **Evolve the Harness**: When a bug, hallucination, or repeated correction occurs, record it in [friction-log.md](./docs/quality/friction-log.md) and upgrade a rule, skill, or check (use the `harness-doctor` skill).

## 3. Golden Invariants (Non-Negotiable)
- **Financial & Utility Precision**:
  - Monetary amounts (`VND`) MUST be stored and calculated as **exact integers** (never IEEE-754 float arithmetic for currency).
  - Electricity (`điện`) and water (`nước`) calculations must trace back to immutable meter snapshots (`oldIndex <= newIndex`) and versioned tariff snapshots on each invoice.
- **Architectural Boundaries**:
  - `domain` layer has **zero** dependencies on frameworks, databases, HTTP/UI, or external SDKs (enforced mechanically by `harness.mjs verify`).
- **Safety & State Integrity**:
  - Never hard-delete financial ledgers, signed contracts (`Hợp đồng`), or issued invoices (`Hóa đơn`). Use explicit status transitions (`VOIDED`, `TERMINATED`) and adjustment entries.
  - Never commit secrets or bypass hooks/linters to make a check pass.

## 4. Knowledge Base Map (Progressive Disclosure)
Read only what your current task requires:
- **Human Engineer Guide**: [HARNESS_PLAYBOOK.md](./docs/HARNESS_PLAYBOOK.md)
- **Domain Glossary & Invariants**: [glossary-and-invariants.md](./docs/domain/glossary-and-invariants.md)
- **Architecture & Layer Boundaries**: [overview.md](./docs/architecture/overview.md) | [Deployment Guide](./docs/architecture/deployment-guide.md)
- **Architecture Decisions (ADRs)**: [0001-agent-first-harness-architecture.md](./docs/architecture/adr/0001-agent-first-harness-architecture.md) | [0002-select-fullstack-monorepo-and-deployment-stack.md](./docs/architecture/adr/0002-select-fullstack-monorepo-and-deployment-stack.md) | [ADR Template](./docs/architecture/adr/TEMPLATE.md)
- **Feature Ledger & Specs**: [backlog.json](./docs/specs/backlog.json) | [Spec Template](./docs/specs/TEMPLATE.md) | [Plan Template](./docs/plans/TEMPLATE.md)
- **Harness Friction & Evolution Log**: [friction-log.md](./docs/quality/friction-log.md)

## 5. Harness CLI Quick Reference
- `node scripts/harness.mjs status` — Inspect harness health, guardrail mode, and backlog summary.
- `node scripts/harness.mjs verify` — Run context-budget, doc-link, skill/hook schema, boundary, and app test checks.
- `node scripts/harness.mjs new-spec <slug> "<title>"` — Scaffold a feature spec and register it in `backlog.json`.
- `node scripts/harness.mjs new-adr "<title>"` — Create a numbered Architecture Decision Record.
- `node scripts/harness.mjs log-friction "<summary>"` — Log an agent/harness failure mode for continuous improvement.
