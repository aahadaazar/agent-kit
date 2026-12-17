'use strict';

// Runs offline. Real tool installs are covered by the CI smoke job, not here.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');

const KIT = path.resolve(__dirname, '..', 'bin', 'kit.js');
const FIX = path.join(__dirname, 'fixtures');

function repo(fixture) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-test-'));
  if (fixture) fs.cpSync(path.join(FIX, fixture), dir, { recursive: true });
  cp.spawnSync('git', ['init', '-q'], { cwd: dir });
  return dir;
}

// CLAUDECODE is cleared so a test run inside Claude Code detects no harness by accident.
function kitAt(script, cwd, args, input, env) {
  const r = cp.spawnSync(process.execPath, [script, ...args], { cwd, input, encoding: 'utf8', env: { ...process.env, CLAUDECODE: '', ...env } });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || ''), stdout: r.stdout || '', stderr: r.stderr || '' };
}
function kit(cwd, args, input, env) { return kitAt(KIT, cwd, args, input, env); }
function tmp() { return fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-test-'))); }
function git(cwd, ...args) { return cp.spawnSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...args], { cwd, encoding: 'utf8' }); }
const VERSION = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).version;

function manifest(dir) { return JSON.parse(fs.readFileSync(path.join(dir, '.kit', 'tools.json'), 'utf8')); }

const node = JSON.stringify(process.execPath);
function customManifest(dir, steps, extra = {}) {
  fs.mkdirSync(path.join(dir, '.kit'), { recursive: true });
  const m = {
    kitVersion: 'test', approved: true, mode: 'greenfield', harnesses: [],
    languages: [{ key: 'txt', id: 'txt', name: 'Text', root: '.', extensions: ['.txt'], setup: '', steps }],
    global: { secrets: null, hooks: { tool: 'kit', mode: 'ours' } },
    stages: { edit: ['format:fix', 'lint'], commit: ['lint'], push: ['test'], ci: ['lint', 'test'] },
    conflicts: [], protected: ['.kit/tools.json', 'lint.cfg', 'conf/**'],
    ...extra,
  };
  fs.writeFileSync(path.join(dir, '.kit', 'tools.json'), JSON.stringify(m, null, 2));
  return m;
}

test('detect: empty repo is greenfield with no languages', () => {
  const dir = repo('empty');
  const r = kit(dir, ['detect', '--json']);
  assert.strictEqual(r.code, 0);
  const det = JSON.parse(r.stdout);
  assert.strictEqual(det.mode, 'greenfield');
  assert.strictEqual(det.languages.length, 0);
});

test('detect: monorepo finds one root per language', () => {
  const dir = repo('mixed-monorepo');
  const det = JSON.parse(kit(dir, ['detect', '--json']).stdout);
  const roots = Object.fromEntries(det.languages.map((l) => [l.id, l.root]));
  assert.deepStrictEqual(roots, { go: 'go-service', python: 'backend', typescript: 'frontend' });
});

test('init: vendors the CLI and drafts a manifest', () => {
  const dir = repo('ts-app');
  const r = kit(dir, ['init']);
  assert.strictEqual(r.code, 0, r.out);
  assert.ok(fs.existsSync(path.join(dir, '.kit', 'cli', 'bin', 'kit.js')));
  assert.ok(fs.existsSync(path.join(dir, '.kit', 'skills.json')));
  const m = manifest(dir);
  assert.strictEqual(m.approved, false);
  assert.strictEqual(m.react, true);
  assert.strictEqual(m.languages[0].steps.lint.tool, 'biome');
  assert.ok(m.languages[0].steps.typecheck, 'tsconfig present, so typecheck is planned');
  assert.strictEqual(kit(dir, ['plan']).code, 1, 'plan refuses to overwrite without --force');
});

test('Biome setup keeps the template out of config discovery and respects existing JSON and JSONC', () => {
  for (const existing of [null, 'biome.json', 'biome.jsonc']) {
    const dir = repo('ts-app');
    const config = path.join(dir, 'biome.json');
    if (existing) fs.writeFileSync(path.join(dir, existing), '{"formatter":{"enabled":false}}');
    assert.strictEqual(kit(dir, ['init']).code, 0);
    assert.ok(!fs.existsSync(path.join(dir, '.kit/cli/templates/biome.json')));
    const m = manifest(dir);
    // Exercise real template installation offline without running package managers.
    const lang = m.languages[0];
    lang.setup = '';
    lang.steps = { format: lang.steps.format };
    delete lang.steps.format.install;
    m.global.secrets = null;
    m.approved = true;
    fs.writeFileSync(path.join(dir, '.kit/tools.json'), JSON.stringify(m));
    const result = kitAt(path.join(dir, '.kit/cli/bin/kit.js'), dir, ['tools', 'install']);
    assert.strictEqual(result.code, 0, result.out);
    if (existing) {
      assert.strictEqual(fs.readFileSync(path.join(dir, existing), 'utf8'), '{"formatter":{"enabled":false}}');
      if (existing === 'biome.jsonc') assert.ok(!fs.existsSync(config));
    } else {
      assert.deepStrictEqual(JSON.parse(fs.readFileSync(config)).files.includes, ['**', '!!.kit']);
    }
  }
});

test('upgrade migrates an approved Biome formatter without resetting its options', () => {
  const dir = repo('ts-app');
  assert.strictEqual(kit(dir, ['init']).code, 0);
  const m = manifest(dir);
  m.approved = true;
  const format = m.languages[0].steps.format;
  format.config.template = 'biome.json';
  format.check = 'npx biome format --verbose {files}';
  fs.writeFileSync(path.join(dir, '.kit/tools.json'), JSON.stringify(m));
  assert.strictEqual(kit(dir, ['init', '--upgrade']).code, 0);
  format.config.template = 'biome.json.template';
  assert.deepStrictEqual(manifest(dir), m);
});

