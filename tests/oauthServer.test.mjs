import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOAuthHandler, createVercelAuthHandler, sealSession } from '../server/oauth.mjs';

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

test('restores oauth session across separate handler instances via encrypted cookie', async () => {
  const fixedNow = Date.parse('2027-01-01T10:00:00Z');
  const handlerA = createOAuthHandler({
    clientId: 'cid_test',
    clientSecret: 'csecret_test',
    sessionSecret: 'shared_session_secret',
    now: () => fixedNow,
    fetchImpl: async () =>
      new Response(JSON.stringify({ access_token: 'gho_serverless_token' }), { status: 200 }),
  });

  const cbRes = createMockRes();
  await handlerA(
    {
      method: 'GET',
      headers: { cookie: 'dc_oauth_state=valid_state', 'x-forwarded-proto': 'https' },
    },
    cbRes,
    new URL('https://diffcode.vercel.app/api/auth/github/callback?code=c1&state=valid_state'),
  );
  assert.equal(cbRes.status, 302);
  const cookies = cbRes.headers['Set-Cookie'];
  const sessionCookie = cookies.find((c) => c.startsWith('dc_gh_session='));
  assert.ok(sessionCookie, 'expected dc_gh_session Set-Cookie');
  assert.match(sessionCookie, /HttpOnly/);
  assert.match(sessionCookie, /Secure/);
  const cookiePair = sessionCookie.split(';')[0];

  // Brand-new handler instance simulating a separate Vercel serverless invocation
  const handlerB = createOAuthHandler({
    clientId: 'cid_test',
    clientSecret: 'csecret_test',
    sessionSecret: 'shared_session_secret',
    now: () => fixedNow + 1000,
  });
  const sessRes = createMockRes();
  await handlerB(
    { method: 'GET', headers: { cookie: cookiePair } },
    sessRes,
    new URL('https://diffcode.vercel.app/api/auth/session'),
  );
  assert.equal(sessRes.status, 200);
  const payload = JSON.parse(sessRes.body);
  assert.equal(payload.authenticated, true);
  // Also verify empty sessionSecret ('') falls back cleanly to clientSecret instead of failing
  const handlerFallback = createOAuthHandler({
    clientId: 'cid_test',
    clientSecret: 'csecret_test',
    sessionSecret: '',
    now: () => fixedNow,
    fetchImpl: async () =>
      new Response(JSON.stringify({ access_token: 'gho_fallback_ok' }), { status: 200 }),
  });
  const fbCbRes = createMockRes();
  await handlerFallback(
    { method: 'GET', headers: { cookie: 'dc_oauth_state=st', 'x-forwarded-proto': 'https' } },
    fbCbRes,
    new URL('https://diffcode.vercel.app/api/auth/github/callback?code=c2&state=st'),
  );
  const fbCookie = fbCbRes.headers['Set-Cookie'].find((c) => c.startsWith('dc_gh_session=')).split(';')[0];
  const fbSessRes = createMockRes();
  await handlerFallback(
    { method: 'GET', headers: { cookie: fbCookie } },
    fbSessRes,
    new URL('https://diffcode.vercel.app/api/auth/session'),
  );
  assert.equal(fbSessRes.status, 200);
  assert.equal(JSON.parse(fbSessRes.body).token, 'gho_fallback_ok');

  assert.equal(payload.token, 'gho_serverless_token');
});

test('rejects tampered or expired encrypted session cookie', async () => {
  const fixedNow = Date.parse('2027-01-01T10:00:00Z');
  const handler = createOAuthHandler({
    clientId: 'cid_test',
    clientSecret: 'csecret_test',
    sessionSecret: 'secret_one',
    now: () => fixedNow,
  });

  const valid = sealSession(
    { token: 'gho_ok', createdAt: new Date(fixedNow).toISOString(), exp: fixedNow + 60_000 },
    'secret_one',
  );
  const parts = valid.split('.');
  const tamperedBuf = Buffer.from(parts[3], 'base64url');
  tamperedBuf[0] ^= 0xff;
  const tampered = `${parts[0]}.${parts[1]}.${parts[2]}.${tamperedBuf.toString('base64url')}`;

  for (const badCookie of [
    `dc_gh_session=${encodeURIComponent(tampered)}`,
    `dc_gh_session=${encodeURIComponent(
      sealSession({ token: 'gho_wrong_key', createdAt: '', exp: fixedNow + 60_000 }, 'secret_two'),
    )}`,
    `dc_gh_session=${encodeURIComponent(
      sealSession({ token: 'gho_expired', createdAt: '', exp: fixedNow - 1 }, 'secret_one'),
    )}`,
    'dc_gh_session=invalid-format',
  ]) {
    const res = createMockRes();
    await handler(
      { method: 'GET', headers: { cookie: badCookie } },
      res,
      new URL('https://diffcode.vercel.app/api/auth/session'),
    );
    assert.equal(res.status, 401);
    assert.equal(JSON.parse(res.body).authenticated, false);
  }
});

