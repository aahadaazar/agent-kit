# 1.0 · Stable release and maintenance

**Goal** — Publish a support policy backed by reproducible tests and a recovery path for existing users.

## Compatibility evidence

- [ ] Create a matrix for Codex, Claude Code, Cursor, Gemini CLI and OpenCode. Separate CLI support from native plugin availability.
- [ ] Record host version, OS, Node version, language preset, project type, installation path, instruction discovery, skill loading, verification gates, upgrade and removal. Mark each result passed, failed or untested, with evidence.
- [ ] Test a new and existing project per advertised agent. Exercise every supported OS and language preset. Publish gaps explicitly and avoid extrapolating to untested combinations.
- [ ] Rehearse migration from v0.2.1 and the latest prerelease. Verify user decisions, managed files, loaded skills, hook behavior, rollback and clean removal.

## Release decision

| Required evidence | Source |
|---|---|
| License, attribution, private reporting, privacy disclosures, clean security checks and reversible setup | [Installation review](01-safe-installation.md) |
| Matching tag and package, integrity, provenance, clean installation and recovery rehearsal | [Distribution workflow](02-distribution.md) |
| Reproducible demo, setup and removal results, issue templates and working documentation | [Readiness review](03-adoption.md) |
| Verified support matrix and no duplicate activation for shipped integrations | [Integration tests](04-integrations.md) |

- [ ] Review the [original acceptance checklist](../agent-kit-release-roadmap.md). Record evidence for each item and identify deferred channels in the release notes.
- [ ] Block publication for unresolved critical or high findings, project damage, failed core checks or an artifact mismatch. Remove unverified channel claims before proceeding.
- [ ] Run the release workflow, verify the published version, then publish release notes, upgrade guidance, known limitations and prepared launch materials.

## After release

- [ ] Review installation issues and repeat-use feedback after the first week and first month. Prioritize regressions and data loss.
- [ ] Schedule dependency, external tooling and security reviews. Document patch ownership and the supported upgrade window.
- [ ] Use recurring requests to evaluate a reusable GitHub Action, Cursor distribution, additional presets or expanded platform tests. Compare ongoing maintenance effort with observed adoption before considering hosted services.

**Exit** — A maintainer can reproduce the release and a developer can install, verify, upgrade and remove every advertised configuration using published guidance.
