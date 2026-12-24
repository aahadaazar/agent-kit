# Agent Kit

Give your coding agent **13 skills and six specialized roles** for work from the first product question through QA. Ask for a specific skill, combine roles, or let your agent choose based on the task.

[![tests](https://github.com/aahadaazar/agent-kit/actions/workflows/test.yml/badge.svg)](https://github.com/aahadaazar/agent-kit/actions/workflows/test.yml)
[![npm version](https://img.shields.io/npm/v/%40aahadaazar%2Fagent-kit)](https://www.npmjs.com/package/@aahadaazar/agent-kit)

## Quick start

| What you want | Where to start | Requirements |
|---|---|---|
| Use skills across repositories and choose which files to save | [Run the local MCP server](#local-mcp-server) once for all your projects | Node.js 20+, Git and a Streamable HTTP MCP client |
| Keep a project playbook, approval gates, hooks and verification commands in a repository | [Install the CLI](#cli-quick-start) in that project | Node.js 18+ and Git |

[Roles and skills](#roles-and-skills) · [Interactive guide](https://aahadaazar.github.io/agent-kit/) · [Case study](#built-with-agent-kit)

## Local MCP server

### 1. Start the server

Clone Agent Kit once, outside the projects you want to work on. If you already have a checkout, run the two npm commands from its root. The server ships in the source repository only.

```bash
git clone https://github.com/aahadaazar/agent-kit.git
cd agent-kit
npm ci --prefix mcp --ignore-scripts
npm start --prefix mcp
```

Leave this terminal running. The server listens on `http://127.0.0.1:4317/mcp`. You can check [server health](http://127.0.0.1:4317/health) in a browser. To restart after a reboot or a change to the skill files, run `npm start --prefix mcp` again from the Agent Kit checkout.

### 2. Connect Claude Code once

In another terminal, register the server at [user scope](https://code.claude.com/docs/en/mcp#user-scope) and check the connection.

```bash
claude mcp add --transport http --scope user agent-kit http://127.0.0.1:4317/mcp
claude mcp get agent-kit
```

Once Claude Code reports **Connected**, open it in any repository. You can skip `kit init`. No project needs a `.kit/` directory, skill copies or hook changes.

### 3. Try it in two repositories

**In a backend repository**, name a role and choose the scope.

> Use Agent Kit’s Builder role to fix duplicate signups. Start with a failing test. Show me which files you’d change and ask about any other requirements before you begin.

**In a frontend repository**, let the agent choose the skills.

> Use Agent Kit to review checkout for keyboard accessibility and slow React renders. Show me your approach first and keep the findings in chat.

### What happens when you ask for Builder?

1. **Discover.** Your agent can call `discover_skills` to read short descriptions. Builder includes `tdd` and `react-performance`. The agent can omit React guidance in a backend project.
2. **Preview.** `preview_guidance` resolves the selection. For `tdd`, it adds `module-design` and `domain-language` as references. Your agent presents the proposed work and file paths, asks about additional requirements and waits for your answer.
3. **Load.** After you agree, `load_guidance` returns the selected instructions and references together, each once. Your agent uses them in the current conversation and performs the work with its own tools.

**Chat is the default.** You can approve all, some or none of the proposed files. The server rejects paths missing from the preview and has no file-writing tools. Your agent is responsible for obtaining your approval and enforcing it when using its own tools.

See the [MCP guide](https://github.com/aahadaazar/agent-kit/tree/main/mcp) for other clients, changing the port, disconnecting and examples of tool calls.

## Roles and skills

Each skill has one default owner in the [registry](presets/skills.json). With MCP, you can combine roles and individual skills in one request. Roles give your current agent instructions. Loading a role does not launch a separate agent.

| Role | Default skills | Responsibility |
|---|---|---|
| `product` | `interview`, `domain-language`, `scope-review`, `write-spec` | Clarify the problem, agree on scope and write testable requirements |
| `architect` | `architecture-audit`, `module-design`, `write-tickets` | Assess structure, design interfaces and plan implementation |
| `designer` | `visual-direction`, `design-review` | Design and review proposed UI |
| `ui-auditor` | `ui-audit` | Rank issues in shipped UI without editing code |
| `builder` | `tdd`, `react-performance` (React only) | Implement agreed behaviour test-first |
| `qa` | `browser-testing` (UI only) | Verify acceptance criteria and report failures |

> Use Agent Kit’s product and architect roles to scope team invitations. Include design-review for the proposed screens. Ask before saving a spec or tickets.

<p align="center">
  <img src="docs/assets/agents.gif" alt="Agent graph: selecting each agent highlights the skills it owns" width="900">
</p>

## CLI quick start

The CLI installs the [project playbook](KIT.md) and role files in each repository. The lead agent runs setup and assigns work to specialists. It copies their skills into `.kit/skills/` on demand. The CLI has no runtime dependencies and works with Claude Code, Codex, Cursor, Gemini CLI and OpenCode.

Use Node.js 18 or newer and Git. Preview and install from your project root. Use version 0.4.0 or later for previews. Older versions can write files even when passed `init --dry-run`.

```bash
npx @aahadaazar/agent-kit init --dry-run
npx @aahadaazar/agent-kit init
```

For a global install, run `npm install -g @aahadaazar/agent-kit`, then `kit init`. The GitHub alternative is `npx github:aahadaazar/agent-kit init`.

The preview lists proposed changes and conflicts without writing files. The kit installs into the folder you run it from, never a parent. Inside a bigger repository it asks first; pass `--root <path>` to choose. It refuses your home folder.

Then give your agent this prompt.

> Read .kit/KIT.md and run Phase 0.

Phase 0 reviews conflicts and can install tools and configure hooks. Existing Git hooks and `core.hooksPath` are preserved; follow the printed instructions to add verification manually when needed.

After setup, try a request like this in a storefront project.

> Let shoppers sign up for a back-in-stock alert. Reuse our mailer, leave checkout alone and show me the plan before you edit anything. Check that clicking twice only creates one signup.

The playbook tells your agent to ask for approval and have a separate QA role review the change. You can rerun the project's configured checks yourself with `node .kit/cli/bin/kit.js verify --stage ci`. To check duplicate signups automatically, include a test for that behavior in the project's test suite.

### Optional setup through Skills.sh

To add the [Agent Kit setup skill](https://www.skills.sh/aahadaazar/agent-kit/agent-kit) to Codex, run this in the target project.

```bash
npx skills@1.11.0 add aahadaazar/agent-kit --skill agent-kit --agent codex
```

Ask Codex to “Use agent-kit to preview setup in this project.” The skill uses the published 0.4.0 CLI and asks before applying changes. Installing the skill alone leaves `.kit/` untouched.

Remove the setup skill with `npx skills@1.11.0 remove agent-kit --agent codex`. Project removal is separate. See the [Skills.sh plan](https://github.com/aahadaazar/agent-kit/blob/main/docs/plans/03-skills-sh.md) for public discovery checks.

## What the CLI adds to your project

| Path | When |
|---|---|
| `.kit/` (CLI, playbook, tool manifest, skill registry, state) | `init` |
| one role file per agent, in `.claude/agents/` (Claude Code) or `.kit/agents/` | `init` |
| `.kit/skills/<name>/` | the first time an agent that uses the skill starts work |
| `pre-commit` and `pre-push` in `.git/hooks/`, two hooks in `.claude/settings.json` | Phase 0, with your approval |
| marked block in `AGENTS.md` / `CLAUDE.md` | Phase 0 |
| `work/` for specs, designs and plans | when a feature reaches that stage |

The CLI records paths and content hashes for files it creates in `.kit/install.json`. Keep this record for upgrades and removal. Older installations without a record require manual review. Initialization skips conflicting files. Later setup can install project dependencies or global tools; review its proposed changes before proceeding.

## Upgrade and removal

**Biome 2 projects.** If Biome reports a nested configuration, check for `.kit/cli/templates/biome.json`. Version 0.4.0 bundled its template under that name. Existing project configs are preserved. If your checks scan kit files, add `"!!.kit"` at the end of the root config's `files.includes` list. If there is no list, use `"includes": ["**", "!!.kit"]` under `files`.

Preview an upgrade with `npx @aahadaazar/agent-kit@latest init --upgrade --dry-run`. Remove `--dry-run` to update unchanged kit files while keeping local edits and preferences. An edited `.kit/KIT.md` stays in place.

Remove any kit hook commands you merged into shared settings or custom Git hooks before deleting the CLI. Preview removal with `node .kit/cli/bin/kit.js uninstall --dry-run`, then run `node .kit/cli/bin/kit.js uninstall`. You can also use `npx @aahadaazar/agent-kit uninstall --dry-run` and `npx @aahadaazar/agent-kit uninstall`. Removal deletes unchanged tracked additions and the exact marked instruction block; shared files and settings, separately installed tools, logs, state, and modified or untracked files remain for manual review.

## CLI data and reporting

Detection reads project files and configuration to identify languages, tools, and hooks. The kit stores its manifest, state and logs in `.kit/`; skill installation may fetch files from the kit repository. Tool installation may contact package registries. Setup and verification run project commands with the current environment, including any exported credentials. Review the manifest and project scripts before running them. Your coding agent handles prompts and files under its own data policy. `kit report` writes a report locally and prints a prefilled issue link without sending it. Paths and the username are redacted, but review the report for sensitive information before sharing it. See [SECURITY.md](SECURITY.md) for security reporting.

## See it catch a bug

The agent writes a typo. The edit hook fails it on the spot. The agent tries to loosen the linter config instead of fixing the code, and gets blocked. It fixes the code, and the commit goes through.

<p align="center">
  <img src="docs/assets/terminal.svg" alt="Terminal: ruff reports an undefined name after an edit, an edit to ruff.toml is blocked with KIT-E210, then the commit passes" width="860">
</p>

## How a change moves

The installed playbook takes a feature through these stages. Explore the agents, setup decisions and language presets in the [interactive guide](https://aahadaazar.github.io/agent-kit/).

<p align="center">
  <img src="docs/assets/line.gif" alt="An existing project runs baseline, audit and triage, then joins the main line through intake, PRD, design, plan, build, QA and release. Signal lamps light at the edit, commit, push and ci checks." width="900">
</p>

```mermaid
flowchart LR
  subgraph existing["Existing projects start here"]
    B[Baseline<br/>kit verify --stage ci] --> A[Audit<br/>architect + ui-auditor] --> T{Triage<br/>you decide}
  end
  T --> I
  I[Intake<br/>interview] --> P[Spec<br/>scope-review + write-spec] --> D[Design<br/>engineering + UI] --> PL[Plan<br/>write-tickets] --> BU[Build<br/>tdd]
  BU -- "edit / commit / push checks" --> BU
  BU --> Q[QA<br/>kit verify --stage ci + browser tests] --> R[Release]
  Q -- "fails, max 2 CI rounds" --> BU
```

Every arrow into the next box is a gate. A gate passes when you approve it, or when `kit verify` exits 0.

## Existing repos keep their say

When the repo already uses ESLint, Prettier, Husky, mypy and so on, the kit does not overwrite them. Each clash becomes a question, and nothing installs until every one has an answer.

<p align="center">
  <img src="docs/assets/desk.gif" alt="Conflict desk: choosing keep or switch for the formatter, linter and git hooks, then approving shows the install plan" width="900">
</p>

## When the CLI runs checks

| Stage | Runs | Triggered by |
|---|---|---|
| `edit` | format (fix), lint (fix), lint, on the edited file | agent hook after every edit |
| `commit` | format (fix), lint (fix), lint, secrets, on staged files | git pre-commit (written by the kit) |
| `push` | typecheck, test, for changed languages | git pre-push, builder gate |
| `ci` | everything | GitHub Actions, QA gate |

A `guard` hook stops agents from editing lint, format, type checker, hook or kit config files. Only you can approve those changes.

## Supported languages

| Preset | Format | Lint | Typecheck | Test | Audit |
|---|---|---|---|---|---|
| TypeScript / JavaScript | Biome | Biome | tsc | Vitest (or your test script) | npm/pnpm/yarn audit |
| Python | Ruff | Ruff | Pyright | pytest | pip-audit |
| Go | gofmt | golangci-lint | go vet | go test | govulncheck |
| Rust | rustfmt | clippy | cargo check | cargo test | cargo-audit |
| Java/Kotlin (Maven, Gradle), experimental | Spotless (add the plugin) | | compile | test | |
| Ruby, experimental | RuboCop (layout) | RuboCop | | RSpec / rake test | bundler-audit |
| PHP, experimental | php-cs-fixer | | PHPStan | PHPUnit | composer audit |
| C# / .NET, experimental | dotnet format | | dotnet build -warnaserror | dotnet test | dotnet list package --vulnerable |
| All languages | | | | | gitleaks (secrets, optional) |

Experimental presets have not been run against a real repo yet. Expect to adjust a command on first use, and please report what you change. Anything not covered can be added by hand to `.kit/tools.json`.

## Built with Agent Kit

[Who made this order late?](https://case-files.aahadaazar.workers.dev/order-late/) is a computer vision prototype I built with Agent Kit in two days of hands-on work on a small AI token budget. It tracks when a bag is ready, when the rider arrives and when the bag leaves the counter.

I set one rule before building out the simulation. The pipeline had to get one pickup right before I created six more scenarios. It reached the right verdict in all seven simulations and passed eight of nine checks. When the camera's view was blocked, it still recorded one arrival too late. Testing on real pickup footage is the next step.

## Repo layout

```
bin/kit.js            the CLI (one file, no dependencies)
mcp/                  local HTTP server for roles and skills (source checkout only)
presets/languages/    one JSON per language
presets/global.json   stages, secrets scanner, git hooks
presets/skills.json   skill registry: owner, conditions, dependencies
skills/               Markdown skills shared by the server and CLI
agents/               shared role guidance and CLI workflow instructions
templates/            config files the CLI writes when they are missing
docs/index.html       the interactive guide
docs/errors.md        every error code and what to do
test/                 node:test suite and sample repos
KIT.md                the playbook copied to .kit/KIT.md
```

## Development

```bash
npm test                 # offline CLI test suite
npm test --prefix mcp    # after installing the MCP dependencies
node bin/kit.js help
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for adding a language, releases, and how bug reports work. Something broke in your project? Run `node .kit/cli/bin/kit.js report`: it writes a redacted report and a prefilled issue link, and sends nothing on its own.
