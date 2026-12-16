# Agent Kit release plans

These plans turn the [release roadmap](../agent-kit-release-roadmap.md) into proposed milestones starting from [v0.2.1](../../package.json). Version numbers are working targets. Each row describes a decision to make before increasing distribution.

| Milestone | Roadmap coverage | Decision |
|---|---|---|
| [0.3 · Safe installation](01-safe-installation.md) | Phase 1 | Can an existing project try the kit and recover its previous setup? |
| [0.4 · Reproducible releases](02-distribution.md) | Phase 2 | Can a clean machine install and use exactly what CI tested? |
| [0.5 · Discovery and adoption](03-adoption.md) | Phases 3 and 5 | Can developers get a useful result and do they come back? |
| [0.6 · Native integrations](04-integrations.md) | Phase 4 | Does either plugin remove a demonstrated obstacle? |
| [1.0 · Stable release](05-stable-release.md) | Release checklist and Phase 6 | Which combinations can we commit to supporting? |

## Order of work

Start with the preview regression in 0.3. In parallel, prepare the package inspection job and the demand study in 0.5. Use disposable repositories for demonstrations until the installation tests pass. Publish the npm candidate after 0.3 passes. Run the pilot before committing to plugin development.

The proposed sequence moves the pilot ahead of native plugins. If demand is weak, defer either plugin and record that decision in the release notes. A failed discovery test blocks that channel. It need not block a verified CLI release.

## Rules across milestones

- Keep project changes in the CLI. Every channel uses the same version, approval flow, skill registry and verification commands.
- Preserve existing installations, including the GitHub install path, unless a migration is documented and tested.
- Keep a single owner per skill and load only the skills needed by the active role. Preserve UI detection.
- Distinguish checks enforced by commands from instructions that depend on agent cooperation.
- For every milestone, run `npm test` and attach test results, known limitations and a recovery procedure to the release PR. Record a reason for any deferred scope.
