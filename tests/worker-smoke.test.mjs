import test from 'node:test';
import assert from 'node:assert/strict';

const base = 'https://minhati-ai-worker-v2.bilal00un.workers.dev';
const origin = 'https://bilal-a-hijazi.github.io';

test('production Worker health reports configured services and populated knowledge base', async () => {
  const response = await fetch(base + '/api/health', {
    headers: { origin },
    signal: AbortSignal.timeout(15000)
  });
  assert.equal(response.status, 200, 'health endpoint must respond successfully');
  const data = await response.json();
  assert.equal(data.ok, true);
  assert.equal(data.databaseConnected, true);
  assert.equal(data.knowledgeBase, true);
  assert.ok(Number(data.knowledgeCount) >= 19, 'knowledge base should contain the expanded references');
  assert.equal(data.assistantConfigured, true, 'Gemini must be configured');
  assert.equal(data.searchConfigured, true, 'web search provider must be configured');
});

test('page-fetch endpoint rejects unsupported schemes without fetching them', async () => {
  const response = await fetch(base + '/api/fetch-page', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ url: 'file:///etc/passwd' }),
    signal: AbortSignal.timeout(15000)
  });
  assert.equal(response.status, 400);
  const data = await response.json();
  assert.equal(data.ok, false);
});

test('page-fetch endpoint rejects private loopback addresses', async () => {
  const response = await fetch(base + '/api/fetch-page', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ url: 'http://127.0.0.1/' }),
    signal: AbortSignal.timeout(15000)
  });
  assert.equal(response.status, 400);
  const data = await response.json();
  assert.equal(data.ok, false);
});
