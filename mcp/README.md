# Agent Kit MCP

Run one local server and use its 13 skills and six roles across projects. The calling agent reads the project, asks questions and applies the guidance. The server reads only this checkout's catalog and Markdown. It has no project setup, shell, file-writing or publishing tools.

## Start and connect

From the root of an Agent Kit checkout, use Node.js 20 or later. The standalone server uses the official MCP SDK and has its own lockfile. The published CLI package does not include the server.

```bash
npm ci --prefix mcp --ignore-scripts
npm start --prefix mcp
```

Leave that terminal running. Stop it with Ctrl+C. Restart with the second command after editing the catalog or Markdown. To select another port, use `PORT=4321 npm start --prefix mcp` in a POSIX shell and adjust the URL below.

In another terminal, register it once for all your projects in [Claude Code](https://code.claude.com/docs/en/mcp#user-scope).

```bash
claude mcp add --transport http --scope user agent-kit http://127.0.0.1:4317/mcp
claude mcp get agent-kit
```

To disconnect, run `claude mcp remove agent-kit --scope user`. Other MCP clients can use [Streamable HTTP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports#streamable-http) at the same URL. To check the server from a browser, open [the health endpoint](http://127.0.0.1:4317/health). The MCP endpoint requires an MCP client and returns 405 on a browser GET.

The server listens only on IPv4 loopback. Any local process can connect without credentials. Keep it on a trusted machine and avoid forwarding the port. Neither the server nor the client connection needs a project-local configuration file.

## Try it

- **Agent chooses** — “Use Agent Kit to turn this back-in-stock alert idea into a testable spec. Ask me what's missing before you start.”
- **Name a skill** — “Use architecture-audit on our billing module. Keep the findings in chat.”
- **Combine roles and skills** — “Use the product and architect roles to scope team invites. Include design-review for the proposed screens. Tell me which documents you suggest creating.”

An agent can propose, for example, “I’ll interview you about the alert, check the scope, and draft acceptance criteria. Anything else to cover? I can keep it in chat or create `docs/stock-alert.md`.”

## How a request works

1. `discover_skills` returns descriptions, ownership, applicability and dependencies. Use `{}` to let the model select from all entries, or pass a keyword filter such as `{"query":"react"}`. The server does no model inference. Clients decide when to call tools. Naming Agent Kit in your prompt makes that intent explicit.
2. `preview_guidance` combines any roles and skills. Roles include their default skills. Use `omit` for irrelevant defaults, such as React guidance in a Python project. A skill needed by another selection still appears as a reference. The agent proposes concrete file paths when useful. The preview tells the agent to present the scope and paths, invite changes and wait.
3. `load_guidance` takes the preview ID and `confirmed: true` after the user agrees. It returns the role instructions and each skill once, with supporting references clearly identified. Omitting `approved_files` means chat only. A revised selection or new path needs a new preview.

For example, the agent can call `preview_guidance` with this input.

```json
{
  "roles": ["architect"],
  "skills": ["scope-review"],
  "omit": ["write-tickets"],
  "files": ["docs/billing-review.md"]
}
```

This includes architecture audit, module design and scope review, with domain language and interview as references. If the user only wants a conversation, the agent calls `load_guidance` with the returned ID and an empty file list.

```json
{
  "preview_id": "<ID from preview_guidance>",
  "confirmed": true,
  "approved_files": []
}
```

The server checks that approved paths appeared in the preview. The client is responsible for obtaining real consent and enforcing permissions on its own tools. The server cannot observe the conversation or prevent another tool from writing files. Preview IDs are single-use. The process keeps at most 128 pending previews in memory. Restarting clears them.

## Maintain the catalog

The server loads [the registry](../presets/skills.json) at startup. Each enabled entry points to a skill's `SKILL.md`. Keep its name and description on single frontmatter lines, and list its dependencies in `uses`. The separate installer skill is outside this registry.

The text before `{{skills}}` in each [role template](../agents) is shared with MCP. Keep it self-contained. Put installed workflow steps, commands and destinations after that marker or in the CLI's shared rules. Keep the skill bodies usable in chat.

Run `npm test --prefix mcp` at the repository root. Tests use a real SDK client over ephemeral loopback ports.
