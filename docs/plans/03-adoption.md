# 0.5.1 · Product readiness and launch

After [Skills.sh integration](03-skills-sh.md), check that someone can follow the README in a new or existing project, understand what the agent will do and remove the kit safely. Prepare [outreach](03-linkedin-launch.md) after this review.

## Product readiness

- [x] Select V04, “New chat. Same speech?” at 1.25× (33.6 seconds). Keep the technical walkthrough separate.
- [x] Align the README with “Your project. Your standards.” Show the first request after Phase 0, the choices users approve and the difference between agent instructions and checks enforced by commands.
- [ ] Add the npm downloads badge once the public endpoint returns a count. The version badge is live in the README draft.
- [x] Fix the Biome template collision in the local CLI. Test a fresh install and an upgrade, including a project with its own Biome config.
- [ ] Rehearse the published quick start in disposable new and existing repos. Verify the preview, installation, conflict handling, Phase 0, failing and passing checks, and removal. Confirm existing hooks and configuration survive. Record the version, agent, stack and manual steps.
- [ ] Review the [Skills.sh warnings](03-skills-sh.md), verify the current audit and document remaining limitations. Check the [private reporting path](../../SECURITY.md).
- [ ] Confirm licensing with the maintainer before making license claims. Check package metadata, release notes and README for consistency.
- [ ] Run the CLI and package tests. Confirm the npm package and GitHub release match the version used in the walkthrough. Record unresolved issues and recovery steps.

### Biome reproduction

On 2026-12-17, Biome 2.6.11 reported a nested root when running `biome format .` with both a project `biome.json` and the bundled `.kit/cli/templates/biome.json`. In a disposable copy, changing only the bundled filename to `biome.json.template` cleared the collision. The deprecation warning for the recommended rule setting remained.

The local fix renames the bundled file, migrates saved formatter choices and excludes `.kit` in newly generated configs. The packed CLI passed format, lint and test checks with Biome 2.6.11 on a fresh install and upgrades from npm 0.4.0 with no prior config, an existing JSON config and an existing JSONC config. The existing configs already excluded `.kit` and stayed byte-for-byte unchanged. See [upgrade guidance](../../README.md#upgrade-and-removal) for projects that still scan kit files. The fix is pending publication.

## After readiness

Prepare LinkedIn, WhatsApp and direct messages for informal reviews. Use reported setup problems to prioritize fixes. Pause promotion if anyone reports project damage. Consider wider distribution separately.

## Deferred standards review

Revisit GSD, BMAD and Superpowers later using the same existing-project task and a manual setup as a baseline. Compare context use, setup, coordination, verification, recovery, intervention and removal. This work does not gate the launch.