test('upgrade retires only owned Biome templates and migrates pending formatter choices', () => {
  for (const state of ['owned', 'modified', 'untracked']) {
    const dir = repo('brownfield-eslint-husky');
    assert.strictEqual(kit(dir, ['init']).code, 0);
    const file = name => path.join(dir, '.kit', name);
    const old = 'cli/templates/biome.json';
    const record = JSON.parse(fs.readFileSync(file('install.json')));
    const files = record.files;
    fs.renameSync(file(old + '.template'), file(old));
    if (state !== 'untracked') files['.kit/' + old] = files['.kit/' + old + '.template'];
    delete files['.kit/' + old + '.template'];
    fs.writeFileSync(file('install.json'), JSON.stringify(record));
    if (state === 'modified') fs.writeFileSync(file(old), '{}');
    const original = fs.readFileSync(file(old));
    const m = manifest(dir);
    m.conflicts.find(c => c.id === 'typescript.format').ours.config.template = 'biome.json';
    fs.writeFileSync(file('tools.json'), JSON.stringify(m));
    const before = snapshot(dir);
    const preview = kit(dir, ['init', '--upgrade', '--dry-run']);
    assert.strictEqual(preview.code, 0, preview.out);
    assert.deepStrictEqual(snapshot(dir), before);
    const result = kit(dir, ['init', '--upgrade']);
    assert.strictEqual(result.code, 0, result.out);
    if (state === 'owned') {
      assert.match(preview.out, /remove .kit\/cli\/templates\/biome\.json\b/);
      assert.ok(!fs.existsSync(file(old)));
      assert.ok(!Object.hasOwn(JSON.parse(fs.readFileSync(file('install.json'))).files, '.kit/' + old));
    } else {
      assert.deepStrictEqual(fs.readFileSync(file(old)), original);
      assert.match(result.out, /nested configuration/);
    }
    assert.strictEqual(kit(dir, ['resolve', 'typescript.format', 'use-ours']).code, 0);
    assert.strictEqual(manifest(dir).languages[0].steps.format.config.template, 'biome.json.template');
  }
});

test('brownfield: existing tools become conflicts that block approval', () => {
  const dir = repo('brownfield-eslint-husky');
  kit(dir, ['init']);
  const m = manifest(dir);
  assert.deepStrictEqual(m.conflicts.map((c) => c.id).sort(), ['global.hooks', 'typescript.format', 'typescript.lint']);
  assert.strictEqual(m.languages[0].steps.test.tool, 'package.json test script', 'existing test script is respected');
  const a = kit(dir, ['approve']);
  assert.strictEqual(a.code, 1);
  assert.match(a.out, /KIT-E111/);
  kit(dir, ['resolve', 'typescript.format', 'use-ours']);
  kit(dir, ['resolve', 'typescript.lint', 'keep-theirs']);
  kit(dir, ['resolve', 'global.hooks', 'keep-theirs']);
  assert.match(kit(dir, ['resolve', 'nope', 'use-ours']).out, /KIT-E112/);
  assert.match(kit(dir, ['resolve', 'global.hooks', 'maybe']).out, /KIT-E113/);
  assert.strictEqual(kit(dir, ['approve']).code, 0);
  const after = manifest(dir);
  assert.strictEqual(after.languages[0].steps.format.tool, 'biome');
  assert.strictEqual(after.languages[0].steps.lint.tool, 'eslint');
  assert.match(after.languages[0].steps.lint.check, /eslint \{files\}/);
  assert.strictEqual(after.global.hooks.mode, 'theirs');
});

test('python: pip runner, black and mypy conflicts', () => {
  const dir = repo('python-mypy-black');
  kit(dir, ['init']);
  const m = manifest(dir);
  assert.deepStrictEqual(m.conflicts.map((c) => c.id).sort(), ['python.format', 'python.typecheck']);
  assert.strictEqual(m.languages[0].setup, 'python -m pip install -r requirements.txt');
  assert.strictEqual(m.languages[0].steps.lint.check, 'python -m ruff check {files}');
});

test('verify: pass, fail, missing tool, warn codes and fail-on-output', () => {
  const dir = repo();
  fs.writeFileSync(path.join(dir, 'a.txt'), 'x');
  customManifest(dir, {
    lint: { tool: 'ok', check: `${node} -e "process.exit(0)" {files}` },
    test: { tool: 'bad', check: `${node} -e "console.log('boom');process.exit(3)"` },
  });
  let r = kit(dir, ['verify', '--stage', 'ci']);
  assert.strictEqual(r.code, 1);
  assert.match(r.out, /PASS\s+txt\s+lint/);
  assert.match(r.out, /FAIL\s+txt\s+test/);
  assert.match(r.out, /boom/);
  const last = JSON.parse(fs.readFileSync(path.join(dir, '.kit', 'last-verify.json'), 'utf8'));
  assert.strictEqual(last.ok, false);

  customManifest(dir, {
    lint: { tool: 'ghost', check: 'kit-definitely-missing-binary-xyz {files}' },
    test: { tool: 'notests', check: `${node} -e "process.exit(5)"`, warnCodes: [5], warnNote: 'no tests' },
  });
  r = kit(dir, ['verify', '--stage', 'ci']);
  assert.strictEqual(r.code, 1);
  assert.match(r.out, /MISS\s+txt\s+lint/);
  assert.match(r.out, /KIT-E201/);
  assert.match(r.out, /WARN\s+txt\s+test.*no tests/);

  customManifest(dir, {
    lint: { tool: 'gofmt-like', check: `${node} -e "console.log('a.txt')"`, failOnOutput: true },
  });
  r = kit(dir, ['verify', '--stage', 'commit', '--files', 'a.txt']);
  assert.strictEqual(r.code, 1, 'output from a failOnOutput step means failure');
});

