# 0.3 · Safe installation and removal

**Goal** — Developers can preview, install, upgrade and remove Agent Kit without losing their work. Keep the CLI dependency-free.

## CLI scope

| Command | Expected behavior |
|---|---|
| `kit init --dry-run` | List proposed changes and conflicts. Write nothing, including logs. |
| `kit init` | Install mostly inside `.kit/`. Skip conflicting files and explain why. |
| `kit init --upgrade` | Update unchanged kit files. Preserve local edits, tool decisions and skill preferences. |
| `kit uninstall --dry-run` | Show what would be removed or kept without changing anything. |
| `kit uninstall` | Remove unchanged kit additions and report anything left for manual review. |
| `kit doctor` | Keep the existing diagnostics. |

## Implementation

- [x] Fix preview in [the CLI](../../bin/kit.js). Separate initialization from later setup so users know when hooks and tools may change.
- [x] Keep a small `.kit/install.json` listing files the kit created. Use hashes only where needed to detect edits. Leave files of uncertain ownership alone, including on older installations.
- [x] Mark additions to AGENTS.md and CLAUDE.md with start and end comments. Remove only unchanged blocks. Preserve unrelated settings and never delete `.kit/` wholesale.
- [x] During setup, leave existing Git hooks and `core.hooksPath` untouched. Show how to add verification manually when automatic integration is skipped.

## Release checks

- [x] Add [CLI tests](../../test/cli.test.js) for both previews, repeated installation, upgrade and removal. Test empty and existing projects with custom hooks and edited files. Run `npm test`.
- [x] Add SECURITY.md and CI checks for Git history secrets and JavaScript findings.
- [ ] Licensing and notices are deferred at the maintainer’s request. Complete the [Phase 1 security review](../agent-kit-release-roadmap.md) and resolve critical or high findings before distribution.
- [x] Update the [README](../../README.md) and [playbook](../../KIT.md) with verified commands, data handling and what uninstall leaves behind, including separately installed tools.

**Done when** both previews leave the project untouched, repeated setup creates no duplicates, and uninstall preserves user edits and existing hooks.

**Deferred** — Transactional upgrades, automatic rollback, interrupted-install recovery and expanded diagnostics.
