/**
 * Minimal stand-in for the Supabase Auth (GoTrue) REST API, used by the
 * Playwright e2e suite so the authentication full-loop test can run
 * offline/deterministically without a real Supabase project. Implements
 * only the endpoints `@supabase/auth-js` calls from this app:
 * POST /auth/v1/token?grant_type=password|refresh_token, GET /auth/v1/user,
 * POST /auth/v1/logout, and the admin POST /auth/v1/invite (which creates the
 * invited user with the test password, so a test can then sign in as them).
 * It also stands in for Supabase's OAuth 2.1 server, which signs people in to
 * the MCP server: discovery, dynamic registration, authorize, consent, token.
 * Set SUPABASE_URL to a real project to bypass this
 * and exercise the real Supabase full loop instead (see playwright.config.ts).
 */
const http = require('http');
const crypto = require('crypto');

const PORT = Number(process.env.PORT ?? 54331);
const TEST_EMAIL = process.env.E2E_TEST_EMAIL ?? 'e2e@atlaslineage.test';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD ?? 'Test-Password-123!';

// Where the app runs: Supabase's Site URL, which the consent page's address is built from.
const SITE_URL = process.env.SITE_URL ?? 'http://localhost:5173';

const users = new Map([[TEST_EMAIL, { id: crypto.randomUUID(), email: TEST_EMAIL, password: TEST_PASSWORD }]]);
// accessToken/refreshToken -> user email, so /user and /logout can resolve identity
const accessTokens = new Map();
const refreshTokens = new Map();

function issueSession(user) {
  const accessToken = crypto.randomBytes(24).toString('hex');
  const refreshToken = crypto.randomBytes(24).toString('hex');
  accessTokens.set(accessToken, user.email);
  refreshTokens.set(refreshToken, user.email);
  return {
    access_token: accessToken,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: refreshToken,
    user: toGoTrueUser(user),
  };
}

// OAuth server: client id -> registered client; authorization id -> pending request; code -> approved request
const oauthClients = new Map();
const authorizations = new Map();
const oauthCodes = new Map();
const oauthRefreshTokens = new Map();

/** Like Supabase's, a token for an OAuth client is a JWT that names the client (unsigned here). */
function issueOAuthTokens(user, clientId) {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const claims = { sub: user.id, email: user.email, client_id: clientId, exp, jti: crypto.randomUUID() };
  const accessToken = `${part({ alg: 'none' })}.${part(claims)}.mock`;
  const refreshToken = crypto.randomBytes(24).toString('hex');
  accessTokens.set(accessToken, user.email);
  oauthRefreshTokens.set(refreshToken, { email: user.email, clientId });
  return { access_token: accessToken, token_type: 'bearer', expires_in: 3600, refresh_token: refreshToken, scope: 'email' };
}

function toGoTrueUser(user) {
  const now = new Date().toISOString();
  return {
    id: user.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: user.email,
    email_confirmed_at: now,
    confirmed_at: now,
    last_sign_in_at: now,
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: {},
    identities: [],
    created_at: now,
    updated_at: now,
  };
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) });
  res.end(payload);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

async function readFormBody(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return Object.fromEntries(new URLSearchParams(raw));
}

function redirectWith(uri, params) {
  const url = new URL(uri);
  for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
  return url.href;
}

function bearerToken(req) {
  const header = req.headers['authorization'];
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice('Bearer '.length);
}

