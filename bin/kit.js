#!/usr/bin/env node
'use strict';

// kit CLI. Zero dependencies. Node 18+.
// `kit init` vendors bin/, presets/, templates/ and agents/ into .kit/cli.
// Skills are not vendored: `kit skills add <agent>` copies the ones an agent
// needs, from the package when it has a skills/ folder, otherwise from the
// kit's git repo at the vendored version's tag. Daily commands (verify, guard,
// setup, doctor, report, status, resolve, approve) only need .kit/tools.json.

const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');

const PKG_ROOT = path.resolve(__dirname, '..');
const PKG_JSON = readJson(path.join(PKG_ROOT, 'package.json')) || {};
const KIT_VERSION = PKG_JSON.version || '0.0.0';
const PACKAGE_NAME = PKG_JSON.name || '@aahadaazar/agent-kit';
const ISSUES_URL = (PKG_JSON.bugs && PKG_JSON.bugs.url) || 'https://github.com/your-org/kit/issues/new';
const IS_WIN = process.platform === 'win32';

const CODES = {
  E001: 'Node.js 18 or newer is required',
  E002: 'git is not installed or not on PATH',
  E100: '.kit/tools.json not found. Run `kit plan` first',
  E101: '.kit/tools.json is not valid JSON',
  E104: '.kit/tools.json already exists. Use --force to regenerate it (recorded decisions are lost)',
  E105: 'Refusing to install the kit in the home folder or the filesystem root',
  E107: 'Unsafe path or invalid installation data. Review the file before retrying',
  E106: 'This folder may not be the project root. Ask the user for the project root and rerun with --root <path>',
  E110: 'The tool manifest is not approved. Resolve conflicts, then run `kit approve`',
  E111: 'There are unresolved conflicts in .kit/tools.json',
  E112: 'Unknown conflict id',
  E113: 'Invalid decision. Use keep-theirs or use-ours (on or off for secrets)',
  E114: 'A kept tool has no commands. Fill in check/fix for it in .kit/tools.json',
  E120: 'Presets or templates are missing from this kit install. Run the command through the package (npx)',
  E121: 'Unknown agent or skill',
  E130: 'Unknown command',
  E131: 'Unknown stage',
  E200: 'One or more checks failed',
  E201: 'A tool is not installed or not on PATH',
  E202: 'An install command failed',
  E203: 'A skill could not be installed',
  E210: 'Blocked an edit to a protected file',
  W003: 'Not inside a git repository',
  W120: 'The vendored kit version differs from the running version',
  W130: '.kit/KIT.md already exists and differs from this version. Review .kit/KIT.md.new before merging',
  W131: 'A file from an older kit version is still in the project',
  W140: 'A file already exists, so the kit left it alone',
  W301: 'Could not install a global tool automatically',
  W302: 'A step needs manual setup before it can run',
};

class KitError extends Error {
  constructor(code, detail) {
    super(`KIT-${code}: ${CODES[code] || 'Error'}${detail ? ` (${detail})` : ''}`);
    this.code = code;
  }
}

// ---------- small helpers ----------

function readJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}
function readText(p) {
  try { return fs.readFileSync(p, 'utf8'); } catch { return null; }
}
function writeJson(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
}
function exists(p) { return fs.existsSync(p); }
function toPosix(p) { return p.split(path.sep).join('/'); }
function rel(root, p) { const r = toPosix(path.relative(root, p)); return r === '' ? '.' : r; }
function inside(file, dir) { return dir === '.' || file === dir || file.startsWith(dir + '/'); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function uniq(a) { return [...new Set(a)]; }
function quote(s) { return IS_WIN ? `"${s}"` : `'${String(s).replace(/'/g, "'\\''")}'`; }
function tail(text, n) { const lines = String(text || '').trimEnd().split(/\r?\n/); return lines.slice(-n).join('\n'); }

// Resolve symlinks on the deepest part of the path that exists, so paths
// like /var/... and /private/var/... (macOS temp dirs) compare equal even
// when the file itself does not exist yet.
function realish(p) {
  const abs = path.resolve(p);
  let head = abs;
  const rest = [];
  for (;;) {
    try { return path.join(fs.realpathSync.native(head), ...rest.reverse()); } catch { /* walk up */ }
    const up = path.dirname(head);
    if (up === head) return abs;
    rest.push(path.basename(head));
    head = up;
  }
}
function repoRel(p) { return rel(ROOT, realish(path.resolve(ROOT, p))); }

const argv = process.argv.slice(2);
const HOME = realish(os.homedir());
function isFsRoot(p) { return path.parse(p).root === p; }

// The project root. `init` takes --root or the current folder and never walks
// up: a stray .git or .kit in a parent folder (for example an empty ~/.git)
// must not pull the install out of the project. Every other command walks up
// to the nearest .kit, skipping the home folder, so it works from subfolders.
function findKitRoot(start) {
  let dir = start;
  for (;;) {
    if (dir !== HOME && exists(path.join(dir, '.kit'))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return start;
    dir = up;
  }
}

const ROOT_FLAG = opt('--root');
const CWD = realish(process.cwd());
const ROOT = ROOT_FLAG ? realish(path.resolve(CWD, ROOT_FLAG)) : argv[0] === 'init' ? CWD : findKitRoot(CWD);
const KIT_DIR = path.join(ROOT, '.kit');
const MANIFEST = path.join(KIT_DIR, 'tools.json');

function log(entry) {
  try {
    if (dryRun || argv[0] === 'init' || argv[0] === 'uninstall' || !exists(KIT_DIR) || !safeFile(path.join(KIT_DIR, 'logs', 'kit.log'))) return;
    const dir = path.join(KIT_DIR, 'logs');
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, 'kit.log'), JSON.stringify({ ts: new Date().toISOString(), v: KIT_VERSION, ...entry }) + '\n');
  } catch { /* logging must never break the CLI */ }
}

function run(cmd, cwd, opts = {}) {
  if (opts.dry) { console.log(`  [dry-run] (${rel(ROOT, cwd)}) ${cmd}`); return { code: 0, out: '', ms: 0 }; }
  if (opts.echo) console.log(`  $ ${cmd}`);
  const t = Date.now();
  const r = cp.spawnSync(cmd, { cwd, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: process.env });
  const out = `${r.stdout || ''}${r.stderr || ''}${r.error ? String(r.error.message) : ''}`;
  return { code: r.status === null ? 1 : r.status, out, ms: Date.now() - t };
}

function onPath(bin) {
  const r = IS_WIN
    ? cp.spawnSync('where', [bin], { encoding: 'utf8' })
    : cp.spawnSync('sh', ['-c', `command -v ${bin}`], { encoding: 'utf8' });
  return r.status === 0;
}

const MISSING_RE = /command not found|is not recognized as an internal or external command|could not determine executable to run|Command ".*" not found|Failed to spawn|No such file or directory|ENOENT|Missing script/i;
function looksMissing(code, out) {
  return code === 127 || (IS_WIN && code === 9009) || (code !== 0 && MISSING_RE.test(out));
}

// ---------- args (argv is read above, before the root is chosen) ----------

function flag(name) { return argv.includes(name); }
function opt(name, fallback) { const i = argv.indexOf(name); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback; }
function opts(name) { const out = []; argv.forEach((a, i) => { if (a === name && argv[i + 1] && !argv[i + 1].startsWith('--')) out.push(argv[i + 1]); }); return out; }
function list(name) {
  const i = argv.indexOf(name);
  if (i < 0) return null;
  const out = [];
  for (let j = i + 1; j < argv.length && !argv[j].startsWith('--'); j++) out.push(argv[j]);
  return out;
}

// ---------- presets ----------

function presetsDir() { return path.join(PKG_ROOT, 'presets'); }
function requirePresets() {
  if (!exists(path.join(presetsDir(), 'languages')) || !exists(path.join(PKG_ROOT, 'templates'))) throw new KitError('E120');
}
function loadLanguagePresets() {
  requirePresets();
  const dir = path.join(presetsDir(), 'languages');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => readJson(path.join(dir, f)));
}
function loadGlobalPreset() { requirePresets(); return readJson(path.join(presetsDir(), 'global.json')); }

// ---------- detect ----------

const IGNORE_DIRS = new Set(['node_modules', '.git', '.venv', 'venv', 'env', '__pycache__', 'dist', 'build', 'target', 'vendor', '.next', '.nuxt', '.turbo', 'coverage', '.kit', 'bin', 'obj', '.idea', '.vscode', '.gradle', '.mypy_cache', '.ruff_cache', '.pytest_cache', 'out', '.claude', '.codex', '.cursor', '.gemini', '.agents']);

