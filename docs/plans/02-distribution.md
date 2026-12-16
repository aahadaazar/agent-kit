# 0.4 · npm and GitHub releases

Developers should be able to run `npx @aahadaazar/agent-kit init` or install globally with `npm install -g @aahadaazar/agent-kit` and run `kit init`. Keep the existing GitHub install option.

## One-time setup

- [x] Confirm the signed-in npm user owns the personal scope and enable public access in [package.json](../../package.json).
- [x] Run `npm pack` and inspect the tarball. Include the CLI, presets, templates, agents, skills and playbook. Exclude local files and credentials.
- [x] Install the tarball in a clean directory. Check `kit --version`, `kit init --dry-run`, `kit init` and `kit uninstall`.
- [x] Create one GitHub Actions workflow for version tags. Check that the tag matches `package.json`, run tests and security checks, validate the package, publish the tested tarball to npm, then create the GitHub release.
- [ ] Connect npm Trusted Publishing to `release.yml` using the [maintainer instructions](../../CONTRIBUTING.md#releases).
- [x] Update the [README](../../README.md) and [changelog](../../CHANGELOG.md) with verified installation and upgrade instructions.

## Each release

Complete the [safe installation release checks](01-safe-installation.md) before publishing. Commit the changelog, then choose the appropriate semantic version bump. For a patch release from a clean `main` branch, run

```bash
npm version patch
git push origin main --follow-tags
```

The tag starts the release workflow. Keep `package.json` as the version source because the project-local CLI fetches skills from the matching Git tag.

**Done when** a clean project can initialize from the published npm version and load a skill from the corresponding GitHub release tag.
