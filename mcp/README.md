# Agent Kit MCP

Connect an MCP client that supports [Streamable HTTP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports#streamable-http) to `https://mcp.agentkit.aahadaazar.com/mcp`.

For Claude Code:

```sh
claude mcp add --transport http agent-kit https://mcp.agentkit.aahadaazar.com/mcp
```

One connection will give your coding agent access to all 13 skills and six roles across projects. The agent reads your project, asks questions and applies the guidance. The server supplies instructions and has no project setup, shell, file-writing or publishing tools.

## Example prompts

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

The server checks that approved paths appeared in the preview. The client is responsible for obtaining real consent and enforcing permissions on its own tools. The server cannot observe the conversation or prevent another tool from writing files. Preview IDs are single-use and expire after 30 minutes. Hosted previews are stored in Cloudflare Durable Objects so they survive separate Worker requests.

## Maintain the catalog

The server loads [the registry](../presets/skills.json) at startup. Each enabled entry points to a skill's `SKILL.md`. Keep its name and description on single frontmatter lines, and list its dependencies in `uses`. The separate installer skill is outside this registry.

The text before `{{skills}}` in each [role template](../agents) is shared with MCP. Keep it self-contained. Put installed workflow steps, commands and destinations after that marker or in the CLI's shared rules. Keep the skill bodies usable in chat.

To test catalog changes, run the following from the repository root with Node.js 20 or later. The test suite starts its own server.

```sh
npm ci --prefix mcp --ignore-scripts
npm test --prefix mcp
```

To deploy the MCP Worker, run the following from the repository root after testing. Wrangler credentials must have Workers and Durable Objects write access.

```sh
npx wrangler deploy --config mcp/wrangler.jsonc
```