test('verify: only files of the language are passed, ignored dirs are dropped', () => {
  const dir = repo();
  fs.mkdirSync(path.join(dir, 'node_modules'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'a.txt'), 'x');
  fs.writeFileSync(path.join(dir, 'b.md'), 'x');
  fs.writeFileSync(path.join(dir, 'node_modules', 'c.txt'), 'x');
  customManifest(dir, { lint: { tool: 'echo', check: `${node} -e "console.log(process.argv.slice(1).join(','))" {files}` } });
  const r = kit(dir, ['verify', '--stage', 'commit', '--files', 'a.txt', 'b.md', 'node_modules/c.txt', '--json']);
  const res = JSON.parse(r.stdout).results;
  assert.strictEqual(res.length, 1);
  assert.match(res[0].cmd, /a\.txt/);
  assert.doesNotMatch(res[0].cmd, /b\.md|c\.txt/);
});

test('verify: unapproved manifest blocks, but the agent hook stays silent', () => {
  const dir = repo();
  customManifest(dir, { lint: { tool: 'ok', check: `${node} -e "0"` } }, { approved: false });
  assert.match(kit(dir, ['verify', '--stage', 'ci']).out, /KIT-E110/);
  const hook = kit(dir, ['verify', '--stage', 'edit', '--from-hook'], JSON.stringify({ tool_input: { file_path: path.join(dir, 'a.txt') } }));
  assert.strictEqual(hook.code, 0);
});

test('verify --from-hook: failures go to stderr with exit 2', () => {
  const dir = repo();
  fs.writeFileSync(path.join(dir, 'a.txt'), 'x');
  customManifest(dir, { lint: { tool: 'bad', check: `${node} -e "console.error('lint says no');process.exit(1)" {files}` } });
  const r = kit(dir, ['verify', '--stage', 'edit', '--from-hook'], JSON.stringify({ tool_input: { file_path: path.join(dir, 'a.txt') } }));
  assert.strictEqual(r.code, 2);
  assert.match(r.stderr, /lint says no/);
  assert.strictEqual(r.stdout, '');
});

test('guard: blocks protected files, allows others, honours the override', () => {
  const dir = repo();
  customManifest(dir, {});
  const input = (f) => JSON.stringify({ tool_input: { file_path: path.join(dir, f) } });
  const blocked = kit(dir, ['guard'], input('conf/deep/x.yml'));
  assert.strictEqual(blocked.code, 2);
  assert.match(blocked.stderr, /KIT-E210/);
  assert.strictEqual(kit(dir, ['guard'], input('lint.cfg')).code, 2);
  assert.strictEqual(kit(dir, ['guard'], input('src/app.txt')).code, 0);
  assert.strictEqual(kit(dir, ['guard'], input('.kit/tools.json'), { KIT_ALLOW_CONFIG_EDIT: '1' }).code, 0);
});

test('guard and edit hook: paths through a symlinked folder still match (macOS /var vs /private/var)', (t) => {
  const dir = repo();
  const link = path.join(os.tmpdir(), `kit-link-${process.pid}-${Date.now()}`);
  try { fs.symlinkSync(dir, link, 'dir'); } catch { t.skip('symlinks not available'); return; }
  customManifest(dir, { lint: { tool: 'bad', check: `${node} -e "process.exit(1)" {files}` } });
  fs.writeFileSync(path.join(dir, 'a.txt'), 'x');
  const viaLink = (f) => JSON.stringify({ tool_input: { file_path: path.join(link, f) } });
  assert.strictEqual(kit(dir, ['guard'], viaLink('conf/deep/x.yml')).code, 2);
  assert.strictEqual(kit(dir, ['guard'], viaLink('src/app.txt')).code, 0);
  assert.strictEqual(kit(dir, ['verify', '--stage', 'edit', '--from-hook'], viaLink('a.txt')).code, 2);
  fs.rmSync(link, { force: true });
});

test('report: redacts the repo path and writes .kit/report.md', () => {
  const dir = repo();
  customManifest(dir, { lint: { tool: 'bad', check: `${node} -e "console.log(process.cwd());process.exit(1)"` } });
  kit(dir, ['verify', '--stage', 'ci', '--all']);
  const r = kit(dir, ['report']);
  assert.strictEqual(r.code, 0);
  const body = fs.readFileSync(path.join(dir, '.kit', 'report.md'), 'utf8');
  assert.ok(!body.includes(fs.realpathSync(dir)) && !body.includes(dir), 'repo path must be redacted');
  assert.match(body, /<repo>/);
  assert.match(r.out, /issues\/new\?title=/);
});

test('unknown command exits 1 with an error code', () => {
  const r = kit(repo(), ['frobnicate']);
  assert.strictEqual(r.code, 1);
  assert.match(r.out, /KIT-E130/);
});

