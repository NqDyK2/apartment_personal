---
name: spec-driven-feature
description: >-
  Transforms a raw motel business idea or feature request into a structured specification,
  edge-case matrix, and backlog entry before coding. Use this skill whenever the user introduces
  a new feature, workflow, or domain rule for the motel management project.
---

# Spec-Driven Feature Decomposition

Follow this procedure whenever the user describes a new feature or business rule so no motel domain assumptions are silently invented in code.

## Step 1: Context & Domain Check
1. Read [glossary-and-invariants.md](../../../docs/domain/glossary-and-invariants.md) and [backlog.json](../../../docs/specs/backlog.json).
2. Check whether `project.stackSelected` is `true` in [harness.config.json](../../../harness.config.json). Note that specs can be authored even before the tech stack is chosen.

## Step 2: Surface Motel-Specific Ambiguities
Before writing the spec, check if any domain edge cases are underspecified and ask concise clarifying questions (using `ask_question` when multiple choices exist):
- **Pricing & Billing**: Flat rate vs tiered (`bậc thang`) vs per-capita (`đầu người`)? Pro-rata rounding rule (`làm tròn hàng nghìn VND`) when moving in/out mid-cycle?
- **State Lifecycle**: What happens on cancellation, mid-lease room transfer (`chuyển phòng`), overdue debt (`công nợ kỳ trước`), or meter replacement (`thay đồng hồ`)?
- **Permissions & Audit**: Who can trigger this action (Landlord `Chủ trọ`, Manager `Quản lý`, Tenant `Khách thuê`) and what audit trail is kept?

## Step 3: Scaffold & Author the Specification
1. Run the generator to allocate the next `FEAT-XXX` ID and register it in `backlog.json`:
   ```powershell
   node scripts/harness.mjs new-spec <kebab-slug> "<Feature Title>"
   ```
2. Edit the generated `docs/specs/FEAT-XXX-<kebab-slug>.md` using [TEMPLATE.md](../../../docs/specs/TEMPLATE.md) structure:
   - Write concrete `Given / When / Then` rows in **Acceptance Criteria & Edge Cases** (include happy path, boundary math in integer VND, and invalid state rejection).
   - If new domain terms or invariants were discovered, append them to [glossary-and-invariants.md](../../../docs/domain/glossary-and-invariants.md).
3. For multi-layer features, optionally create an execution plan in `docs/plans/PLAN-XXX.md` from [TEMPLATE.md](../../../docs/plans/TEMPLATE.md).

## Step 4: Validate & Gate
1. Run `node scripts/harness.mjs verify` to ensure all Markdown links and `backlog.json` entries are valid.
2. Present the spec link to the user for review and wait for approval (`status: "approved"`) before starting implementation with `tdd-delivery`.
