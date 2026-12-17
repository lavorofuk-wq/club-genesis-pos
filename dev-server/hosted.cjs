'use strict';

const { execute } = require('./service.cjs');

const PROJECT = 'club-genesis-pos-dev';
const DATABASE = 'https://club-genesis-pos-dev-default-rtdb.asia-southeast1.firebasedatabase.app';
const MAX_REQUEST = 65536;
const DENIED = 'この操作の利用権限がありません。';
const UNAVAILABLE = '開発環境に接続できません。最新状態を確認してください。';
const CONFLICT = '他端末で更新されました。最新状態を確認してください。';
const INVALID_SESSION = new Set([
  'auth/id-token-expired', 'auth/id-token-revoked', 'auth/invalid-id-token',
  'auth/argument-error', 'auth/invalid-uid', 'auth/mismatching-tenant-id',
  'auth/user-disabled', 'auth/user-not-found'
]);

// This entry point must remain inert if bundled with any other deployment.
// Neither the target database nor a redirect can be chosen by a caller.
function previewReady(env, config) {
  return env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'dev' &&
    !env.FIREBASE_AUTH_EMULATOR_HOST && !env.FIREBASE_DATABASE_EMULATOR_HOST &&
    config.projectId === PROJECT && config.databaseURL === DATABASE;
}

function validOrigin(headers, env) {
  const host = headers.host;
  return typeof host === 'string' && !!host && [env.VERCEL_BRANCH_URL, env.VERCEL_URL].includes(host) &&
    headers.origin === 'https://' + host &&
    (!headers['sec-fetch-site'] || headers['sec-fetch-site'] === 'same-origin');
}

function send(res, status, value) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(value));
}

// Vercel normally parses application/json. Also support plain Node requests.
async function readBody(req) {
  if (Number(req.headers['content-length']) > MAX_REQUEST) return null;
  let body = req.body;
  if (body === undefined) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_REQUEST) return null;
      chunks.push(chunk);
    }
    body = Buffer.concat(chunks);
  }
  if (Buffer.isBuffer(body) || typeof body === 'string') body = JSON.parse(body.toString());
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Buffer.byteLength(JSON.stringify(body)) > MAX_REQUEST) return null;
  return body;
}

function verificationFailure(error) {
  const code = error?.code;
  // Admin SDK 14 also wraps public-key fetch failures as argument errors.
  if (code === 'auth/argument-error' && /^(Error fetching public keys|Error while making request:)/.test(error.message))
    return 'cashier.auth.public-keys';
  if (INVALID_SESSION.has(code)) return null;
  if (code === 'auth/insufficient-permission') return 'cashier.auth.permission';
  if (code === 'app/invalid-credential' || code === 'auth/invalid-credential') return 'cashier.auth.credential';
  if (code === 'app/network-error' || code === 'app/network-timeout') return 'cashier.auth.network';
  return 'cashier.auth.unavailable';
}

async function verifiedUid(auth, token, logError, projectId) {
  let decoded;
  try {
    decoded = await auth.verifyIdToken(token, true);
  } catch (error) {
    const failure = verificationFailure(error);
    if (!failure) return null;
    // Never log the SDK message, token, claims or raw error code.
    logError(failure);
    throw error;
  }
  if (decoded.aud !== projectId || decoded.iss !== 'https://securetoken.google.com/' + projectId ||
      !decoded.uid || decoded.uid !== decoded.sub) return null;
  return decoded.uid;
}

function createHandler(options) {
  return createEndpoint(options, {
    projectId: PROJECT, databaseURL: DATABASE, ready: previewReady,
    origin: validOrigin, commit: commitPreview
  });
}

function createEndpoint({ config, getApp, getAuth, env = process.env, request = fetch, logError = console.error }, target) {
  const unavailable = target.unavailable || UNAVAILABLE;
  return async function cashier(req, res) {
    const reject = (status, message = DENIED) => send(res, status, { message });
    if (!target.ready(env, config)) return reject(503, unavailable);
    if (req.method !== 'POST') return reject(405);
    if (!target.origin(req.headers, env)) return reject(403);
    const route = /^\/api\/cashier\?operation=(close|payment|export)$/.exec(req.url);
    if (!route) return reject(400);
    if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'])) return reject(415);
    const bearer = /^Bearer ([^\s,]{1,8192})$/.exec(req.headers.authorization);
    if (!bearer) return reject(401);
    const body = await readBody(req).catch(() => null);
    if (!body) return reject(400, '入力内容を確認してください。');

    try {
      const app = await getApp();
      if (app.options.projectId !== target.projectId || app.options.databaseURL !== target.databaseURL)
        return reject(503, unavailable);
      const uid = await verifiedUid(getAuth(app), bearer[1], logError, target.projectId);
      if (!uid) return reject(401, 'ログイン状態を確認してください。');

      const token = await app.options.credential.getAccessToken();
      if (!token.access_token) return reject(503, unavailable);
      const result = await target.commit(request, 'Bearer ' + token.access_token, uid, route[1], body);
      return send(res, 200, result);
    } catch (error) {
      if (error.status === 403) return reject(403);
      if (error.userMessage) return reject(409, error.userMessage);
      return reject(503, unavailable);
    }
  };
}

async function commitPreview(request, authorization, uid, operation, body) {
  const url = DATABASE + '/.json';
  const before = await request(url, {
    headers: { Authorization: authorization, 'X-Firebase-ETag': 'true' },
    redirect: 'error', signal: AbortSignal.timeout(8000)
  });
  const tag = before.headers.get('etag');
  if (!before.ok || !tag) {
    await before.body?.cancel();
    throw Error('Database unavailable');
  }

  // Read role, live receipts, backup and previous submission in the same
  // revision. A concurrent role change or close must abort the whole write.
  const root = await before.json();
  const result = execute(root, uid, operation, body);
  const written = await request(url, {
    method: 'PUT', redirect: 'error', signal: AbortSignal.timeout(12000),
    headers: { Authorization: authorization, 'Content-Type': 'application/json', 'If-Match': tag },
    body: JSON.stringify(root)
  });
  // Firebase returns the entire tree on both success and version conflict.
  // Never forward that response or retry with a different closing day.
  await written.body?.cancel();
  if (written.status === 412) throw Object.assign(Error('Conflict'), {userMessage: CONFLICT});
  if (!written.ok) throw Error('Save failed');
  return result;
}

module.exports = { createHandler, createEndpoint };
