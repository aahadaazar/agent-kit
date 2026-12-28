# Contributing

How to change presets, skills and agents, release the kit, and handle bug reports.

## Presets

A preset maps one language onto the kit contract: `format`, `lint`, `typecheck`, `test`, `audit`. Presets are data. Adding a language is a JSON file, not a code change.

### File shape

`presets/languages/<id>.json`:

```json
{
  "id": "python",
  "name": "Python",
  "markers": ["pyproject.toml", "requirements.txt"],
  "extensions": [".py"],
  "setup": "{py_install}",
  "steps": {
    "lint": {
      "tool": "ruff",
      "check": "{py}ruff check {files}",
      "fix": "{py}ruff check --fix {files}",
      "install": "{py_add_dev} ruff",
      "config": { "path": "ruff.toml", "template": "ruff.toml" }
    }
  },
  "alternatives": {
    "flake8": { "step": "lint", "tool": "flake8", "check": "{py}flake8 {files}" }
  },
  "existing": {
    "flake8": { "steps": ["lint"], "files": [".flake8"], "text": [{ "file": "setup.cfg", "contains": "[flake8" }] }
  },
  "protected": [".flake8", "ruff.toml"]
}
```

| Field | Meaning |
|---|---|
| `markers` | Files that mark a project root. `*` globs are allowed (`*.csproj`). The outermost match wins. |
| `extensions` | File types this language owns. Changed files are routed by extension. |
| `setup` | Installs project dependencies. Run by `kit setup` and CI. |
| `steps.<name>.check` | Command that must exit 0. |
| `steps.<name>.fix` | Optional auto-fix command, used in the `edit` and `commit` stages. A failing fix is not a failure. The check after it decides. |
| `steps.<name>.install` | Installs the tool. Commands using `{pm_add_dev}` / `{py_add_dev}` / `composer require` / `bundle add` are project installs and are skipped in CI. |
| `steps.<name>.config` | Template written to the language root if the file is missing. Never overwrites. |
| `steps.<name>.optional` | A missing tool or failure is a warning, not a failure. |
| `steps.<name>.failOnOutput` | Fail when the command prints anything (for `gofmt -l`). |
| `steps.<name>.warnCodes` | Exit codes that count as a warning (pytest exit 5 = no tests). |
| `steps.<name>.manual` | Needs a build-file change first. The step starts disabled. |
| `steps.<name>.requires` | `tsconfig`: only plan the step when the project uses TypeScript. |
| `alternatives` | Commands for tools a brownfield repo may already use. Used when the user picks keep-theirs. |
| `existing` | How to detect tools already in the repo: config `files`, package `deps`, or `text` inside a file. |
| `protected` | Config files the guard hook blocks agents from editing. |

### Placeholders

Filled when the manifest is planned:

| Placeholder | Values |
|---|---|
| `{pm}` `{pmx}` `{pm_add_dev}` `{pm_install}` | npm / pnpm / yarn / bun, from the lockfile or `packageManager` |
| `{py}` | Module runner: `uv run `, `poetry run `, `pipenv run `, or `python -m ` |
| `{pyx}` | Console-script runner: same as `{py}`, but empty for plain pip |
| `{py_add_dev}` `{py_install}` | Matching install commands |
| `{ruby_test}` | `bundle exec rspec` if `spec/` exists, else `bundle exec rake test` |

Filled at run time:

| Placeholder | Values |
|---|---|
| `{files}` | Changed files for this language, quoted, relative to its root. `.` when checking everything or when the list is very long. |
| `{mvnw}` `{gradlew}` | The wrapper script if present (`./mvnw`, `mvnw.cmd`, ...), else `mvn` / `gradle` |

A command without `{files}` always runs on the whole language root (type checkers, test runners).

### Adding a language

1. Copy the closest preset and change it.
2. Add a fixture under `test/fixtures/<name>/` with the minimal files that mark the language.
3. Add a test that runs `kit detect` and `kit init` on the fixture and checks the planned steps.
4. Run the real tools once on a real repo before publishing.

## Skills and agents

### The registry

`presets/skills.json` lists every skill the kit ships:

| Field | Meaning |
|---|---|
| `name` | Folder under `skills/` |
| `owner` | The one agent that reads it |
| `when` | `ui` or `react`: only for projects with a UI, or using React |
| `uses` | Skills this one tells the agent to read. `kit skills add` installs them too, transitively |
| `enabled` | Users turn a skill off in `.kit/skills.json` |

### Writing a skill

The public setup skill lives in `skills/agent-kit/SKILL.md` outside the role registry. Keep its CLI pin on a published version. Every role skill lives in `skills/<name>/SKILL.md` and sets `metadata.internal: true` as nested YAML so normal Skills CLI discovery skips it. Do not copy third-party skills in: their licenses would have to travel into every project, and projects should not carry traces of where a skill came from.

- Frontmatter: `name` (the folder name) and `description` (what it does and when to use it).
- Name a skill by its job, in plain words.
- Keep it short: what an agent needs to do the job, in this project's layout (`work/`, `GLOSSARY.md`, `docs/adr/`, `.kit/state.md`). One file unless a second file is clearly worth it.
- To point at another skill, write its name in backticks, and list it under `uses` in `presets/skills.json`. Agents read every skill named that way, so `kit skills add` installs them together.
- Add the skill to the owner's role in `agents/<role>.md` if the role needs to say when to use it, and to the agents table in `KIT.md`.

