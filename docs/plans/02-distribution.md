# 0.4 · Reproducible npm and GitHub releases

**Prerequisite** — [Safe installation](01-safe-installation.md) passes before publishing. Package preparation can start earlier.

## 1. Prepare the artifact

- [ ] Verify ownership and availability of the proposed npm scope and package name. Keep the `kit` binary. Review [package metadata](../../package.json), Node support, visibility and license.
- [ ] Audit `kit.install`, CLI help, doctor messages, generated files, [contributor instructions](../../CONTRIBUTING.md) and README examples for GitHub-specific commands. Test both installation paths.
- [ ] Run `npm pack --dry-run --json`, then create and inspect the real tarball. Assert required assets are present and exclude credentials, local configs, recovery data and development fixtures. Check that published documentation links work.
- [ ] Install the tarball outside the checkout. Exercise version, preview, init, conflict resolution, approval, verification, doctor and removal. Test upgrades from the previous release.

## 2. Automate releases

- [ ] Extend [existing CI](../../.github/workflows/test.yml) with packed-package tests. Retain source tests and fixture coverage. Record the Node and OS combinations tested.
- [ ] Define semantic versioning and compatibility rules for CLI flags, exit codes, project manifests and skill registries. Require matching package version, source tag and changelog.
- [ ] Verify current npm trusted publishing and provenance requirements using the [roadmap references](../agent-kit-release-roadmap.md). Configure protected release permissions, reviewed action pins and short-lived publishing credentials.
- [ ] On a release tag, run tests and security checks, inspect and test one tarball, then publish those exact bytes. Verify registry integrity and provenance. Smoke-test the exact published version before announcing the GitHub release.

## 3. Prove version consistency

The package includes skills. The CLI copied into a project fetches missing skills from a matching Git tag by default. Test both paths independently.

- [ ] Verify the tag resolves to the release commit before publication. From a clean project use the vendored CLI to load one role and compare skill contents against the packed artifact.
- [ ] Confirm a missing tag produces a useful error without silently using another version. Verify a failing check blocks verification and a corrected change passes.
- [ ] Rehearse a failed publication and a failed post-publish smoke test. Stop announcements, document the last working pin and deprecate a bad published version when appropriate. Release fixes under a new version.

**Exit** — Record the tag, commit, artifact integrity, provenance result, clean install logs and recovery instructions in release evidence. Update CHANGELOG.md and publish verified install and upgrade commands.