test('init writes .kit/KIT.md, never overwrites a different one, and --upgrade preserves edits', () => {
  const dir = repo('empty');
  kit(dir, ['init']);
  const md = path.join(dir, '.kit', 'KIT.md');
  assert.ok(fs.existsSync(md));
  assert.ok(!fs.existsSync(path.join(dir, 'KIT.md')), 'nothing in the project root');
  fs.writeFileSync(md, 'local edits');
  const r = kit(dir, ['init']);
  assert.match(r.out, /KIT-W130/);
  assert.strictEqual(fs.readFileSync(md, 'utf8'), 'local edits');
  assert.ok(fs.existsSync(`${md}.new`));
  kit(dir, ['init', '--upgrade']);
  assert.strictEqual(fs.readFileSync(md, 'utf8'), 'local edits');
  assert.match(fs.readFileSync(md + '.new', 'utf8'), /^# KIT\.md/);
});

// ---------- where the kit installs ----------

test('init: an empty .git in a parent folder does not pull the install out of the project', () => {
  const home = tmp();
  fs.mkdirSync(path.join(home, '.git'));
  const proj = path.join(home, 'projects', 'proj');
  fs.mkdirSync(proj, { recursive: true });
  const r = kit(proj, ['init']);
  assert.strictEqual(r.code, 0, r.out);
  assert.ok(fs.existsSync(path.join(proj, '.kit', 'tools.json')));
  assert.deepStrictEqual(fs.readdirSync(home).sort(), ['.git', 'projects']);
});

test('init: refuses the home folder, even with --root', () => {
  const home = tmp();
  const env = { HOME: home, USERPROFILE: home };
  assert.match(kit(home, ['init'], '', env).out, /KIT-E105/);
  const sub = path.join(home, 'p');
  fs.mkdirSync(sub);
  assert.match(kit(sub, ['init', '--root', '..'], '', env).out, /KIT-E105/);
  assert.ok(!fs.existsSync(path.join(home, '.kit')));
});

test('init: inside a bigger git repo it stops for an agent, and --root settles it', () => {
  const dir = repo();
  const sub = path.join(dir, 'packages', 'web');
  fs.mkdirSync(sub, { recursive: true });
  const r = kit(sub, ['init']);
  assert.strictEqual(r.code, 1);
  assert.match(r.out, /KIT-E106/);
  assert.match(r.out, /inside the git repository/);
  assert.ok(!fs.existsSync(path.join(sub, '.kit')) && !fs.existsSync(path.join(dir, '.kit')));
  assert.strictEqual(kit(sub, ['init', '--root', '.']).code, 0);
  assert.ok(fs.existsSync(path.join(sub, '.kit', 'tools.json')));
});

test('daily commands find the kit from a subfolder, but never use a .kit in the home folder', () => {
  const dir = repo();
  customManifest(dir, {});
  const deep = path.join(dir, 'src', 'deep');
  fs.mkdirSync(deep, { recursive: true });
  assert.strictEqual(kit(deep, ['status']).code, 0);
  const home = tmp();
  customManifest(home, {});
  const proj = path.join(home, 'proj');
  fs.mkdirSync(proj);
  assert.match(kit(proj, ['status'], '', { HOME: home, USERPROFILE: home }).out, /KIT-E100/);
});

// ---------- skills and agents ----------

test('init: installs no skills, writes the registry, and role files for the agents that apply', () => {
  const dir = repo('empty');
  const r = kit(dir, ['init'], '', { CLAUDECODE: '1' });
  assert.strictEqual(r.code, 0, r.out);
  assert.ok(!fs.existsSync(path.join(dir, '.kit', 'skills')), 'no skills until an agent needs them');
  assert.ok(!fs.existsSync(path.join(dir, '.kit', 'cli', 'skills')), 'skills are not vendored');
  assert.ok(fs.existsSync(path.join(dir, '.kit', 'cli', 'agents', 'product.md')));
  const reg = JSON.parse(fs.readFileSync(path.join(dir, '.kit', 'skills.json'), 'utf8'));
  assert.strictEqual(reg.version, 2);
  assert.deepStrictEqual(fs.readdirSync(path.join(dir, '.claude', 'agents')).sort(), ['architect.md', 'builder.md', 'product.md', 'qa.md'], 'no UI, so no designer or ui-auditor');
  assert.ok(!fs.existsSync(path.join(dir, '.kit', 'agents')), 'Claude Code only: role files live in .claude/agents');
  const product = fs.readFileSync(path.join(dir, '.claude', 'agents', 'product.md'), 'utf8');
  assert.match(product, /^---\nname: product\n/);
  assert.match(product, /model: inherit/);
  assert.match(product, /`\.kit\/skills\/interview\/SKILL\.md`/);
  assert.match(product, /Rules for every kit agent/);
  assert.doesNotMatch(product, /\{\{skills\}\}/);
  const builder = fs.readFileSync(path.join(dir, '.claude', 'agents', 'builder.md'), 'utf8');
  assert.match(builder, /also use these[\s\S]*module-design/, 'dependencies are listed for the agent');
  for (const f of ['KIT.md', 'lefthook.yml', 'skills-lock.json', 'AGENTS.md']) assert.ok(!fs.existsSync(path.join(dir, f)), `${f} must not be in the project root`);
});

test('agents install: other harnesses get .kit/agents, UI projects get the designer and ui-auditor, models apply', () => {
  const dir = repo('ts-app');
  kit(dir, ['init']);
  assert.deepStrictEqual(fs.readdirSync(path.join(dir, '.kit', 'agents')).sort(), ['architect.md', 'builder.md', 'designer.md', 'product.md', 'qa.md', 'ui-auditor.md']);
  assert.ok(!fs.existsSync(path.join(dir, '.claude')));
  const regFile = path.join(dir, '.kit', 'skills.json');
  const reg = JSON.parse(fs.readFileSync(regFile, 'utf8'));
  reg.ui = 'no';
  reg.models = { builder: 'opus' };
  fs.writeFileSync(regFile, JSON.stringify(reg));
  kit(dir, ['agents', 'install'], '', { CLAUDECODE: '1' });
  assert.match(fs.readFileSync(path.join(dir, '.claude', 'agents', 'builder.md'), 'utf8'), /model: opus/);
  assert.ok(!fs.existsSync(path.join(dir, '.kit', 'agents', 'designer.md')), 'generated designer file removed when UI is off');
  fs.writeFileSync(path.join(dir, '.claude', 'agents', 'qa.md'), 'my own qa agent');
  assert.match(kit(dir, ['agents', 'install'], '', { CLAUDECODE: '1' }).out, /KIT-W140/);
  assert.strictEqual(fs.readFileSync(path.join(dir, '.claude', 'agents', 'qa.md'), 'utf8'), 'my own qa agent');
});

test('skills add: installs one agent\'s skills and the skills they use, nothing else', () => {
  const dir = repo('empty');
  kit(dir, ['init']);
  const installed = () => (fs.existsSync(path.join(dir, '.kit', 'skills')) ? fs.readdirSync(path.join(dir, '.kit', 'skills')).sort() : []);
  assert.strictEqual(kit(dir, ['skills', 'add', 'product']).code, 0);
  assert.deepStrictEqual(installed(), ['domain-language', 'interview', 'scope-review', 'write-spec']);
  kit(dir, ['skills', 'add', 'builder']);
  assert.deepStrictEqual(installed(), ['domain-language', 'interview', 'module-design', 'scope-review', 'tdd', 'write-spec']);
  assert.match(kit(dir, ['skills', 'add', 'designer']).out, /Skills already installed/, 'no UI: the designer has no skills');
  assert.match(kit(dir, ['skills', 'add', 'nope']).out, /KIT-E121/);
  assert.match(kit(dir, ['skills', 'list']).out, /product: interview \(installed\)/);
});

test('skills add from the vendored CLI fetches only the needed skills from the kit repo at its version tag', () => {
  const src = tmp();
  for (const n of ['interview', 'domain-language', 'scope-review', 'write-spec', 'tdd', 'module-design']) fs.cpSync(path.join(__dirname, '..', 'skills', n), path.join(src, 'skills', n), { recursive: true });
  git(src, 'init', '-q');
  git(src, 'add', '.');
  git(src, 'commit', '-q', '-m', 'skills');
  git(src, 'tag', `v${VERSION}`);
  const dir = repo('empty');
  kit(dir, ['init']);
  const vendored = path.join(dir, '.kit', 'cli', 'bin', 'kit.js');
  const r = kitAt(vendored, dir, ['skills', 'add', 'product'], '', { KIT_SKILLS_REPO: require('url').pathToFileURL(src).href });
  assert.strictEqual(r.code, 0, r.out);
  assert.deepStrictEqual(fs.readdirSync(path.join(dir, '.kit', 'skills')).sort(), ['domain-language', 'interview', 'scope-review', 'write-spec']);
  const bad = kitAt(vendored, dir, ['skills', 'add', 'product', '--force'], '', { KIT_SKILLS_REPO: require('url').pathToFileURL(src).href, KIT_SKILLS_REF: 'v0.0.0-missing' });
  assert.match(bad.out, /KIT-E203/);
});

test('registry, bundled skills and agent templates agree, and uses lists exactly the skills each one names', () => {
  const root = path.join(__dirname, '..');
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'presets', 'skills.json'), 'utf8'));
  const roles = fs.readdirSync(path.join(root, 'agents')).filter((f) => !f.startsWith('_')).map((f) => f.replace(/\.md$/, ''));
  const names = new Set(reg.skills.map((s) => s.name));
  for (const s of reg.skills) {
    assert.deepStrictEqual(Object.keys(s).filter((k) => !['name', 'owner', 'enabled', 'when', 'uses', 'note'].includes(k)), [], `${s.name}: unexpected keys (no repo or commit in the registry)`);
    const dir = path.join(root, 'skills', s.name);
    const skill = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');
    // Windows checkouts may turn line endings into CRLF.
    assert.match(skill, new RegExp(`^---\\r?\\nname: ${s.name}\\r?\\n`), `${s.name}: SKILL.md name must match its folder`);
    assert.ok(roles.includes(s.owner), `${s.name}: owner ${s.owner} has no template in agents/`);
    for (const d of s.uses || []) assert.ok(names.has(d), `${s.name} uses ${d}, which is not in the registry`);
    // Agents read a skill named in backticks, so it must be installed with it.
    const named = [...new Set([...skill.matchAll(/`([a-z-]+)`/g)].map((m) => m[1]))].filter((n) => names.has(n) && n !== s.name).sort();
    assert.deepStrictEqual(named, [...(s.uses || [])].sort(), `${s.name}: uses must list exactly the skills its SKILL.md names`);
  }
  for (const r of roles) assert.match(fs.readFileSync(path.join(root, 'agents', `${r}.md`), 'utf8'), /\{\{skills\}\}/, `${r}: template needs {{skills}}`);
});

