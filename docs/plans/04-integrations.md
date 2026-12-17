# 0.6 · Native integrations

**Entry decision** — Use documented setup issues and developer feedback to pick the first host. Record the problem, expected improvement and baseline steps for direct CLI installation. Evaluate Codex and Claude Code independently.

## Shared implementation

- [ ] Recheck official host documentation linked in the [roadmap](../agent-kit-release-roadmap.md). Record tested versions, supported install methods, permissions and marketplace restrictions.
- [ ] Generate host packages from one reviewed bootstrap source. Keep internal skills outside native discovery. Delegate project mutations to the pinned CLI and preserve explicit approval.
- [ ] Add a CI comparison of package version, bootstrap CLI pin, plugin manifests and release tag. Fail on mismatches.
- [ ] Separate plugin removal from project uninstall. Removing one host integration must leave shared project state usable by another host.

## Host-specific work

| Host | Deliverable | Principal check |
|---|---|---|
| Codex | Self-hosted marketplace and plugin manifests, bootstrap and setup guide | Existing AGENTS.md remains intact and role instructions resolve once. |
| Claude Code | Marketplace and plugin manifests, bootstrap and setup guide | Existing CLAUDE.md, settings, role files and hooks retain user content and avoid duplicates. |

## Test each candidate

- [ ] Start from a clean host profile. Test discovery, install, activation, declined setup, approved setup, update and removal in a fresh and an existing repository.
- [ ] Repeat with a CLI installation already present, then with both hosts using one repository. Compare files, selected roles and hook counts before and after.
- [ ] Confirm the same failing fixture blocks the same configured gate through the CLI and host. Correct it and verify success. Record any instruction-only behavior.
- [ ] Compare setup steps and observed friction against direct CLI installation. Document compatibility and limitations. Investigate directory submission only after the self-hosted path passes.

**Exit** — Publish evidence per supported host. Defer channels that add no measurable benefit or produce conflicting behavior. Keep standalone CLI releases independent of marketplace approval.
