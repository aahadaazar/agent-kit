# KIT.md

The kit runs software projects with agents, for new projects (greenfield) and existing ones (brownfield). It gives each skill to exactly one agent so skills never collide, runs work through gated stages, and checks code with commands instead of model judgment. It works with any harness that reads markdown instructions: Claude Code, Codex, Cursor, Gemini CLI, OpenCode.

This file is for the **lead**: the main agent, which runs Phase 0 and routes work. The other agents read only their role file and `.kit/state.md`.

**If `.kit/state.md` does not exist, run Phase 0 before anything else.**

---

## What the kit adds to a project

| Path | What it is | When it appears |
|---|---|---|
| `.kit/` | the CLI, this file, the tool manifest, the skill registry, state | `kit init` |
| `.claude/agents/<role>.md`, or `.kit/agents/<role>.md` for other harnesses | one role file per agent that applies | `kit init` |
| `.kit/skills/<name>/` | a skill | the first time an agent that uses it starts work |
| two hooks in `.claude/settings.json` | `guard` before edits, `verify` after edits | Phase 0, with the user's approval |
| `pre-commit` and `pre-push` in `.git/hooks/` | `kit verify` | `kit tools install`, or `kit setup` in a fresh clone |
| marked block in `AGENTS.md` / `CLAUDE.md` | points agents here | Phase 0 |
| `work/` | stage documents | when a feature reaches a stage |
| `GLOSSARY.md`, `docs/adr/` | domain terms, decisions | when the first term or decision is recorded |

Nothing else. The kit never moves, renames or rewrites the project's existing files, and never touches user-level files (anything in the home folder, such as `~/.claude/`).

---

## Golden rules

1. **Phase 0 runs first.** No feature work before setup is complete and recorded in `.kit/state.md`.
2. **Conflicts are asked, never assumed.** Any conflict between the kit and the project goes to the user as a question. Collect them all and ask them together, before any work starts. Only the project counts: user-level and global settings are never conflicts and are never overridden.
3. **One skill, one owner.** Skills live in `.kit/skills/`, outside every harness's skill folder, so they never auto-trigger. Each agent reads only the skills its role file lists. When a skill uses another skill, its owner reads that one as reference, inside its own step.
4. **Reviewers never fix, builders never grade themselves.** Auditors produce findings. The builder changes code. QA verifies.
5. **Gates are hard stops.** A stage is done when its gate passes. A failed gate goes back to the stage that caused it, not to the start.
6. **If a command can check it, a command checks it.** Formatting, lint, types, tests and secrets are checked by `kit verify`, never by an agent's opinion.
7. **Never weaken the checks.** Agents do not edit lint, format, type checker, hook or kit files. The `guard` hook blocks it. Only the user can approve such a change.
8. **State lives in files.** A fresh session must be able to continue from `.kit/state.md` and `work/` alone.
9. **Answered questions stay answered.** Decisions in `.kit/state.md`, `.kit/tools.json` and `.kit/skills.json` are not asked again unless the user wants to revisit them.
10. **Existing files stay put.** The project's docs, specs and notes stay where they are. Agents read them as input.

---

## The kit CLI

`kit <command>` means `node .kit/cli/bin/kit.js <command>`, run from the project root. Only `init` runs through the package: `npx github:aahadaazar/agent-kit init`.