`npm test` checks that the registry, `skills/` and `agents/` agree, that `uses` lists exactly the skills each `SKILL.md` names, and that no license or copyright text is in `skills/`.

### Role files

`agents/<role>.md` are templates for the role files `kit agents install` writes into projects. The frontmatter gives `name`, `description`, `tools` and optionally `when: ui`. `{{skills}}` is replaced with the agent's enabled skills and their paths, and `agents/_rules.md` is appended to every role. Generated files carry a marker comment; files without it are never overwritten.

## Maintaining the kit

### Releases

Run `npm test` and `npm run test:package` from the repository root on Linux or macOS with Bash. The package check installs the tarball offline under a temporary prefix and removes the test project afterward.

**One-time setup** — Confirm npm publish access to `@aahadaazar/agent-kit` and complete the release review. Push the workflow to GitHub before configuring [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/). If npm requires an existing package to expose settings, coordinate an authorized initial publication separately. Never reuse a published version.

In the npm package settings, select GitHub Actions, owner `aahadaazar`, repository `agent-kit`, workflow `release.yml`, no environment, and allow direct publishing. Configure it close to release time because npm requires the first successful trusted publish within two days. The workflow uses a GitHub-hosted runner with Node 24 and its bundled npm. No npm token is needed.

**Each release** — Commit the changelog with the intended version, then run the following from a clean `main` branch. Choose `patch`, `minor` or `major` as appropriate. A breaking change to `.kit/tools.json` requires a major bump and migration instructions.

```bash
npm version patch
git push origin main --follow-tags
```

The [release workflow](.github/workflows/release.yml) runs the existing test and security jobs, checks the stable tag against `package.json`, tests and publishes the same tarball, then creates the GitHub release. Verify the published version in a fresh project with `npx @aahadaazar/agent-kit@<version> init` and `node .kit/cli/bin/kit.js skills add tdd`. The project CLI fetches skills from the matching Git tag. Never move or delete released tags.

### CI matrix

The [automatic checks](.github/workflows/test.yml) run the test suite on Ubuntu and Windows with Node 18, 20 and 22. The smoke job runs `init` on every fixture. Releases use the same checks.

For macOS coverage, choose **Actions → macOS compatibility → Run workflow** and select the branch to test. The [manual workflow](.github/workflows/macos.yml) runs all three Node versions sequentially on one hosted Mac. Runner availability does not block pull requests or releases.

### Knowing what goes wrong for users

Cheapest first:

1. **Error codes.** Every failure prints `KIT-Exxx`. Keep `docs/errors.md` in sync with `CODES` in `bin/kit.js` (a test checks this). Never reuse a code for a different meaning.
2. **Local logs.** Every command appends one JSON line to `.kit/logs/kit.log`. Nothing leaves the machine.
3. **`kit report`.** Builds a redacted bundle (versions, OS, languages, last verify statuses, failing output, last 30 log lines) with the repo path, home path and username replaced. It saves `.kit/report.md` and prints a prefilled GitHub issue link. The playbook tells agents to show the report and ask the user before opening the link.
4. **Telemetry (not built).** If issues stop giving the full picture, add opt-in anonymous events: command, ok/fail, error code, OS, kit version, language ids. Ask once in Phase 0, default off, respect `DO_NOT_TRACK` and `KIT_TELEMETRY=0`. Never send code, paths, repo names or org names. People run this on client repos.

### Test fixtures

`test/fixtures/` holds small repo shapes the kit must handle. Tests copy a fixture into a temp dir, run `git init`, and run the CLI there. Fixtures only need the marker files detection looks at (`package.json`, `go.mod`, ...), not real source code.

Every bug that involves a repo shape the kit got wrong becomes a folder under `test/fixtures/` and a test that reproduces it. The fixture set becomes a map of the real repos your users have.

### What not to build

The CLI orchestrates tools. It does not reimplement them. If a feature needs a parser, a linter rule engine or a package manager, find the existing tool and call it.

## Website and interactive guide

Serve the static site with `python3 -m http.server 8000 --directory docs` and open [localhost](http://localhost:8000/). The home page and [project guide](docs/guide.html) share styles and navigation. Both work without a build step.

Deploy the site to the `agentkit` Cloudflare Pages project with `npx wrangler pages deploy docs --project-name agentkit --branch main`. The custom domain `agentkit.aahadaazar.com` needs a proxied CNAME to `agentkit-12s.pages.dev` in the `aahadaazar.com` zone.

The hosted MCP server runs as a separate Worker at `https://mcp.agentkit.aahadaazar.com/mcp`. Deploy it with `npx wrangler deploy --config mcp/wrangler.jsonc`. Its preview approvals use a Durable Object and expire after 30 minutes. Browser Integrity Check must be skipped for this hostname so MCP clients can make API requests without a browser challenge.

- Keep the role examples in `docs/index.html` and `AGENTS` in `docs/guide.js` aligned with `presets/skills.json`. Check the language and verification examples against `presets/languages/` and `presets/global.json`.
- Test the CLI copy buttons, role selection with the arrow keys, and the guide on a phone and desktop. Previous bookmarks such as `#phase0` should still open the matching chapter.
- Follow the [brand guide](docs/brand.md) when changing artwork or copy.

The project lockfile pins Hallmark and Unslop for design work. Their local installations live outside the public skill catalog. They are optional for developing the site.
