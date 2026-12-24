'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { listen } = require('./server');
const { skills } = require('../presets/skills.json');

async function connect(t) {
  const http = listen(0);
  await once(http, 'listening');
  const endpoint = new URL(`http://127.0.0.1:${http.address().port}/mcp`);
  const client = new Client({ name: 'agent-kit-test', version: '1' });
  t.after(async () => {
    await client.close();
    await new Promise(resolve => http.close(resolve));
  });
  await client.connect(new StreamableHTTPClientTransport(endpoint));
  const call = (name, args = {}) => client.callTool({ name, arguments: args });
  async function ok(name, args) {
    const result = await call(name, args);
    assert.ok(!result.isError, result.content[0].text);
    return result.structuredContent ?? result.content[0].text;
  }
  return { client, endpoint, call, ok };
}

test('MCP discovery lists enabled methodology only, without loading full documents', async t => {
  const { client, ok } = await connect(t);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name).sort(), ['discover_skills', 'load_guidance', 'preview_guidance']);
  assert.ok(tools.every(tool => tool.annotations.readOnlyHint && !tool.annotations.openWorldHint));
  const catalog = await ok('discover_skills');
  assert.deepEqual(catalog.skills.map(s => s.name), skills.filter(s => s.enabled).map(s => s.name));
  assert.equal(catalog.roles.length, 6);
  assert.ok(catalog.skills.every(s => s.description && !s.body && s.name !== 'agent-kit'));
  assert.equal(catalog.skills.find(s => s.name === 'react-performance').when, 'react');
  assert.equal((await ok('discover_skills', { query: 'React Performance' })).skills[0].name, 'react-performance');
  assert.deepEqual((await ok('discover_skills', { query: 'xxxxxxxxxxxxx' })).skills, []);
});

test('composes roles, added skills and transitive references once, with chat as default', async t => {
  const { ok } = await connect(t);
  const plan = await ok('preview_guidance', {
    roles: ['builder', 'qa', 'builder'], skills: ['architecture-audit', 'tdd'], omit: ['react-performance']
  });
  assert.deepEqual(plan.roles, ['builder', 'qa']);
  assert.deepEqual(plan.skills, ['tdd', 'browser-testing', 'architecture-audit']);
  assert.deepEqual(plan.references, ['module-design', 'domain-language']);
  assert.deepEqual(plan.proposed_files, []);
  assert.match(plan.next, /Wait for the user/);
  const body = await ok('load_guidance', { preview_id: plan.preview_id, confirmed: true });
  assert.match(body, /Chat only/);
  assert.match(body, /Verify each acceptance criterion/);
  assert.match(body, /Implement one agreed behaviour/);
  assert.match(body, /# Architecture audit/);
  assert.equal(body.match(/# Module design/g).length, 1);
  assert.equal(body.match(/# Domain language/g).length, 1);
  assert.doesNotMatch(body, /React performance/);
  const tdd = await ok('preview_guidance', { skills: ['tdd'] });
  assert.deepEqual(tdd.references, ['module-design', 'domain-language']);
});

test('no setup, hardcoded destinations or installed workflow in any role or skill', async t => {
  const { ok } = await connect(t);
  const catalog = await ok('discover_skills');
  const plan = await ok('preview_guidance', { roles: catalog.roles.map(r => r.name) });
  assert.equal(plan.skills.length, catalog.skills.length);
  assert.deepEqual(plan.references, []);
  const body = await ok('load_guidance', { preview_id: plan.preview_id, confirmed: true });
  assert.doesNotMatch(body + JSON.stringify(catalog), /\.kit\/|kit verify|kit init|work\/\d\d-|\{\{skills\}\}|_destination|\.claude\//);
  assert.equal(body.match(/^## Skill: /gm).length, catalog.skills.length);
});

test('preview accepts partial approval, rejects new paths and requires confirmation', async t => {
  const { call, ok } = await connect(t);
  const files = ['docs/spec.md', 'docs/plan.md'];
  const { preview_id } = await ok('preview_guidance', { skills: ['write-spec'], files });
  for (const args of [{ preview_id }, { preview_id, confirmed: false }, { preview_id, confirmed: true, approved_files: ['other.md'] }]) {
    assert.equal((await call('load_guidance', args)).isError, true);
  }
  const approval = { preview_id, confirmed: true, approved_files: ['docs/spec.md'] };
  const body = await ok('load_guidance', approval);
  assert.match(body, /docs\/spec.md/);
  assert.doesNotMatch(body, /docs\/plan.md/);
  assert.equal((await call('load_guidance', approval)).isError, true);
  const chat = await ok('preview_guidance', { skills: ['write-spec'], files });
  const reply = await ok('load_guidance', { preview_id: chat.preview_id, confirmed: true });
  assert.match(reply, /Chat only/);
  assert.doesNotMatch(reply, /docs\/spec.md/);
});

test('rejects invalid selections and unscoped paths', async t => {
  const { call } = await connect(t);
  for (const args of [
    {}, { skills: ['agent-kit'] }, { skills: ['../../.env'] }, { roles: ['__proto__'] },
    { roles: ['product'], omit: ['tdd'] }, { skills: ['tdd'], extra: true },
    ...['/tmp/report', '../report', 'docs/*', 'C:\\file', 'foo/../report'].map(file => ({ skills: ['tdd'], files: [file] }))
  ]) {
    assert.equal((await call('preview_guidance', args)).isError, true, JSON.stringify(args));
  }
});

test('HTTP binds to loopback and rejects foreign origins and unsupported methods', async t => {
  const { endpoint } = await connect(t);
  const health = new URL('/health', endpoint);
  assert.equal((await (await fetch(health)).json()).name, 'agent-kit');
  assert.equal((await fetch(endpoint, { method: 'POST', headers: { Origin: 'https://other.example' } })).status, 403);
  assert.equal((await fetch(endpoint)).status, 405);
});
