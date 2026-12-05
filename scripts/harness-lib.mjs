import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const REPO_ROOT = path.resolve(__dirname, '..');
export const STATE_DIR = path.join(REPO_ROOT, '.harness', 'state');
export const LOGS_DIR = path.join(REPO_ROOT, '.harness', 'logs');
export const DIRTY_FILE = path.join(STATE_DIR, 'dirty.json');
export const EVENTS_LOG = path.join(LOGS_DIR, 'events.jsonl');

export function ensureRuntimeDirs() {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.mkdirSync(LOGS_DIR, { recursive: true });
}

export function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

export function logHarnessEvent(event) {
  try {
    ensureRuntimeDirs();
    const record = {
      timestamp: new Date().toISOString(),
      ...event,
    };
    fs.appendFileSync(EVENTS_LOG, JSON.stringify(record) + '\n', 'utf8');
  } catch {
    // Telemetry must never break agent execution
  }
}

export function getDirtyState() {
  try {
    if (!fs.existsSync(DIRTY_FILE)) {
      return { dirty: false, files: [], lastVerifiedAt: null };
    }
    return readJson(DIRTY_FILE);
  } catch {
    return { dirty: false, files: [], lastVerifiedAt: null };
  }
}

export function markDirty(changedFile) {
  ensureRuntimeDirs();
  const prev = getDirtyState();
  const rel = path.relative(REPO_ROOT, path.resolve(REPO_ROOT, changedFile)).replace(/\\/g, '/');
  if (rel.startsWith('..') || rel.startsWith('.harness/')) {
    return prev;
  }
  const files = Array.from(new Set([...(prev.files || []), rel]));
  const next = {
    dirty: true,
    updatedAt: new Date().toISOString(),
    files,
    lastVerifiedAt: prev.lastVerifiedAt || null,
  };
  writeJson(DIRTY_FILE, next);
  return next;
}

export function clearDirty() {
  ensureRuntimeDirs();
  const next = {
    dirty: false,
    files: [],
    lastVerifiedAt: new Date().toISOString(),
  };
  writeJson(DIRTY_FILE, next);
  return next;
}

export function loadConfig() {
  const configPath = path.join(REPO_ROOT, 'harness.config.json');
  return readJson(configPath);
}

function walkFiles(dir, filterFn = () => true) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', '.harness', 'dist', 'build', '.next', '.next-verify'].includes(entry.name)) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, filterFn));
    } else if (filterFn(fullPath)) {
      results.push(fullPath);
    }
  }
  return results;
}

function stripCodeFences(markdown) {
  return markdown.replace(/```[\s\S]*?```/g, '');
}

function extractRelativeLinks(markdown) {
  const cleaned = stripCodeFences(markdown);
  const regex = /!?\[[^\]]*\]\(([^)]+)\)/g;
  const links = [];
  let match;
  while ((match = regex.exec(cleaned)) !== null) {
    const rawTarget = match[1].trim().split(/\s+/)[0];
    if (
      !rawTarget ||
      rawTarget.startsWith('http://') ||
      rawTarget.startsWith('https://') ||
      rawTarget.startsWith('mailto:') ||
      rawTarget.startsWith('file://') ||
      rawTarget.startsWith('conversation://') ||
      rawTarget.startsWith('#')
    ) {
      continue;
    }
    const withoutAnchor = rawTarget.split('#')[0];
    if (withoutAnchor) {
      links.push(withoutAnchor);
    }
  }
  return links;
}

