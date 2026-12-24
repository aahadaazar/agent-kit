# Changelog

## Unreleased

- Serve roles and skills from a local checkout over MCP. Agents can combine guidance, preview proposed deliverables and work in chat. The installed CLI retains its own project setup and file destinations.
- Prevent Biome from treating the bundled template as a second project configuration. New Biome configs exclude `.kit`. Setup preserves existing `biome.json` and `biome.jsonc` files.
- Upgrades remove the old template only if its recorded hash still matches. Review any retained `.kit/cli/templates/biome.json` before moving it out of Biome's search path.

## 0.4.0

- Install with `npx @aahadaazar/agent-kit init`. Keep the `kit` executable and GitHub install option.
- Preview changes with `kit init --dry-run` and `kit uninstall --dry-run`. Uninstall removes unchanged tracked files and preserves local edits.
- Keep existing Git hooks and custom hook directories. Setup prints instructions for manual integration.
- Test the packed CLI before publishing from a matching version tag.

### Upgrading

Run `npx @aahadaazar/agent-kit@latest init --upgrade --dry-run`. Review conflicts, then repeat without `--dry-run`. Installations from 0.2.1 and earlier have no ownership record. Review skipped files manually and check the project copy with `node .kit/cli/bin/kit.js --version`.

## 0.2.1

### Fixed

- The tests pass on Windows. The skill check now accepts CRLF line endings, which Windows checkouts use.
- `init --upgrade` migrates a 0.1 `.kit/tools.json`: the git hooks the kit owned move from Lefthook to the kit's own, and the protected files list is brought up to date. Languages, decisions and approval are kept. Before, only `kit plan --force` made this change, and it dropped every recorded decision.
- `init` adds missing lines to an existing `.kit/.gitignore`, such as `KIT.md.old`, which `--upgrade` writes. The project's own lines stay.
- `kit doctor` lists more of what 0.1 left behind: a kit-made `lefthook.yml`, `.kit/NOTICE`, and role files that `kit agents install` will not replace because the kit did not write them (KIT-W140).
- `KIT.md` and this changelog give the same upgrade steps.

### Added

- `kit resolve secrets off|on` records whether the user wants the optional secrets scan. When it is off, `kit tools install` does not install gitleaks, `kit verify` skips the scan, and `kit status` and `kit doctor` show it as off. Phase 0 now asks about it. Before, `kit tools install` installed gitleaks with brew or winget whenever one was available, even if the user had declined it.

### Upgrading from 0.2.0

Run `npx github:aahadaazar/agent-kit init --upgrade`. If the user declined gitleaks, run `kit resolve secrets off` and `kit approve` next. Then run `kit skills update`, `kit tools install` and `kit doctor`.

### Upgrading from 0.1

1. Run `npx github:aahadaazar/agent-kit init --upgrade`. It replaces the vendored CLI, writes `.kit/KIT.md`, migrates `.kit/skills.json` (keeping `ui`, `models` and disabled skills) and `.kit/tools.json` (keeping languages, decisions and approval), and writes the new role files.
2. If the user declined gitleaks, run `kit resolve secrets off`, then `kit approve`.
3. Run `kit tools install`. It writes the kit's own git hooks. The Lefthook hooks they replace are saved as `pre-commit.kit-backup` and `pre-push.kit-backup` in `.git/hooks/`.
4. Run `kit doctor`. It lists the 0.1 files it recognises.

The kit deletes nothing itself. Show the user this list, then delete what they agree to:

- `KIT.md` in the project root (the playbook is now `.kit/KIT.md`)
- `lefthook.yml`, and the `.kit-backup` hooks from step 3
- `.kit/NOTICE`
- `skills-lock.json` and the 0.1 skills in `.claude/skills/` or `.agents/skills/`
- the 0.1 role files in `.claude/agents/`, including `lead.md` (the lead is now the main agent and has no role file). Then run `kit agents install` to write the new ones.
- the numbered stage folders in the project root, with the `CONTEXT.md`, `_shared/` and `_tools/` scaffolding around them. Move the documents in them to `work/`, or back to where they were before 0.1 moved them, and fix the links between them.

