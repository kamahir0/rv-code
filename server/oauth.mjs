import { randomBytes, timingSafeEqual } from 'node:crypto';

const STATE_COOKIE = 'dc_oauth_state';
const SESSION_COOKIE = 'dc_gh_session';

function parseCookies(cookieHeader = '') {
  const out = {};
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      // Skip malformed cookie values from unrelated apps on the same host
    }
  }
  return out;
}

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 65536) {
        req.destroy();
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function isSecureRequest(req) {
  return req.headers['x-forwarded-proto'] === 'https';
}

function formatCookie(name, value, { maxAge, secure }) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (maxAge !== undefined) parts.push(`Max-Age=${maxAge}`);
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function createOAuthHandler(options = {}) {
  const clientId = options.clientId ?? process.env.GITHUB_CLIENT_ID ?? '';
  const clientSecret = options.clientSecret ?? process.env.GITHUB_CLIENT_SECRET ?? '';
  const callbackUrl = options.callbackUrl ?? process.env.GITHUB_OAUTH_CALLBACK_URL ?? '';
  const fetchImpl = options.fetchImpl ?? fetch;
  const sessions = new Map();
  const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;

  function pruneExpiredSessions() {
    const now = Date.now();
    for (const [id, entry] of sessions.entries()) {
      if (now - Date.parse(entry.createdAt) > SESSION_TTL_MS) {
        sessions.delete(id);
      }
    }
  }

  const oauthWebEnabled = Boolean(clientId && clientSecret);
  const deviceFlowEnabled = Boolean(clientId);

  return async function handleAuthRequest(req, res, url) {
    const { pathname } = url;
    const secure = isSecureRequest(req);

    if (pathname === '/api/auth/config' && req.method === 'GET') {
      sendJson(res, 200, { oauthWebEnabled, deviceFlowEnabled, demoEnabled: true });
      return true;
    }

    if (pathname === '/api/auth/github/login' && req.method === 'GET') {
      if (!oauthWebEnabled) {
        sendJson(res, 501, { error: 'GitHub OAuth Web Flow is not configured on this server.' });
        return true;
      }
      const state = randomBytes(24).toString('hex');
      const authorize = new URL('https://github.com/login/oauth/authorize');
      authorize.searchParams.set('client_id', clientId);
      authorize.searchParams.set('scope', 'repo read:user');
      authorize.searchParams.set('state', state);
      if (callbackUrl) authorize.searchParams.set('redirect_uri', callbackUrl);

      res.writeHead(302, {
        Location: authorize.toString(),
        'Set-Cookie': formatCookie(STATE_COOKIE, state, { maxAge: 600, secure }),
        'Cache-Control': 'no-store',
      });
      res.end();
      return true;
    }

    if (pathname === '/api/auth/github/callback' && req.method === 'GET') {
      const code = url.searchParams.get('code') ?? '';
      const returnedState = url.searchParams.get('state') ?? '';
      const cookies = parseCookies(req.headers.cookie);
      const expectedState = cookies[STATE_COOKIE] ?? '';

      // CSRF 対策として Cookie の state とクエリの state を必ず定時間比較する。
      // 経緯: initial-pr-reviewer-app / テスト: rejects oauth callback when state cookie mismatches
      if (!returnedState || !expectedState || !safeEqual(returnedState, expectedState)) {
        sendJson(res, 400, { error: 'Invalid OAuth state parameter.' }, {
          'Set-Cookie': formatCookie(STATE_COOKIE, '', { maxAge: 0, secure }),
        });
        return true;
      }

      if (!code || !oauthWebEnabled) {
        sendJson(res, 400, { error: 'Missing authorization code or OAuth configuration.' });
        return true;
      }

      const tokenRes = await fetchImpl('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          ...(callbackUrl ? { redirect_uri: callbackUrl } : {}),
        }),
      });
      const tokenJson = await tokenRes.json();
      if (!tokenRes.ok || !tokenJson.access_token) {
        sendJson(res, 502, { error: tokenJson.error_description ?? 'Token exchange failed.' });
        return true;
      }

      pruneExpiredSessions();
      const sessionId = randomBytes(24).toString('hex');
      sessions.set(sessionId, {
        token: tokenJson.access_token,
        createdAt: new Date().toISOString(),
      });

      res.writeHead(302, {
        Location: '/?auth=ok',
        'Set-Cookie': [
          formatCookie(STATE_COOKIE, '', { maxAge: 0, secure }),
          formatCookie(SESSION_COOKIE, sessionId, { maxAge: 60 * 60 * 24 * 7, secure }),
        ],
        'Cache-Control': 'no-store',
      });
      res.end();
      return true;
    }

    if (pathname === '/api/auth/session' && req.method === 'GET') {
      const cookies = parseCookies(req.headers.cookie);
      const sessionId = cookies[SESSION_COOKIE];
      const session = sessionId ? sessions.get(sessionId) : undefined;
      if (!session) {
        sendJson(res, 401, { authenticated: false });
        return true;
      }
      sendJson(res, 200, { authenticated: true, token: session.token, createdAt: session.createdAt });
      return true;
    }

    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      const cookies = parseCookies(req.headers.cookie);
      const sessionId = cookies[SESSION_COOKIE];
      if (sessionId) sessions.delete(sessionId);
      sendJson(res, 200, { ok: true }, {
        'Set-Cookie': formatCookie(SESSION_COOKIE, '', { maxAge: 0, secure }),
      });
      return true;
    }

    if (pathname === '/api/auth/device/code' && req.method === 'POST') {
      if (!deviceFlowEnabled) {
        sendJson(res, 501, { error: 'GitHub Device Flow requires GITHUB_CLIENT_ID on the server.' });
        return true;
      }
      const upstream = await fetchImpl('https://github.com/login/device/code', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ client_id: clientId, scope: 'repo read:user' }),
      });
      const payload = await upstream.json();
      sendJson(res, upstream.status, payload);
      return true;
    }

    if (pathname === '/api/auth/device/poll' && req.method === 'POST') {
      if (!deviceFlowEnabled) {
        sendJson(res, 501, { error: 'GitHub Device Flow requires GITHUB_CLIENT_ID on the server.' });
        return true;
      }
      const raw = await readBody(req);
      let body;
      try {
        body = JSON.parse(raw || '{}');
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON request body.' });
        return true;
      }
      const { device_code: deviceCode } = body;
      if (!deviceCode) {
        sendJson(res, 400, { error: 'device_code is required.' });
        return true;
      }
      const upstream = await fetchImpl('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: clientId,
          device_code: deviceCode,
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
        }),
      });
      const payload = await upstream.json();
      sendJson(res, upstream.status, payload);
      return true;
    }

    return false;
  };
}
