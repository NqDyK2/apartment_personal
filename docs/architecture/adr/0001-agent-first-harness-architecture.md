# ADR-0001: Agent-First Harness Architecture

- **Status**: Accepted
- **Date**: 2026-12-02
- **Deciders**: Project Owner (Harness Engineer)

## Context
This project serves dual goals:
1. Build a reliable, domain-accurate **Motel Management System** (Quản lý kinh doanh phòng trọ) tailored to real operations.
2. Practice **Harness Engineering** (`Agent = Model + Harness`), shifting human effort from manually typing boilerplate to designing feedforward context, procedural skills, architectural constraints, and automated verification loops.

Without a structured harness, AI coding agents suffer from context bloat, silent business-rule assumptions (especially around VND billing, deposits, and utility meters), architectural drift, and unverified edits.

## Decision
We adopt a **Stack-Agnostic Agent Harness** prior to writing application code:
1. **Progressive Disclosure**: Keep root [AGENTS.md](../../../AGENTS.md) concise (`<= 150` lines) as a routing map into `docs/` and `.agents/skills/`.
2. **Spec-Before-Code Workflow**: Track every feature in [backlog.json](../../specs/backlog.json) with an explicit spec in `docs/specs/` before implementation.
3. **Zero-Dependency Harness Runner**: Implement `scripts/harness.mjs` using standard Node.js (`ESM`) so structural checks, doc-link validation, and layer-boundary linting work immediately on Windows/Unix before any framework is installed.
4. **Balanced Lifecycle Hooks**: Configure `.agents/hooks.json` to inject session orientation (`SessionStart`), block destructive operations (`PreToolUse`), track verification runs (`PostToolUse`), and prevent unverified code edits from ending a turn silently (`Stop`).
5. **Continuous Harness Evolution**: Maintain [friction-log.md](../../quality/friction-log.md) so every agent mistake produces a durable rule, skill, test, or linter improvement.

## Consequences
- **Positive**: High agent reliability, clean domain boundaries, zero premature framework lock-in, and measurable growth in Harness Engineering skills.
- **Trade-offs**: Slight upfront ceremony (creating a short spec before coding), mitigated by CLI generators (`node scripts/harness.mjs new-spec`).