test('skills are the kit\'s own: no third-party license files or copyright lines', () => {
  const root = path.join(__dirname, '..');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const files = walk(path.join(root, 'skills'));
  assert.deepStrictEqual(files.filter((f) => /^(LICEN[CS]E|COPYING|NOTICE)/i.test(path.basename(f))), []);
  assert.deepStrictEqual(files.filter((f) => /copyright/i.test(fs.readFileSync(f, 'utf8'))), []);
});

test('detect: UI comes from frontend dependencies or UI files', () => {
  assert.strictEqual(JSON.parse(kit(repo('ts-app'), ['detect', '--json']).stdout).ui, true);
  assert.strictEqual(JSON.parse(kit(repo('python-uv'), ['detect', '--json']).stdout).ui, false);
  const dir = repo('python-uv');
  fs.mkdirSync(path.join(dir, 'templates'));
  fs.writeFileSync(path.join(dir, 'templates', 'index.html'), '<p>x</p>');
  assert.strictEqual(JSON.parse(kit(dir, ['detect', '--json']).stdout).ui, true);
});

test('init --upgrade turns a 0.1 roster into a registry and keeps disabled skills', () => {
  const dir = repo('empty');
  kit(dir, ['init']);
  fs.writeFileSync(path.join(dir, '.kit', 'skills.json'), JSON.stringify({ skills: [{ name: 'tdd', repo: 'x/y', enabled: false }] }));
  fs.writeFileSync(path.join(dir, 'KIT.md'), '# KIT.md\nold');
  const r = kit(dir, ['init', '--upgrade']);
  assert.match(r.out, /KIT-W131/);
  const reg = JSON.parse(fs.readFileSync(path.join(dir, '.kit', 'skills.json'), 'utf8'));
  assert.strictEqual(reg.version, 2);
  assert.strictEqual(reg.skills.find((s) => s.name === 'tdd').enabled, false);
  assert.ok(!JSON.stringify(reg).includes('x/y'));
});

