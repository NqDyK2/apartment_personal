---
name: tdd-delivery
description: >-
  Implements an approved feature specification or bugfix in small verifiable slices using
  Red-Green-Refactor and Clean Architecture boundaries. Use this skill when writing or modifying
  application code for a feature in docs/specs/backlog.json.
---

# TDD Feature Delivery

Execute approved specs deterministically without breaking architectural boundaries or domain invariants.

## Pre-Flight Check
1. Confirm `project.stackSelected` is `true` in [harness.config.json](../../../harness.config.json). If `false`, pause and use the `architecture-gardener` skill with the user to lock the tech stack first.
2. Read the target `docs/specs/FEAT-XXX-*.md` and [overview.md](../../../docs/architecture/overview.md).
3. Update the feature's `status` to `"in_progress"` in [backlog.json](../../../docs/specs/backlog.json).

## Delivery Loop (Per Slice)
Deliver inside-out (`domain` -> `application` -> `infrastructure` -> `presentation`):

1. **Red (Write Failing Tests First)**:
   - Translate each `AC-*` scenario from the spec into unit/integration tests.
   - Include boundary cases: `0 VND`, large VND integers, `newIndex < oldIndex` meter errors, overlapping lease dates, and voided invoice immutability.
   - Run the test suite to confirm the new tests fail for the expected reason.
2. **Green (Minimal Clean Implementation)**:
   - Implement pure business rules inside `src/domain/` with zero framework or I/O imports.
   - Keep every source file `<= 400` lines (`guardrails.maxSourceFileLines`).
3. **Refactor & Mechanical Verify**:
   - Run full harness verification:
     ```powershell
     node scripts/harness.mjs verify
     ```
   - Fix any layer boundary violations, lint/type errors, or broken docs immediately. Never weaken tests or disable checks to pass.

## Completion Gate
1. Confirm all checkboxes in the spec's **Verification Strategy** are satisfied.
2. Set the feature `status` to `"done"` in [backlog.json](../../../docs/specs/backlog.json) and spec frontmatter.
3. Run `node scripts/harness.mjs verify` one final time before reporting completion.
