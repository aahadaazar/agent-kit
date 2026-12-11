# Changelog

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

Run `npx github:aahadaazar/agent-kit init --upgrade`, then `kit agents install`, `kit tools install` and `kit doctor`. They point out the old root playbook and a kit-made Lefthook config (KIT-W131). The kit removes nothing itself; delete these by hand when ready:

- `KIT.md` in the project root (the playbook is now `.kit/KIT.md`)
- `lefthook.yml` and the Lefthook git hooks, if the kit created them
- `skills-lock.json` and the kit's skills in `.claude/skills/` or `.agents/skills/`
- `NOTICE`
- the numbered stage folders in the project root (move their contents to `work/` if you want to keep them)

`.kit/skills.json` is migrated to version 2 automatically, keeping `ui` and `models`. The skills have new names, so a skill you disabled in 0.1 must be disabled again under its new name (only `tdd` kept its name).

## 0.1.0

First version.

- KIT.md playbook: skill roster, 8 agents with exclusive skills, Phase 0 bootstrap, conflict rules, greenfield/brownfield/feature flows, CI cap of 2 rounds.
- CLI: `init`, `detect`, `plan`, `resolve`, `approve`, `tools install`, `skills install`, `setup`, `verify`, `guard`, `status`, `doctor`, `report`.
- Presets: TypeScript/JavaScript, Python, Go, Rust, Java/Kotlin (Maven, Gradle), Ruby, PHP, .NET, plus gitleaks and lefthook.
- Brownfield detection of ESLint, Prettier, Biome, Oxlint, Jest, Vitest, Ruff, Black, flake8, pylint, mypy, Pyright, Pyrefly, golangci-lint, RuboCop, php-cs-fixer, Pint, PHPStan, Psalm, Husky, pre-commit, lefthook.
- Claude Code hook templates: `guard` before edits, `verify --stage edit` after edits.
