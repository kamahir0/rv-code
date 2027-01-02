import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const STATE_COOKIE = 'dc_oauth_state';
const SESSION_COOKIE = 'dc_gh_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;
const REFRESH_LEEWAY_MS = 5 * 60 * 1000;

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

function deriveSessionKey(secret) {
  return createHash('sha256').update(`diffcode-session-v1:${secret}`).digest();
}

export function sealSession(payload, secret) {
  if (typeof secret !== 'string' || !secret.trim()) {
    throw new Error('Session secret must not be empty.');
  }
  const key = deriveSessionKey(secret);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${ciphertext.toString('base64url')}`;
}

export function unsealSession(cookieVal, secret, nowMs = Date.now()) {
  if (!secret || typeof cookieVal !== 'string') return null;
  const parts = cookieVal.split('.');
  // AES-256-GCM の認証タグ検証と exp 有効期限チェックで改ざん・破損・期限切れ Cookie を必ず拒否する。
  // 経緯: vercel-oauth-encrypted-cookie / テスト: rejects tampered or expired encrypted session cookie
  if (parts.length !== 4 || parts[0] !== 'v1') return null;
  try {
    const [, ivB64, tagB64, dataB64] = parts;
    const key = deriveSessionKey(secret);
    const iv = Buffer.from(ivB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    const data = Buffer.from(dataB64, 'base64url');
    if (iv.length !== 12 || tag.length !== 16) return null;

    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(plaintext);
    if (!parsed || typeof parsed.token !== 'string' || !parsed.token) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp <= nowMs) return null;
    return parsed;
  } catch {
    return null;
  }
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

async function readJsonBody(req) {
  // Vercel Serverless ランタイムは req.body を事前パースしてストリームを消費済みの場合がある。
  // 経緯: vercel-oauth-encrypted-cookie / テスト: handles vercel rewritten auth route and preparsed body
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) return JSON.parse(req.body.toString('utf8') || '{}');
    if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
    if (typeof req.body === 'object') return req.body;
  }
  const raw = await readBody(req);
  return JSON.parse(raw || '{}');
}

async function parseUpstreamJson(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function isSecureRequest(req) {
  const proto = req.headers['x-forwarded-proto'];
  return typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https';
}

function formatCookie(name, value, { maxAge, secure }) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (maxAge !== undefined) parts.push(`Max-Age=${maxAge}`);
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function createOAuthHandler(options = {}) {
  const clientId = String(options.clientId ?? process.env.GITHUB_CLIENT_ID ?? '').trim();
  const clientSecret = options.clientSecret ?? process.env.GITHUB_CLIENT_SECRET ?? '';
  const callbackUrl = options.callbackUrl ?? process.env.GITHUB_OAUTH_CALLBACK_URL ?? '';
  const rawSessionSecret = options.sessionSecret ?? process.env.SESSION_SECRET ?? '';
  const sessionSecret = (typeof rawSessionSecret === 'string' ? rawSessionSecret.trim() : '') || clientSecret;
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;

  const oauthWebEnabled = Boolean(clientId && clientSecret);
  const deviceFlowEnabled = Boolean(clientId);

  return async function handleAuthRequest(req, res, url) {
    const { pathname } = url;
    const secure = isSecureRequest(req);

    if (pathname === '/api/auth/config' && req.method === 'GET') {
      sendJson(res, 200, {
        oauthWebEnabled,
        deviceFlowEnabled,
        demoEnabled: true,
        oauthClientId: clientId || null,
      });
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
      const tokenJson = await parseUpstreamJson(tokenRes);
      if (!tokenRes.ok || !tokenJson?.access_token) {
        sendJson(res, 502, {
          error: tokenJson?.error_description ?? 'Token exchange failed or invalid response from GitHub.',
        });
        return true;
      }

      const nowMs = now();
      const tokenExpiresAt =
        typeof tokenJson.expires_in === 'number' && tokenJson.expires_in > 0
          ? nowMs + tokenJson.expires_in * 1000
          : undefined;
      const sealed = sealSession(
        {
          token: tokenJson.access_token,
          ...(typeof tokenJson.refresh_token === 'string' && tokenJson.refresh_token
            ? { refreshToken: tokenJson.refresh_token }
            : {}),
          ...(tokenExpiresAt ? { tokenExpiresAt } : {}),
          createdAt: new Date(nowMs).toISOString(),
          exp: nowMs + SESSION_TTL_MS,
        },
        sessionSecret,
      );

      res.writeHead(302, {
        Location: '/?auth=ok',
        'Set-Cookie': [
          formatCookie(STATE_COOKIE, '', { maxAge: 0, secure }),
          formatCookie(SESSION_COOKIE, sealed, { maxAge: SESSION_TTL_SECONDS, secure }),
        ],
        'Cache-Control': 'no-store',
      });
      res.end();
      return true;
    }

    async function refreshSessionToken(session) {
      if (!oauthWebEnabled || !session?.refreshToken) return null;
      const refreshRes = await fetchImpl('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'refresh_token',
          refresh_token: session.refreshToken,
        }),
      });
      const refreshJson = await parseUpstreamJson(refreshRes);
      if (!refreshRes.ok || !refreshJson?.access_token) return null;
      const nowMs = now();
      const nextPayload = {
        token: refreshJson.access_token,
        refreshToken:
          typeof refreshJson.refresh_token === 'string' && refreshJson.refresh_token
            ? refreshJson.refresh_token
            : session.refreshToken,
        ...(typeof refreshJson.expires_in === 'number' && refreshJson.expires_in > 0
          ? { tokenExpiresAt: nowMs + refreshJson.expires_in * 1000 }
          : {}),
        createdAt: new Date(nowMs).toISOString(),
        exp: nowMs + SESSION_TTL_MS,
      };
      return {
        payload: nextPayload,
        sealed: sealSession(nextPayload, sessionSecret),
      };
    }

    if (pathname === '/api/auth/session' && req.method === 'GET') {
      const cookies = parseCookies(req.headers.cookie);
      // メモリ Map に依存せず、AES-256-GCM 暗号化 Cookie から別インスタンスでもセッションを復元する。
      // 経緯: vercel-oauth-encrypted-cookie / テスト: restores oauth session across separate handler instances via encrypted cookie
      const nowMs = now();
      const session = unsealSession(cookies[SESSION_COOKIE], sessionSecret, nowMs);
      if (!session) {
        sendJson(res, 401, { authenticated: false });
        return true;
      }
      if (
        session.refreshToken &&
        typeof session.tokenExpiresAt === 'number' &&
        session.tokenExpiresAt - nowMs < REFRESH_LEEWAY_MS
      ) {
        const refreshed = await refreshSessionToken(session);
        if (refreshed) {
          sendJson(
            res,
            200,
            {
              authenticated: true,
              token: refreshed.payload.token,
              createdAt: refreshed.payload.createdAt,
            },
            {
              'Set-Cookie': formatCookie(SESSION_COOKIE, refreshed.sealed, {
                maxAge: SESSION_TTL_SECONDS,
                secure,
              }),
            },
          );
          return true;
        }
      }
      sendJson(res, 200, { authenticated: true, token: session.token, createdAt: session.createdAt });
      return true;
    }

    if (pathname === '/api/auth/refresh' && req.method === 'POST') {
      const cookies = parseCookies(req.headers.cookie);
      const session = unsealSession(cookies[SESSION_COOKIE], sessionSecret, now());
      if (!session) {
        sendJson(res, 401, { authenticated: false, error: 'Session expired.' });
        return true;
      }
      let body = {};
      try {
        body = (await readJsonBody(req)) ?? {};
      } catch {
        body = {};
      }
      const currentToken = typeof body?.currentToken === 'string' ? body.currentToken : '';
      if (currentToken && session.token !== currentToken) {
        sendJson(res, 200, {
          authenticated: true,
          token: session.token,
          createdAt: session.createdAt,
          refreshed: true,
        });
        return true;
      }
      const refreshed = await refreshSessionToken(session);
      if (!refreshed) {
        sendJson(res, 401, { authenticated: false, error: 'Token refresh failed.' });
        return true;
      }
      sendJson(
        res,
        200,
        {
          authenticated: true,
          token: refreshed.payload.token,
          createdAt: refreshed.payload.createdAt,
          refreshed: true,
        },
        {
          'Set-Cookie': formatCookie(SESSION_COOKIE, refreshed.sealed, {
            maxAge: SESSION_TTL_SECONDS,
            secure,
          }),
        },
      );
      return true;
    }

    if (pathname === '/api/auth/logout' && req.method === 'POST') {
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
      const payload = await parseUpstreamJson(upstream);
      if (!payload) {
        sendJson(res, 502, { error: 'Invalid response from GitHub.' });
        return true;
      }
      sendJson(res, upstream.status, payload);
      return true;
    }

    if (pathname === '/api/auth/device/poll' && req.method === 'POST') {
      if (!deviceFlowEnabled) {
        sendJson(res, 501, { error: 'GitHub Device Flow requires GITHUB_CLIENT_ID on the server.' });
        return true;
      }
      let body;
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON request body.' });
        return true;
      }
      const { device_code: deviceCode } = body ?? {};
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
      const payload = await parseUpstreamJson(upstream);
      if (!payload) {
        sendJson(res, 502, { error: 'Invalid response from GitHub.' });
        return true;
      }
      sendJson(res, upstream.status, payload);
      return true;
    }

    return false;
  };
}

export function createVercelAuthHandler(options = {}) {
  const handleAuth = createOAuthHandler(options);

  return async function vercelAuthHandler(req, res) {
    try {
      const host = req.headers.host ?? 'localhost';
      const proto = isSecureRequest(req) ? 'https' : 'http';
      const parsed = new URL(req.url ?? '/api/auth', `${proto}://${host}`);
      const route = parsed.searchParams.get('__route');
      if (route !== null) {
        parsed.searchParams.delete('__route');
        const normalized = route.replace(/^\/+/, '');
        parsed.pathname = normalized ? `/api/auth/${normalized}` : '/api/auth';
      }
      const handled = await handleAuth(req, res, parsed);
      if (!handled) {
        sendJson(res, 404, { error: 'Auth endpoint not found.' });
      }
    } catch (err) {
      console.error('Vercel auth handler error:', err);
      if (!res.headersSent) {
        sendJson(res, 500, { error: 'Internal server error' });
      }
    }
  };
}