| Command | Who | What it does |
|---|---|---|
| `kit init [--root <path>]` | user or lead | Installs `.kit/` into the project root, drafts `.kit/tools.json`, writes the role files. Installs no skills |
| `kit detect` | lead | Languages, UI, existing tools, harnesses, git hook manager |
| `kit plan [--force]` | lead | Redrafts `.kit/tools.json` (`--force` drops recorded decisions) |
| `kit resolve <id> keep-theirs\|use-ours` | lead | Records the user's answer to a tool conflict |
| `kit resolve secrets off\|on` | lead | Turns the optional secrets scan off or on, as the user chose |
| `kit approve` | lead, after the user agrees | Marks the manifest approved |
| `kit tools install` | lead | Installs tools, writes missing configs, git hooks, CI workflow and the agent hook file |
| `kit skills add <agent>` | lead | Before handing work to an agent: installs its skills and the skills they use |
| `kit skills list` | anyone | Each agent's skills, and which are installed |
| `kit agents install` | lead | Rewrites role files after `ui`, `models` or `enabled` changes in `.kit/skills.json` |
| `kit setup` | anyone | Installs project dependencies and the git hooks (fresh clones) |
| `kit verify --stage <edit\|commit\|push\|ci>` | builder, qa, hooks, CI | Runs the checks for that stage |
| `kit status`, `kit doctor`, `kit report` | lead | Summary, environment check, redacted problem report |

`.kit/tools.json` maps every language onto one contract: **format, lint, typecheck, test, audit**, plus a global **secrets** scan.

| Stage | Runs | Triggered by |
|---|---|---|
| `edit` | format (fix), lint (fix), lint, on the edited file | agent edit hook |
| `commit` | format (fix), lint (fix), lint, secrets, on staged files | git pre-commit hook |
| `push` | typecheck, test, for changed languages | git pre-push hook, builder gate |
| `ci` | everything | CI workflow, QA gate |

---

## Phase 0: Bootstrap

Run once per project. Re-run only if `.kit/state.md` is missing or the user says "kit doctor".

### Step 1: Install and detect

1. If `.kit/cli/` does not exist, run `npx github:aahadaazar/agent-kit init` from the project root. Node.js 18+ and git are required.
   - If it stops with **KIT-E106** (the folder is inside a bigger git repository, or under another kit) or **KIT-E105** (home folder), ask the user which folder is the project root and rerun with `--root <path>`. Never pick the root yourself.
2. Run `kit detect`. If the harness is missing or wrong, ask the user, then run `kit agents install --harness <id>`. If the mode looks wrong, ask.

### Step 2: Ask the user, in one batch

**A. Tool conflicts.** `kit status` lists every tool the project already uses that differs from the kit's default (for example ESLint vs Biome, mypy vs Pyright, Husky vs the kit's git hooks).

**B. Conflicts inside the project.**

| Area | What to check |
|---|---|
| Existing skills | Skills in the harness's skill folders that do the same job as a kit skill |
| Instruction files | Rules in the project's `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursorrules` that contradict the kit |
| Subagents | Agent files with a kit role's name or job. `kit agents install` never overwrites a file it did not write |
| Design system | An existing design system, tokens or `DESIGN.md` |
| Existing docs | PRDs, specs, plans, ADRs, a glossary. They stay where they are. Ask only which ones are the source of truth |
| Build-file steps | Steps marked `manual` in `.kit/tools.json` (for example Spotless) |

Options for each: **keep theirs**, **use ours**, **both, ours owns the gate** (not for tools), or **other**.

**C. Settings.**

1. **UI:** ask only when `kit detect` says `ui: false` and the project is greenfield: will it have a UI? Record `yes` or `no` as `ui` in `.kit/skills.json` (`auto` follows detection). Without UI, the designer and ui-auditor are not used.
2. **Specs and tickets:** local markdown in `work/`, or an issue tracker (which one)?
3. **Models:** if the harness supports a model per agent, which agents run on which model? Record them as `models` in `.kit/skills.json`, for example `{ "builder": "opus", "qa": "sonnet" }`.
4. **Secrets scan:** gitleaks checks commits for secrets. It is optional. If it is missing, `kit tools install` installs it for the whole machine with brew or winget when one of them is available. Keep it, or turn it off?

Then run `kit resolve` for each tool conflict, `kit resolve secrets off` if the user turned the scan off, fill in `check`/`fix` for any kept tool without preset commands (show the user), record the other answers in `.kit/state.md`, and run `kit agents install` if `ui` or `models` changed.

### Step 3: Tools and hooks

