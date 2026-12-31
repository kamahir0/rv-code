import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOAuthHandler } from '../server/oauth.mjs';

function createMockRes() {
  let status = 200;
  let headers = {};
  let body = '';
  return {
    get status() {
      return status;
    },
    get headers() {
      return headers;
    },
    get body() {
      return body;
    },
    writeHead(s, h = {}) {
      status = s;
      headers = h;
    },
    end(chunk = '') {
      body += chunk;
    },
  };
}

test('redirects to github authorize with state cookie', async () => {
  const handler = createOAuthHandler({
    clientId: 'cid_test',
    clientSecret: 'csecret_test',
    callbackUrl: 'http://localhost:8787/api/auth/github/callback',
  });
  const req = { method: 'GET', headers: {} };
  const res = createMockRes();
  const url = new URL('http://localhost:8787/api/auth/github/login');

  await handler(req, res, url);
  assert.equal(res.status, 302);
  assert.match(String(res.headers.Location), /^https:\/\/github\.com\/login\/oauth\/authorize\?/);
  assert.match(String(res.headers['Set-Cookie']), /dc_oauth_state=/);
  assert.match(String(res.headers['Set-Cookie']), /HttpOnly/);
});

test('rejects oauth callback when state cookie mismatches', async () => {
  let tokenExchangeCalled = false;
  const handler = createOAuthHandler({
    clientId: 'cid_test',
    clientSecret: 'csecret_test',
    fetchImpl: async () => {
      tokenExchangeCalled = true;
      return new Response(JSON.stringify({ access_token: 'tok' }), { status: 200 });
    },
  });
  const req = { method: 'GET', headers: { cookie: 'dc_oauth_state=expected_state' } };
  const res = createMockRes();
  const url = new URL('http://localhost:8787/api/auth/github/callback?code=abc&state=wrong_state');

  await handler(req, res, url);
  assert.equal(res.status, 400);
  assert.equal(tokenExchangeCalled, false);
});
