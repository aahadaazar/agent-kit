# [![Agent Kit. One agent, six roles.](docs/assets/readme.png)](https://agentkit.aahadaazar.com/)

**Agent Kit gives your coding agent 13 skills for planning, designing, building and testing software.** Ask for a role by name or describe the work and let your agent choose.

> Use Agent Kit’s Builder role to fix duplicate back-in-stock alerts. Write a failing test for two clicks on the same item. Show me the plan before you change any files.

[Explore the roles](https://agentkit.aahadaazar.com/#roles) · [Project guide](https://agentkit.aahadaazar.com/guide.html) · [npm](https://www.npmjs.com/package/@aahadaazar/agent-kit) · [Changelog](CHANGELOG.md)

## Quick start

[Install the project CLI](#cli-quick-start) to add the playbook, approvals and automated checks to a repository. You’ll need Git and Node.js 18+.

## Hosted MCP

Connect an MCP client that supports Streamable HTTP to `https://mcp.agentkit.aahadaazar.com/mcp` to use all six roles across repositories.

For Claude Code, run `claude mcp add --transport http agent-kit https://mcp.agentkit.aahadaazar.com/mcp`. The [MCP reference](https://github.com/aahadaazar/agent-kit/tree/main/mcp) covers the tools and approval flow.

### Example request

> Use Agent Kit to scope back-in-stock alerts. Should a shopper be able to subscribe to a specific size? Ask me about edge cases. Keep the spec in chat.

1. **Choose skills.** Your agent can call `discover_skills` to find a match. For this request it might pick Product.
2. **Review the scope.** With `preview_guidance`, your agent can show you the proposed work and file paths. Change the scope or approve some, all or none of the files.
3. **Get to work.** After you agree, `load_guidance` returns the instructions and their references. Your agent applies them in the conversation.

**Chat is the default.** The server rejects file paths missing from the preview and has no file-writing tools. Your agent must get your approval and respect it when using its own tools. You can skip `kit init` and leave project hooks untouched.

## Roles and skills

Here’s how the six roles approach the same store feature. With MCP, a role gives instructions to your current agent. You can combine roles or pick a single skill.

| Role | Back-in-stock alerts | Default skills |
| --- | --- | --- |
| **Product** | Decide who can subscribe and what counts as a restock. | `interview`, `domain-language`, `scope-review`, `write-spec` |
| **Architect** | Plan the connection between inventory and the mailer. | `architecture-audit`, `module-design`, `write-tickets` |
| **Designer** | Sketch signup, confirmation and error states. | `visual-direction`, `design-review` |
| **UI auditor** | Rank accessibility issues in the shipped form without editing code. | `ui-audit` |
| **Builder** | Reproduce a double signup with a test, then fix it. | `tdd`, `react-performance` for React |
| **QA** | Restock the item and check that only one email arrives. | `browser-testing` for UI work |

The [registry](presets/skills.json) lists each skill’s owner, conditions and references. For example, `tdd` brings in `module-design` and `domain-language`. Each reference loads once per request.

## CLI quick start

From the project root, **preview first**. Use version 0.4.0 or newer. Earlier versions can write files even with `--dry-run`.

```sh
npx @aahadaazar/agent-kit init --dry-run
```

Review the proposed files and conflicts. To install, run the following command.

```sh
npx @aahadaazar/agent-kit init
```

Then tell your coding agent what to do.

> Read .kit/KIT.md and run Phase 0.

The lead agent reviews your tools, asks about conflicts and proposes setup changes. Approve the ones you want. If you already use Git hooks or `core.hooksPath`, follow the printed instructions to integrate verification.

The CLI has no runtime dependencies. It works with Claude Code, Codex, Cursor, Gemini CLI and OpenCode. It installs in the selected folder and refuses your home directory. Inside a larger repository, confirm the target or choose it with `--root <path>`.

<details>
<summary>Global, GitHub and Skills.sh installation</summary>

Install globally with `npm install -g @aahadaazar/agent-kit`, then run `kit init`. For a GitHub checkout via npx, use `npx github:aahadaazar/agent-kit init`.

To give Codex the [setup skill](https://www.skills.sh/aahadaazar/agent-kit/agent-kit) in a project, run this there.

```sh
npx skills@1.11.0 add aahadaazar/agent-kit --skill agent-kit --agent codex
```

Ask Codex to “Use agent-kit to preview setup in this project.” The skill uses CLI 0.4.0 and asks before applying changes. Installing the skill alone leaves `.kit/` untouched.

To remove just the setup skill, use `npx skills@1.11.0 remove agent-kit --agent codex`.

</details>

## How a change moves

Follow the [interactive walkthrough](https://agentkit.aahadaazar.com/guide.html#workflow) or read the [playbook](KIT.md).

An existing project starts with a baseline, an audit and your decision about what to fix. New and existing projects then follow the same path. Product clarifies the request, you review the spec and design, and the architect breaks the plan into tickets. The builder works test-first. QA checks the result against the spec before you approve release.

### When the CLI runs checks

| Stage | Scope | Checks |
| --- | --- | --- |
| `edit` | Edited file | Format, fix lint issues and lint again |
| `commit` | Staged files | Edit checks plus optional secret scanning |
| `push` | Changed languages | Type checks and tests |
| `ci` | Whole project | All configured checks, including audits |

With the guard hook enabled, an agent needs your approval to edit protected tool and hook settings. To rerun the full checks yourself, use `node .kit/cli/bin/kit.js verify --stage ci`.

### Supported languages

TypeScript and JavaScript, Python, Go and Rust have presets. Java and Kotlin, Ruby, PHP and .NET presets are experimental. [Explore the tools for each language](https://agentkit.aahadaazar.com/guide.html#languages) or adjust the commands in `.kit/tools.json`.

## What the CLI adds to your project

| When | What changes |
| --- | --- |
| `init` | The CLI, playbook, manifest, registry and install record in `.kit/`. Role files go in `.claude/agents/` or `.kit/agents/`. |
| Phase 0 | State and a marked instruction block in `AGENTS.md` or `CLAUDE.md`. With approval, tools and verification hooks. |
| A role starts work | Its skills and references under `.kit/skills/`. |
| A feature needs documents | Specs, designs and plans under `work/`. |

Keep `.kit/install.json`. Its file list and hashes distinguish original files from your changes during upgrades and removal. Older installations without this record need manual review.

## Upgrade and removal

Preview an upgrade. Remove `--dry-run` to update unchanged files and keep local edits and preferences.

```sh
npx @aahadaazar/agent-kit@latest init --upgrade --dry-run
```

For removal, first take out kit commands you merged into custom hooks or shared settings. Preview the remaining changes.

```sh
node .kit/cli/bin/kit.js uninstall --dry-run
```

Run `node .kit/cli/bin/kit.js uninstall` to remove unchanged tracked additions and the exact marked instruction block. You can also use `npx @aahadaazar/agent-kit uninstall` with or without `--dry-run`. Review shared files and settings, separately installed tools, logs, state, and modified or untracked files yourself.

<details>
<summary>Biome 2 reports a nested configuration</summary>

Version 0.4.0 bundled `.kit/cli/templates/biome.json`. If Biome scans kit files, append `"!!.kit"` to the root configuration’s `files.includes`. If you have no list yet, use `"includes": ["**", "!!.kit"]` under `files`.

</details>

## CLI data and reporting

Detection reads local project files and configuration. The kit stores its manifest, state and logs under `.kit/`. Skill installation may fetch from this repository. Tools may contact package registries. Check the manifest and scripts before running setup or verification because commands inherit your environment, including exported credentials. Your agent’s data policy applies to prompts and files.

`node .kit/cli/bin/kit.js report` writes a local report and prints a prefilled issue link. It redacts paths and the username and sends nothing. Review the report before sharing it. See [error codes](docs/errors.md) and [security reporting](SECURITY.md).

## Built with Agent Kit

[Who made this order late?](https://case-files.aahadaazar.workers.dev/order-late/) is a computer vision prototype I built in two days with Agent Kit. It tracks when the bag is ready, when the rider arrives and when the bag leaves the counter.

I made the pipeline get one pickup right before adding six more scenarios. It reached the right verdict in all seven simulations and passed eight of nine checks. A blocked camera still caused one late arrival timestamp. The next test is real pickup footage.

## Development

```sh
npm test
node bin/kit.js help
```

For MCP tests, see [Maintain the catalog](https://github.com/aahadaazar/agent-kit/tree/main/mcp#maintain-the-catalog).

The CLI lives in `bin/kit.js` and the MCP implementation in `mcp/`. Both use `agents/`, `skills/` and `presets/skills.json`. Look in `templates/` for generated configs, `presets/languages/` for tool defaults and `test/` for CLI fixtures.

See [Contributing](CONTRIBUTING.md) for the website, releases and language support.