test('init --upgrade: a 0.1 manifest moves to the kit\'s own git hooks and keeps its decisions; .gitignore gains missing lines', () => {
  const dir = repo('empty');
  kit(dir, ['init']);
  const m = manifest(dir);
  Object.assign(m, { kitVersion: '0.1.0', approved: true, protected: ['.kit/tools.json', 'lefthook.yml'] });
  m.global.hooks = { tool: 'lefthook', install: 'npx --yes lefthook install', mode: 'ours' };
  fs.writeFileSync(path.join(dir, '.kit', 'tools.json'), JSON.stringify(m));
  fs.writeFileSync(path.join(dir, '.kit', '.gitignore'), 'logs/\nmine/\n');
  const r = kit(dir, ['init', '--upgrade']);
  assert.match(r.out, /git hooks are now written by the kit \(was lefthook\)/);
  const next = manifest(dir);
  assert.deepStrictEqual(next.global.hooks, { tool: 'kit', mode: 'ours' });
  assert.strictEqual(next.approved, true);
  assert.strictEqual(next.kitVersion, VERSION);
  assert.ok(next.protected.includes('.kit/tools.json') && next.protected.includes('.husky/**'));
  const gi = fs.readFileSync(path.join(dir, '.kit', '.gitignore'), 'utf8').split('\n');
  assert.ok(gi.includes('mine/') && gi.includes('KIT.md.old'));
  assert.strictEqual(gi.filter((l) => l === 'logs/').length, 1);
  // A hook manager the user kept is not touched.
  next.global.hooks = { tool: 'husky', mode: 'theirs' };
  fs.writeFileSync(path.join(dir, '.kit', 'tools.json'), JSON.stringify(next));
  kit(dir, ['init', '--upgrade']);
  assert.deepStrictEqual(manifest(dir).global.hooks, { tool: 'husky', mode: 'theirs' });
});

test('resolve secrets off: nothing is installed, verify skips the scan, status and doctor say so', () => {
  const dir = repo('empty');
  kit(dir, ['init']);
  assert.match(kit(dir, ['resolve', 'secrets', 'maybe']).out, /KIT-E113/);
  assert.strictEqual(kit(dir, ['resolve', 'secrets', 'off']).code, 0);
  assert.strictEqual(manifest(dir).global.secrets.enabled, false);
  assert.strictEqual(manifest(dir).approved, false);
  kit(dir, ['approve']);
  assert.match(kit(dir, ['status']).out, /secrets: gitleaks\(off\)/);
  const install = kit(dir, ['tools', 'install', '--dry-run']);
  assert.doesNotMatch(install.out, /gitleaks|W301/);
  const v = JSON.parse(kit(dir, ['verify', '--stage', 'ci', '--json']).stdout);
  assert.strictEqual(v.results.find((x) => x.step === 'secrets').status, 'off');
  const doc = kit(dir, ['doctor']).out;
  assert.match(doc, /gitleaks turned off by the user/);
  assert.doesNotMatch(doc, /W301/);
  kit(dir, ['resolve', 'secrets', 'on']);
  assert.strictEqual(manifest(dir).global.secrets.enabled, true);
});

test('doctor points out files left from kit 0.1, including role files agents install may not replace', () => {
  const dir = repo('empty');
  kit(dir, ['init']);
  fs.writeFileSync(path.join(dir, 'lefthook.yml'), '# Created by kit. Both hooks call the same entry point.\n');
  fs.writeFileSync(path.join(dir, '.kit', 'NOTICE'), 'third-party notices');
  fs.writeFileSync(path.join(dir, '.kit', 'agents', 'product.md'), 'You are the kit **product** agent.\n');
  const doc = kit(dir, ['doctor']).out;
  assert.match(doc, /KIT-W131 lefthook\.yml/);
  assert.match(doc, /KIT-W131 \.kit\/NOTICE/);
  assert.match(doc, /KIT-W140 \.kit\/agents\/product\.md/);
  assert.doesNotMatch(doc, /KIT-W140 \.kit\/agents\/builder\.md/);
  assert.match(kit(dir, ['agents', 'install']).out, /role file from kit 0\.1/);
});

// ---------- guard and git hooks ----------

test('guard: the kit\'s own files, Claude settings, agent files and git hooks are always protected', () => {
  const dir = repo();
  customManifest(dir, {});
  const input = (f) => JSON.stringify({ tool_input: { file_path: path.join(dir, f) } });
  for (const f of ['.claude/settings.json', '.claude/settings.local.json', '.claude/agents/builder.md', '.kit/KIT.md', '.kit/skills/tdd/SKILL.md', '.kit/agents/qa.md', '.git/hooks/pre-commit', '.kit/cli/bin/kit.js']) {
    assert.strictEqual(kit(dir, ['guard'], input(f)).code, 2, `${f} must be blocked`);
  }
  for (const f of ['.kit/skills.json', '.kit/state.md', 'work/02-prd/x/spec.md']) assert.strictEqual(kit(dir, ['guard'], input(f)).code, 0, `${f} must be allowed`);
});

