# agent-kit

**Your project. Your standards.** Agent Kit keeps a playbook in your repo so you can start each chat with the change you want. Your coding agent follows the plan you approve, and project commands check the work.

Start a new project or bring an existing codebase. Works with Claude Code, Codex, Cursor, Gemini CLI and OpenCode.

[![tests](https://github.com/aahadaazar/agent-kit/actions/workflows/test.yml/badge.svg)](https://github.com/aahadaazar/agent-kit/actions/workflows/test.yml)
[![npm version](https://img.shields.io/npm/v/%40aahadaazar%2Fagent-kit)](https://www.npmjs.com/package/@aahadaazar/agent-kit)
![node](https://img.shields.io/badge/node-%E2%89%A518-2f5d8c)
![dependencies](https://img.shields.io/badge/dependencies-0-2e8b57)

### [Local MCP server](#local-mcp-server) · [Quick start](#quick-start) · [Interactive guide](https://aahadaazar.github.io/agent-kit/) · [Case study](#built-with-agent-kit)

Click through the workflow, the agents, the conflict questions and the language presets. (If the link is not live yet, use the [preview link](https://htmlpreview.github.io/?https://github.com/aahadaazar/agent-kit/blob/main/docs/index.html).)

<p align="center">
  <img src="docs/assets/line.gif" alt="An existing project runs baseline, audit and triage, then joins the main line through intake, PRD, design, plan, build, QA and release. Signal lamps light at the edit, commit, push and ci checks." width="900">
</p>

## What you get

- **[KIT.md](KIT.md)**: the playbook your agent reads, installed as `.kit/KIT.md`. Six specialized agents that each own their skills exclusively, a setup phase, and gated flows for new and existing projects.
- **Skills on demand**: a registry says which agent owns which skill. Nothing is installed up front: an agent's skills, and the skills they use, are copied into `.kit/skills/` the first time that agent starts work. UI skills only arrive in projects with a UI.
- **A CLI with no dependencies**: detects every language in the repo, installs the right tools, and runs every check through one command, `kit verify`. Agents, git hooks and CI all call it.
- **Presets for 9 language setups**: each maps its own tools onto the same five slots (format, lint, typecheck, test, audit), so agents never need to know which tool runs underneath.

## Built with Agent Kit

[Who made this order late?](https://case-files.aahadaazar.workers.dev/order-late/) is a computer vision prototype I built with Agent Kit in two days of hands-on work on a small AI token budget. It tracks when a bag is ready, when the rider arrives and when the bag leaves the counter.

I set one rule before building out the simulation. The pipeline had to get one pickup right before I created six more scenarios. It reached the right verdict in all seven simulations and passed eight of nine checks. When the camera's view was blocked, it still recorded one arrival too late. Testing on real pickup footage is the next step.

## Local MCP server

Use the 13 skills and six roles across projects without running `kit init`. From a checkout of this repository with Node.js 20 or newer, run these commands once to install the server dependencies and start it.

```bash
npm ci --prefix mcp --ignore-scripts
npm start --prefix mcp
```

Leave the server running. To connect [Claude Code](https://code.claude.com/docs/en/mcp) across projects, run this in another terminal.

```bash
claude mcp add --transport http --scope user agent-kit http://127.0.0.1:4317/mcp
claude mcp get agent-kit
```

> Use Agent Kit to review the checkout flow for accessibility and React performance. Show me your plan first. Keep the findings in chat.

The server returns guidance. Your agent proposes the scope, asks about additional requirements and lists any files it would create or edit. It can work entirely in chat. See the [MCP guide](https://github.com/aahadaazar/agent-kit/tree/main/mcp) for examples, the approval flow and other clients.

## Quick start

Use Node.js 18 or newer and Git. Preview and install from your project root. Use version 0.4.0 or later for previews. Older versions can write files even when passed `init --dry-run`.

```bash
npx @aahadaazar/agent-kit init --dry-run
npx @aahadaazar/agent-kit init
```

For a global install, run `npm install -g @aahadaazar/agent-kit`, then `kit init`. The GitHub alternative is `npx github:aahadaazar/agent-kit init`.

The preview lists proposed changes and conflicts without writing files. The kit installs into the folder you run it from, never a parent. Inside a bigger repository it asks first; pass `--root <path>` to choose. It refuses your home folder.

Then tell your agent:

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

## What it adds to your project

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

## Data and reporting

Detection reads project files and configuration to identify languages, tools, and hooks. The kit stores its manifest, state and logs in `.kit/`; skill installation may fetch files from the kit repository. Tool installation may contact package registries. Setup and verification run project commands with the current environment, including any exported credentials. Review the manifest and project scripts before running them. Your coding agent handles prompts and files under its own data policy. `kit report` writes a report locally and prints a prefilled issue link without sending it. Paths and the username are redacted, but review the report for sensitive information before sharing it. See [SECURITY.md](SECURITY.md) for security reporting.

## See it catch a bug

The agent writes a typo. The edit hook fails it on the spot. The agent tries to loosen the linter config instead of fixing the code, and gets blocked. It fixes the code, and the commit goes through.

<p align="center">
  <img src="docs/assets/terminal.svg" alt="Terminal: ruff reports an undefined name after an edit, an edit to ruff.toml is blocked with KIT-E210, then the commit passes" width="860">
</p>

## How a change moves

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

## One skill, one owner

Skills fire when their description matches a task, so two can grab the same job. The kit keeps its skills in `.kit/skills/`, outside every harness's skill folder, so none fire on their own. Each agent's role file lists the skills it reads.

<p align="center">
  <img src="docs/assets/agents.gif" alt="Agent graph: selecting each agent highlights the skills it owns" width="900">
</p>

| Agent | Owns | Never |
|---|---|---|
| lead | setup commands, `kit skills add` | writes specs, design, code or tests |
| product | interview, domain-language, scope-review, write-spec | designs UI or writes code |
| architect | architecture-audit, module-design, write-tickets | implements refactors itself |
| designer (UI only) | visual-direction, design-review | audits shipped UI |
| ui-auditor (UI only) | ui-audit | edits code |
| builder | tdd, react-performance (React only) | changes scope, skips tests, touches lint configs |
| qa | browser-testing (UI only) | fixes failing code |

## Existing repos keep their say

When the repo already uses ESLint, Prettier, Husky, mypy and so on, the kit does not overwrite them. Each clash becomes a question, and nothing installs until every one has an answer.

<p align="center">
  <img src="docs/assets/desk.gif" alt="Conflict desk: choosing keep or switch for the formatter, linter and git hooks, then approving shows the install plan" width="900">
</p>

## The checks are commands, not opinions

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

## Repo layout

```
bin/kit.js            the CLI (one file, no dependencies)
mcp/                  local HTTP server for roles and skills (source checkout only)
presets/languages/    one JSON per language
presets/global.json   stages, secrets scanner, git hooks
presets/skills.json   skill registry: owner, conditions, dependencies
skills/               the skills, copied into projects on demand
agents/               role file templates
templates/            config files the CLI writes when they are missing
docs/index.html       the interactive guide
docs/errors.md        every error code and what to do
test/                 node:test suite and sample repos
KIT.md                the playbook copied to .kit/KIT.md
```

## Development

```bash
npm test                 # offline test suite
npm test --prefix mcp    # after installing the MCP dependencies
node bin/kit.js help
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for adding a language, releases, and how bug reports work. Something broke in your project? Run `node .kit/cli/bin/kit.js report`: it writes a redacted report and a prefilled issue link, and sends nothing on its own.
