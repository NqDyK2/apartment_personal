---
name: architecture-gardener
description: >-
  Manages tech stack onboarding, Architecture Decision Records (ADRs), harness.config.json command
  wiring, and documentation drift cleanup. Use this skill when choosing or changing frameworks,
  making architectural decisions, or auditing repository hygiene.
---

# Architecture & Documentation Gardener

Keep the codebase structure, `harness.config.json`, and `docs/` synchronized as a single source of truth.

## Workflow A: Onboarding or Changing the Tech Stack
1. Discuss trade-offs with the user (runtime, database, ORM, test runner, UI framework) if not yet decided.
2. Scaffold a new ADR:
   ```powershell
   node scripts/harness.mjs new-adr "select-application-tech-stack"
   ```
3. Document the chosen stack and its Harness Impact in the generated `docs/architecture/adr/000X-*.md` (referencing [TEMPLATE.md](../../../docs/architecture/adr/TEMPLATE.md)).
4. Scaffold the project skeleton (`src/domain`, `src/application`, `src/infrastructure`, `src/presentation`) and configure fast, non-interactive commands in [harness.config.json](../../../harness.config.json):
   - Set `"stackSelected": true`
   - Set `"lint"`, `"typecheck"`, `"test"`, and `"build"` (ensure test commands exit cleanly without watch-mode).
5. Run `node scripts/harness.mjs verify` to confirm all plugged-in commands pass end-to-end.

## Workflow B: Periodic Entropy & Drift Cleanup
1. Run `node scripts/harness.mjs verify` to check `AGENTS.md` line budget, dead Markdown links, skill frontmatter, and layer boundaries.
2. Audit `docs/specs/backlog.json` against actual `docs/specs/FEAT-*.md` files so statuses match reality.
3. Ensure [overview.md](../../../docs/architecture/overview.md) and `architecture.layerRules` in [harness.config.json](../../../harness.config.json) accurately reflect actual folder names under `src/`.
