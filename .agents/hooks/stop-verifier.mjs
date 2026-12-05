import fs from 'node:fs';
import {
  loadConfig,
  getConfiguredSourceRoots,
  getDirtyState,
  clearDirty,
  verifyRepo,
  logHarnessEvent,
} from '../../scripts/harness-lib.mjs';

function allowStop() {
  process.stdout.write(JSON.stringify({ decision: 'allow_stop' }) + '\n');
}

function main() {
  let payload = {};
  try {
    const raw = fs.readFileSync(0, 'utf8').trim();
    if (raw) payload = JSON.parse(raw);
  } catch {
    allowStop();
    return;
  }

  try {
    if (
      payload.continuationActive ||
      payload.fullyIdle === false ||
      payload.terminationReason !== 'NO_TOOL_CALL'
    ) {
      allowStop();
      return;
    }

    const config = loadConfig();
    const mode = config.guardrails?.mode || 'balanced';
    if (mode === 'observe') {
      allowStop();
      return;
    }

    const dirty = getDirtyState();
    if (!dirty.dirty) {
      allowStop();
      return;
    }

    if (mode === 'strict') {
      logHarnessEvent({ type: 'stop_blocked_strict', files: dirty.files });
      process.stdout.write(
        JSON.stringify({
          decision: 'continue',
          reason: `[Harness Strict Gate] Workspace files were modified (${dirty.files.join(', ')}) since the last verification. Run \`node scripts/harness.mjs verify\` and ensure all checks pass before finishing.`,
        }) + '\n'
      );
      return;
    }

    const quick = verifyRepo({ quick: true });
    if (!quick.ok) {
      logHarnessEvent({ type: 'stop_blocked_structural', errors: quick.errors });
      process.stdout.write(
        JSON.stringify({
          decision: 'continue',
          reason:
            `[Harness Balanced Gate] Structural verification found issue(s):\n- ` +
            quick.errors.join('\n- ') +
            `\nPlease fix them and run \`node scripts/harness.mjs verify\`.`,
        }) + '\n'
      );
      return;
    }

    const roots = getConfiguredSourceRoots(config).map((r) => `${r}/`);
    const touchedAppCode = (dirty.files || []).some((f) => roots.some((prefix) => f.startsWith(prefix)));
    if (config.project?.stackSelected && touchedAppCode) {
      logHarnessEvent({ type: 'stop_blocked_unverified_src', files: dirty.files });
      process.stdout.write(
        JSON.stringify({
          decision: 'continue',
          reason: `[Harness Balanced Gate] Application source files were modified without running full verification. Run \`node scripts/harness.mjs verify\` before finishing.`,
        }) + '\n'
      );
      return;
    }

    clearDirty();
    allowStop();
  } catch {
    allowStop();
  }
}

main();
