# 0.5.1 · Launch and adoption

Follows [Skills.sh integration](03-skills-sh.md). The pilot can also use the direct npm install.

**Question** — Will developers use the same verification workflow again after their first successful task?

## 1. Test demand before building plugins

- [ ] Compare Agent Kit with three actively maintained alternatives using the same existing-project scenario. Include a manual setup with repository instructions, hooks and CI as a baseline. Record dated sources, supported agents, setup steps, conflict handling, checks enforced and removal behavior.
- [ ] Ask prospective testers about the last agent change that caused rework, their current checks and how they discover new tools. Identify which problems a plugin could address.
- [ ] Prepare a reproducible walkthrough in a disposable existing project. Include a tool conflict, a failing check, a fix, successful verification and removal. Label each step that relies on agent instructions.

## 2. Run a small pilot

Invite ten independent developers after the installation and packaging checks pass. Include both new and existing projects. Use consent-based feedback and record counts without collecting repository contents.

| Proposed measure | How to count | Initial target |
|---|---|---|
| Activation | Developers who initialize and reach an approved setup without maintainer intervention | 8 of 10 |
| First useful result | Developers who finish a real change with verification passing | 5 of 10 |
| Repeat use | Developers who report a second task at least seven days later | 3 of 10 |
| Project damage | Reports of lost configuration or broken existing hooks | 0 |

Record install channel, agent, OS, time to first verification, assistance needed and reasons for stopping. Count missing follow-ups separately. These thresholds guide a small pilot and do not estimate market demand.

## 3. Decide where to invest

- [ ] Pause expansion for project damage. Prioritize installation fixes for low activation. Investigate workflow friction when setup succeeds but repeat use is low.
- [ ] Build a native integration when multiple testers identify the same host-specific problem and a plugin can resolve it. Otherwise continue with the CLI.
- [ ] Prepare a 60–90 second demo, README quick start, architecture diagram, interactive guide updates, issue templates, accurate badges and repository topics. Include uninstall and private reporting instructions.
- [ ] After the pilot, prepare a tutorial and channel-specific launch posts for Show HN, relevant Reddit communities and LinkedIn. Schedule publication around the verified release. Track downloads, stars and issues separately from reported repeat use.

**Exit** — Attach the comparison, pilot counts, anonymized failure themes and a proceed, revise or defer decision for each channel.
