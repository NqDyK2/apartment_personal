# PLAN-XXX: Execution Plan for <FEAT-XXX>

- **Spec**: `docs/specs/FEAT-XXX-<slug>.md`
- **Status**: `ready` | `in_progress` | `completed`

## Architectural Touchpoints
- **Domain (`src/domain/`)**: Entities, value objects, pure calculators to create/modify.
- **Application (`src/application/`)**: Use-cases and ports.
- **Infrastructure (`src/infrastructure/`)**: Persistence / external adapters.
- **Presentation (`src/presentation/`)**: Routes, controllers, or UI views.

## Ordered Delivery Slices (Red -> Green -> Verify)
1. **Slice 1 — Domain Model & Pure Invariant Tests**
   - [ ] Write failing unit tests for AC-1..AC-N
   - [ ] Implement pure domain logic
   - [ ] Run `node scripts/harness.mjs verify`
2. **Slice 2 — Application Use-Case & Repository Port**
   - [ ] Write use-case tests with in-memory/mock port
   - [ ] Implement use-case orchestration
   - [ ] Run `node scripts/harness.mjs verify`
3. **Slice 3 — Infrastructure & Presentation Wiring**
   - [ ] Implement adapter & endpoint/UI
   - [ ] Run end-to-end verification & update `docs/specs/backlog.json`
