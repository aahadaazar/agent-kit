// All examples run in the page. No CLI commands or project files are accessed.
const find = (selector) => document.querySelector(selector);
const chapters = [...document.querySelectorAll('.chapters a')];
const pages = chapters.map((link) => find(link.hash));
const turn = find('.turn');
function chapter() {
  pause();
  const at = Math.max(
    0,
    chapters.findIndex((link) => link.hash === location.hash),
  );
  chapters.forEach((link, i) => {
    if (i === at) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    pages[i].hidden = i !== at;
  });
  const next = chapters[at + 1];
  turn.hidden = false;
  turn.href = next ? next.hash : 'index.html#start';
  turn.textContent = next ? 'Continue to ' + next.textContent : 'Get started with Agent Kit';
  if (location.hash === chapters[at].hash) {
    pages[at].tabIndex = -1;
    pages[at].focus({ preventScroll: true });
    if (mobile.matches) pages[at].scrollIntoView({ block: 'start', behavior: 'instant' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

// Only static guide data goes into these templates.
function rows(entries) {
  return (
    '<dl>' + entries.map(([key, value]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`).join('') + '</dl>'
  );
}

function choices(selector, items, render) {
  const group = find(selector + ' .choices');
  const buttons = items.map((item) => {
    const button = document.createElement('button');
    button.textContent = item;
    return button;
  });
  function pick(index) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    render(index);
  }
  buttons.forEach((button, i) =>
    button.addEventListener('click', () => {
      if (selector === '#workflow') pause();
      pick(i);
    }),
  );
  group.replaceChildren(...buttons);
  pick(0);
  return pick;
}

const before = [
  [
    'Baseline',
    'Run the full suite before touching the store. Record any existing failures.',
    'Lead',
    'kit verify --stage ci',
    'Save the baseline for triage.',
  ],
  [
    'Audit',
    'Trace stock updates and inspect the current product page. Report the biggest issues without editing files.',
    'Architect and UI auditor',
    'architecture-audit, ui-audit',
    'Review the findings.',
  ],
  [
    'Triage',
    'Decide which issues to address before adding alerts. Keep a record of rejected changes.',
    'You and the lead',
    'TRIAGE.md',
    'Approve each decision.',
  ],
];
const feature = [
  [
    'Intake',
    'A shopper wants to know when a sold-out item returns. Should the alert track a specific size or the whole product?',
    'Product',
    'interview, domain-language',
    'Agree on what “back in stock” means.',
  ],
  [
    'Spec',
    'Write a testable rule. Two clicks for the same size and email should create one subscription.',
    'Product',
    'scope-review, write-spec',
    'Approve the spec.',
  ],
  [
    'Design',
    'Choose how the subscription talks to the mailer. Sketch the signup and confirmation states.',
    'Architect and Designer',
    'module-design, visual-direction, design-review',
    'Accept the design.',
  ],
  [
    'Plan',
    'Split the work into tickets for signup, inventory updates and email delivery.',
    'Architect',
    'write-tickets',
    'Approve the plan.',
  ],
  [
    'Build',
    'Write a failing test for duplicate signups, then implement the fix. Hooks check edits and commits.',
    'Builder',
    'tdd, kit verify --stage edit',
    'Pass kit verify --stage push.',
  ],
  [
    'QA',
    'Sign up twice in a browser. Restock the size and confirm a single email arrives. After two failed CI rounds, the agent brings the logs to you.',
    'QA and UI auditor',
    'browser-testing, ui-audit, kit verify --stage ci',
    'Pass CI and acceptance checks. Resolve critical UI issues.',
  ],
  [
    'Release',
    'Document the signup rule and how shoppers receive alerts.',
    'Lead',
    'Release notes',
    'Approve the release.',
  ],
];
const modes = [...document.querySelectorAll('#workflow .switch button')];
const play = find('#play');
const nextStep = find('#next');
let route, selectStep, index, timer;
function pause() {
  clearInterval(timer);
  timer = null;
  play.textContent = 'Play all';
}
function workflow(mode) {
  pause();
  modes.forEach((button, i) => button.setAttribute('aria-pressed', String(i === mode)));
  route = mode ? before.concat(feature) : feature;
  selectStep = choices(
    '#workflow',
    route.map((step) => step[0]),
    (i) => {
      index = i;
      const [name, example, role, tools, gate] = route[i];
      find('#current').innerHTML =
        `<h3>${name}</h3><p>${example}</p>` +
        rows([
          ['Who', role],
          ['Uses', tools],
          ['To continue', gate],
        ]);
      nextStep.textContent = i === route.length - 1 ? 'Start over' : 'Next step';
      if (i === route.length - 1) pause();
    },
  );
}
modes.forEach((button, i) => button.addEventListener('click', () => workflow(i)));
nextStep.addEventListener('click', () => {
  pause();
  selectStep((index + 1) % route.length);
});
play.addEventListener('click', () => {
  if (timer) return pause();
  selectStep(0);
  play.textContent = 'Stop playback';
  timer = setInterval(() => selectStep(index + 1), 5500);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
workflow(0);

const setup = [
  [
    'Initialize',
    'Check the preview for conflicts. Install in the intended folder. The CLI detects languages, drafts .kit/tools.json and adds role files.',
    'npx @aahadaazar/agent-kit init --dry-run\nnpx @aahadaazar/agent-kit init',
  ],
  [
    'Resolve conflicts',
    'Decide how to handle existing tools, docs and hooks. For example, keep ESLint if the project already uses it. Resolve all conflicts before approval.',
    'kit resolve typescript.lint keep-theirs\nkit approve',
  ],
  [
    'Install tools',
    'Review proposed dependencies, hooks and CI changes with your agent. Proceed after approval. Existing hooks may require manual integration.',
    'kit tools install --dry-run\nkit tools install',
  ],
  [
    'Record setup',
    'The lead records decisions in .kit/state.md and adds project instructions for future sessions. Check the installation.',
    'kit doctor',
  ],
  [
    'Load skills',
    'The lead adds the relevant skills before handing off a task. Here the first request goes to Product.',
    'kit skills add product\nkit skills list',
  ],
];
choices(
  '#phase0',
  setup.map((s) => s[0]),
  (i) => {
    const [title, text, commands] = setup[i];
    find('#phase0 .sheet').innerHTML = `<h3>${title}</h3><p>${text}</p><pre><code>${commands}</code></pre>`;
  },
);

const AGENTS = [
  {
    id: 'lead',
    skills: [],
    role: 'Runs setup, installs skills, assigns work and records approvals.',
    cli: 'init, plan, resolve, approve, tools install, skills add, doctor, report',
    no: 'Write specs, designs, code or tests.',
  },
  {
    id: 'product',
    skills: ['interview', 'domain-language', 'scope-review', 'write-spec'],
    role: 'Turns the initial request into a spec with testable requirements.',
    cli: 'none',
    no: 'Design UI, pick architecture, write code.',
  },
  {
    id: 'architect',
    skills: ['architecture-audit', 'module-design', 'write-tickets'],
    role: 'Reviews the architecture and breaks the design into tickets.',
    cli: 'none',
    no: 'Implement refactors itself.',
  },
  {
    id: 'designer',
    skills: ['visual-direction', 'design-review'],
    role: 'Owns visual and UX direction. Only in projects with a UI.',
    cli: 'none',
    no: 'Audit shipped UI or write production code.',
  },
  {
    id: 'ui-auditor',
    skills: ['ui-audit'],
    role: 'Independent UI reviewer. Reports file:line findings only. Only in projects with a UI.',
    cli: 'none',
    no: 'Edit code or propose a redesign.',
  },
  {
    id: 'builder',
    skills: ['tdd', 'react-performance'],
    role: 'Implements one ticket at a time, tests first. Gets react-performance only in React projects.',
    cli: 'verify --stage edit, verify --stage push',
    no: 'Change scope, skip tests, touch lint configs, mark its own work as passed.',
  },
  {
    id: 'qa',
    skills: ['browser-testing'],
    role: 'Verifies behavior end to end, in a real browser when the project has a UI.',
    cli: 'verify --stage ci',
    no: 'Fix failing code. It sends failures back to builder.',
  },
];
const titles = ['Lead', 'Product', 'Architect', 'Designer', 'UI auditor', 'Builder', 'QA'];
choices('#agents', titles, (i) => {
  const a = AGENTS[i];
  const skills = a.skills.map(
    (skill) => `<a href="https://github.com/aahadaazar/agent-kit/tree/main/skills/${skill}">${skill}</a>`,
  );
  find('#agents .sheet').innerHTML =
    `<h3>${titles[i]}</h3><p>${a.role}</p>` +
    rows([
      ['Skills', skills.join(', ') || 'Coordinates the other roles'],
      ['Commands', a.cli],
      ['Out of scope', a.no],
    ]);
});

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
const T = (cls, s) => `<span class="${cls}">${esc(s)}</span>`;
/* ---------------- conflicts ---------------- */
const CONFLICTS = [
  {
    id: 'typescript.format',
    area: 'Formatter',
    theirs: 'Prettier',
    ours: 'Biome',
    why: 'Prettier config found (.prettierrc). The kit default is Biome.',
  },
  {
    id: 'typescript.lint',
    area: 'Linter',
    theirs: 'ESLint',
    ours: 'Biome',
    why: 'ESLint config found (.eslintrc.json). The kit default is Biome.',
  },
  {
    id: 'global.hooks',
    area: 'Git hooks',
    theirs: 'Husky',
    ours: 'kit hooks',
    why: 'This project uses Husky. The kit can add pre-commit and pre-push checks.',
  },
];
const answers = {};
const listEl = document.getElementById('conflict-list');
CONFLICTS.forEach((c) => {
  const d = document.createElement('div');
  d.className = 'conflict';
  d.innerHTML = `<h3>${esc(c.area)}</h3><p>${esc(c.why)}</p><div class="choice" role="group" aria-label="${esc(c.area)}"><button type="button" data-v="keep-theirs" aria-pressed="false">Keep ${esc(c.theirs)}</button><button type="button" data-v="use-ours" aria-pressed="false">Switch to ${esc(c.ours)}</button></div>`;
  d.querySelectorAll('button').forEach((b) =>
    b.addEventListener('click', () => {
      answers[c.id] = b.dataset.v;
      d.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      renderDesk(false);
    }),
  );
  listEl.appendChild(d);
});
function renderDesk(approved) {
  const open = CONFLICTS.filter((c) => !answers[c.id]);
  const lines = [];
  for (const c of CONFLICTS)
    if (answers[c.id])
      lines.push(T('cmd', `$ kit resolve ${c.id} ${answers[c.id]}`), `${c.id}: ${answers[c.id]}`);
  if (!approved && Object.keys(answers).length) {
    if (open.length)
      lines.push(
        '',
        T('cmd', '$ kit approve'),
        T(
          'bad',
          `KIT-E111: There are unresolved conflicts in .kit/tools.json (${open.map((c) => c.id).join(', ')})`,
        ),
      );
    else lines.push('', T('dim', '# Ready for a preview.'));
  } else if (approved) {
    lines.push(
      T('cmd', '$ kit approve'),
      T('ok', 'Manifest approved. Next: `kit tools install`.'),
      '',
      T('cmd', '$ kit tools install --dry-run'),
      '',
      '[typescript] .',
      '  [dry-run] (.) npm install',
    );
    const fmt = answers['typescript.format'] === 'use-ours',
      lint = answers['typescript.lint'] === 'use-ours';
    if (fmt || lint) lines.push('  [dry-run] (.) npm install -D @biomejs/biome');
    if (fmt || lint) lines.push('  [dry-run] write biome.json');
    if (answers['global.hooks'] === 'use-ours')
      lines.push('  [dry-run] write git hook pre-commit', '  [dry-run] write git hook pre-push');
    else
      lines.push(
        '',
        'Keeping the existing git hooks manager. Add these to it:',
        '  pre-commit: node .kit/cli/bin/kit.js verify --stage commit --staged --restage',
        '  pre-push:   node .kit/cli/bin/kit.js verify --stage push',
      );
    lines.push(
      '',
      'Dry run complete. Nothing was changed.',
      '',
      T('dim', '# selected tools'),
      `format  ${fmt ? 'biome format' : 'prettier --check'}`,
      `lint    ${lint ? 'biome lint' : 'eslint'}`,
      'test    npm test (your existing script)',
    );
  }
  if (!Object.keys(answers).length)
    lines.push('Choose a formatter, linter and hook manager to see the commands.');
  document.getElementById('desk-term').innerHTML = lines.join('\n');
  document.getElementById('approve').disabled = open.length > 0 || approved;
}
document.getElementById('approve').addEventListener('click', () => renderDesk(true));
renderDesk(false);

// Verification stages
const CHECKS = ['format', 'lint', 'typecheck', 'test', 'audit', 'secrets'];
const STAGES = [
  {
    id: 'edit',
    when: 'After every file the agent edits',
    by: 'Agent hook (Claude Code) or the builder running it by hand',
    scope: 'Only the edited file',
    cells: { format: 'fix', lint: 'fix' },
    note: 'The agent sees the failure while it still has the file open. It should fix the code before moving on.',
  },
  {
    id: 'commit',
    when: 'git commit',
    by: 'Git pre-commit hook written by the kit',
    scope: 'Staged files',
    cells: { format: 'fix', lint: 'fix', secrets: 'run' },
    note: 'Fixed files are re-staged automatically, so what lands in the commit is already formatted.',
  },
  {
    id: 'push',
    when: 'git push, and the builder gate',
    by: 'Git pre-push hook written by the kit',
    scope: 'Languages with changed files',
    cells: { typecheck: 'run', test: 'run' },
    note: 'The builder must pass these checks before handing the work to QA.',
  },
  {
    id: 'ci',
    when: 'Pull request and main branch',
    by: 'GitHub Actions workflow',
    scope: 'Everything',
    cells: { format: 'run', lint: 'run', typecheck: 'run', test: 'run', audit: 'run', secrets: 'run' },
    note: 'The QA gate. An agent gets at most 2 CI rounds per task, then it hands the task back to you with the failing output.',
  },
];
choices(
  '#stages',
  STAGES.map((s) => s.id),
  (i) => {
    const stage = STAGES[i];
    const actions = { fix: 'Fix and check', run: 'Check' };
    const checks = CHECKS.map((key) => [key, actions[stage.cells[key]] || 'Skip']);
    find('#stages .sheet').innerHTML =
      `<h3>kit verify --stage ${stage.id}</h3><p>${stage.by}</p>` +
      rows([['When', stage.when], ['Scope', stage.scope], ...checks]) +
      `<p>${stage.note}</p>`;
  },
);

// Display subset of presets/languages. Keep this in sync with each preset.
const LANGS = [
  {
    id: 'typescript',
    name: 'TypeScript / JavaScript',
    experimental: false,
    markers: ['package.json'],
    steps: {
      format: { tool: 'biome', manual: false, optional: false },
      lint: { tool: 'biome', manual: false, optional: false },
      typecheck: { tool: 'tsc', manual: false, optional: false },
      test: { tool: 'vitest', manual: false, optional: false },
      audit: { tool: 'npm / pnpm / yarn audit', manual: false, optional: true },
    },
    keepsTheirs: ['eslint', 'oxlint', 'prettier', 'jest'],
  },
  {
    id: 'python',
    name: 'Python',
    experimental: false,
    markers: ['pyproject.toml', 'requirements.txt', 'setup.py', 'setup.cfg', 'Pipfile'],
    steps: {
      format: { tool: 'ruff', manual: false, optional: false },
      lint: { tool: 'ruff', manual: false, optional: false },
      typecheck: { tool: 'pyright', manual: false, optional: false },
      test: { tool: 'pytest', manual: false, optional: false },
      audit: { tool: 'pip-audit', manual: false, optional: true },
    },
    keepsTheirs: ['black', 'flake8', 'pylint', 'mypy', 'pyrefly', 'ty'],
  },
  {
    id: 'go',
    name: 'Go',
    experimental: false,
    markers: ['go.mod'],
    steps: {
      format: { tool: 'gofmt', manual: false, optional: false },
      lint: { tool: 'golangci-lint', manual: false, optional: false },
      typecheck: { tool: 'go vet', manual: false, optional: false },
      test: { tool: 'go test', manual: false, optional: false },
      audit: { tool: 'govulncheck', manual: false, optional: true },
    },
    keepsTheirs: [],
  },
  {
    id: 'rust',
    name: 'Rust',
    experimental: false,
    markers: ['Cargo.toml'],
    steps: {
      format: { tool: 'rustfmt', manual: false, optional: false },
      lint: { tool: 'clippy', manual: false, optional: false },
      typecheck: { tool: 'cargo check', manual: false, optional: false },
      test: { tool: 'cargo test', manual: false, optional: false },
      audit: { tool: 'cargo-audit', manual: false, optional: true },
    },
    keepsTheirs: [],
  },
  {
    id: 'java-maven',
    name: 'Java / Kotlin (Maven)',
    experimental: true,
    markers: ['pom.xml'],
    steps: {
      format: { tool: 'spotless', manual: true, optional: false },
      typecheck: { tool: 'maven compile', manual: false, optional: false },
      test: { tool: 'maven test', manual: false, optional: false },
    },
    keepsTheirs: [],
  },
  {
    id: 'java-gradle',
    name: 'Java / Kotlin (Gradle)',
    experimental: true,
    markers: ['settings.gradle', 'settings.gradle.kts', 'build.gradle', 'build.gradle.kts'],
    steps: {
      format: { tool: 'spotless', manual: true, optional: false },
      typecheck: { tool: 'gradle classes', manual: false, optional: false },
      test: { tool: 'gradle test', manual: false, optional: false },
    },
    keepsTheirs: [],
  },
  {
    id: 'ruby',
    name: 'Ruby',
    experimental: true,
    markers: ['Gemfile'],
    steps: {
      format: { tool: 'rubocop (layout)', manual: false, optional: false },
      lint: { tool: 'rubocop', manual: false, optional: false },
      test: { tool: 'rspec / rake test', manual: false, optional: false },
      audit: { tool: 'bundler-audit', manual: false, optional: true },
    },
    keepsTheirs: [],
  },
  {
    id: 'php',
    name: 'PHP',
    experimental: true,
    markers: ['composer.json'],
    steps: {
      format: { tool: 'php-cs-fixer', manual: false, optional: false },
      typecheck: { tool: 'phpstan', manual: false, optional: false },
      test: { tool: 'phpunit', manual: false, optional: false },
      audit: { tool: 'composer audit', manual: false, optional: true },
    },
    keepsTheirs: ['pint', 'psalm'],
  },
  {
    id: 'dotnet',
    name: 'C# / .NET',
    experimental: true,
    markers: ['*.sln', '*.slnx', '*.csproj', '*.fsproj'],
    steps: {
      format: { tool: 'dotnet format', manual: false, optional: false },
      typecheck: { tool: 'dotnet build', manual: false, optional: false },
      test: { tool: 'dotnet test', manual: false, optional: false },
      audit: { tool: 'dotnet list package --vulnerable', manual: false, optional: true },
    },
    keepsTheirs: [],
  },
];
choices(
  '#languages',
  LANGS.map((lang) => lang.name),
  (i) => {
    const lang = LANGS[i];
    const checks = ['format', 'lint', 'typecheck', 'test', 'audit'].map((key) => {
      const step = lang.steps[key];
      const note = step?.manual ? ' (add the plugin first)' : step?.optional ? ' (optional)' : '';
      return [key, step ? step.tool + note : 'No preset'];
    });
    const keep = lang.keepsTheirs.length
      ? `<p>You can keep existing tools including ${lang.keepsTheirs.join(', ')}.</p>`
      : '';
    find('#languages .sheet').innerHTML =
      `<h3>${lang.name}${lang.experimental ? ' (experimental)' : ''}</h3>` +
      rows([['Detected by', lang.markers.join(', ')], ...checks]) +
      keep;
  },
);

window.addEventListener('hashchange', chapter);
chapter();