test('git hooks: setup preserves existing hooks and custom hooksPath', () => {
  const dir = repo('empty');
  customManifest(dir, {});
  const hook = path.join(dir, '.git', 'hooks', 'pre-commit');
  fs.writeFileSync(hook, '#!/bin/sh\necho custom\n');
  const result = kit(dir, ['setup']);
  assert.strictEqual(result.code, 0);
  assert.strictEqual(fs.readFileSync(hook, 'utf8'), '#!/bin/sh\necho custom\n');
  assert.match(result.out, /Add verification manually/);
  git(dir, 'config', 'core.hooksPath', 'custom-hooks');
  const custom = path.join(dir, 'custom-hooks');
  fs.mkdirSync(custom);
  fs.writeFileSync(path.join(custom, 'pre-push'), 'custom hook\n');
  const next = kit(dir, ['setup']);
  assert.strictEqual(next.code, 0);
  assert.strictEqual(git(dir, 'config', '--get', 'core.hooksPath').stdout.trim(), 'custom-hooks');
  assert.strictEqual(fs.readFileSync(path.join(custom, 'pre-push'), 'utf8'), 'custom hook\n');
  assert.match(next.out, /Add verification to your hooks manually/);
});

test('git hooks: setup writes them, a commit runs verify, fixed files are restaged, failures block', () => {
  const dir = repo('empty');
  kit(dir, ['init']);
  const appendBang = `${node} -e "require('fs').appendFileSync(process.argv[1], '!')" {files}`;
  customManifest(dir, {
    format: { tool: 'fixer', check: `${node} -e "0"`, fix: appendBang },
    lint: { tool: 'linter', check: `${node} -e "process.exit(require('fs').readFileSync(process.argv[1], 'utf8').includes('BAD') ? 1 : 0)" {files}` },
  }, { stages: { edit: ['lint'], commit: ['format:fix', 'lint'], push: ['lint'], ci: ['lint'] } });
  assert.strictEqual(kit(dir, ['setup']).code, 0);
  const hook = fs.readFileSync(path.join(dir, '.git', 'hooks', 'pre-commit'), 'utf8');
  assert.match(hook, /# Created by kit\./);
  assert.ok(fs.existsSync(path.join(dir, '.git', 'hooks', 'pre-push')));
  assert.ok(!fs.existsSync(path.join(dir, 'lefthook.yml')));
  assert.match(kit(dir, ['doctor']).out, /OK\s+kit git hooks installed/);

  fs.writeFileSync(path.join(dir, 'a.txt'), 'hello');
  git(dir, 'add', 'a.txt');
  const ok = git(dir, 'commit', '-q', '-m', 'one');
  assert.strictEqual(ok.status, 0, ok.stderr);
  assert.strictEqual(git(dir, 'show', 'HEAD:a.txt').stdout, 'hello!', 'the fixed file was restaged into the commit');

  fs.writeFileSync(path.join(dir, 'b.txt'), 'BAD');
  git(dir, 'add', 'b.txt');
  const blocked = git(dir, 'commit', '-q', '-m', 'two');
  assert.notStrictEqual(blocked.status, 0, 'a failing check blocks the commit');
  assert.match(blocked.stdout + blocked.stderr, /KIT-E200/);
});

test('every preset has the required fields and only known step names', () => {
  const dir = path.join(__dirname, '..', 'presets', 'languages');
  const known = new Set(['format', 'lint', 'typecheck', 'test', 'audit']);
  for (const f of fs.readdirSync(dir)) {
    const p = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const k of ['id', 'name', 'markers', 'extensions', 'steps']) assert.ok(p[k], `${f} is missing ${k}`);
    for (const [name, s] of Object.entries(p.steps)) {
      assert.ok(known.has(name), `${f}: unknown step ${name}`);
      assert.ok(s.check && s.tool, `${f}: ${name} needs tool and check`);
      if (s.config) assert.ok(fs.existsSync(path.join(__dirname, '..', 'templates', s.config.template)), `${f}: missing template ${s.config.template}`);
    }
    for (const t of Object.keys(p.existing || {})) assert.ok(Array.isArray(p.existing[t].steps), `${f}: existing.${t}.steps`);
  }
});

test('docs/errors.md lists every error code in the CLI', () => {
  const src = fs.readFileSync(KIT, 'utf8');
  const docs = fs.readFileSync(path.join(__dirname, '..', 'docs', 'errors.md'), 'utf8');
  const codes = [...src.slice(src.indexOf('const CODES'), src.indexOf('};', src.indexOf('const CODES'))).matchAll(/([EW]\d{3}):/g)].map((m) => m[1]);
  assert.ok(codes.length > 10);
  for (const c of codes) assert.ok(docs.includes(`KIT-${c}`), `docs/errors.md is missing KIT-${c}`);
});

function snapshot(dir) {
  const entries = {};
  for (const file of fs.readdirSync(dir)) {
    const p = path.join(dir, file);
    const stat = fs.lstatSync(p);
    entries[file] = stat.isDirectory() ? snapshot(p) : [stat.mode, stat.mtimeMs, fs.readFileSync(p)];
  }
  return entries;
}

