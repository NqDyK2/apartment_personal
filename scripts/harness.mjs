#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  REPO_ROOT,
  EVENTS_LOG,
  loadConfig,
  readJson,
  writeJson,
  getDirtyState,
  verifyRepo,
} from './harness-lib.mjs';

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function slugify(input) {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function printStatus() {
  const config = loadConfig();
  const dirty = getDirtyState();
  const backlogPath = path.join(REPO_ROOT, 'docs', 'specs', 'backlog.json');
  const backlog = fs.existsSync(backlogPath) ? readJson(backlogPath) : { features: [] };

  const agentsPath = path.join(REPO_ROOT, 'AGENTS.md');
  const agentsLines = fs.existsSync(agentsPath)
    ? fs.readFileSync(agentsPath, 'utf8').split(/\r?\n/).length
    : 0;

  const skillsDir = path.join(REPO_ROOT, '.agents', 'skills');
  const skills = fs.existsSync(skillsDir)
    ? fs
        .readdirSync(skillsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
    : [];

  const hooksPath = path.join(REPO_ROOT, '.agents', 'hooks.json');
  const hooks = fs.existsSync(hooksPath) ? Object.keys(readJson(hooksPath)) : [];

  const frictionPath = path.join(REPO_ROOT, 'docs', 'quality', 'friction-log.md');
  const frictionMatches = fs.existsSync(frictionPath)
    ? fs.readFileSync(frictionPath, 'utf8').match(/FRIC-\d+/g) || []
    : [];
  const uniqueFriction = new Set(frictionMatches).size;

  const eventLines = fs.existsSync(EVENTS_LOG)
    ? fs
        .readFileSync(EVENTS_LOG, 'utf8')
        .split(/\r?\n/)
        .filter(Boolean).length
    : 0;

  const counts = { done: 0, in_progress: 0, approved: 0, draft: 0 };
  for (const f of backlog.features || []) {
    counts[f.status] = (counts[f.status] || 0) + 1;
  }

  console.log('=== MOTEL AGENT HARNESS STATUS ===');
  console.log(`Project        : ${config.project.name} (${config.project.domain})`);
  console.log(`Stack Selected : ${config.project.stackSelected ? 'YES' : 'NO (Stack-agnostic phase)'}`);
  console.log(`Guardrail Mode : ${config.guardrails.mode.toUpperCase()}`);
  console.log(`Workspace State: ${dirty.dirty ? `DIRTY (${dirty.files.length} unverified file(s))` : 'CLEAN'}`);
  console.log(`AGENTS.md Size : ${agentsLines} / ${config.guardrails.maxAgentsMdLines} lines`);
  console.log(`Skills (${skills.length})     : ${skills.join(', ') || 'none'}`);
  console.log(`Hooks (${hooks.length})      : ${hooks.join(', ') || 'none'}`);
  console.log(
    `Backlog        : ${counts.done} done | ${counts.in_progress} in_progress | ${counts.approved} approved | ${counts.draft} draft`
  );
  console.log(`Friction Log   : ${uniqueFriction} recorded entry/entries | Telemetry Events: ${eventLines}`);
}

function runVerify(args) {
  const quick = args.includes('--quick');
  const result = verifyRepo({ quick });

  console.log(`=== HARNESS VERIFICATION (${quick ? 'QUICK' : 'FULL'}) ===`);
  for (const check of result.checks) {
    console.log(`  [${check.ok ? 'PASS' : 'FAIL'}] ${check.name}`);
  }
  for (const warn of result.warnings) {
    console.log(`  [INFO] ${warn}`);
  }
  if (!result.ok) {
    console.error('\nVerification FAILED with the following error(s):');
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log('\nAll harness checks PASSED.');
}

function createNewSpec(args) {
  const [rawSlug, ...titleParts] = args;
  if (!rawSlug || titleParts.length === 0) {
    console.error('Usage: node scripts/harness.mjs new-spec <kebab-slug> "<Feature Title>"');
    process.exit(1);
  }
  const slug = slugify(rawSlug);
  const title = titleParts.join(' ').trim();
  const backlogPath = path.join(REPO_ROOT, 'docs', 'specs', 'backlog.json');
  const backlog = readJson(backlogPath);

  const maxNum = (backlog.features || []).reduce((max, item) => {
    const m = String(item.id).match(/^FEAT-(\d+)$/);
    return m ? Math.max(max, Number(m[1])) : max;
  }, 0);

  const nextId = `FEAT-${String(maxNum + 1).padStart(3, '0')}`;
  const relSpecPath = `docs/specs/${nextId}-${slug}.md`;
  const fullSpecPath = path.join(REPO_ROOT, relSpecPath);

  const template = fs.readFileSync(path.join(REPO_ROOT, 'docs', 'specs', 'TEMPLATE.md'), 'utf8');
  const rendered = template
    .replace(/FEAT-XXX/g, nextId)
    .replace(/<Feature Title>/g, title)
    .replace(/YYYY-MM-DD/g, todayIsoDate());

  fs.writeFileSync(fullSpecPath, rendered, 'utf8');

  backlog.updatedAt = todayIsoDate();
  backlog.features.push({
    id: nextId,
    slug,
    title,
    status: 'draft',
    priority: 'P1',
    specPath: relSpecPath,
    notes: '',
  });
  writeJson(backlogPath, backlog);

  console.log(`Created spec: ${relSpecPath} and registered ${nextId} in docs/specs/backlog.json`);
}

function createNewAdr(args) {
  const title = args.join(' ').trim();
  if (!title) {
    console.error('Usage: node scripts/harness.mjs new-adr "<Decision Title>"');
    process.exit(1);
  }
  const adrDir = path.join(REPO_ROOT, 'docs', 'architecture', 'adr');
  const existing = fs.readdirSync(adrDir);
  const maxNum = existing.reduce((max, name) => {
    const m = name.match(/^(\d{4})-/);
    return m ? Math.max(max, Number(m[1])) : max;
  }, 0);

  const nextNum = String(maxNum + 1).padStart(4, '0');
  const slug = slugify(title);
  const fileName = `${nextNum}-${slug}.md`;
  const fullPath = path.join(adrDir, fileName);

  const template = fs.readFileSync(path.join(adrDir, 'TEMPLATE.md'), 'utf8');
  const rendered = template
    .replace(/ADR-XXXX/g, `ADR-${nextNum}`)
    .replace(/<Short Decision Title>/g, title)
    .replace(/YYYY-MM-DD/g, todayIsoDate());

  fs.writeFileSync(fullPath, rendered, 'utf8');
  console.log(`Created ADR: docs/architecture/adr/${fileName}`);
}

function appendFriction(args) {
  const summary = args.join(' ').trim();
  if (!summary) {
    console.error('Usage: node scripts/harness.mjs log-friction "<Short symptom summary>"');
    process.exit(1);
  }
  const frictionPath = path.join(REPO_ROOT, 'docs', 'quality', 'friction-log.md');
  const content = fs.readFileSync(frictionPath, 'utf8');
  const matches = content.match(/FRIC-(\d+)/g) || [];
  const maxNum = matches.reduce((max, token) => Math.max(max, Number(token.replace('FRIC-', ''))), 0);
  const nextId = `FRIC-${String(maxNum + 1).padStart(3, '0')}`;

  const entry = [
    '',
    `### [${todayIsoDate()}] ${nextId} — ${summary}`,
    '- **Symptom (Hiện tượng)**: TODO',
    '- **Root Cause Category**: `Mechanical Check Gap` | `Hook Gap` | `Skill Gap` | `Feedforward Gap`',
    '- **Harness Upgrade Applied (Giải pháp đóng gói vào Kit)**:',
    '  - TODO',
    '- **Verification**: `node scripts/harness.mjs verify`',
    '',
  ].join('\n');

  fs.appendFileSync(frictionPath, entry, 'utf8');
  console.log(`Logged ${nextId} in docs/quality/friction-log.md`);
}

function setMode(args) {
  const mode = (args[0] || '').toLowerCase();
  if (!['observe', 'balanced', 'strict'].includes(mode)) {
    console.error('Usage: node scripts/harness.mjs mode <observe|balanced|strict>');
    process.exit(1);
  }
  const configPath = path.join(REPO_ROOT, 'harness.config.json');
  const config = readJson(configPath);
  config.guardrails.mode = mode;
  writeJson(configPath, config);
  console.log(`Updated guardrails.mode to "${mode}" in harness.config.json`);
}

const [, , subcommand, ...rest] = process.argv;

switch (subcommand) {
  case 'status':
    printStatus();
    break;
  case 'verify':
    runVerify(rest);
    break;
  case 'new-spec':
    createNewSpec(rest);
    break;
  case 'new-adr':
    createNewAdr(rest);
    break;
  case 'log-friction':
    appendFriction(rest);
    break;
  case 'mode':
    setMode(rest);
    break;
  default:
    console.log(`Motel Agent Harness CLI
Usage:
  node scripts/harness.mjs status                     Show harness health, mode, and backlog
  node scripts/harness.mjs verify [--quick]           Run deterministic structural & app checks
  node scripts/harness.mjs new-spec <slug> "<Title>"  Scaffold FEAT-XXX spec & update backlog.json
  node scripts/harness.mjs new-adr "<Title>"          Scaffold numbered ADR from template
  node scripts/harness.mjs log-friction "<Summary>"   Append incident stub to friction-log.md
  node scripts/harness.mjs mode <observe|balanced|strict>  Switch guardrail strictness`);
    process.exit(subcommand ? 1 : 0);
}