/** Answers the OAuth server's endpoints; false when the request is not for one of them. */
async function handleOAuth(req, res, url) {
  const issuer = `http://localhost:${PORT}/auth/v1`;
  const route = `${req.method} ${url.pathname}`;

  if (route === 'GET /.well-known/oauth-authorization-server/auth/v1') {
    sendJson(res, 200, {
      issuer,
      authorization_endpoint: `${issuer}/oauth/authorize`,
      token_endpoint: `${issuer}/oauth/token`,
      registration_endpoint: `${issuer}/oauth/clients/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['openid', 'profile', 'email'],
    });
    return true;
  }

  if (route === 'POST /auth/v1/oauth/clients/register') {
    const client = { ...(await readJsonBody(req)), client_id: crypto.randomUUID(), token_endpoint_auth_method: 'none' };
    oauthClients.set(client.client_id, client);
    sendJson(res, 201, client);
    return true;
  }

  if (route === 'GET /auth/v1/oauth/authorize') {
    const query = Object.fromEntries(url.searchParams);
    const client = oauthClients.get(query.client_id);
    if (!client || !client.redirect_uris.includes(query.redirect_uri) || query.code_challenge_method !== 'S256') {
      sendJson(res, 400, { msg: 'invalid authorization request', error_code: 'validation_failed' });
      return true;
    }
    const id = crypto.randomBytes(16).toString('hex');
    authorizations.set(id, { client, query });
    res.writeHead(302, { Location: `${SITE_URL}/oauth/consent?authorization_id=${id}` });
    res.end();
    return true;
  }

  const consent = /^\/auth\/v1\/oauth\/authorizations\/([^/]+)(\/consent)?$/.exec(url.pathname);
  if (consent) {
    const user = users.get(accessTokens.get(bearerToken(req)));
    const authorization = authorizations.get(consent[1]);
    if (!user) sendJson(res, 401, { msg: 'invalid JWT', error_code: 'bad_jwt' });
    else if (!authorization) sendJson(res, 404, { msg: 'authorization not found', error_code: 'oauth_authorization_not_found' });
    else if (!consent[2]) {
      sendJson(res, 200, {
        authorization_id: consent[1],
        redirect_uri: authorization.query.redirect_uri,
        client: { id: authorization.client.client_id, name: authorization.client.client_name },
        user: { id: user.id, email: user.email },
        scope: authorization.query.scope ?? 'email',
      });
    } else {
      const { action } = await readJsonBody(req);
      const { redirect_uri: uri, state } = authorization.query;
      authorizations.delete(consent[1]);
      if (action === 'approve') {
        const code = crypto.randomBytes(16).toString('hex');
        oauthCodes.set(code, { ...authorization, user });
        sendJson(res, 200, { redirect_url: redirectWith(uri, { code, state }) });
      } else {
        sendJson(res, 200, { redirect_url: redirectWith(uri, { error: 'access_denied', state }) });
      }
    }
    return true;
  }

  if (route === 'POST /auth/v1/oauth/token') {
    const body = await readFormBody(req);
    if (body.grant_type === 'refresh_token') {
      const grant = oauthRefreshTokens.get(body.refresh_token);
      oauthRefreshTokens.delete(body.refresh_token);
      if (grant) sendJson(res, 200, issueOAuthTokens(users.get(grant.email), grant.clientId));
      else sendJson(res, 400, { error: 'invalid_grant' });
      return true;
    }
    const grant = oauthCodes.get(body.code);
    oauthCodes.delete(body.code);
    const challenge = crypto.createHash('sha256').update(body.code_verifier ?? '').digest('base64url');
    if (grant && grant.client.client_id === body.client_id && grant.query.code_challenge === challenge) {
      sendJson(res, 200, issueOAuthTokens(grant.user, body.client_id));
    } else {
      sendJson(res, 400, { error: 'invalid_grant' });
    }
    return true;
  }

  return false;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    return sendJson(res, 200, { status: 'ok' });
  }

  if (await handleOAuth(req, res, url)) return;

  if (req.method === 'POST' && url.pathname === '/auth/v1/token') {
    const grantType = url.searchParams.get('grant_type');
    const body = await readJsonBody(req).catch(() => null);
    if (!body) return sendJson(res, 400, { msg: 'Invalid request body', error_code: 'bad_json' });

    if (grantType === 'password') {
      const user = users.get(body.email);
      if (!user || user.password !== body.password) {
        return sendJson(res, 400, { msg: 'Invalid login credentials', error_code: 'invalid_credentials' });
      }
      return sendJson(res, 200, issueSession(user));
    }

    if (grantType === 'refresh_token') {
      const email = refreshTokens.get(body.refresh_token);
      const user = email ? users.get(email) : undefined;
      if (!user) {
        return sendJson(res, 400, { msg: 'Invalid Refresh Token: Refresh Token Not Found', error_code: 'refresh_token_not_found' });
      }
      refreshTokens.delete(body.refresh_token);
      return sendJson(res, 200, issueSession(user));
    }

    return sendJson(res, 400, { msg: `Unsupported grant_type: ${grantType}`, error_code: 'unsupported_grant_type' });
  }

  if (req.method === 'GET' && url.pathname === '/auth/v1/user') {
    const token = bearerToken(req);
    const email = token ? accessTokens.get(token) : undefined;
    const user = email ? users.get(email) : undefined;
    if (!user) return sendJson(res, 401, { msg: 'invalid claim: missing sub claim', error_code: 'bad_jwt' });
    return sendJson(res, 200, toGoTrueUser(user));
  }

  if (req.method === 'POST' && url.pathname === '/auth/v1/invite') {
    const body = await readJsonBody(req).catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.toLowerCase() : '';
    if (!email) return sendJson(res, 400, { msg: 'email is required', error_code: 'validation_failed' });
    if (users.has(email)) {
      return sendJson(res, 422, { msg: 'A user with this email address has already been registered', error_code: 'email_exists' });
    }
    const user = { id: crypto.randomUUID(), email, password: TEST_PASSWORD };
    users.set(email, user);
    return sendJson(res, 200, toGoTrueUser(user));
  }

  if (req.method === 'POST' && url.pathname === '/auth/v1/logout') {
    const token = bearerToken(req);
    if (token) {
      const email = accessTokens.get(token);
      accessTokens.delete(token);
      if (email) {
        for (const [rt, rtEmail] of refreshTokens) {
          if (rtEmail === email) refreshTokens.delete(rt);
        }
      }
    }
    res.writeHead(204);
    return res.end();
  }

  sendJson(res, 404, { msg: `Not found: ${req.method} ${url.pathname}`, error_code: 'not_found' });
});

server.listen(PORT, () => {
  console.log(`[mock-supabase] listening on http://localhost:${PORT} (test user: ${TEST_EMAIL})`);
});