test('init and uninstall previews are read-only, repeated init is stable, vendored removal is reversible', () => {
  const dir = repo('ts-app');
  const before = snapshot(dir);
  const preview = kit(dir, ['init', '--dry-run']);
  assert.strictEqual(preview.code, 0, preview.out);
  assert.match(preview.out, /create .kit\/tools.json/);
  assert.deepStrictEqual(snapshot(dir), before);
  assert.strictEqual(kit(dir, ['init']).code, 0);
  const installed = snapshot(dir);
  assert.strictEqual(kit(dir, ['init']).code, 0);
  assert.strictEqual(kit(dir, ['init', '--upgrade', '--dry-run']).code, 0);
  assert.deepStrictEqual(snapshot(dir), installed);
  const cli = path.join(dir, '.kit/cli/bin/kit.js');
  const removal = kitAt(cli, dir, ['uninstall', '--dry-run']);
  assert.strictEqual(removal.code, 0, removal.out);
  assert.match(removal.out, /remove .kit\/tools.json/);
  assert.deepStrictEqual(snapshot(dir), installed);
  const result = kitAt(cli, dir, ['uninstall']);
  assert.strictEqual(result.code, 0, result.out);
  assert.deepStrictEqual(snapshot(dir), before);
  assert.strictEqual(kit(dir, ['uninstall']).code, 0);
});

test('upgrade and uninstall preserve modified files, shared settings and unknown files', () => {
  const dir = repo('empty');
  const file = name => path.join(dir, name);
  const block = '<!-- agent-kit:start -->\nThis project uses the kit. Read .kit/KIT.md and .kit/state.md before any work.\n<!-- agent-kit:end -->\n';
  fs.writeFileSync(file('AGENTS.md'), 'original\n' + block + 'more\n');
  fs.writeFileSync(file('CLAUDE.md'), block.replace('kit.', 'custom kit.'));
  fs.mkdirSync(file('.claude'));
  fs.writeFileSync(file('.claude/settings.json'), '{"custom":true}');
  assert.strictEqual(kit(dir, ['init']).code, 0);
  const role = file('.claude/agents/qa.md');
  fs.appendFileSync(role, 'user addition');
  fs.writeFileSync(file('.kit/cli/local.txt'), 'mine');
  fs.appendFileSync(file('.kit/cli/bin/kit.js'), '\n// custom');
  customManifest(dir, {});
  assert.strictEqual(kit(dir, ['setup']).code, 0);
  fs.appendFileSync(file('.git/hooks/pre-push'), '# user hook');
  assert.strictEqual(kit(dir, ['init', '--upgrade']).code, 0);
  const before = snapshot(dir);
  assert.strictEqual(kit(dir, ['uninstall', '--dry-run']).code, 0);
  assert.deepStrictEqual(snapshot(dir), before);
  const r = kit(dir, ['uninstall']);
  assert.strictEqual(r.code, 0, r.out);
  assert.match(fs.readFileSync(role, 'utf8'), /user addition$/);
  assert.strictEqual(fs.readFileSync(file('.kit/cli/local.txt'), 'utf8'), 'mine');
  assert.match(fs.readFileSync(file('.kit/cli/bin/kit.js'), 'utf8'), /custom$/);
  assert.strictEqual(fs.readFileSync(file('AGENTS.md'), 'utf8'), 'original\nmore\n');
  assert.strictEqual(fs.readFileSync(file('CLAUDE.md'), 'utf8'), block.replace('kit.', 'custom kit.'));
  assert.strictEqual(fs.readFileSync(file('.claude/settings.json'), 'utf8'), '{"custom":true}');
  assert.ok(!fs.existsSync(file('.git/hooks/pre-commit')));
  assert.match(fs.readFileSync(file('.git/hooks/pre-push'), 'utf8'), /user hook$/);
});

test('uninstall leaves legacy projects and linked directories alone', () => {
  const dir = repo('empty');
  fs.mkdirSync(path.join(dir, '.kit'));
  fs.writeFileSync(path.join(dir, '.kit/local'), 'legacy');
  const old = snapshot(dir);
  assert.strictEqual(kit(dir, ['uninstall']).code, 0);
  assert.deepStrictEqual(snapshot(dir), old);
  const other = tmp();
  fs.symlinkSync(other, path.join(dir, '.kit/cli'), 'junction');
  kit(dir, ['init']);
  assert.deepStrictEqual(fs.readdirSync(other), []);
  kit(dir, ['uninstall']);
  assert.strictEqual(fs.readFileSync(path.join(dir, '.kit/local'), 'utf8'), 'legacy');
});

test('misspelled preview flags stop before writing or removing anything', () => {
  const dir = repo('empty');
  assert.notStrictEqual(kit(dir, ['init', '--dryrun']).code, 0);
  assert.ok(!fs.existsSync(path.join(dir, '.kit')));
  kit(dir, ['init']);
  const before = snapshot(dir);
  assert.notStrictEqual(kit(dir, ['uninstall', '--dry']).code, 0);
  assert.deepStrictEqual(snapshot(dir), before);
});

test('only the setup skill is public and it stays outside the role registry', () => {
  const root = path.join(__dirname, '..');
  const dir = path.join(root, 'skills');
  const registry = JSON.parse(fs.readFileSync(path.join(root, 'presets', 'skills.json'), 'utf8'));
  const internal = registry.skills.map(s => s.name);
  assert.ok(!internal.includes('agent-kit'));
  assert.deepStrictEqual(fs.readdirSync(dir).sort(), [...internal, 'agent-kit'].sort());
  for (const name of ['agent-kit', ...internal]) {
    const text = fs.readFileSync(path.join(dir, name, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
    const header = text.split('\n---\n')[0];
    if (name === 'agent-kit') {
      assert.match(header, /^---\nname: agent-kit\ndescription: .+/);
      assert.doesNotMatch(header, /internal:/);
    } else {
      assert.match(header, /^metadata:\n  internal: true$/m, name);
    }
  }
});
