# 0.5.0 · Skills.sh integration

**Goal** — Offer one setup skill. Keep role assignment, lazy loading and project changes in the existing Agent Kit CLI.

- [x] Check discovery against the public v0.4.0 repository. Skills CLI 1.11.0 listed all 13 internal skills.
- [x] Add [agent-kit](../../skills/agent-kit/SKILL.md) and mark the existing skills internal. Keep their paths and registry entries intact.
- [x] Pin setup to the published CLI 0.4.0. Inspect existing installations, preview changes and require approval before applying them.
- [x] Test local discovery, repeated installation, project preview, initialization, same-version upgrade and independent removal in a temporary Codex project.
- [x] Test the CLI upgrade against v0.2.1. The preview left files untouched. Applying the upgrade kept the edited playbook and reported skipped CLI files. The installed version remained 0.2.1.
- [ ] Verify with a live agent that declining setup leaves the project untouched and that a skipped upgrade is reported as incomplete.
- [ ] After pushing, run the public checks below in a disposable project. Verify the Skills.sh listing and review status separately before linking to them.

## Discovery checks

```bash
npx skills@1.11.0 add aahadaazar/agent-kit --list
npx skills@1.11.0 add aahadaazar/agent-kit --skill agent-kit --agent codex
npx skills@1.11.0 remove agent-kit --agent codex
```

For local testing replace `aahadaazar/agent-kit` with the absolute checkout path. Default discovery and `--full-depth` both returned one skill locally. Opting into internal skills returned 14. The [Skills CLI metadata flag](https://github.com/vercel-labs/skills/blob/main/docs/creating-skills.md) controls discovery only. All source files are public.

**Done when** the public install exposes only the bootstrap by default, project changes require approval, and removal of either component leaves the other intact. Then run the [adoption pilot](03-adoption.md).
