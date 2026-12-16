# Agent Kit — Release & Distribution Roadmap

## Objective

Distribute Agent Kit as an open-source, provider-agnostic engineering harness that developers can discover, inspect, install, upgrade and remove safely. Preserve the existing agent ownership model, on-demand skill loading and deterministic verification gates.

**Source of truth:** https://github.com/aahadaazar/agent-kit

**Distribution strategy:** npm for installation; GitHub for source and releases; Skills.sh for discovery; Codex and Claude Code plugins for native integration. No hosted backend is required for this release.

> This is an implementation checklist, not a completed audit. Proposed commands and marketplace integrations must be validated against the actual CLI and current platform documentation. All checkboxes start unchecked intentionally.

## Phase 1 — Release preparation and security (P0)

### Licensing and documentation
- [ ] Confirm ownership and licensing of all bundled agents, skills, scripts and templates. Select a compatible open-source license (MIT is a candidate, not a requirement).
- [ ] Add or verify `LICENSE`, third-party notices, `SECURITY.md` (private vulnerability reporting process), and `CHANGELOG.md`.
- [ ] Document data handling: telemetry, network requests, external tools, filesystem writes, and credential access. Only claim zero telemetry or offline operation if verified.
- [ ] Document supported agents, languages, prerequisites, platform limitations and existing-project behavior in `README.md`.

### Security review
- [ ] Review all skill and instruction files using OpenAI `check-skills` or an equivalent read-only reviewer. Treat the target instructions as untrusted data, not commands to execute.
- [ ] Audit the CLI, templates, Git hooks, CI workflows and install/update logic for shell injection, path traversal, symlink escapes, unsafe overwrites, unauthorized network access and gate bypasses.
- [ ] Run Gitleaks (including Git history), Semgrep or CodeQL, and dependency scanning where applicable. Review downloaded tooling and transitive dependencies as well as npm dependencies.
- [ ] Investigate potential leakage through logs, prompts, telemetry and subprocesses. Clearly distinguish Agent Kit's behavior from the host agent's own data processing.
- [ ] Fix confirmed critical/high findings before release; document remaining risks and review coverage. Publish a sanitized security summary, not secrets or exploit details.
- [ ] Add automated security checks to CI and ensure failures block releases according to severity policy.

### Safe installation lifecycle
- [ ] Implement or verify `kit init --dry-run` (or equivalent): preview planned writes, overwrites, hook changes, external downloads and configuration conflicts without modifying the target project.
- [ ] Require explicit approval for destructive changes; support non-interactive CI use with explicit flags. Preserve existing user instructions and hooks.
- [ ] Track managed files and original state in a project-local installation manifest. Do not store secrets in backups or logs.
- [ ] Implement or verify safe uninstall, restoring original files where possible and preserving subsequent user edits. Report conflicts instead of silently deleting files.
- [ ] Support versioned upgrades and rollback; provide a diagnostic command such as `kit doctor` for troubleshooting.
- [ ] Test installation, repeated installation, update and uninstall in disposable repositories, including existing projects with customized hooks and agent configurations.

**Exit criteria:** License and security policy are published; no unresolved critical/high security findings; installation is transparent and reversible; release tests pass.

## Phase 2 — npm and GitHub distribution (P0)

### npm package
- [ ] Confirm package name availability and ownership; prefer `@aahadaazar/agent-kit` if available. Preserve the existing CLI entry point and avoid unnecessary breaking changes.
- [ ] Verify package metadata: version, description, license, repository, homepage, bugs URL, keywords, Node engine requirements, `bin` and public access settings.
- [ ] Review the package file allowlist. Run `npm pack --dry-run`, then inspect the actual tarball to ensure runtime assets are included and credentials, local configs, tests or development artifacts are excluded where appropriate.
- [ ] Test the packed artifact in a clean environment rather than relying only on tests against the source checkout.
- [ ] Configure npm Trusted Publishing using GitHub Actions and OIDC; verify current npm prerequisites and provenance support. Avoid long-lived publishing tokens where possible.
- [ ] Publish a release and smoke-test the exact published version using npm/npx on supported platforms.
- [ ] Retain the existing GitHub-based NPX installation as a documented alternative if it remains supported.

Target installation examples (subject to package publication and CLI validation):

```bash
npx @aahadaazar/agent-kit@<version> init
npm install -g @aahadaazar/agent-kit
kit init
kit verify
```

### GitHub release automation
- [ ] Adopt semantic versioning and document compatibility/breaking-change policy.
- [ ] Set up a tag-based release workflow: test → security scan → package inspection → publish → smoke test → GitHub release.
- [ ] Protect the release branch and workflow; use least-privilege permissions and pin third-party actions to reviewed commit SHAs.
- [ ] Publish release notes with changes, upgrade instructions, known limitations and links to the corresponding npm version and source tag.
- [ ] Verify provenance/attestations and package integrity for each release; document how users can verify them.

**Exit criteria:** A developer can install a pinned npm release in a clean project; npm artifact and GitHub tag correspond; release CI and smoke tests succeed.

## Phase 3 — Skills.sh discovery (P0)

- [ ] Create one public bootstrap skill, `agent-kit`, with a valid `SKILL.md` and clear description.
- [ ] Keep internal skills private to the harness's existing loading mechanism (not automatically registered as independent native skills). Check what the skills installer discovers and exposes; do not assume directory placement alone prevents discovery.
- [ ] Make the bootstrap skill inspect the project, detect existing installation, explain proposed actions, and request approval before installing or updating the harness.
- [ ] Use a pinned or explicitly approved npm version. Never silently download and execute arbitrary remote scripts.
- [ ] Ensure the bootstrap skill delegates to the canonical CLI and existing project configuration instead of duplicating workflow logic.
- [ ] Test discovery and installation in a fresh environment using the Skills.sh CLI; explicitly select the bootstrap skill.
- [ ] Review the bootstrap skill for security and investigate Skills.sh audit/listing eligibility. Do not claim third-party approval unless actually granted.
- [ ] Add installation instructions and link to the skills listing once available.

