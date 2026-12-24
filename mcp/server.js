'use strict';

const { randomUUID } = require('node:crypto');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { createMcpExpressApp } = require('@modelcontextprotocol/sdk/server/express.js');
const { StreamableHTTPServerTransport } = require('@modelcontextprotocol/sdk/server/streamableHttp.js');
const { z } = require('zod');
const { version } = require('./package.json');
const { discover, compose, guidance } = require('./catalog');

const host = '127.0.0.1';
const names = z.array(z.string().trim().min(1).max(80)).max(64).optional();
const file = z.string().trim().min(1).max(512).refine(
  value => !/[:\\*?<>|\x00-\x1f]/.test(value) && !value.split('/').some(part => ['', '.', '..'].includes(part)),
  'Specify a concrete project-relative file path using forward slashes.'
);
const files = z.array(file).max(100).optional();
const instructions = 'Use discover_skills for product discovery, specs, tickets, architecture, design, audits, TDD, React and QA. Preview roles and skills, ask the user about scope and optional files, then load guidance. You perform the work. Agent Kit only returns instructions.';

function result(value) {
  if (typeof value === 'string') return { content: [{ type: 'text', text: value }] };
  return { content: [{ type: 'text', text: JSON.stringify(value) }], structuredContent: value };
}

function createServer(previews) {
  const server = new McpServer({ name: 'agent-kit', version }, { instructions });
  function tool(name, description, schema, run) {
    server.registerTool(name, {
      description,
      inputSchema: z.strictObject(schema),
      annotations: { readOnlyHint: true, openWorldHint: false }
    }, args => result(run(args)));
  }

  tool('discover_skills',
    'Find Agent Kit roles and skills for interviews, scoping, specs, architecture, ticket planning, TDD, React, UI/UX, audits and browser QA. Omit query for natural-language selection from all descriptions.',
    { query: z.string().trim().min(1).max(150).optional().describe('Optional keywords. All must match.') },
    ({ query }) => discover(query));

  tool('preview_guidance',
    'Combine roles and skills before doing work. Show the user the proposed scope and exact file changes, invite requirements and wait for their answer. Offer chat only. Re-preview if scope changes.',
    {
      roles: names.describe('Role names to include with their default skills.'),
      skills: names.describe('Individual skills to load alone or alongside roles.'),
      omit: names.describe('Skip role defaults such as react-performance outside React. Required references remain.'),
      files: files.describe('Optional proposed file creations or edits. Use exact project-relative paths. Default is chat only.')
    },
    args => {
      const plan = compose(args);
      const id = randomUUID();
      // Keep recent proposals only in this process, isolated by unguessable IDs.
      if (previews.size >= 128) previews.delete(previews.keys().next().value);
      previews.set(id, plan);
      return {
        preview_id: id, ...plan,
        next: 'Pause. Explain the proposed work and relevant skills. Name each proposed file and its purpose. Ask for any requirements and whether to proceed in chat or with specific files. Wait for the user before calling load_guidance. Re-preview changes.'
      };
    });

  tool('load_guidance',
    'Load the agreed roles, skills and references once the user responds to the preview. Only pass expressly approved files. Apply the returned guidance yourself.',
    {
      preview_id: z.string().uuid(),
      confirmed: z.literal(true).describe('Only after the user agrees to proceed.'),
      approved_files: files.describe('Subset of proposed paths the user approved. Omit or pass [] for chat only.')
    },
    ({ preview_id, approved_files = [] }) => {
      const plan = previews.get(preview_id);
      if (!plan) throw new Error('Missing or expired preview. Call preview_guidance again.');
      if (approved_files.some(path => !plan.proposed_files.includes(path))) {
        throw new Error('Unproposed file. Preview the revised paths and ask for approval first.');
      }
      const text = guidance(plan, approved_files);
      previews.delete(preview_id);
      return text;
    });

  return server;
}

function listen(port) {
  const app = createMcpExpressApp({ host });
  const previews = new Map();
  app.use((req, res, next) => {
    const origin = req.get('origin');
    if (origin !== undefined && origin !== `http://${host}:${req.socket.localPort}`) return res.sendStatus(403);
    next();
  });
  app.get('/health', (req, res) => res.json({ name: 'agent-kit', version }));
  app.post('/mcp', async (req, res) => {
    const server = createServer(previews);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.once('close', () => server.close());
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });
  app.all('/mcp', (req, res) => res.set('Allow', 'POST').sendStatus(405));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    res.sendStatus(error.status || 500);
  });
  return app.listen(port, host);
}

if (require.main === module) {
  const port = Number(process.env.PORT ?? 4317);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be 1 through 65535.');
  const http = listen(port);
  http.on('listening', () => console.log(`Agent Kit listening at http://${host}:${port}/mcp`));
  http.on('error', error => {
    console.error(`Cannot listen on ${host}:${port}: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { listen };