1. Show the user `kit status`. When they agree, run `kit approve`.
2. Run `kit tools install`. It installs tools, writes missing config files, adds Git hooks where possible, writes the CI workflow if the repo uses GitHub, and writes `.kit/agent-hooks/claude-code.json`. Existing hooks and `core.hooksPath` are left alone; follow the printed instructions to integrate verification manually.
3. Claude Code: show that file to the user, and with their approval merge it into `.claude/settings.json`. Other harnesses: the builder follows the edit rule in its role file.
4. Run `kit doctor`. Every line must be OK or WARN.

### Step 4: Wire up and record

1. Append the following exact block once to `AGENTS.md` and, for Claude Code, `CLAUDE.md`. Create the files if needed. Preserve their other content.

   ```markdown
   <!-- agent-kit:start -->
   This project uses the kit. Read .kit/KIT.md and .kit/state.md before any work.
   <!-- agent-kit:end -->
   ```
2. Write `.kit/state.md` from the template below. List the project's existing docs under **Existing docs**.
3. Create no `work/` folders and install no skills now. Both happen when a feature needs them.

Phase 0 is complete when `.kit/state.md` says `bootstrap: complete`.

---

## Agents

The lead is the main agent: it follows this file, routes work, enforces gates and keeps `.kit/state.md` current. It never writes specs, designs, code or tests. The other agents are defined by their role files.

| Agent | Skills | Stages |
|---|---|---|
| product | interview, domain-language, scope-review, write-spec | 1 intake, 2 spec |
| architect | architecture-audit, module-design, write-tickets | audit, 3 engineering design, 4 plan |
| designer (UI only) | visual-direction, design-review | 3 UI design |
| ui-auditor (UI only) | ui-audit | audit, 6 UI review |
| builder | tdd, react-performance (React only) | 5 build |
| qa | browser-testing (UI only) | 6 QA |

`.kit/skills.json` is the registry behind this table: owner, conditions and dependencies for each skill. The user turns a skill off with `"enabled": false`, then `kit agents install`.

**Handing work to an agent:**

1. Run `kit skills add <agent>`. It installs that agent's skills and the skills they use, and does nothing if they are already there.
2. Claude Code: start the subagent by its role name. Other harnesses: read `.kit/agents/<role>.md` and follow it until the stage is done.
3. Give it the feature slug, the stage, and its input files.

---

## Workspace

Stage documents live in one folder, created when a feature first reaches a stage:

```
work/
  _shared/               conventions, stack decisions, research
  00-audit/              brownfield only: baseline.md, architecture.md, ui.md, TRIAGE.md
  01-intake/<feature>/   ask.md, scope-review.md
  02-prd/<feature>/      spec.md
  03-design/<feature>/   engineering.md, ui.md, design-review.md
  04-plan/<feature>/     one ticket per file: NN-<slug>.md
  05-build/<feature>/    build notes per ticket
  06-qa/<feature>/       results.md, ui-review.md
  07-release/<feature>/  release note
```

Create a folder only when writing into it. When specs or tickets go to an issue tracker, `02-prd/` or `04-plan/` stays empty. `GLOSSARY.md` and `docs/adr/` follow the skills' own conventions and appear only when the first term or decision is recorded.

---

## Flows

### Greenfield

Run the feature loop from intake.

### Brownfield

