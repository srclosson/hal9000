import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

// A fake StackGen Incidents: records the MCP-server calls the settings page passes through, and refuses a POST the
// way Incidents refuses a member (AIOS-3313).
const seen = [];
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', c => { body += c; });
  req.on('end', () => {
    if (req.url.startsWith('/api/mcp-servers')) seen.push({ method: req.method, url: req.url, actor: req.headers['x-actor'], email: req.headers['x-actor-email'] });
    const refuse = req.method === 'POST' && req.url === '/api/mcp-servers';
    res.writeHead(refuse ? 403 : 200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(refuse ? { error: 'only an admin of this organization can change its MCP servers' } : req.url.startsWith('/api/settings') ? { doc: {} } : []));
  });
});
await new Promise(r => server.listen(0, r));
process.env.INCIDENTS_URL = `http://127.0.0.1:${server.address().port}`;
process.env.INCIDENTS_TOKEN = 'test-only';
const config = await import('./index.js');
test.after(() => server.close());

test('MCP-server edits name the signed-in person by email (X-Actor-Email) for Incidents to check their role', async () => {
  await config.mcp('/7', { method: 'PATCH', body: { enabled: false }, actor: 'Ada (HAL 9000 settings)', actorEmail: 'ada@x.com' });
  assert.deepEqual(seen.at(-1), { method: 'PATCH', url: '/api/mcp-servers/7', actor: 'Ada (HAL 9000 settings)', email: 'ada@x.com' });
});

test('no email, no X-Actor-Email header (Incidents then refuses the edit)', async () => {
  await config.mcp('/7', { method: 'DELETE', actor: 'HAL 9000 (HAL 9000 settings)' });
  assert.equal(seen.at(-1).email, undefined);
});

test('a refusal from Incidents keeps its status, so the settings page can show 403 rather than a generic 400', async () => {
  await assert.rejects(config.mcp('', { method: 'POST', body: { name: 'x', url: 'https://x' }, actor: 'Mo', actorEmail: 'mo@x.com' }),
    err => err.status === 403 && /only an admin/.test(err.message));
});