function walkDirs(root, maxDepth) {
  const out = ['.'];
  const queue = [['.', 0]];
  while (queue.length) {
    const [d, depth] = queue.shift();
    if (depth >= maxDepth) continue;
    let entries = [];
    try { entries = fs.readdirSync(path.join(root, d), { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (!e.isDirectory() || IGNORE_DIRS.has(e.name) || e.name.startsWith('.')) continue;
      const child = d === '.' ? e.name : `${d}/${e.name}`;
      out.push(child);
      queue.push([child, depth + 1]);
    }
  }
  return out;
}

function markerExists(dir, marker) {
  if (!marker.includes('*')) return exists(path.join(dir, marker));
  const re = new RegExp('^' + marker.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
  try { return fs.readdirSync(dir).some((f) => re.test(f)); } catch { return false; }
}

function countSources(dir, exts, cap = 500) {
  let n = 0;
  const stack = [dir];
  while (stack.length && n < cap) {
    const d = stack.pop();
    let entries = [];
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (e.isDirectory()) { if (!IGNORE_DIRS.has(e.name) && !e.name.startsWith('.')) stack.push(path.join(d, e.name)); }
      else if (exts.includes(path.extname(e.name))) n++;
    }
  }
  return n;
}

const UI_DEPS = ['react', 'react-dom', 'next', 'vue', 'nuxt', 'svelte', '@sveltejs/kit', '@angular/core', 'solid-js', 'preact', 'astro', 'lit', '@remix-run/react'];
const UI_EXTS = ['.html', '.htm', '.vue', '.svelte', '.jsx', '.tsx', '.astro'];

function nodeInfo(dir) {
  const pkg = readJson(path.join(dir, 'package.json')) || {};
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  let pm = 'npm';
  const pmField = String(pkg.packageManager || '');
  const lockIn = (f) => exists(path.join(dir, f)) || exists(path.join(ROOT, f));
  if (pmField.startsWith('pnpm') || lockIn('pnpm-lock.yaml')) pm = 'pnpm';
  else if (pmField.startsWith('yarn') || lockIn('yarn.lock')) pm = 'yarn';
  else if (pmField.startsWith('bun') || lockIn('bun.lockb') || lockIn('bun.lock')) pm = 'bun';
  const testScript = pkg.scripts && pkg.scripts.test && !/no test specified/.test(pkg.scripts.test);
  return {
    deps, pm,
    flags: {
      tsconfig: exists(path.join(dir, 'tsconfig.json')) || 'typescript' in deps,
      react: 'react' in deps || 'next' in deps,
      ui: UI_DEPS.some((d) => d in deps),
      testScript: Boolean(testScript),
    },
  };
}

function pythonInfo(dir) {
  const pyproject = readText(path.join(dir, 'pyproject.toml')) || '';
  let runner = 'pip';
  if (exists(path.join(dir, 'uv.lock')) || pyproject.includes('[tool.uv')) runner = 'uv';
  else if (exists(path.join(dir, 'poetry.lock')) || pyproject.includes('[tool.poetry')) runner = 'poetry';
  else if (exists(path.join(dir, 'Pipfile'))) runner = 'pipenv';
  return { runner, hasRequirements: exists(path.join(dir, 'requirements.txt')), hasPyproject: Boolean(pyproject) };
}

function existingTools(preset, dir, deps) {
  const found = [];
  for (const [name, rule] of Object.entries(preset.existing || {})) {
    const byFile = (rule.files || []).some((f) => markerExists(dir, f));
    const byDep = deps && (rule.deps || []).some((d) => d in deps);
    const byText = (rule.text || []).some((t) => (readText(path.join(dir, t.file)) || '').includes(t.contains));
    if (byFile || byDep || byText) found.push(name);
  }
  return found;
}

// Folders and files a harness leaves in a project, plus the harness the CLI is
// running inside (a new repo has no folders yet) and any --harness flags.
function detectHarnesses(root) {
  const h = [];
  if (exists(path.join(root, '.claude')) || exists(path.join(root, 'CLAUDE.md')) || process.env.CLAUDECODE === '1') h.push('claude-code');
  if (exists(path.join(root, '.codex'))) h.push('codex');
  if (exists(path.join(root, '.cursor')) || exists(path.join(root, '.cursorrules'))) h.push('cursor');
  if (exists(path.join(root, '.gemini')) || exists(path.join(root, 'GEMINI.md'))) h.push('gemini-cli');
  if (exists(path.join(root, '.opencode')) || exists(path.join(root, 'opencode.json'))) h.push('opencode');
  return uniq([...h, ...opts('--harness')]);
}

function detect(root) {
  const presets = loadLanguagePresets();
  const global = loadGlobalPreset();
  const dirs = walkDirs(root, 4);
  const languages = [];
  for (const p of presets) {
    const roots = [];
    for (const d of dirs) {
      if (roots.some((r) => inside(d, r))) continue;
      if (p.markers.some((m) => markerExists(path.join(root, d), m))) roots.push(d);
    }
    for (const r of roots) {
      const dir = path.join(root, r);
      const entry = { id: p.id, root: r, sourceFiles: countSources(dir, p.extensions) };
      let deps = null;
      if (p.id === 'typescript') { const n = nodeInfo(dir); deps = n.deps; entry.pm = n.pm; entry.flags = n.flags; }
      if (p.id === 'python') { Object.assign(entry, { python: pythonInfo(dir) }); }
      if (p.id === 'ruby') { entry.flags = { rspec: exists(path.join(dir, 'spec')) }; }
      entry.existing = existingTools(p, dir, deps);
      languages.push(entry);
    }
  }
  // A Gradle settings file and a nested build file are the same project: keep the outermost only (handled above).
  const hooks = Object.entries(global.hooks.existing).filter(([, r]) => r.files.some((f) => exists(path.join(root, f)))).map(([n]) => n);
  const total = languages.reduce((s, l) => s + l.sourceFiles, 0);
  const ui = languages.some((l) => l.flags && (l.flags.react || l.flags.ui)) || countSources(root, UI_EXTS, 1) > 0;
  const result = {
    kitVersion: KIT_VERSION,
    detectedAt: new Date().toISOString(),
    mode: total > 10 ? 'brownfield' : 'greenfield',
    sourceFiles: total,
    ui,
    harnesses: detectHarnesses(root),
    git: exists(path.join(root, '.git')),
    github: exists(path.join(root, '.github')),
    hooks,
    instructionFiles: ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.cursorrules'].filter((f) => exists(path.join(root, f))),
    languages,
  };
  return result;
}

// ---------- plan ----------

const PM = {
  npm: { pm: 'npm', pmx: 'npx', pm_add_dev: 'npm install -D', pm_install: 'npm install' },
  pnpm: { pm: 'pnpm', pmx: 'pnpm exec', pm_add_dev: 'pnpm add -D', pm_install: 'pnpm install' },
  yarn: { pm: 'yarn', pmx: 'yarn', pm_add_dev: 'yarn add -D', pm_install: 'yarn install' },
  bun: { pm: 'bun', pmx: 'bunx', pm_add_dev: 'bun add -d', pm_install: 'bun install' },
};
const PY = {
  uv: { py: 'uv run ', pyx: 'uv run ', py_add_dev: 'uv add --dev', py_install: 'uv sync' },
  poetry: { py: 'poetry run ', pyx: 'poetry run ', py_add_dev: 'poetry add --group dev', py_install: 'poetry install' },
  pipenv: { py: 'pipenv run ', pyx: 'pipenv run ', py_add_dev: 'pipenv install --dev', py_install: 'pipenv install --dev' },
  pip: { py: 'python -m ', pyx: '', py_add_dev: 'python -m pip install', py_install: '' },
};

function vars(lang) {
  const v = {};
  if (lang.pm) Object.assign(v, PM[lang.pm]);
  if (lang.python) {
    Object.assign(v, PY[lang.python.runner]);
    if (lang.python.runner === 'pip') {
      v.py_install = lang.python.hasRequirements ? 'python -m pip install -r requirements.txt' : lang.python.hasPyproject ? 'python -m pip install -e .' : '';
    }
  }
  if (lang.id === 'ruby') v.ruby_test = lang.flags && lang.flags.rspec ? 'bundle exec rspec' : 'bundle exec rake test';
  return v;
}

function fill(str, v) {
  if (typeof str !== 'string') return str;
  return str.replace(/\{(pm|pmx|pm_add_dev|pm_install|py|pyx|py_add_dev|py_install|ruby_test)\}/g, (_, k) => (k in v ? v[k] : `{${k}}`));
}

function resolveStep(def, v) {
  const s = clone(def);
  for (const k of ['check', 'fix', 'install', 'tool']) if (s[k]) s[k] = fill(s[k], v);
  if (def.install) s.installKind = /\{pm_add_dev\}|\{py_add_dev\}|^composer require|^bundle add/.test(def.install) ? 'project' : 'global';
  if (def.manual) s.enabled = false;
  delete s.step;
  return s;
}

function plan(det) {
  const presets = Object.fromEntries(loadLanguagePresets().map((p) => [p.id, p]));
  const global = loadGlobalPreset();
  const counts = {};
  det.languages.forEach((l) => { counts[l.id] = (counts[l.id] || 0) + 1; });
  const conflicts = [];
  const protectedList = [...global.protected];
  const languages = det.languages.map((l) => {
    const p = presets[l.id];
    const key = counts[l.id] > 1 ? `${l.id}@${l.root}` : l.id;
    const v = vars(l);
    const steps = {};
    for (const [name, def] of Object.entries(p.steps)) {
      if (def.requires === 'tsconfig' && !(l.flags && l.flags.tsconfig)) continue;
      if (name === 'test' && l.id === 'typescript' && l.flags && l.flags.testScript) {
        steps[name] = resolveStep(p.alternatives['test-script'], v);
        continue;
      }
      const theirsTools = (l.existing || []).filter((t) => p.existing[t].steps.includes(name));
      if (!theirsTools.length || theirsTools.includes(def.tool)) { steps[name] = resolveStep(def, v); continue; }
      const theirsName = theirsTools.find((t) => p.alternatives && p.alternatives[t]) || theirsTools[0];
      const theirs = p.alternatives && p.alternatives[theirsName]
        ? resolveStep(p.alternatives[theirsName], v)
        : { tool: theirsName, check: null, fix: null, note: 'No preset commands for this tool. The agent fills in check/fix before approval.' };
      const id = `${key}.${name}`;
      conflicts.push({ id, area: `${p.name} (${l.root}) ${name}`, theirs, ours: resolveStep(def, v), decision: 'ask' });
      steps[name] = { pending: id };
    }
    for (const pat of p.protected || []) protectedList.push(l.root === '.' ? pat : `${l.root}/${pat}`);
    return { key, id: l.id, name: p.name, root: l.root, extensions: p.extensions, setup: fill(p.setup, v) || '', steps };
  });
  const hooks = { tool: global.hooks.tool, mode: 'ours' };
  if (det.hooks.length) {
    conflicts.push({ id: 'global.hooks', area: 'Git hooks manager', theirs: { tool: det.hooks.join(', ') }, ours: { tool: 'kit git hooks' }, decision: 'ask' });
    hooks.mode = 'pending';
  }
  return {
    kitVersion: KIT_VERSION,
    generatedAt: new Date().toISOString(),
    approved: false,
    mode: det.mode,
    harnesses: det.harnesses,
    react: det.languages.some((l) => l.flags && l.flags.react),
    ui: Boolean(det.ui),
    languages,
    global: { secrets: global.secrets, hooks },
    stages: global.stages,
    conflicts,
    protected: uniq(protectedList),
  };
}

// ---------- manifest ----------

// Bring a manifest from an older kit up to this version, keeping every decision.
// Kit 0.1 used Lefthook for the git hooks it owned; the kit now writes its own.
function migrateManifest(m) {
  const global = loadGlobalPreset();
  const changes = [];
  // A pending formatter choice can restore its saved step after the upgrade.
  const formats = (m.languages || []).map(l => l.steps?.format);
  for (const c of m.conflicts || []) formats.push(c.ours);
  for (const step of formats) {
    if (step?.tool === 'biome' && step.config?.template === 'biome.json') {
      step.config.template = 'biome.json.template';
    }
  }
  const h = m.global && m.global.hooks;
  if (h && h.mode === 'ours' && h.tool !== global.hooks.tool) {
    m.global.hooks = { tool: global.hooks.tool, mode: 'ours' };
    changes.push(`git hooks are now written by the kit (was ${h.tool})`);
  }
  const prot = uniq([...(m.protected || []), ...global.protected]);
  if (prot.length !== (m.protected || []).length) {
    m.protected = prot;
    changes.push('protected files list updated');
  }
  m.kitVersion = KIT_VERSION;
  return changes;
}

function loadManifest() {
  if (!exists(MANIFEST)) throw new KitError('E100');
  const m = readJson(MANIFEST);
  if (!m) throw new KitError('E101');
  return m;
}
function saveManifest(m) { writeJson(MANIFEST, m); }

function applyDecision(m, c) {
  if (c.id === 'global.hooks') { m.global.hooks.mode = c.decision === 'keep-theirs' ? 'theirs' : 'ours'; return; }
  const [key, step] = [c.id.slice(0, c.id.lastIndexOf('.')), c.id.slice(c.id.lastIndexOf('.') + 1)];
  const lang = m.languages.find((l) => l.key === key);
  if (lang) lang.steps[step] = clone(c.decision === 'keep-theirs' ? c.theirs : c.ours);
}

// ---------- commands ----------

function cmdDetect() {
  const det = detect(ROOT);
  if (exists(KIT_DIR)) writeJson(path.join(KIT_DIR, 'detect.json'), det);
  if (flag('--json')) { console.log(JSON.stringify(det, null, 2)); return 0; }
  console.log(`Mode: ${det.mode} (${det.sourceFiles} source files)`);
  console.log(`Harnesses: ${det.harnesses.join(', ') || 'none detected'}`);
  console.log(`Git hooks manager: ${det.hooks.join(', ') || 'none'}`);
  for (const l of det.languages) console.log(`- ${l.id} at ${l.root}${l.pm ? ` [${l.pm}]` : ''}${l.python ? ` [${l.python.runner}]` : ''}  existing: ${l.existing.join(', ') || 'none'}`);
  if (!det.languages.length) console.log('No supported language detected. The agent can add a custom entry to .kit/tools.json.');
  return 0;
}

function cmdPlan() {
  if (exists(MANIFEST) && !flag('--force')) throw new KitError('E104');
  const det = detect(ROOT);
  writeJson(path.join(KIT_DIR, 'detect.json'), det);
  const m = plan(det);
  saveManifest(m);
  log({ cmd: 'plan', languages: m.languages.map((l) => l.key), conflicts: m.conflicts.length });
  console.log(`Wrote .kit/tools.json for: ${m.languages.map((l) => l.key).join(', ') || 'no languages'}`);
  printConflicts(m);
  return 0;
}

function printConflicts(m) {
  const open = m.conflicts.filter((c) => c.decision === 'ask');
  if (!open.length) { console.log('No open conflicts. Review the manifest, then run `kit approve`.'); return; }
  console.log(`\n${open.length} conflict(s) need the user's answer before approval:`);
  for (const c of open) console.log(`  ${c.id}: ${c.area}. Theirs: ${c.theirs.tool}. Ours: ${c.ours.tool}.`);
  console.log('\nAsk the user, then run `kit resolve <id> keep-theirs|use-ours` for each.');
}

function cmdResolve() {
  const [, id, decision] = argv;
  const m = loadManifest();
  // The secrets scan is optional: `kit resolve secrets off` records that the user declined it.
  if (id === 'secrets' && m.global.secrets) {
    if (!['on', 'off'].includes(decision)) throw new KitError('E113', decision);
    m.global.secrets.enabled = decision === 'on';
    m.approved = false;
    saveManifest(m);
    log({ cmd: 'resolve', id, decision });
    console.log(`secrets: ${decision}. Run \`kit approve\` when the user agrees.`);
    return 0;
  }
  const c = m.conflicts.find((x) => x.id === id);
  if (!c) throw new KitError('E112', id);
  if (!['keep-theirs', 'use-ours'].includes(decision)) throw new KitError('E113', decision);
  c.decision = decision;
  c.decidedAt = new Date().toISOString();
  applyDecision(m, c);
  m.approved = false;
  saveManifest(m);
  log({ cmd: 'resolve', id, decision });
  console.log(`${id}: ${decision}`);
  return 0;
}

function cmdApprove() {
  const m = loadManifest();
  const open = m.conflicts.filter((c) => c.decision === 'ask');
  if (open.length) throw new KitError('E111', open.map((c) => c.id).join(', '));
  for (const l of m.languages) for (const [name, s] of Object.entries(l.steps)) {
    if (s.pending) throw new KitError('E111', `${l.key}.${name}`);
    if (!s.check) throw new KitError('E114', `${l.key}.${name}`);
  }
  m.approved = true;
  m.approvedAt = new Date().toISOString();
  saveManifest(m);
  log({ cmd: 'approve' });
  console.log('Manifest approved. Next: `kit tools install`.');
  return 0;
}

function cmdStatus() {
  const m = loadManifest();
  console.log(`kit ${KIT_VERSION} | manifest ${m.approved ? 'approved' : 'NOT approved'} | mode ${m.mode}`);
  for (const l of m.languages) {
    const steps = Object.entries(l.steps).map(([n, s]) => `${n}=${s.pending ? 'PENDING' : s.enabled === false ? `${s.tool}(off)` : s.tool}`).join('  ');
    console.log(`- ${l.key} (${l.root}): ${steps}`);
  }
  const sec = m.global.secrets;
  console.log(`hooks: ${m.global.hooks.mode} | secrets: ${sec ? `${sec.tool}${sec.enabled === false ? '(off)' : ''}` : 'none'}`);
  printConflicts(m);
  const last = readJson(path.join(KIT_DIR, 'last-verify.json'));
  if (last) console.log(`\nLast verify: stage ${last.stage}, ${last.ok ? 'PASS' : 'FAIL'} at ${last.at}`);
  return 0;
}

// ---------- git hooks ----------

// The kit writes its two git hooks itself: no hook manager, no config file in
// the project root, nothing that depends on a package cache.
const HOOK_MARK = '# Created by kit.';
const HOOKS = [['pre-commit', 'commit'], ['pre-push', 'push']];

function gitOut(args, cwd = ROOT) {
  const r = cp.spawnSync('git', args, { cwd, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}
function gitTop(dir) { const t = gitOut(['rev-parse', '--show-toplevel'], dir); return t ? realish(t) : null; }
function gitHooksDir() { const d = gitOut(['rev-parse', '--git-path', 'hooks']); return d ? path.resolve(ROOT, d) : null; }

function hookScript(stage, kitRel) {
  const root = kitRel ? `$top/${kitRel}` : '$top';
  const args = stage === 'commit' ? 'verify --stage commit --staged --restage' : 'verify --stage push';
  return [
    '#!/bin/sh',
    `${HOOK_MARK} Runs the same checks agents and CI run. Reinstall with: node .kit/cli/bin/kit.js setup`,
    'top="$(git rev-parse --show-toplevel)" || exit 1',
    `exec node "${root}/.kit/cli/bin/kit.js" ${args} --root "${root}"`,
    '',
  ].join('\n');
}

function installGitHooks(m, warnings, dry) {
  if (!m.global || !m.global.hooks || m.global.hooks.mode !== 'ours') return;
  const top = gitTop(ROOT);
  if (!top) { warnings.push(`KIT-W003: ${CODES.W003}. Git hooks were not installed`); return; }
  if ((readText(path.join(ROOT, 'lefthook.yml')) || '').includes('Created by kit')) {
    warnings.push('KIT-W131: lefthook.yml was written by an older kit version and is no longer used. Delete it');
  }
  const hp = gitOut(['config', '--get', 'core.hooksPath']);
  if (hp !== null) {
    warnings.push(`core.hooksPath is "${hp}"; left it unchanged. Add verification to your hooks manually: node .kit/cli/bin/kit.js verify --stage commit --staged --restage and node .kit/cli/bin/kit.js verify --stage push`);
    return;
  }
  const dir = gitHooksDir();
  if (!dir || dir !== path.join(ROOT, '.git', 'hooks')) {
    warnings.push('Shared or external Git hooks directory. Add verification manually.');
    return;
  }
  const kitRel = toPosix(path.relative(top, ROOT));
  for (const [name, stage] of HOOKS) {
    const file = path.join(dir, name);
    const want = hookScript(stage, kitRel);
    const cur = readText(file);
    if (cur === want) continue;
    if (!safeFile(file) || exists(file)) {
      warnings.push(`KIT-W140: ${name} hook already exists; left it unchanged. Add verification manually: node .kit/cli/bin/kit.js verify --stage ${stage}${stage === 'commit' ? ' --staged --restage' : ''}`);
      continue;
    }
    if (dry) { console.log(`  [dry-run] write git hook ${name}`); continue; }
    if (!managed(file, want)) continue;
    fs.chmodSync(file, 0o755);
    console.log(`  wrote git hook ${name}`);
  }
}

function workflowYml() {
  return [
    '# Created by kit. Runs the same checks agents and git hooks run.',
    '# Agents get at most 2 CI rounds per task (see .kit/KIT.md).',
    'name: kit-verify',
    'on:',
    '  pull_request:',
    '  push:',
    '    branches: [main, master]',
    'jobs:',
    '  verify:',
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '        with:',
    '          fetch-depth: 0',
    '      - uses: actions/setup-node@v4',
    '        with:',
    '          node-version: 20',
    '      # Add setup actions here if you need pinned language versions',
    '      # (actions/setup-python, actions/setup-go, dtolnay/rust-toolchain, ...).',
    '      - name: Install project dependencies',
    '        run: node .kit/cli/bin/kit.js setup',
    '      - name: Install global tools',
    '        run: node .kit/cli/bin/kit.js tools install --ci',
    '      - name: Verify',
    '        run: node .kit/cli/bin/kit.js verify --stage ci',
    '',
  ].join('\n');
}

function writeIfAbsent(file, content, warnings) {
  if (!safeFile(file) || exists(file)) { warnings.push(`KIT-W140: ${rel(ROOT, file)} exists, left unchanged`); return false; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  console.log(`  wrote ${rel(ROOT, file)}`);
  return true;
}

function cmdToolsInstall() {
  const m = loadManifest();
  if (!m.approved) throw new KitError('E110');
  const dry = flag('--dry-run');
  const ci = flag('--ci');
  const warnings = [];
  const failures = [];
  const seen = new Set();

  for (const l of m.languages) {
    const dir = path.join(ROOT, l.root);
    console.log(`\n[${l.key}] ${l.root}`);
    if (!ci && l.setup) {
      const r = run(l.setup, dir, { dry, echo: true });
      if (r.code !== 0) failures.push(`${l.key} setup: ${tail(r.out, 15)}`);
    }
    for (const [name, s] of Object.entries(l.steps)) {
      if (s.manual && s.enabled === false) { warnings.push(`KIT-W302: ${l.key}.${name}: ${s.manual}`); continue; }
      if (s.install && !(ci && s.installKind === 'project')) {
        const k = `${l.root}::${s.install}`;
        if (!seen.has(k)) {
          seen.add(k);
          const r = run(s.install, dir, { dry, echo: true });
          if (r.code !== 0) {
            const msg = `${l.key}.${name}: ${s.install}\n${tail(r.out, 15)}`;
            if (s.optional) warnings.push(`KIT-E202 (optional step): ${msg}`); else failures.push(msg);
          }
        }
      }
      if (!ci && s.config && s.config.template) {
        if (s.tool === 'biome' && s.config.path === 'biome.json' && exists(path.join(dir, 'biome.jsonc'))) {
          warnings.push(`KIT-W140: ${rel(ROOT, path.join(dir, 'biome.jsonc'))} exists, left unchanged`);
          continue;
        }
        const tpl = readText(path.join(PKG_ROOT, 'templates', s.config.template));
        if (tpl === null) throw new KitError('E120', s.config.template);
        if (!dry) writeIfAbsent(path.join(dir, s.config.path), tpl, warnings);
        else console.log(`  [dry-run] write ${rel(ROOT, path.join(dir, s.config.path))}`);
      }
    }
  }

  // secrets scanner
  const sec = m.global.secrets;
  if (sec && sec.enabled !== false && !onPath(sec.tool)) {
    const cmd = sec.install && sec.install[process.platform];
    const bin = cmd && cmd.split(' ')[0];
    if (cmd && onPath(bin)) {
      const r = run(cmd, ROOT, { dry, echo: true });
      if (r.code !== 0) warnings.push(`KIT-W301: ${sec.tool}: ${sec.manual}`);
    } else warnings.push(`KIT-W301: ${sec.tool} is not installed. ${sec.manual}`);
  }

  if (!ci) {
    // git hooks
    const hooks = m.global.hooks;
    if (hooks.mode === 'theirs') {
      console.log('\nKeeping the existing git hooks manager. Add these to it:');
      console.log('  pre-commit: node .kit/cli/bin/kit.js verify --stage commit --staged --restage');
      console.log('  pre-push:   node .kit/cli/bin/kit.js verify --stage push');
    } else installGitHooks(m, warnings, dry);

    // CI workflow
    if (exists(path.join(ROOT, '.github')) || opt('--ci-provider') === 'github') {
      const wf = path.join(ROOT, '.github', 'workflows', 'kit-verify.yml');
      managed(wf, workflowYml());
    }

    // agent hooks
    if ((m.harnesses || []).includes('claude-code')) {
      const dst = path.join(KIT_DIR, 'agent-hooks', 'claude-code.json');
      if (!dry) {
        managed(dst, fs.readFileSync(path.join(PKG_ROOT, 'templates', 'claude-code-hooks.json')));
        console.log('\nClaude Code hooks written to .kit/agent-hooks/claude-code.json.');
        console.log('The agent merges them into .claude/settings.json after the user approves.');
      } else console.log('  [dry-run] write .kit/agent-hooks/claude-code.json');
    }
  }

  console.log('');
  warnings.forEach((w) => console.log(`WARN ${w}`));
  failures.forEach((f) => console.log(`FAIL ${f}`));
  log({ cmd: 'tools install', ci, dry, warnings: warnings.length, failures: failures.length });
  if (failures.length) { console.log(`\nKIT-E202: ${CODES.E202}. Run \`kit report\` if this looks like a kit bug.`); return 1; }
  console.log(dry ? 'Dry run complete. Nothing was changed.' : 'Tools installed.');
  return 0;
}

// ---------- skills and agents ----------

// .kit/skills.json is the registry: which agent owns each skill, when it
// applies (ui, react), which other skills it uses, and the user's settings
// (ui, models, enabled). `kit init` installs no skills. Before the lead hands
// work to an agent, `kit skills add <agent>` copies that agent's skills and
// the skills they use into .kit/skills/. No harness discovers that folder, so
// skills never auto-trigger: agents read them by path from their role file.

const SKILLS_DIR = path.join(KIT_DIR, 'skills');
const GEN_MARK = '<!-- Generated by kit. Change .kit/skills.json and run `kit agents install` instead of editing this file. -->';
const KIT_REPO = String((PKG_JSON.repository && PKG_JSON.repository.url) || 'https://github.com/aahadaazar/agent-kit.git').replace(/^git\+/, '');

function loadRegistry() {
  const local = readJson(path.join(KIT_DIR, 'skills.json'));
  if (local && local.version >= 2) return local;
  const preset = readJson(path.join(presetsDir(), 'skills.json'));
  if (!preset) throw new KitError('E120', 'skills.json');
  return preset;
}

// Bring a registry up to this version's preset (also turns a 0.1 roster, which
// listed upstream repos, into a registry). The user's choices are kept:
// disabled skills, ui, models, and any skills they added themselves.
function migrateRegistry(old, preset) {
  const next = clone(preset);
  const names = new Set(next.skills.map((s) => s.name));
  const off = new Set((old.skills || []).filter((s) => s.enabled === false).map((s) => s.name));
  for (const s of next.skills) if (off.has(s.name)) s.enabled = false;
  if (old.version >= 2) for (const s of old.skills || []) if (!names.has(s.name)) next.skills.push(s);
  if (old.ui !== undefined) next.ui = old.ui;
  if (old.models) next.models = old.models;
  return next;
}

function uiOn(reg, m) {
  const v = String(reg.ui === undefined ? 'auto' : reg.ui);
  if (v === 'yes' || v === 'true') return true;
  if (v === 'no' || v === 'false') return false;
  return Boolean(m && (m.ui || m.react));
}

function applies(s, reg, m) {
  if (s.enabled === false) return false;
  if (s.when === 'ui') return uiOn(reg, m);
  if (s.when === 'react') return Boolean(m && m.react);
  return true;
}

function usesOf(names, reg) {
  const byName = new Map(reg.skills.map((s) => [s.name, s]));
  const out = [];
  const queue = [...names];
  while (queue.length) {
    const s = byName.get(queue.shift());
    for (const d of (s && s.uses) || []) if (!names.includes(d) && !out.includes(d)) { out.push(d); queue.push(d); }
  }
  return out;
}

// The skills an agent owns in this project, and the other skills they use.
function agentSkills(role, reg, m) {
  const own = reg.skills.filter((s) => s.owner === role && applies(s, reg, m)).map((s) => s.name);
  return { own, uses: usesOf(own, reg) };
}

function parseFrontmatter(text) {
  const mt = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text || '');
  if (!mt) return { meta: {}, body: text || '' };
  const meta = {};
  for (const line of mt[1].split(/\r?\n/)) { const i = line.indexOf(':'); if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  return { meta, body: text.slice(mt[0].length) };
}

function loadTemplates() {
  const dir = path.join(PKG_ROOT, 'agents');
  if (!exists(dir)) throw new KitError('E120', 'agents');
  const rules = readText(path.join(dir, '_rules.md')) || '';
  const list = fs.readdirSync(dir).filter((f) => f.endsWith('.md') && !f.startsWith('_')).sort().map((f) => {
    const t = parseFrontmatter(readText(path.join(dir, f)));
    return { role: t.meta.name || f.replace(/\.md$/, ''), ...t };
  });
  return { rules, list };
}

function roleApplies(t, reg, m) { return t.meta.when !== 'ui' || uiOn(reg, m); }

// Skill content comes from the package when it has a skills/ folder (npx, or
// a checkout of the kit). The vendored CLI has none, so it fetches only the
// needed folders from the kit repo at its own version tag.
function skillSource(names) {
  const local = path.join(PKG_ROOT, 'skills');
  if (exists(local)) return { dir: local, cleanup: null };
  const repo = process.env.KIT_SKILLS_REPO || KIT_REPO;
  const ref = process.env.KIT_SKILLS_REF || `v${KIT_VERSION}`;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-skills-'));
  const cleanup = () => fs.rmSync(tmp, { recursive: true, force: true });
  const g = (args) => {
    const r = cp.spawnSync('git', args, { cwd: tmp, encoding: 'utf8' });
    if (r.status !== 0) { cleanup(); throw new KitError('E203', `could not fetch skills from ${repo} at ${ref}: ${tail(r.stderr, 3)}`); }
  };
  console.log(`Fetching ${names.length} skill(s) from the kit repo at ${ref}`);
  g(['init', '-q']);
  g(['remote', 'add', 'origin', repo]);
  g(['sparse-checkout', 'set', '--no-cone', ...names.map((n) => `/skills/${n}/`)]);
  g(['fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', ref]);
  g(['checkout', '-q', 'FETCH_HEAD']);
  return { dir: path.join(tmp, 'skills'), cleanup };
}

function positionals() {
  const out = [];
  for (const a of argv.slice(2)) { if (a.startsWith('--')) break; out.push(a); }
  return out;
}

function installSkills(names, force) {
  if (names.some(n => !/^[a-z0-9][a-z0-9_-]*$/i.test(n))) throw new KitError('E121', 'invalid skill name');
  const todo = uniq(names).filter((n) => force || !exists(path.join(SKILLS_DIR, n, 'SKILL.md')));
  if (!todo.length) { console.log('Skills already installed.'); return []; }
  if (flag('--dry-run')) { todo.forEach((n) => console.log(`  [dry-run] add ${n}`)); return []; }
  const src = skillSource(todo);
  const failed = [];
  try {
    for (const n of todo) {
      const from = path.join(src.dir, n);
      if (!exists(path.join(from, 'SKILL.md'))) { failed.push(n); continue; }
      const to = path.join(SKILLS_DIR, n);
      copyManaged(from, to);
    }
  } finally { if (src.cleanup) src.cleanup(); }
  return failed;
}

// kit skills add <agent|skill>...   (all: every agent that applies)
function cmdSkillsAdd(all) {
  const reg = loadRegistry();
  const m = readJson(MANIFEST);
  const { list } = loadTemplates();
  const names = [];
  if (all) {
    for (const t of list) if (roleApplies(t, reg, m)) { const a = agentSkills(t.role, reg, m); names.push(...a.own, ...a.uses); }
  } else {
    const args = positionals();
    if (!args.length) throw new KitError('E121', 'name an agent (for example product) or a skill');
    for (const a of args) {
      const t = list.find((x) => x.role === a);
      if (t) { const s = agentSkills(a, reg, m); names.push(...s.own, ...s.uses); continue; }
      if (reg.skills.some((s) => s.name === a)) { names.push(a, ...usesOf([a], reg)); continue; }
      throw new KitError('E121', a);
    }
  }
  const failed = installSkills(names, flag('--force'));
  log({ cmd: `skills ${all ? 'install' : 'add'}`, skills: uniq(names), failed: failed.length });
  if (failed.length) throw new KitError('E203', `not in this kit version: ${failed.join(', ')}`);
  return 0;
}

// Re-copy the installed skills from this kit version (after an upgrade).
function cmdSkillsUpdate() {
  const installed = exists(SKILLS_DIR) ? fs.readdirSync(SKILLS_DIR).filter((n) => exists(path.join(SKILLS_DIR, n, 'SKILL.md'))) : [];
  if (!installed.length) { console.log('No skills installed yet.'); return 0; }
  const failed = installSkills(installed, true);
  log({ cmd: 'skills update', skills: installed, failed: failed.length });
  if (failed.length) throw new KitError('E203', `not in this kit version: ${failed.join(', ')}`);
  return 0;
}

function cmdSkillsList() {
  const reg = loadRegistry();
  const m = readJson(MANIFEST);
  const { list } = loadTemplates();
  const mark = (n) => (exists(path.join(SKILLS_DIR, n, 'SKILL.md')) ? `${n} (installed)` : n);
  console.log(`ui: ${uiOn(reg, m) ? 'on' : 'off'} (setting "${reg.ui === undefined ? 'auto' : reg.ui}")`);
  for (const t of list) {
    if (!roleApplies(t, reg, m)) { console.log(`- ${t.role}: not used (no UI)`); continue; }
    const s = agentSkills(t.role, reg, m);
    console.log(`- ${t.role}: ${s.own.map(mark).join(', ') || 'no skills'}${s.uses.length ? `; uses ${s.uses.map(mark).join(', ')}` : ''}`);
  }
  const off = reg.skills.filter((s) => s.enabled === false).map((s) => s.name);
  if (off.length) console.log(`disabled: ${off.join(', ')}`);
  return 0;
}

function skillsSection(role, own, uses) {
  const row = (n) => `| ${n} | \`.kit/skills/${n}/SKILL.md\` |`;
  const out = ['## Your skills', ''];
  if (!own.length) out.push('You have no kit skills in this project.');
  else {
    out.push(`Read a skill's SKILL.md when its step comes up. If its folder is missing, ask the lead to run \`kit skills add ${role}\`.`, '', '| Skill | File |', '|---|---|', ...own.map(row));
  }
  if (uses.length) out.push('', 'Your skills also use these. Read one when your skill calls for it; it is not a stage of yours.', '', '| Skill | File |', '|---|---|', ...uses.map(row));
  return out.join('\n');
}

// One role file per agent that applies: .claude/agents/ for Claude Code,
// .kit/agents/ for other harnesses (the main agent switches roles by reading it).
function roleTargets(m) {
  const harnesses = uniq([...((m && m.harnesses) || []), ...detectHarnesses(ROOT)]);
  const targets = [];
  if (harnesses.includes('claude-code')) targets.push({ dir: path.join(ROOT, '.claude', 'agents'), claude: true });
  if (!harnesses.length || harnesses.some((h) => h !== 'claude-code')) targets.push({ dir: path.join(KIT_DIR, 'agents'), claude: false });
  return { harnesses, targets };
}

// Role files the kit would write but may not, because someone else wrote them
// (for example a role file from kit 0.1, which had no generated marker).
function foreignRoleFiles(m) {
  const reg = loadRegistry();
  const out = [];
  for (const t of loadTemplates().list) {
    if (!roleApplies(t, reg, m)) continue;
    for (const tg of roleTargets(m).targets) {
      const file = path.join(tg.dir, `${t.role}.md`);
      const cur = readText(file);
      if (cur !== null && !cur.includes(GEN_MARK)) out.push(rel(ROOT, file));
    }
  }
  return out;
}

function cmdAgentsInstall(reg = loadRegistry(), m = readJson(MANIFEST)) {
  const { rules, list } = loadTemplates();
  const { harnesses, targets } = roleTargets(m);
  const warnings = [];
  for (const t of list) {
    const keep = roleApplies(t, reg, m);
    if (!keep) {
      // A role that no longer applies: remove its generated files wherever they are.
      for (const dir of [path.join(ROOT, '.claude', 'agents'), path.join(KIT_DIR, 'agents')]) {
        const file = path.join(dir, `${t.role}.md`);
        if ((readText(file) || '').includes(GEN_MARK)) managed(file, null);
      }
      continue;
    }
    const { own, uses } = agentSkills(t.role, reg, m);
    const body = `${GEN_MARK}\n\n${t.body.replace('{{skills}}', skillsSection(t.role, own, uses)).trim()}\n\n${rules.trim()}\n`;
    for (const tg of targets) {
      const file = path.join(tg.dir, `${t.role}.md`);
      const cur = readText(file);
      const front = tg.claude
        ? `---\nname: ${t.role}\ndescription: ${t.meta.description}\ntools: ${t.meta.tools}\nmodel: ${(reg.models || {})[t.role] || 'inherit'}\n---\n\n`
        : '';
      const content = front + body;
      if (cur === content) continue;
      if (cur !== null && !cur.includes(GEN_MARK)) { warnings.push(`KIT-W140: ${rel(ROOT, file)} exists and was not written by the kit, left unchanged. If it is a role file from kit 0.1, delete it and run \`kit agents install\` again`); continue; }
      managed(file, content);
    }
  }
  warnings.forEach((w) => console.log(`WARN ${w}`));
  if (argv[0] !== 'init') log({ cmd: 'agents install', harnesses, targets: targets.map((x) => rel(ROOT, x.dir)) });
  return 0;
}

function cmdSetup() {
  const m = loadManifest();
  let bad = 0;
  for (const l of m.languages) {
    if (!l.setup) continue;
    console.log(`[${l.key}] ${l.setup}`);
    const r = run(l.setup, path.join(ROOT, l.root), { dry: flag('--dry-run'), echo: true });
    if (r.code !== 0) { bad++; console.log(tail(r.out, 30)); }
  }
  // A fresh clone has no git hooks: setup installs them, as lefthook install used to.
  const warnings = [];
  if (m.approved) installGitHooks(m, warnings, flag('--dry-run'));
  warnings.forEach((w) => console.log(`WARN ${w}`));
  log({ cmd: 'setup', failures: bad });
  return bad ? 1 : 0;
}

// ---------- verify ----------

function gitFiles(args) {
  const r = cp.spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) return null;
  return r.stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

function readHookInput() {
  if (process.stdin.isTTY) return null;
  try { const t = fs.readFileSync(0, 'utf8'); return t.trim() ? JSON.parse(t) : null; } catch { return null; }
}

function runtimeFill(cmd, dir) {
  return cmd
    .replace(/\{mvnw\}/g, exists(path.join(dir, 'mvnw')) ? (IS_WIN ? 'mvnw.cmd' : './mvnw') : 'mvn')
    .replace(/\{gradlew\}/g, exists(path.join(dir, 'gradlew')) ? (IS_WIN ? 'gradlew.bat' : './gradlew') : 'gradle');
}

function cmdVerify() {
  const fromHook = flag('--from-hook');
  const stage = opt('--stage', 'commit');
  let m;
  try { m = loadManifest(); } catch (e) { if (fromHook) return 0; throw e; }
  if (!m.approved) { if (fromHook) return 0; throw new KitError('E110'); }
  const tokens = m.stages[stage];
  if (!tokens) throw new KitError('E131', stage);
  const only = opt('--only') ? opt('--only').split(',') : null;

  let files = null;
  if (fromHook) {
    const input = readHookInput();
    const fp = input && input.tool_input && (input.tool_input.file_path || input.tool_input.path);
    if (!fp) return 0;
    files = [repoRel(fp)];
  } else if (list('--files')) files = list('--files').map((f) => repoRel(f));
  // --relative: paths relative to the kit root, limited to it (the kit may sit in a subfolder of the repo).
  else if (flag('--staged') || stage === 'commit') files = gitFiles(['diff', '--cached', '--name-only', '--relative', '--diff-filter=ACMR']) || [];
  else if (stage === 'push') files = gitFiles(['diff', '--name-only', '--relative', '@{upstream}...HEAD']) || gitFiles(['diff', '--name-only', '--relative', 'HEAD~1...HEAD']);
  else if (stage === 'edit') files = [];
  if (flag('--all')) files = null;
  if (files) files = files.filter((f) => !f.split('/').some((seg) => IGNORE_DIRS.has(seg)));

  const results = [];
  for (const l of m.languages) {
    const dir = path.join(ROOT, l.root);
    let langFiles = null;
    if (files) {
      langFiles = files.filter((f) => inside(f, l.root) && l.extensions.includes(path.extname(f)) && exists(path.join(ROOT, f)))
        .map((f) => (l.root === '.' ? f : f.slice(l.root.length + 1)));
      if (!langFiles.length) continue;
    }
    for (const token of tokens) {
      const [name, mode] = token.split(':');
      if (name === 'secrets') continue;
      if (only && !only.includes(name)) continue;
      const s = l.steps[name];
      if (!s) continue;
      const base = { lang: l.key, step: name, mode: mode || 'check', tool: s.tool };
      if (s.pending) { results.push({ ...base, status: 'blocked', note: `unresolved conflict ${s.pending}` }); continue; }
      if (s.enabled === false) { results.push({ ...base, status: 'off', note: s.manual ? 'needs manual setup' : 'disabled' }); continue; }
      let tpl = mode === 'fix' ? s.fix : s.check;
      if (!tpl) continue;
      let fileArg = '.';
      if (langFiles) {
        const joined = langFiles.map(quote).join(' ');
        fileArg = langFiles.length > 200 || joined.length > 6000 ? '.' : joined;
      }
      const cmd = runtimeFill(tpl.replace(/\{files\}/g, fileArg), dir);
      const r = run(cmd, dir);
      let status;
      if (looksMissing(r.code, r.out)) status = s.optional ? 'warn' : 'missing';
      else if (mode === 'fix') status = r.code === 0 ? 'fixed' : 'partial';
      else if (s.warnCodes && s.warnCodes.includes(r.code)) status = 'warn';
      else if (r.code !== 0 || (s.failOnOutput && r.out.trim())) status = s.optional ? 'warn' : 'fail';
      else status = 'pass';
      const note = status === 'warn' && s.warnCodes && s.warnCodes.includes(r.code) ? s.warnNote : undefined;
      results.push({ ...base, status, note, ms: r.ms, code: r.code, cmd, output: status === 'pass' || status === 'fixed' ? '' : tail(r.out, 40) });
    }
  }

  if (tokens.includes('secrets') && m.global.secrets && (!only || only.includes('secrets'))) {
    const sec = m.global.secrets;
    const cmd = stage === 'ci' && sec.ciCheck ? sec.ciCheck : sec.check;
    if (sec.enabled === false) results.push({ lang: 'global', step: 'secrets', mode: 'check', tool: sec.tool, status: 'off', note: 'turned off' });
    else if (!onPath(sec.tool)) results.push({ lang: 'global', step: 'secrets', mode: 'check', tool: sec.tool, status: sec.optional ? 'warn' : 'missing', note: 'not installed' });
    else {
      const r = run(cmd, ROOT);
      const status = r.code === 0 ? 'pass' : 'fail';
      results.push({ lang: 'global', step: 'secrets', mode: 'check', tool: sec.tool, status, ms: r.ms, code: r.code, cmd, output: status === 'pass' ? '' : tail(r.out, 40) });
    }
  }

  // Git pre-commit hook: put files the fix steps changed back into the commit.
  if (flag('--restage') && files && files.length) {
    const present = files.filter((f) => exists(path.join(ROOT, f)));
    if (present.length) cp.spawnSync('git', ['add', '--', ...present], { cwd: ROOT });
  }

  const bad = results.filter((r) => ['fail', 'missing', 'blocked'].includes(r.status));
  const ok = bad.length === 0;
  const summary = { kitVersion: KIT_VERSION, stage, at: new Date().toISOString(), ok, files: files ? files.length : 'all', results };
  try { writeJson(path.join(KIT_DIR, 'last-verify.json'), summary); } catch { /* ignore */ }
  log({ cmd: 'verify', stage, ok, results: results.map((r) => `${r.lang}.${r.step}:${r.status}`) });

  if (flag('--json')) { console.log(JSON.stringify(summary, null, 2)); return ok ? 0 : 1; }

  const label = { pass: 'PASS', fail: 'FAIL', missing: 'MISS', blocked: 'BLOCK', warn: 'WARN', off: 'OFF', fixed: 'FIX', partial: 'FIX' };
  const out = fromHook ? (s) => process.stderr.write(s + '\n') : (s) => console.log(s);
  if (fromHook && ok) return 0;
  for (const r of results) {
    if (fromHook && !['fail', 'missing', 'blocked'].includes(r.status)) continue;
    out(`${(label[r.status] || r.status).padEnd(5)} ${r.lang.padEnd(16)} ${r.step}${r.mode === 'fix' ? ':fix' : ''} (${r.tool})${r.ms !== undefined ? ` ${(r.ms / 1000).toFixed(1)}s` : ''}${r.note ? ` - ${r.note}` : ''}`);
    if (['fail', 'missing', 'blocked'].includes(r.status) && r.output) out(r.output.split('\n').map((x) => `      ${x}`).join('\n'));
    if (r.status === 'missing') out(`      KIT-E201: ${CODES.E201}. Run \`kit tools install\` or \`kit doctor\`.`);
  }
  if (!results.length && !fromHook) out(`Nothing to check for stage "${stage}"${files ? ' (no matching changed files)' : ''}.`);
  if (!ok) {
    out(`\nKIT-E200: ${CODES.E200} (stage ${stage}).${fromHook ? ' Fix the code. Do not change lint or format configs.' : ''}`);
    return fromHook ? 2 : 1;
  }
  out(`\nAll checks passed (stage ${stage}).`);
  return 0;
}

// ---------- guard ----------

function globToRe(pattern) {
  const re = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*');
  return new RegExp(`^${re}$`);
}

// Always protected, whatever the manifest says: the kit's own files, the files
// that install the guard itself, agent definitions and the git hooks.
// .kit/skills.json and .kit/state.md stay editable: the lead records decisions there.
const CORE_PROTECTED = [
  '.kit/install.json', '.kit/tools.json', '.kit/cli/**', '.kit/KIT.md', '.kit/skills/**', '.kit/agents/**',
  '.claude/settings.json', '.claude/settings.local.json', '.claude/agents/**', '.git/hooks/**',
];

function cmdGuard() {
  if (process.env.KIT_ALLOW_CONFIG_EDIT === '1') return 0;
  const input = readHookInput();
  const fp = input && input.tool_input && (input.tool_input.file_path || input.tool_input.path);
  if (!fp) return 0;
  const target = repoRel(fp);
  const m = readJson(MANIFEST);
  const patterns = uniq([...CORE_PROTECTED, ...((m && m.protected) || [])]);
  const base = path.posix.basename(target);
  const hit = patterns.find((p) => globToRe(p).test(target) || (!p.includes('/') && globToRe(p).test(base)));
  if (!hit) return 0;
  log({ cmd: 'guard', blocked: target, pattern: hit });
  process.stderr.write(`KIT-E210: ${CODES.E210}: ${target} (matches "${hit}").\n` +
    'Lint, format, type checker, hook and kit config files change only with the user\'s approval. ' +
    'Fix the code instead. If the config really must change, ask the user. They can allow it with KIT_ALLOW_CONFIG_EDIT=1.\n');
  return 2;
}

// ---------- doctor ----------

function cmdDoctor() {
  const rows = [];
  const add = (level, code, msg) => rows.push({ level, code, msg });
  const major = Number(process.versions.node.split('.')[0]);
  add(major >= 18 ? 'OK' : 'FAIL', major >= 18 ? '' : 'E001', `node ${process.versions.node}`);
  const git = cp.spawnSync('git', ['--version'], { encoding: 'utf8' });
  add(git.status === 0 ? 'OK' : 'FAIL', git.status === 0 ? '' : 'E002', git.status === 0 ? git.stdout.trim() : 'git missing');
  // Paths under home are shown as ~/..., so the output can be shared without the username.
  const shown = ROOT.startsWith(HOME + path.sep) ? `~/${rel(HOME, ROOT)}` : ROOT;
  const inGit = Boolean(gitTop(ROOT));
  add(inGit ? 'OK' : 'WARN', inGit ? '' : 'W003', `project root ${shown}`);
  const vendored = readJson(path.join(KIT_DIR, 'cli', 'package.json'));
  if (vendored && vendored.version !== KIT_VERSION) add('WARN', 'W120', `vendored ${vendored.version}, running ${KIT_VERSION}. Run \`npx ${PACKAGE_NAME}@latest init --upgrade\``);
  add(exists(path.join(KIT_DIR, 'state.md')) ? 'OK' : 'WARN', '', '.kit/state.md (written by the lead agent in Phase 0)');
  add(exists(path.join(KIT_DIR, 'KIT.md')) ? 'OK' : 'WARN', '', '.kit/KIT.md');
  if ((readText(path.join(ROOT, 'KIT.md')) || '').startsWith('# KIT.md')) add('WARN', 'W131', 'KIT.md in the project root is from kit 0.1 and no longer read. The playbook is .kit/KIT.md');
  const reg = readJson(path.join(KIT_DIR, 'skills.json'));
  if (reg && !(reg.version >= 2)) add('WARN', 'W131', `.kit/skills.json is in the 0.1 format. Run \`npx ${PACKAGE_NAME} init --upgrade\``);
  if ((readText(path.join(ROOT, 'lefthook.yml')) || '').includes('Created by kit')) add('WARN', 'W131', 'lefthook.yml is from kit 0.1 and no longer used. Delete it');
  if (exists(path.join(KIT_DIR, 'NOTICE'))) add('WARN', 'W131', '.kit/NOTICE is from kit 0.1 and no longer used. Delete it');
  try {
    for (const f of foreignRoleFiles(readJson(MANIFEST))) add('WARN', 'W140', `${f} was not written by the kit, so \`kit agents install\` leaves it. If it is a role file from kit 0.1, delete it and run \`kit agents install\``);
  } catch { /* no templates in this install: nothing to compare */ }
  let m = null;
  try { m = loadManifest(); add('OK', '', '.kit/tools.json'); } catch (e) { add('FAIL', e.code, e.message); }
  if (m) {
    const open = m.conflicts.filter((c) => c.decision === 'ask');
    if (open.length) add('FAIL', 'E111', `open conflicts: ${open.map((c) => c.id).join(', ')}`);
    add(m.approved ? 'OK' : 'FAIL', m.approved ? '' : 'E110', `manifest ${m.approved ? 'approved' : 'not approved'}`);
    const bins = new Set();
    for (const l of m.languages) for (const s of Object.values(l.steps)) {
      if (!s.check || s.enabled === false) continue;
      const first = runtimeFill(s.check, path.join(ROOT, l.root)).split(' ')[0];
      if (!first.startsWith('./') && !first.endsWith('.cmd') && !first.endsWith('.bat')) bins.add(first);
    }
    for (const b of bins) add(onPath(b) ? 'OK' : 'FAIL', onPath(b) ? '' : 'E201', `${b} on PATH`);
    const sec = m.global.secrets;
    if (sec && sec.enabled === false) add('OK', '', `${sec.tool} turned off by the user`);
    else if (sec) add(onPath(sec.tool) ? 'OK' : 'WARN', onPath(sec.tool) ? '' : 'W301', `${sec.tool} on PATH (optional)`);
    if (m.global.hooks.mode === 'ours' && m.approved) {
      const dir = gitHooksDir();
      const ok = Boolean(dir) && HOOKS.every(([n]) => (readText(path.join(dir, n)) || '').includes(HOOK_MARK));
      add(ok ? 'OK' : 'FAIL', ok ? '' : 'E201', `kit git hooks installed${ok ? '' : ' (run `kit setup`)'}`);
    }
  }
  for (const r of rows) console.log(`${r.level.padEnd(5)} ${r.code ? `KIT-${r.code} ` : ''}${r.msg}`);
  const bad = rows.filter((r) => r.level === 'FAIL').length;
  log({ cmd: 'doctor', fails: bad });
  if (bad) console.log('\nIf a failure looks like a kit bug, run `kit report`.');
  return bad ? 1 : 0;
}

// ---------- report ----------

function redact(text) {
  const home = os.homedir();
  let t = String(text).split(ROOT).join('<repo>').split(toPosix(ROOT)).join('<repo>');
  if (home) t = t.split(home).join('<home>').split(toPosix(home)).join('<home>');
  try { const u = os.userInfo().username; if (u && u.length > 2) t = t.replace(new RegExp(`\\b${u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g'), '<user>'); } catch { /* ignore */ }
  return t;
}

function cmdReport() {
  const m = readJson(MANIFEST);
  const last = readJson(path.join(KIT_DIR, 'last-verify.json'));
  const logs = readText(path.join(KIT_DIR, 'logs', 'kit.log')) || '';
  const lines = [
    `kit: ${KIT_VERSION}`,
    `node: ${process.versions.node}`,
    `os: ${process.platform} ${os.release()} ${process.arch}`,
    `harnesses: ${(m && m.harnesses || []).join(', ') || 'none'}`,
    `languages: ${(m && m.languages || []).map((l) => `${l.id}`).join(', ') || 'none'}`,
    `manifest approved: ${m ? m.approved : 'no manifest'}`,
    `open conflicts: ${m ? m.conflicts.filter((c) => c.decision === 'ask').length : 'n/a'}`,
  ];
  if (last) lines.push(`last verify: stage ${last.stage}, ok ${last.ok}`, ...last.results.map((r) => `  ${r.lang}.${r.step}${r.mode === 'fix' ? ':fix' : ''} ${r.tool}: ${r.status}${r.code !== undefined ? ` (exit ${r.code})` : ''}`));
  const failing = last ? last.results.filter((r) => ['fail', 'missing', 'blocked'].includes(r.status) && r.output) : [];
  const body = [
    '## What happened',
    '<!-- Describe what you ran and what you expected. -->',
    '',
    '## Environment',
    '```',
    ...lines,
    '```',
    '',
    '## Failing output',
    '```',
    ...failing.map((r) => `[${r.lang}.${r.step}] ${r.cmd}\n${r.output}`),
    '```',
    '',
    '## Recent kit log',
    '```',
    tail(logs, 30),
    '```',
  ].join('\n');
  const safe = redact(body);
  writeJson(path.join(KIT_DIR, 'report.json'), { createdAt: new Date().toISOString(), body: safe });
  fs.writeFileSync(path.join(KIT_DIR, 'report.md'), safe + '\n');
  const title = `[kit ${KIT_VERSION}] ${last && !last.ok ? `verify failed (${last.stage})` : 'problem report'}`;
  const url = `${ISSUES_URL}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(safe.slice(0, 5000))}`;
  console.log(safe);
  console.log('\nSaved to .kit/report.md. Paths and your username are redacted. Nothing was sent.');
  console.log('Review it, then open this link to file the issue:');
  console.log(url);
  log({ cmd: 'report' });
  return 0;
}

// ---------- init ----------

function interactive() { return Boolean(process.stdin.isTTY && process.stdout.isTTY) && !process.env.CI; }

function ask(question) {
  process.stdout.write(question);
  const buf = Buffer.alloc(1);
  let s = '';
  for (;;) {
    let n = 0;
    try { n = fs.readSync(0, buf, 0, 1, null); } catch (e) { if (e.code === 'EAGAIN') continue; break; }
    if (n === 0) break;
    const ch = buf.toString('utf8');
    if (ch === '\n') break;
    if (ch !== '\r') s += ch;
  }
  return s.trim();
}

// Reasons this folder may not be the project root. None when --root was
// given (the user chose) or when the kit is already installed here.
function rootDoubts() {
  if (ROOT_FLAG || exists(KIT_DIR)) return [];
  const doubts = [];
  const top = gitTop(ROOT);
  if (top && top !== ROOT) doubts.push(`it is inside the git repository at ${top}`);
  for (let dir = path.dirname(ROOT); dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (dir !== HOME && exists(path.join(dir, '.kit'))) { doubts.push(`a kit is already installed in ${dir}`); break; }
  }
  return doubts;
}

// In a terminal, the user confirms the root. An agent has no terminal, so a
// doubtful root stops with KIT-E106 and the agent asks the user for --root.
function confirmRoot() {
  if (ROOT === HOME || isFsRoot(ROOT)) throw new KitError('E105', `${ROOT}. Run init from the project folder, or pass --root <project>`);
  const doubts = rootDoubts();
  if (doubts.length) {
    if (!interactive()) throw new KitError('E106', `${ROOT}: ${doubts.join('; ')}`);
    console.log(`${ROOT} may not be the project root: ${doubts.join('; ')}.`);
    if (/^y(es)?$/i.test(ask('Install the kit here anyway? [y/N] '))) return true;
    console.log('Nothing was installed. Rerun from the project root, or pass --root <path>.');
    return false;
  }
  if (!dryRun && interactive() && !flag('--yes') && !exists(KIT_DIR) && /^no?$/i.test(ask(`Install the kit into ${ROOT}? [Y/n] `))) {
    console.log('Nothing was installed.');
    return false;
  }
  return true;
}

const GITIGNORE = ['logs/', 'report.md', 'report.json', 'last-verify.json', 'detect.json', 'KIT.md.new', 'KIT.md.old'];

// Record only files we create. A changed or unknown file belongs to the user.
const RECORD = path.join(KIT_DIR, 'install.json');
const dryRun = flag('--dry-run');
const digest = data => require('crypto').createHash('sha256').update(data).digest('hex');
const jsonText = value => JSON.stringify(value, null, 2) + '\n';
let owned;
let dirty = false;

function safeFile(file) {
  const name = rel(ROOT, file);
  if (name === '.' || name === '..' || name.startsWith('../') || path.isAbsolute(name)) return false;
  for (let p = file; p !== ROOT; p = path.dirname(p)) {
    const stat = fs.lstatSync(p, { throwIfNoEntry: false });
    if (stat && (stat.isSymbolicLink() || (p === file ? !stat.isFile() || stat.nlink > 1 : !stat.isDirectory()))) return false;
  }
  return true;
}

function records() {
  if (owned) return owned;
  if (!safeFile(RECORD)) throw new KitError('E107', rel(ROOT, RECORD));
  const state = exists(RECORD) ? readJson(RECORD) : { files: {} };
  if (!state || Object.keys(state).length !== 1 || !state.files || typeof state.files !== 'object' ||
      Array.isArray(state.files) || !Object.values(state.files).every(hash => typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash))) {
    throw new KitError('E107', rel(ROOT, RECORD));
  }
  owned = state.files;
  return owned;
}

function announce(action, name) {
  console.log(`${dryRun ? '[dry-run] ' : ''}${action} ${name}`);
}

function managed(file, content, merge = false) {
  const name = rel(ROOT, file);
  const files = records();
  if (!safeFile(file)) { announce('keep unsafe path', name); return false; }
  const current = exists(file) ? fs.readFileSync(file) : null;
  const ours = current && files[name] === digest(current);
  if (current && content !== null && current.equals(Buffer.from(content))) return true;
  if (current && !ours && !merge) { announce('keep modified or untracked', name); return false; }
  if (!current && content === null) return true;
  announce(content === null ? 'remove' : current ? 'update' : 'create', name);
  if (!dryRun) {
    if (content === null) fs.unlinkSync(file);
    else {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
    }
  }
  // A merge into a customized file must never make it removable.
  if (content === null || (current && !ours)) delete files[name];
  else files[name] = digest(content);
  dirty = true;
  return true;
}

function copyManaged(src, dst) {
  const stat = fs.lstatSync(src);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(src)) copyManaged(path.join(src, entry), path.join(dst, entry));
  } else if (stat.isFile()) managed(dst, fs.readFileSync(src));
}

function cmdUninstall() {
  if (ROOT === HOME || isFsRoot(ROOT)) throw new KitError('E105', ROOT);
  const files = records();
  if (!exists(RECORD)) {
    console.log('No .kit/install.json. Nothing removed. Review legacy files manually.');
    return 0;
  }
  for (const name of ['.claude/settings.json', '.claude/settings.local.json']) {
    const file = path.join(ROOT, name);
    if (safeFile(file) && (readText(file) || '').includes('.kit/cli/bin/kit.js')) {
      announce('keep shared settings, manually remove kit hook references from', name);
    }
  }
  // A project-local record is untrusted. Limit deletion to known destinations.
  const allowed = [
    /^\.kit\/(?:cli\/.+|skills\/[^/]+\/.+)$/,
    /^\.kit\/(?:KIT\.md(?:\.new)?|\.gitignore|(?:tools|detect|skills)\.json|agent-hooks\/claude-code\.json)$/,
    /^\.(?:kit|claude)\/agents\/[^/]+\.md$/,
    /^\.git\/hooks\/pre-(?:push|commit)$/,
    /^\.github\/workflows\/kit-verify\.yml$/,
  ];
  const dirs = new Set();
  const tracked = new Set(Object.keys(files));
  for (const name of tracked) {
    const file = path.resolve(ROOT, name);
    if (!allowed.some(pattern => pattern.test(name)) || rel(ROOT, file) !== name || !safeFile(file)) { announce('keep unsafe path', name); continue; }
    if (!exists(file)) continue;
    if (managed(file, null) && name.startsWith('.kit/')) {
      for (let dir = path.dirname(file); dir !== KIT_DIR; dir = path.dirname(dir)) dirs.add(dir);
    }
  }
  for (const name of ['AGENTS.md', 'CLAUDE.md']) {
    const file = path.join(ROOT, name);
    if (!safeFile(file)) { announce('keep', name); continue; }
    const text = readText(file);
    if (!text || !text.includes('<!-- agent-kit:start -->')) continue;
    const block = /^<!-- agent-kit:start -->\r?\nThis project uses the kit\. Read \.kit\/KIT\.md and \.kit\/state\.md before any work\.\r?\n<!-- agent-kit:end -->(?:\r?\n|$)/m;
    if (!block.test(text) || text.split('<!-- agent-kit:start -->').length !== 2) { announce('keep modified block in', name); continue; }
    announce('remove instruction block from', name);
    if (!dryRun) fs.writeFileSync(file, text.replace(block, ''));
  }
  function listUntracked(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) listUntracked(file);
      else if (file !== RECORD && !tracked.has(rel(ROOT, file))) announce('keep untracked', rel(ROOT, file));
    }
  }
  listUntracked(KIT_DIR);
  announce('remove', '.kit/install.json');
  if (!dryRun) {
    fs.unlinkSync(RECORD);
    for (const dir of [...dirs, KIT_DIR].sort((a, b) => b.length - a.length)) {
      if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
    }
  }
  console.log('Review remaining .kit files, shared settings, tool configs and external dependencies manually.');
  return 0;
}

function cmdInit() {
  requirePresets();
  const upgrade = flag('--upgrade');
  if (!confirmRoot()) return 1;
  records();
  for (const file of [MANIFEST, path.join(KIT_DIR, 'skills.json')]) {
    if (!safeFile(file) || (exists(file) && !readJson(file))) throw new KitError('E107', rel(ROOT, file));
  }
  console.log(`Kit root: ${ROOT}`);
  const cliDir = path.join(KIT_DIR, 'cli');
  const vendoredPkg = readJson(path.join(cliDir, 'package.json'));
  if (PKG_ROOT !== cliDir && (!vendoredPkg || upgrade)) {
    for (const item of ['bin', 'presets', 'templates', 'agents', 'package.json', 'docs/errors.md']) {
      const src = path.join(PKG_ROOT, item);
      if (exists(src)) copyManaged(src, path.join(cliDir, item));
    }
    // Biome treats even an unused template named biome.json as a nested root.
    if (upgrade && !managed(path.join(cliDir, 'templates', 'biome.json'), null)) {
      console.log('Review .kit/cli/templates/biome.json manually. Biome may detect it as a nested configuration.');
    }
  } else if (vendoredPkg && vendoredPkg.version !== KIT_VERSION) {
    console.log(`KIT-W120: ${CODES.W120} (${vendoredPkg.version} vs ${KIT_VERSION}). Use --upgrade to replace it.`);
  }
  const kitMd = readText(path.join(PKG_ROOT, 'KIT.md'));
  const dst = path.join(KIT_DIR, 'KIT.md');
  if (kitMd && readText(dst) !== kitMd) {
    if ((exists(dst) && !upgrade) || !managed(dst, kitMd)) {
      managed(dst + '.new', kitMd);
      console.log(`KIT-W130: ${CODES.W130}`);
    }
  }
  if ((readText(path.join(ROOT, 'KIT.md')) || '').startsWith('# KIT.md')) console.log(`KIT-W131: ${CODES.W131}`);
  const regFile = path.join(KIT_DIR, 'skills.json');
  const preset = readJson(path.join(presetsDir(), 'skills.json'));
  let reg = readJson(regFile);
  if (!reg || !(reg.version >= 2) || (upgrade && owned['.kit/skills.json'] === digest(fs.readFileSync(regFile)))) {
    reg = reg ? migrateRegistry(reg, preset) : preset;
    managed(regFile, jsonText(reg), true);
  }
  const gi = path.join(KIT_DIR, '.gitignore');
  const old = readText(gi) || '';
  const missing = GITIGNORE.filter(x => !old.split(/\r?\n/).includes(x));
  if (missing.length) managed(gi, old + (old && !old.endsWith('\n') ? '\n' : '') + missing.join('\n') + '\n', true);
  let m;
  if (!exists(MANIFEST)) {
    const det = detect(ROOT);
    m = plan(det);
    managed(path.join(KIT_DIR, 'detect.json'), jsonText(det));
    managed(MANIFEST, jsonText(m));
    printConflicts(m);
  } else {
    m = loadManifest();
    if (upgrade) {
      const changes = migrateManifest(m);
      managed(MANIFEST, jsonText(m), true);
      changes.forEach(change => console.log(change));
    }
  }
  cmdAgentsInstall(reg, m);
  console.log('Tools and hooks are separate. Next: ask your agent to "read .kit/KIT.md and run Phase 0".');
  return 0;
}

// ---------- help / main ----------

function help() {
  console.log(`kit ${KIT_VERSION}

Setup (run from the project root through the package, for example: npx ${PACKAGE_NAME} init)
  uninstall [--dry-run]         Remove unchanged kit files and marked instructions
  init [--root <path>] [--yes] [--upgrade] [--dry-run]
                                Install the kit into the project: .kit/ with the CLI, KIT.md, the skill
                                registry, a draft .kit/tools.json and the agent role files. No skills yet
  detect [--json] [--harness id]  Show languages, UI, existing tools, harnesses, hooks
  plan [--force]                Draft .kit/tools.json from presets + detection
  resolve <id> <decision>       Record the user's answer: keep-theirs | use-ours
  resolve secrets off|on        Turn the optional secrets scan off or on
  approve                       Mark the manifest approved (no open conflicts)
  tools install [--dry-run]     Install tools, write missing configs, git hooks, CI, agent hooks

Skills and agents (node .kit/cli/bin/kit.js <command>)
  skills add <agent|skill>...   Install an agent's skills and the skills they use into .kit/skills/
  skills list                   Show each agent's skills and which are installed
  skills install                Install the skills of every agent that applies
  skills update                 Re-copy the installed skills from this kit version
  agents install                Write the agent role files (.claude/agents/ or .kit/agents/)

Daily (node .kit/cli/bin/kit.js <command>)
  verify --stage <s>            s = edit | commit | push | ci. Options: --files <...>, --staged, --restage, --all, --only lint,test, --json, --from-hook
  setup                         Install project dependencies and the kit's git hooks
  guard                         Agent pre-edit hook. Blocks edits to protected config files
  status                        Summarize the manifest and the last verify
  doctor                        Check the environment and the manifest
  report                        Build a redacted problem report and a prefilled issue link
`);
  return 0;
}

function main() {
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 18) { console.error(`KIT-E001: ${CODES.E001}`); return 1; }
  const [cmd, sub] = argv;
  if (cmd === 'init' || cmd === 'uninstall') {
    // A misspelled preview flag must never fall through to a real installation or removal.
    for (let i = 1; i < argv.length; i++) {
      const arg = argv[i];
      if (arg === '--dry-run' || arg === '--yes' || (cmd === 'init' && arg === '--upgrade')) continue;
      if (arg === '--root' || (cmd === 'init' && arg === '--harness')) {
        if (argv[i + 1] && !argv[i + 1].startsWith('-')) { i++; continue; }
      }
      throw new KitError('E130', arg);
    }
  }
  const table = {
    uninstall: cmdUninstall, init: cmdInit, detect: cmdDetect, plan: cmdPlan, resolve: cmdResolve, approve: cmdApprove,
    status: cmdStatus, setup: cmdSetup, verify: cmdVerify, guard: cmdGuard, doctor: cmdDoctor, report: cmdReport,
    help, '--help': help, '-h': help,
    version: () => { console.log(KIT_VERSION); return 0; }, '--version': () => { console.log(KIT_VERSION); return 0; },
  };
  if (cmd === 'tools' && sub === 'install') return cmdToolsInstall();
  if (cmd === 'skills' && sub === 'add') return cmdSkillsAdd(false);
  if (cmd === 'skills' && sub === 'install') return cmdSkillsAdd(true);
  if (cmd === 'skills' && sub === 'update') return cmdSkillsUpdate();
  if (cmd === 'skills' && sub === 'list') return cmdSkillsList();
  if (cmd === 'agents' && sub === 'install') return cmdAgentsInstall();
  if (!cmd) return help();
  const fn = table[cmd];
  if (!fn) throw new KitError('E130', [cmd, sub].filter(Boolean).join(' '));
  return fn();
}

try {
  process.exitCode = main();
  if (dirty && argv[0] !== 'uninstall') {
    announce(exists(RECORD) ? 'update' : 'create', '.kit/install.json');
    if (!dryRun) writeJson(RECORD, { files: owned });
  }
} catch (e) {
  if (e instanceof KitError) {
    console.error(e.message);
    log({ cmd: argv.join(' '), error: e.code });
    process.exitCode = e.code === 'E210' ? 2 : 1;
  } else {
    console.error(`KIT-E999: unexpected error: ${e && e.stack ? e.stack : e}`);
    console.error('This is a kit bug. Run `kit report` and file it.');
    log({ cmd: argv.join(' '), error: 'E999', message: String(e && e.message) });
    process.exitCode = 1;
  }
}
