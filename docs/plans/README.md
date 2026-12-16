# Agent Kit release plans

These plans turn the [release roadmap](../agent-kit-release-roadmap.md) into proposed milestones for the [CLI](../../package.json). Version numbers are planning targets. The npm release at 0.4.0 includes the safe installation work. Each row describes a decision to make before increasing distribution.

| Milestone | Roadmap coverage | Decision |
|---|---|---|
| [0.3 · Safe installation](01-safe-installation.md) | Phase 1 | Can an existing project try the kit and recover its previous setup? |
| [0.4 · Reproducible releases](02-distribution.md) | Phase 2 | Can a clean machine install and use exactly what CI tested? |
| [0.5.0 · Skills.sh integration](03-skills-sh.md) | Phase 3 | Can developers discover one setup skill and control project changes? |
| [0.5.1 · Launch and adoption](03-adoption.md) | Phase 5 | Can developers get a useful result and do they come back? |
| [0.6 · Native integrations](04-integrations.md) | Phase 4 | Does either plugin remove a demonstrated obstacle? |
| [1.0 · Stable release](05-stable-release.md) | Release checklist and Phase 6 | Which combinations can we commit to supporting? |

## Order of work

The CLI is available on npm. Verify Skills.sh discovery next. Prepare the walkthrough and demand study in parallel, then run the pilot before committing to plugin development. Connect npm Trusted Publishing before the next automated release.

The proposed sequence moves the pilot ahead of native plugins. If demand is weak, defer either plugin and record that decision in the release notes. A failed discovery test blocks that channel. It need not block a verified CLI release.

## Rules across milestones

- Keep project changes in the CLI. Every channel uses the same version, approval flow, skill registry and verification commands.
- Preserve existing installations, including the GitHub install path, unless a migration is documented and tested.
- Keep a single owner per skill and load only the skills needed by the active role. Preserve UI detection.
- Distinguish checks enforced by commands from instructions that depend on agent cooperation.
- For every milestone, run `npm test` and attach test results, known limitations and a recovery procedure to the release PR. Record a reason for any deferred scope.