Proposed installation (verify discovery and CLI syntax before publishing):

```bash
npx skills add aahadaazar/agent-kit --skill agent-kit
```

Installing the bootstrap skill is not the same as initializing the harness in a project. The latter must remain an explicit, approved action.

**Exit criteria:** Users can discover and install the bootstrap skill without unintentionally activating internal skills; project initialization remains controlled and testable.

## Phase 4 — Native agent integrations (P1)

### Codex
- [ ] Review current OpenAI plugin and marketplace documentation; create compliant manifests for a self-hosted marketplace and Agent Kit plugin.
- [ ] Package the bootstrap skill and required integration assets; reuse the canonical CLI for project changes.
- [ ] Test discovery, installation, activation, project initialization, update and removal in a clean Codex environment.
- [ ] Document verified commands, version compatibility, permissions and limitations. Do not imply official OpenAI endorsement.
- [ ] Investigate community marketplace submission and official directory eligibility after the integration is stable.

### Claude Code
- [ ] Create Claude Code plugin and marketplace manifests following current official documentation.
- [ ] Reuse the same bootstrap instructions and core harness; avoid duplicate hooks, competing skills or conflicting agent ownership.
- [ ] Test marketplace installation, project initialization, upgrade and removal in a clean Claude Code environment.
- [ ] Publish verified installation instructions and investigate community/official listing opportunities.

### Cross-agent compatibility
- [ ] Maintain a compatibility matrix for Codex, Claude Code, Cursor, Gemini CLI and OpenCode: installation, instruction discovery, skill loading, workflow gates and known limitations.
- [ ] Test at least one representative new and existing project per supported agent; test across supported operating systems and language presets.
- [ ] Confirm all integrations resolve to the same core release version. Add a CI check for version drift between manifests and npm.
- [ ] Defer Cursor marketplace and other native integrations until the first two plugin channels prove useful. Keep CLI support independent of marketplace approval.

**Exit criteria:** Native plugins work in clean environments without duplicating core logic or weakening workflow gates. Only tested compatibility claims are published.

## Phase 5 — Public launch and adoption (P1)

- [ ] Improve README with a concise value proposition, architecture diagram, quick start, supported agents, example workflow, security disclosure, and uninstall instructions.
- [ ] Update the existing interactive guide and GitHub repository topics. Add accurate npm/version/license/CI badges where available.
- [ ] Create a short demo (60–90 seconds) showing a real workflow: agent proposes a change, verification detects a failure, agent corrects it, and the gate passes. Clearly distinguish deterministic checks from instruction-only constraints.
- [ ] Prepare one practical example repository or reproducible walkthrough for a common stack (e.g. Next.js + Python).
- [ ] Recruit a small group of early testers; ask them to report install friction, conflicts, gate behavior and perceived value.
- [ ] Publish a Show HN post, relevant Reddit posts (respect community rules), LinkedIn announcement and a developer tutorial. Lead with the problem solved rather than the number of skills.
- [ ] Set up GitHub issue templates for bug reports, feature requests and compatibility issues; route sensitive vulnerabilities through `SECURITY.md`.
- [ ] Track public indicators such as npm downloads, GitHub stars, issues, successful tester installations and repeat usage feedback. Avoid adding undisclosed telemetry.
- [ ] Prioritize fixes based on installation failures, security issues and recurring feedback before expanding features.

**Exit criteria:** Public documentation is reproducible, demo and launch posts are live, feedback channels are open, and known launch blockers are resolved.

## Phase 6 — Post-launch expansion (P2)

- [ ] Evaluate Cursor marketplace and other native distribution channels using actual demand.
- [ ] Provide reusable GitHub Actions integration for team-level verification if it adds value beyond existing CI templates.
- [ ] Expand compatibility tests and presets based on reported use cases rather than speculative support.
- [ ] Maintain regular dependency/security review and release notes; publish patches promptly for verified vulnerabilities.
- [ ] Evaluate adoption and maintenance effort before investing in hosted services or paid offerings.

## Release acceptance checklist

Before announcing a stable public release:

- [ ] License, attribution, security policy and privacy disclosures are accurate.
- [ ] Security review and automated scans completed; no unresolved critical/high findings.
- [ ] Published package inspected and tested from a clean environment.
- [ ] Versioned install, dry run, repeated install, upgrade and uninstall verified.
- [ ] Existing user configuration and Git hooks preserved or conflicts clearly reported.
- [ ] Native integrations do not introduce duplicate skill activation or bypass deterministic gates.
- [ ] All advertised commands and compatibility claims tested.
- [ ] Release source, package provenance, changelog and known limitations publicly accessible.
- [ ] Documentation, demo and feedback channels ready.

## Reference links

- Agent Kit: https://github.com/aahadaazar/agent-kit
- npm Trusted Publishing: https://docs.npmjs.com/trusted-publishers/
- Skills.sh: https://skills.sh/
- OpenAI skills: https://github.com/openai/skills
- Codex documentation: https://developers.openai.com/codex/
- Codex Security: https://github.com/openai/codex-security
- Claude Code plugins: https://code.claude.com/docs/en/plugins
- Claude Code marketplaces: https://code.claude.com/docs/en/plugin-marketplaces
- Gitleaks: https://github.com/gitleaks/gitleaks
- Semgrep: https://github.com/semgrep/semgrep
- OSV-Scanner: https://github.com/google/osv-scanner

Platform documentation, marketplace eligibility and commands should be rechecked at implementation time.
