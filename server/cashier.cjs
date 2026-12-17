'use strict';

const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { createEndpoint } = require('../dev-server/hosted.cjs');
const { federatedCredential } = require('../dev-server/hosted-auth.cjs');
const { execute } = require('../dev-server/service.cjs');
const { projectId, databaseURL, host, productionReady, audience, account } = require('./production.cjs');

function productionCredential(env, oidc, request) {
  return federatedCredential({audience, account, check() {
    if (!productionReady(env)) throw Error('Invalid production deployment');
  }}, oidc, request);
}

let app;
function getApp() {
  app ||= initializeApp({ projectId, databaseURL, credential: productionCredential(process.env) }, 'pos-production');
  return app;
}

function deny() {
  throw Object.assign(Error('Denied'), {status:403});
}

// RTDB export preserves priorities and returns numeric maps. Reconstruct
// arrays using the Web SDK density test only within the two business paths.
function sdkValue(value) {
  if (!value || typeof value !== 'object') return value;
  const entries = Object.entries(value);
  let largest = -1;
  for (const [key, child] of entries) {
    if (key.startsWith('.')) throw Error('Unsupported Firebase metadata');
    largest = /^(0|[1-9]\d*)$/.test(key) ? Math.max(largest, Number(key)) : Infinity;
    value[key] = sdkValue(child);
  }
  return entries.length && largest < 2 * entries.length ? Object.assign([], value) : value;
}

async function commit(request, authorization, uid, operation, body) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) deny();
  async function read(path, etag=false) {
    const response = await request(databaseURL + path, {
      headers: {Authorization:authorization, ...(etag ? {'X-Firebase-ETag':'true'} : {})},
      redirect:'error', signal:AbortSignal.timeout(12000)
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw Error('Read failed');
    }
    return response;
  }
  // Refuse non-members before downloading any business records.
  const [allowed, role] = await Promise.all(['authorizedUsers','roles'].map(async key =>
    (await read('/access/' + key + '/' + uid + '.json')).json()));
  if (allowed !== true || role !== 'cashier') deny();

  // Role changes, manual backup removals and OP submissions can be outside
  // the POS write gate. Only a single root ETag covers all of them.
  const response = await read('/.json?format=export', true);
  const tag = response.headers.get('etag');
  if (!tag || tag === 'null_etag') {
    await response.body?.cancel();
    throw Error('Missing revision');
  }
  const root = JSON.parse(await response.text(), (key, value) => {
    if (typeof value === 'number' && (!Number.isFinite(value) ||
        (Number.isInteger(value) && !Number.isSafeInteger(value)))) throw Error('Unsafe number');
    return value;
  });
  if (!root?.pos || root.access?.authorizedUsers?.[uid] !== true || root.access.roles?.[uid] !== 'cashier') deny();
  // The domain layer uses the same local field names as the isolated demo.
  // Do not pass any legacy dev branches or other applications into it.
  const state = {access:root.access, 'pos-dev':sdkValue(root.pos), 'backup-dev':sdkValue(root.backup)};
  const result = execute(state, uid, operation, body);
  root.pos = state['pos-dev'];
  if (operation === 'close') root.backup = state['backup-dev'];
  // Conditional PUT cannot be combined with print=silent. Discard the
  // server's copy of the database on success and on version conflict.
  const written = await request(databaseURL + '/.json', {
    method:'PUT', redirect:'error', signal:AbortSignal.timeout(15000),
    headers:{Authorization:authorization, 'If-Match':tag, 'Content-Type':'application/json'},
    body:JSON.stringify(root)
  });
  await written.body?.cancel();
  if (written.status === 412) throw Object.assign(Error('Conflict'), {
    userMessage:'他端末で更新されました。最新状態を確認してください。'
  });
  if (!written.ok) throw Error('Save failed');
  return result;
}

function createProductionHandler(options = {}) {
  return createEndpoint({getApp, getAuth, ...options}, {
    projectId, databaseURL, ready:productionReady, commit,
    unavailable:'保存先に接続できません。最新状態を確認してください。',
    origin:headers => headers.host === host && headers.origin === 'https://' + host &&
      (!headers['sec-fetch-site'] || headers['sec-fetch-site'] === 'same-origin')
  });
}

module.exports = { createProductionHandler, productionCredential };
