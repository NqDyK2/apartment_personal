import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, loadConfig, readJson, logHarnessEvent } from '../../scripts/harness-lib.mjs';

function main() {
  let payload = {};
  try {
    const raw = fs.readFileSync(0, 'utf8').trim();
    if (raw) payload = JSON.parse(raw);
  } catch {
    // Ignore empty/invalid stdin
  }

  try {
    const config = loadConfig();
    const backlogPath = path.join(REPO_ROOT, 'docs', 'specs', 'backlog.json');
    const backlog = fs.existsSync(backlogPath) ? readJson(backlogPath) : { features: [] };
    const active = (backlog.features || [])
      .filter((f) => f.status === 'in_progress' || f.status === 'approved')
      .map((f) => `${f.id} (${f.status})`);

    logHarnessEvent({
      type: 'session_start',
      conversationId: payload.conversationId || null,
      modelName: payload.modelName || null,
    });

    const summary = [
      `[Motel Harness Active] Mode=${config.guardrails.mode} | StackSelected=${Boolean(config.project.stackSelected)}`,
      `Active Specs: ${active.length > 0 ? active.join(', ') : 'None (ready for next feature spec)'}. Follow AGENTS.md & .agents/skills/.`,
    ].join(' — ');

    process.stdout.write(
      JSON.stringify({
        injectSteps: [
          {
            systemMessage: {
              systemMessage: summary,
            },
          },
        ],
      }) + '\n'
    );
  } catch {
    process.stdout.write('{}\n');
  }
}

main();
