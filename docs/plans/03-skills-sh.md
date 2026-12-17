# 0.5.0 · Skills.sh integration

**Goal** — Offer one setup skill. Keep role assignment, lazy loading and project changes in the existing Agent Kit CLI.

- [x] Check discovery against the public v0.4.0 repository. Skills CLI 1.11.0 listed all 13 internal skills.
- [x] Add [agent-kit](../../skills/agent-kit/SKILL.md) and mark the existing skills internal. Keep their paths and registry entries intact.
- [x] Pin setup to the published CLI 0.4.0. Inspect existing installations, preview changes and require approval before applying them.
- [x] Test local discovery, repeated installation, project preview, initialization, same-version upgrade and independent removal in a temporary Codex project.
- [x] Test the CLI upgrade against v0.2.1. The preview left files untouched. Applying the upgrade kept the edited playbook and reported skipped CLI files. The installed version remained 0.2.1.
- [x] In independent agent tests, declining setup left the project unchanged. After approval in the legacy fixture, the agent reported the incomplete upgrade and preserved the edited playbook.
- [x] Verify public discovery, install and removal in a disposable project. The [Skills.sh listing](https://www.skills.sh/aahadaazar/agent-kit/agent-kit) is live.

On 2026-12-16 the initial listing showed a [Gen Agent Trust Hub pass](https://www.skills.sh/aahadaazar/agent-kit/agent-kit/security/agent-trust-hub) and [Snyk warnings](https://www.skills.sh/aahadaazar/agent-kit/agent-kit/security/snyk) for third-party output and project modifications. The bootstrap now explicitly treats output as untrusted and limits approval to the previewed project changes. Recheck the live audits before announcing a change in review status.

## Discovery checks

```bash
npx skills@1.11.0 add aahadaazar/agent-kit --list
npx skills@1.11.0 add aahadaazar/agent-kit --skill agent-kit --agent codex
npx skills@1.11.0 remove agent-kit --agent codex
```

For local testing replace `aahadaazar/agent-kit` with the absolute checkout path. Default discovery and `--full-depth` both returned one skill locally. Opting into internal skills returned 14. The [Skills CLI metadata flag](https://github.com/vercel-labs/skills/blob/main/docs/creating-skills.md) controls discovery only. All source files are public.

**Done when** the public install exposes only the bootstrap by default, project changes require approval, and removal of either component leaves the other intact. Then review [product readiness](03-adoption.md).