1. **Baseline:** the lead runs `kit verify --stage ci` once and saves the result to `work/00-audit/baseline.md`. Existing failures go to triage. They do not block the first feature.
2. **Audit:** architect (`architecture-audit` → `work/00-audit/architecture.md`) and, with UI, ui-auditor (`work/00-audit/ui.md`). In parallel where the harness allows.
3. **Triage:** the lead merges the findings and the baseline into `work/00-audit/TRIAGE.md`. Each finding gets one verdict (**KEEP**, **FIX**, **REWRITE**, **DON'T TOUCH**) with severity, effort (S/M/L) and the reason. Top 10 by impact; the rest go to a backlog section.
4. **Gate:** the user reviews TRIAGE.md and can change any verdict. Rejected ideas get an ADR so later audits don't raise them again.
5. Approved FIX and REWRITE items go to product as intake.

### Feature loop

| Stage | Agent | Skills / CLI | Gate |
|---|---|---|---|
| 1. Intake | product | interview, domain-language | the ask is clear, open questions answered |
| 2. Spec | product | scope-review, write-spec | the user approves the spec |
| 3. Design | architect (engineering), designer (UI) | module-design; visual-direction, design-review | the user accepts the design. Skip when there is nothing to decide |
| 4. Plan | architect | write-tickets | the user approves the plan |
| 5. Build | builder | tdd, `kit verify --stage edit` | `kit verify --stage push` exits 0 |
| 6. QA | qa, ui-auditor (UI) | `kit verify --stage ci`, browser-testing, ui-audit | ci green, acceptance criteria met, no P0/P1 UI findings |
| 7. Release | lead | none | the user approves, release note written |

Failures route back: a verify or QA failure goes to the builder (5). A P0/P1 UI finding goes to the designer (3) if it is a design problem, else to the builder. Scope confusion goes to product (1).

**CI cap:** a task gets at most 2 CI rounds. Fix everything locally first (`--stage push`, then `--stage ci`). If the second CI round fails, stop and hand the task back to the user with the failing output.

**Re-audit:** in brownfield projects, the architect and ui-auditor re-run the audit before each major release, or when the user says "kit audit". Existing ADRs are respected.

---

## Troubleshooting

- Every CLI failure prints a stable code such as `KIT-E201`. They are listed in `.kit/cli/docs/errors.md`.
- `kit doctor` checks the environment, the manifest and the git hooks.
- If a failure looks like a kit bug, run `kit report`. It writes a redacted report and prints a prefilled issue link. **Show the report to the user and ask before opening the link.**
- `kit skills add` from the vendored CLI fetches skills from the kit's repository at the kit's version tag. Without network, run it later, or through the package: `npx github:aahadaazar/agent-kit skills add <agent>`.
- **Upgrade:** `npx github:aahadaazar/agent-kit init --upgrade` updates unchanged owned files and preserves local edits, including edits to `.kit/KIT.md`, and recorded preferences. Review any files reported as conflicts. Run `kit doctor` after upgrading.
- **Removal:** Preview with `node .kit/cli/bin/kit.js uninstall --dry-run`, then run `node .kit/cli/bin/kit.js uninstall`. Uninstall removes unchanged tracked additions and the exact instruction block above; it leaves shared files and settings, separately installed tools, logs, state, and modified or untracked files for manual review.

---

## Commands (natural language, any harness)

- `kit init`: run Phase 0
- `kit doctor`: re-check the install, re-scan for conflicts, ask about new ones
- `kit audit`: run the brownfield audit
- `kit feature <description>`: start the feature loop at intake
- `kit status`: summarize `.kit/state.md`, the manifest and stage status
- `kit revisit <decision>`: re-open a recorded decision (for a tool: `kit resolve`, then `kit approve` and `kit tools install`)

---

## .kit/state.md template

```markdown
# Kit state

bootstrap: complete | in-progress
kit_version: <from kit --version>
mode: greenfield | brownfield
harnesses: [claude-code, codex, ...]
last_audit: <date or never>

## Existing docs
| path | what it holds | source of truth for |
|---|---|---|

## Conflict decisions (non-tool)
| area | theirs | ours | decision | date |
|---|---|---|---|---|

Tool conflicts are recorded in .kit/tools.json. UI, models and disabled skills are in .kit/skills.json.

## Settings
- prd_destination: local (work/02-prd/) | <issue tracker>
- issue_destination: local (work/04-plan/) | <issue tracker>
- design_system: kit-led | existing: <path>
- agent_hooks: installed | not supported | declined

## Active work
| feature | stage | agent | status | ci_rounds |
|---|---|---|---|---|
```