test('handles vercel rewritten auth route and preparsed body', async () => {
  let polledCode = '';
  const vercelHandler = createVercelAuthHandler({
    clientId: 'cid_test',
    clientSecret: 'csecret_test',
    fetchImpl: async (_url, init) => {
      const sent = JSON.parse(String(init?.body ?? '{}'));
      polledCode = sent.device_code;
      return new Response(JSON.stringify({ access_token: 'gho_device_ok' }), { status: 200 });
    },
  });

  // Callback route via __route rewrite preserving code/state query params
  const cbRes = createMockRes();
  await vercelHandler(
    {
      method: 'GET',
      url: '/api/auth?__route=github/callback&code=abc&state=s1',
      headers: { host: 'diffcode.vercel.app', cookie: 'dc_oauth_state=s1', 'x-forwarded-proto': 'https' },
    },
    cbRes,
  );
  assert.equal(cbRes.status, 302);
  assert.equal(cbRes.headers.Location, '/?auth=ok');

  // Device poll POST with Vercel pre-parsed req.body object (no Node stream!)
  const pollRes = createMockRes();
  await vercelHandler(
    {
      method: 'POST',
      url: '/api/auth?__route=device/poll',
      headers: { host: 'diffcode.vercel.app', 'x-forwarded-proto': 'https' },
      body: { device_code: 'dev123' },
    },
    pollRes,
  );
  assert.equal(pollRes.status, 200);
  assert.equal(polledCode, 'dev123');
  assert.equal(JSON.parse(pollRes.body).access_token, 'gho_device_ok');
});

test('returns public oauth client id in auth config without secrets', async () => {
  const configured = createOAuthHandler({
    clientId: 'cid_test',
    clientSecret: 'csecret_test',
    sessionSecret: 'ssecret_test',
  });
  const resA = createMockRes();
  await configured(
    { method: 'GET', headers: {} },
    resA,
    new URL('https://rv-code.vercel.app/api/auth/config'),
  );
  assert.equal(resA.status, 200);
  assert.equal(resA.body.includes('csecret_test'), false);
  assert.equal(resA.body.includes('ssecret_test'), false);
  assert.deepEqual(JSON.parse(resA.body), {
    oauthWebEnabled: true,
    deviceFlowEnabled: true,
    demoEnabled: true,
    oauthClientId: 'cid_test',
  });

  const unconfigured = createOAuthHandler({ clientId: '   ', clientSecret: '' });
  const resB = createMockRes();
  await unconfigured(
    { method: 'GET', headers: {} },
    resB,
    new URL('https://rv-code.vercel.app/api/auth/config'),
  );
  assert.equal(resB.status, 200);
  assert.deepEqual(JSON.parse(resB.body), {
    oauthWebEnabled: false,
    deviceFlowEnabled: false,
    demoEnabled: true,
    oauthClientId: null,
  });
});

test('refreshes expiring oauth token via refresh_token and syncs newer cookie token', async () => {
  let fixedNow = 1_750_000_000_000;
  let callIndex = 0;
  const handler = createOAuthHandler({
    clientId: 'cid_test',
    clientSecret: 'csecret_test',
    sessionSecret: 'ssecret_test',
    now: () => fixedNow,
    fetchImpl: async (_url, init) => {
      callIndex++;
      const body = JSON.parse(String(init?.body ?? '{}'));
      if (callIndex === 1) {
        return new Response(
          JSON.stringify({
            access_token: 'ghu_first',
            refresh_token: 'ghr_first',
            expires_in: 28800,
          }),
          { status: 200 },
        );
      }
      assert.equal(body.grant_type, 'refresh_token');
      assert.equal(body.refresh_token, 'ghr_first');
      return new Response(
        JSON.stringify({
          access_token: 'ghu_second',
          refresh_token: 'ghr_second',
          expires_in: 28800,
        }),
        { status: 200 },
      );
    },
  });

  // 1. Callback seals token + refreshToken
  const cbRes = createMockRes();
  await handler(
    {
      method: 'GET',
      headers: { cookie: 'dc_oauth_state=st1', 'x-forwarded-proto': 'https' },
    },
    cbRes,
    new URL('https://rv-code.vercel.app/api/auth/github/callback?code=c1&state=st1'),
  );
  assert.equal(cbRes.status, 302);
  const cookies = Array.isArray(cbRes.headers['Set-Cookie']) ? cbRes.headers['Set-Cookie'] : [];
  const sessionCookie = cookies.find((c) => c.startsWith('dc_gh_session='))?.split(';')[0] ?? '';
  assert.ok(sessionCookie);

  // 2. POST /api/auth/refresh with stale client token returns cookie token without hitting GitHub
  const syncRes = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { cookie: sessionCookie, 'x-forwarded-proto': 'https' },
      body: { currentToken: 'ghu_older_tab' },
    },
    syncRes,
    new URL('https://rv-code.vercel.app/api/auth/refresh'),
  );
  assert.equal(syncRes.status, 200);
  assert.equal(JSON.parse(syncRes.body).token, 'ghu_first');
  assert.equal(callIndex, 1);

  // 3. POST /api/auth/refresh with matching currentToken refreshes via GitHub refresh_token
  fixedNow += 28_700_000;
  const refRes = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { cookie: sessionCookie, 'x-forwarded-proto': 'https' },
      body: { currentToken: 'ghu_first' },
    },
    refRes,
    new URL('https://rv-code.vercel.app/api/auth/refresh'),
  );
  assert.equal(refRes.status, 200);
  assert.equal(JSON.parse(refRes.body).token, 'ghu_second');
  assert.equal(callIndex, 2);
});