The skills have new names, so a skill disabled in 0.1 must be disabled again under its new name (only `tdd` kept its name). Model choices that 0.1 recorded only in `.kit/state.md` go into `models` in `.kit/skills.json`, followed by `kit agents install`. Rewrite `.kit/state.md` from the template in `.kit/KIT.md`, keeping the recorded decisions.

## 0.2.0

Smaller installs, fewer changes to the host project, and installs that stay in the project.

### Changed

- `kit init` installs into the folder it runs in (or `--root <path>`) and never walks up to a parent. It refuses the home folder (KIT-E105). Inside a bigger git repository or under another kit it stops with KIT-E106 for agents and asks in a terminal. Other commands find the nearest `.kit/` above, ignoring one in the home folder.
- The playbook is `.kit/KIT.md`, not `KIT.md` in the project root. It is shorter and Phase 0 no longer creates folders or moves existing docs.
- New skills, all written for the kit: 13 short skills, under 700 lines in total, in place of about 11,500 lines of third-party skills. No license files or references to other sources go into projects.
- Skills are installed on demand: `kit skills add <agent>` copies an agent's skills, and the skills they use, into `.kit/skills/` the first time it starts work. `init` installs none. The vendored CLI fetches them from the kit's repository at the `v<version>` tag.
- Skills live outside every harness's skill folder, so they never auto-trigger. Agents read them by path from their role file.
- `presets/skills.json` is a registry (version 2): owner, `when` (`ui`, `react`) and `uses` for each skill, plus `ui` and `models` settings. No sources or commits.
- Role files are generated from `agents/*.md` by `kit init` and `kit agents install`: `.claude/agents/` for Claude Code, `.kit/agents/` otherwise. Files the kit did not write are never overwritten. designer and ui-auditor only exist in projects with a UI (detected, or set with `"ui"`).
- Roster: product has interview, domain-language, scope-review and write-spec; architect has architecture-audit, module-design and write-tickets; builder has tdd and react-performance (React only); designer has visual-direction and design-review; ui-auditor has ui-audit; qa has browser-testing. The designer, the ui-auditor and their skills only apply to projects with a UI. Every 0.1 skill is gone, including the lead's.
- The kit writes its own `pre-commit` and `pre-push` git hooks instead of using Lefthook. They call the vendored CLI, so they keep working when the npx cache is cleared. Fixed files are restaged (`verify --restage`). Existing hooks are backed up to `.kit-backup`.
- Stage documents go in one folder, `work/`, created per feature as each stage is reached. `GLOSSARY.md` and `docs/adr/` follow the skills' defaults and are created when first needed.
- Claude Code hooks use `$CLAUDE_PROJECT_DIR`, so they keep working when the agent changes directory.
- The guard also protects `.claude/settings.json`, `.claude/settings.local.json`, `.claude/agents/`, `.kit/skills/`, `.kit/agents/`, `.kit/KIT.md` and `.git/hooks/`.
- `kit verify` works when the project is a subfolder of a git repository: changed files are taken relative to the project root.

### Upgrading from 0.1

Upgrade to 0.2.1 or later and follow its steps above: 0.2.0 cannot migrate a 0.1 `.kit/tools.json` without losing its decisions.

## 0.1.0

First version.

- KIT.md playbook: skill roster, 8 agents with exclusive skills, Phase 0 bootstrap, conflict rules, greenfield/brownfield/feature flows, CI cap of 2 rounds.
- CLI: `init`, `detect`, `plan`, `resolve`, `approve`, `tools install`, `skills install`, `setup`, `verify`, `guard`, `status`, `doctor`, `report`.
- Presets: TypeScript/JavaScript, Python, Go, Rust, Java/Kotlin (Maven, Gradle), Ruby, PHP, .NET, plus gitleaks and lefthook.
- Brownfield detection of ESLint, Prettier, Biome, Oxlint, Jest, Vitest, Ruff, Black, flake8, pylint, mypy, Pyright, Pyrefly, golangci-lint, RuboCop, php-cs-fixer, Pint, PHPStan, Psalm, Husky, pre-commit, lefthook.
- Claude Code hook templates: `guard` before edits, `verify --stage edit` after edits.
