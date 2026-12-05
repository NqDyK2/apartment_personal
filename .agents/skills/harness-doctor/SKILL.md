---
name: harness-doctor
description: >-
  Diagnoses agent mistakes, workflow friction, or verification gaps and upgrades the project harness
  (linters, hooks, skills, or rules) so the same class of failure never recurs. Use this skill when
  the user points out an agent error, asks to tighten guardrails, or wants a harness audit.
---

# Harness Doctor (Continuous Harness Evolution)

As a Harness Engineering partner, treat every agent mistake or manual human correction as a defect in the **harness**, not merely a one-off code bug.

## Step 1: Classify the Failure Mode
Identify which layer of `Agent = Model + Harness` allowed the issue:
1. **Mechanical Verification Gap**: Could a fast deterministic check in `scripts/harness.mjs`, a linter rule, a type constraint, or an automated test have caught this automatically?
2. **Hook / Guardrail Gap**: Did the agent run an unsafe command or stop prematurely without running verification (`.agents/hooks.json`)?
3. **Procedural Skill Gap**: Was a step missing or ambiguous in `.agents/skills/*/SKILL.md`?
4. **Feedforward Context Gap**: Was a domain term or invariant missing from [glossary-and-invariants.md](../../../docs/domain/glossary-and-invariants.md) or [AGENTS.md](../../../AGENTS.md)?

## Step 2: Prefer Deterministic Enforcement Over Prose
Apply the **Harness Leverage Hierarchy** (highest reliability & lowest token cost first):
1. **Best**: Static type / automated test / custom check in `scripts/harness.mjs` (0 prompt tokens, 100% deterministic).
2. **Good**: Lifecycle hook in `.agents/hooks.json` (blocks or forces self-correction automatically).
3. **Moderate**: Step update inside an on-demand `.agents/skills/<name>/SKILL.md` (progressive disclosure).
4. **Last Resort**: Adding a line to root [AGENTS.md](../../../AGENTS.md) (consumes context budget on every turn; keep root `AGENTS.md <= 150` lines).

## Step 3: Record & Upgrade
1. Append a structured incident entry:
   ```powershell
   node scripts/harness.mjs log-friction "<concise symptom summary>"
   ```
2. Fill in the root cause and applied harness upgrade in [friction-log.md](../../../docs/quality/friction-log.md).
3. Implement the harness upgrade (check, hook, skill, or doc) and run `node scripts/harness.mjs verify` to validate.
