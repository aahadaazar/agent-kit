import { DurableObject } from 'cloudflare:workers';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import tools from './tools.js';

const { createServer, version } = tools;
const allowedOrigins = new Set([
  'https://agentkit.aahadaazar.com',
  'https://mcp.agentkit.aahadaazar.com'
]);

function previewStub(namespace, previewId) {
  return namespace.get(namespace.idFromName(previewId));
}

class DurablePreviewStore {
  constructor(namespace) {
    this.namespace = namespace;
  }

  async call(previewId, action, plan) {
    const response = await previewStub(this.namespace, previewId).fetch(`https://preview-state/${action}`, {
      method: action === 'get' ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: plan === undefined ? undefined : JSON.stringify(plan)
    });
    if (!response.ok) throw new Error('Preview storage request failed.');
    return response.json();
  }

  async set(previewId, plan) {
    await this.call(previewId, 'set', plan);
  }

  async get(previewId) {
    return this.call(previewId, 'get');
  }

  async consume(previewId) {
    return this.call(previewId, 'consume');
  }
}

export class PreviewState extends DurableObject {
  async fetch(request) {
    const action = new URL(request.url).pathname.slice(1);
    if (action === 'set' && request.method === 'POST') {
      const plan = await request.json();
      const expiresAt = Date.now() + 30 * 60 * 1000;
      await this.ctx.storage.put('plan', { plan, expiresAt });
      await this.ctx.storage.setAlarm(expiresAt);
      return Response.json({ ok: true });
    }
    if (action === 'get' && request.method === 'GET') {
      const record = await this.ctx.storage.get('plan');
      if (!record || record.expiresAt <= Date.now()) {
        await this.ctx.storage.delete('plan');
        return Response.json(null);
      }
      return Response.json(record.plan);
    }
    if (action === 'consume' && request.method === 'POST') {
      const record = await this.ctx.storage.get('plan');
      await this.ctx.storage.delete('plan');
      return Response.json(record && record.expiresAt > Date.now() ? record.plan : null);
    }
    return new Response('Not found', { status: 404 });
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/health' && request.method === 'GET') {
      return Response.json({ name: 'agent-kit', version });
    }
    if (url.pathname !== '/mcp') return new Response('Not found', { status: 404 });
    const origin = request.headers.get('origin');
    if (origin && !allowedOrigins.has(origin)) return new Response('Forbidden', { status: 403 });

    const server = createServer(new DurablePreviewStore(env.PREVIEWS));
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true
    });
    await server.connect(transport);
    return transport.handleRequest(request);
  }
};
