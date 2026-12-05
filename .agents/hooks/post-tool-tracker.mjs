import fs from 'node:fs';
import { clearDirty, logHarnessEvent } from '../../scripts/harness-lib.mjs';

function main() {
  let payload = {};
  try {
    const raw = fs.readFileSync(0, 'utf8').trim();
    if (raw) payload = JSON.parse(raw);
  } catch {
    process.stdout.write('{}\n');
    return;
  }

  try {
    const toolName = payload.toolCall?.name || '';
    const cmd = String(payload.toolCall?.args?.CommandLine || payload.toolCall?.args?.command || '');
    const succeeded = !payload.error;

    if (
      toolName === 'run_command' &&
      succeeded &&
      /(harness\.mjs|harness\.ps1)\s+verify\b/.test(cmd) &&
      !cmd.includes('--quick')
    ) {
      clearDirty();
      logHarnessEvent({ type: 'post_tool_verified', command: cmd });
    }
  } catch {
    // Never fail PostToolUse
  }

  process.stdout.write('{}\n');
}

main();
