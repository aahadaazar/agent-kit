'use strict';

const { createMcpExpressApp } = require('@modelcontextprotocol/sdk/server/express.js');
const { StreamableHTTPServerTransport } = require('@modelcontextprotocol/sdk/server/streamableHttp.js');
const { version } = require('./package.json');
const { createServer } = require('./tools');

const host = '127.0.0.1';
function memoryStore() {
  const previews = new Map();
  return {
    set(id, plan) {
      if (previews.size >= 128) previews.delete(previews.keys().next().value);
      previews.set(id, plan);
    },
    get: id => previews.get(id),
    consume(id) {
      const plan = previews.get(id);
      previews.delete(id);
      return plan;
    }
  };
}

function listen(port) {
  const app = createMcpExpressApp({ host });
  const previews = memoryStore();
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
