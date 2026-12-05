import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, loadConfig, markDirty, logHarnessEvent } from '../../scripts/harness-lib.mjs';

const DESTRUCTIVE_PATTERNS = [
  { regex: /\bgit\s+push\b[^\n]*(\s--force\b|\s-f\b)/i, label: 'force git push' },
  { regex: /\bgit\s+reset\s+--hard\b/i, label: 'git reset --hard' },
  { regex: /\bgit\s+clean\s+-[a-z]*f/i, label: 'git clean -f' },
  { regex: /\bDROP\s+(DATABASE|SCHEMA|TABLE)\b/i, label: 'SQL DROP statement' },
  { regex: /\bTRUNCATE\s+TABLE\b/i, label: 'SQL TRUNCATE TABLE' },
  { regex: /\brm\s+-rf\s+(\/|~|\.\.|\*)/i, label: 'destructive rm -rf' },
];

function main() {
  let payload = {};
  try {
    const raw = fs.readFileSync(0, 'utf8').trim();
    if (raw) payload = JSON.parse(raw);
  } catch {
    process.stdout.write(JSON.stringify({ decision: 'allow' }) + '\n');
    return;
  }

  try {
    const config = loadConfig();
    const mode = config.guardrails?.mode || 'balanced';
    const toolName = payload.toolCall?.name || '';
    const args = payload.toolCall?.args || {};

    if (toolName === 'run_command') {
      const cmd = String(args.CommandLine || args.command || '');
      for (const rule of DESTRUCTIVE_PATTERNS) {
        if (rule.regex.test(cmd)) {
          logHarnessEvent({ type: 'pre_tool_blocked', toolName, label: rule.label });
          if (mode !== 'observe') {
            process.stdout.write(
              JSON.stringify({
                decision: 'deny',
                reason: `[Harness Safety Gate] Blocked destructive command (${rule.label}). Ask the user before executing destructive state operations.`,
              }) + '\n'
            );
            return;
          }
        }
      }
    }

    if (toolName === 'write_file' || toolName === 'edit_file') {
      const target = String(args.Path || args.TargetFile || '');
      if (target) {
        const resolved = path.resolve(target);
        const rel = path.relative(REPO_ROOT, resolved).replace(/\\/g, '/');
        const insideRepo = !rel.startsWith('..') && !path.isAbsolute(rel);

        if (insideRepo) {
          markDirty(resolved);
          const protectedFiles = config.guardrails?.protectedFiles || [];
          if (mode !== 'observe' && protectedFiles.includes(rel)) {
            logHarnessEvent({ type: 'pre_tool_ask_protected', file: rel });
            process.stdout.write(
              JSON.stringify({
                decision: 'ask',
                reason: `[Harness Protected File] "${rel}" is protected by harness.config.json and requires confirmation.`,
              }) + '\n'
            );
            return;
          }
        }
      }
    }

    process.stdout.write(JSON.stringify({ decision: 'allow' }) + '\n');
  } catch {
    process.stdout.write(JSON.stringify({ decision: 'allow' }) + '\n');
  }
}

main();
