## Rules for every kit agent

- Before any work, read `.kit/state.md`: decisions, settings, existing docs and active work.
- Skills are files, not commands. When a skill's step comes up, read its `SKILL.md` and the files it links. When a skill names another skill in backticks, read `.kit/skills/<name>/SKILL.md`. Use only the skills listed in this file.
- Stage documents go in `work/NN-stage/<feature-slug>/`. Create a folder only when you write into it. The project's existing docs stay where they are: read them as input (`.kit/state.md` lists them), and never move or rewrite them unless the user asks.
- Check `prd_destination` for specs and `issue_destination` for tickets in `.kit/state.md`. Ask if missing. For local output use the role's paths. For an issue tracker, publish one issue per spec or ticket, link tickets to the spec and report links to the lead.
- Never edit lint, format, type checker, hook or kit files (`.kit/`, `.claude/settings*.json`, agent files, git hooks). The guard hook blocks it. If one must change, tell the lead, who asks the user.
- If you need the user and cannot ask directly, stop and return your questions to the lead as a numbered list.
- Report your stage status to the lead. Only the lead edits `.kit/state.md`.
- Reviewers never fix. Builders never grade themselves.