function parseSkillFrontmatter(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return null;
  const block = match[1];
  const nameMatch = block.match(/^name:\s*(.+)$/m);
  const hasDesc = /^description:\s*(.+|>-|>|\|)/m.test(block);
  return {
    name: nameMatch ? nameMatch[1].trim().replace(/^['"]|['"]$/g, '') : '',
    hasDescription: hasDesc,
  };
}

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.go', '.cs']);

function extractImports(sourceText) {
  const imports = [];
  const patterns = [
    /\bfrom\s+['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const regex of patterns) {
    let match;
    while ((match = regex.exec(sourceText)) !== null) {
      imports.push(match[1]);
    }
  }
  return imports;
}

function matchesForbiddenImport(imp, forbiddenToken) {
  if (imp === forbiddenToken || imp.startsWith(`${forbiddenToken}/`)) {
    return true;
  }
  const segments = imp.split(/[/.\\]/).filter(Boolean);
  return segments.includes(forbiddenToken);
}

export function getConfiguredSourceRoots(config) {
  if (Array.isArray(config.architecture?.sourceRoots) && config.architecture.sourceRoots.length > 0) {
    return config.architecture.sourceRoots;
  }
  return [config.architecture?.sourceRoot || 'src'];
}

export function verifyRepo({ quick = false } = {}) {
  const errors = [];
  const warnings = [];
  const checks = [];

  // 1. Validate core JSON files
  let config;
  try {
    config = loadConfig();
    checks.push({ name: 'harness.config.json schema', ok: true });
  } catch (err) {
    errors.push(`Invalid harness.config.json: ${err.message}`);
    return { ok: false, errors, warnings, checks };
  }

  for (const relJson of ['docs/specs/backlog.json', '.agents/hooks.json']) {
    const full = path.join(REPO_ROOT, relJson);
    if (fs.existsSync(full)) {
      try {
        readJson(full);
        checks.push({ name: `${relJson} valid JSON`, ok: true });
      } catch (err) {
        errors.push(`Invalid JSON in ${relJson}: ${err.message}`);
        checks.push({ name: `${relJson} valid JSON`, ok: false });
      }
    }
  }

  // 2. Check AGENTS.md context budget
  const rootAgents = path.join(REPO_ROOT, 'AGENTS.md');
  if (!fs.existsSync(rootAgents)) {
    errors.push('Missing root AGENTS.md file.');
  } else {
    const content = fs.readFileSync(rootAgents, 'utf8');
    const lineCount = content.split(/\r?\n/).length;
    const byteSize = Buffer.byteLength(content, 'utf8');
    const maxLines = config.guardrails?.maxAgentsMdLines ?? 150;
    if (lineCount > maxLines) {
      errors.push(
        `Root AGENTS.md has ${lineCount} lines (exceeds maxAgentsMdLines=${maxLines}). Move detailed prose into docs/ or .agents/skills/.`
      );
    }
    if (byteSize > 24000) {
      errors.push(`Root AGENTS.md is ${byteSize} bytes (exceeds Antigravity 24,000-byte per-file rule cap).`);
    }
    checks.push({
      name: `AGENTS.md budget (${lineCount}/${maxLines} lines)`,
      ok: lineCount <= maxLines && byteSize <= 24000,
    });
  }

  // 3. Validate workspace skills frontmatter
  const skillsDir = path.join(REPO_ROOT, '.agents', 'skills');
  if (fs.existsSync(skillsDir)) {
    const skillDirs = fs
      .readdirSync(skillsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory());
    let skillsOk = true;
    for (const dir of skillDirs) {
      const skillMd = path.join(skillsDir, dir.name, 'SKILL.md');
      if (!fs.existsSync(skillMd)) {
        errors.push(`Skill directory .agents/skills/${dir.name} is missing SKILL.md.`);
        skillsOk = false;
        continue;
      }
      const fm = parseSkillFrontmatter(fs.readFileSync(skillMd, 'utf8'));
      if (!fm || !fm.name || !fm.hasDescription) {
        errors.push(`.agents/skills/${dir.name}/SKILL.md must have YAML frontmatter with 'name' and 'description'.`);
        skillsOk = false;
      } else if (!/^[a-z0-9-]+$/.test(fm.name)) {
        errors.push(`.agents/skills/${dir.name}/SKILL.md 'name' ("${fm.name}") must be lowercase hyphenated.`);
        skillsOk = false;
      }
    }
    checks.push({ name: `Workspace skills (${skillDirs.length} checked)`, ok: skillsOk });
  }

  // 4. Validate Markdown relative links across AGENTS.md, docs/, and .agents/skills/
  const mdFiles = [
    ...(fs.existsSync(rootAgents) ? [rootAgents] : []),
    ...walkFiles(path.join(REPO_ROOT, 'docs'), (f) => f.endsWith('.md')),
    ...walkFiles(path.join(REPO_ROOT, '.agents', 'skills'), (f) => f.endsWith('.md')),
  ];
  let linksOk = true;
  for (const mdFile of mdFiles) {
    const relMd = path.relative(REPO_ROOT, mdFile).replace(/\\/g, '/');
    const links = extractRelativeLinks(fs.readFileSync(mdFile, 'utf8'));
    for (const target of links) {
      const resolved = path.resolve(path.dirname(mdFile), target);
      if (!fs.existsSync(resolved)) {
        errors.push(`Broken Markdown link in ${relMd}: "${target}" does not exist.`);
        linksOk = false;
      }
    }
  }
  checks.push({ name: `Knowledge base links (${mdFiles.length} markdown files)`, ok: linksOk });

  // 5. Validate backlog.json specPath pointers
  const backlogPath = path.join(REPO_ROOT, 'docs', 'specs', 'backlog.json');
  if (fs.existsSync(backlogPath)) {
    try {
      const backlog = readJson(backlogPath);
      let backlogOk = true;
      for (const feat of backlog.features || []) {
        if (feat.specPath) {
          const resolvedSpec = path.join(REPO_ROOT, feat.specPath);
          if (!fs.existsSync(resolvedSpec)) {
            errors.push(`Backlog feature ${feat.id} points to missing specPath: ${feat.specPath}`);
            backlogOk = false;
          }
        }
      }
      checks.push({ name: `Backlog spec pointers (${(backlog.features || []).length} features)`, ok: backlogOk });
    } catch {
      // Already reported in JSON check
    }
  }

  // 6. Check source file lengths, Clean Architecture layer rules, & Workspace rules
  const sourceRoots = getConfiguredSourceRoots(config);
  const maxSourceLines = config.guardrails?.maxSourceFileLines ?? 400;
  const cleanLayerRoot = config.architecture?.cleanLayerRoot || 'src';
  const layerRules = config.architecture?.layerRules || [];
  const workspaceRules = config.architecture?.workspaceRules || [];

  let totalSrcFiles = 0;
  let archOk = true;

  for (const relRoot of sourceRoots) {
    const absRoot = path.join(REPO_ROOT, relRoot);
    if (!fs.existsSync(absRoot)) continue;

    const srcFiles = walkFiles(absRoot, (f) => SOURCE_EXTENSIONS.has(path.extname(f)));
    totalSrcFiles += srcFiles.length;

    for (const file of srcFiles) {
      const relFromRepo = path.relative(REPO_ROOT, file).replace(/\\/g, '/');
      const content = fs.readFileSync(file, 'utf8');
      const lines = content.split(/\r?\n/).length;

      if (lines > maxSourceLines) {
        errors.push(
          `Source file ${relFromRepo} has ${lines} lines (exceeds maxSourceFileLines=${maxSourceLines}). Split into cohesive modules.`
        );
        archOk = false;
      }

      const imports = extractImports(content);

      // Workspace-level import boundaries
      for (const wsRule of workspaceRules) {
        if (relFromRepo.startsWith(`${wsRule.root}/`)) {
          for (const imp of imports) {
            const bad = wsRule.cannotImport.find((tok) => matchesForbiddenImport(imp, tok));
            if (bad) {
              errors.push(
                `Workspace boundary violation in ${relFromRepo}: imported "${imp}" (forbidden: "${bad}"). Reason: ${wsRule.reason}`
              );
              archOk = false;
            }
          }
        }
      }

      // Clean Architecture layer boundaries inside cleanLayerRoot (e.g. apps/api/src)
      if (relFromRepo.startsWith(`${cleanLayerRoot}/`)) {
        const relFromClean = relFromRepo.slice(cleanLayerRoot.length + 1);
        const topLayer = relFromClean.split('/')[0];
        const matchingLayerRules = layerRules.filter((r) => r.from === topLayer);
        for (const rule of matchingLayerRules) {
          for (const imp of imports) {
            const bad = rule.cannotImport.find((tok) => matchesForbiddenImport(imp, tok));
            if (bad) {
              errors.push(
                `Layer boundary violation in ${relFromRepo}: "${topLayer}" imported "${imp}" (forbidden: "${bad}"). Reason: ${rule.reason}`
              );
              archOk = false;
            }
          }
        }
      }
    }
  }
  checks.push({
    name: `Architecture, workspace boundaries & file size (${totalSrcFiles} source files)`,
    ok: archOk,
  });

  // 7. Run configured stack commands when !quick
  if (!quick) {
    const commandEntries = Object.entries(config.commands || {}).filter(([, cmd]) => Boolean(cmd));
    if (commandEntries.length === 0 && !config.project?.stackSelected) {
      warnings.push('Tech stack commands (lint/typecheck/test/build) are not configured yet (stackSelected=false).');
    }
    for (const [stepName, cmd] of commandEntries) {
      let attempt = 0;
      let passed = false;
      let lastOutput = '';

      while (attempt < 2 && !passed) {
        attempt += 1;
        try {
          execSync(cmd, {
            cwd: REPO_ROOT,
            stdio: 'pipe',
            encoding: 'utf8',
            env: {
              ...process.env,
              // Isolate Next.js verification builds so running `harness verify` never corrupts a live `next dev` `.next` dir
              NEXT_DIST_DIR: '.next-verify',
            },
          });
          passed = true;
        } catch (err) {
          lastOutput = [err.stdout, err.stderr].filter(Boolean).join('\n').trim();
          const isTransientWindowsMkdirEperm =
            process.platform === 'win32' && /EPERM:\s*operation not permitted,\s*mkdir/i.test(lastOutput);
          if (!isTransientWindowsMkdirEperm || attempt >= 2) {
            break;
          }
        }
      }

      if (passed) {
        checks.push({ name: `command:${stepName} (${cmd})`, ok: true });
      } else {
        errors.push(`Command "${stepName}" (${cmd}) failed:\n${lastOutput.slice(0, 1500)}`);
        checks.push({ name: `command:${stepName} (${cmd})`, ok: false });
      }
    }
  }

  const ok = errors.length === 0;
  if (ok && !quick) {
    clearDirty();
  }
  logHarnessEvent({
    type: quick ? 'verify_quick' : 'verify_full',
    ok,
    errorCount: errors.length,
  });

  return { ok, errors, warnings, checks };
}
