'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { createHandler } = require('../dev-server/hosted.cjs');
const { confirm, dayData, day } = require('./helpers/cashier-demo.cjs');
const { fingerprint } = require('../cashier-state.js');
const { validatePayload } = require('../gms-json-core.js');

const { projectId, databaseURL } = require('../hosted-config.json');
const host = 'pos-git-dev.example.invalid';

function fixture() {
  const config = { projectId, databaseURL };
  const env = { VERCEL_ENV:'preview', VERCEL_GIT_COMMIT_REF:'dev', VERCEL_BRANCH_URL:host, VERCEL_URL:'preview.example.invalid' };
  const checks = [], reads = [], writes = [], logs = [];
  const state = {
    root: { access:{ authorizedUsers:{ operator:true }, roles:{ operator:'cashier' } }, 'pos-dev':dayData() },
    claims: { uid:'operator', sub:'operator', aud:projectId, iss:'https://securetoken.google.com/' + projectId },
    options: { projectId, databaseURL, credential:{ getAccessToken:async () => ({access_token:'server-only'}) } },
    etag:'v1', checks, reads, writes, env, config, logs
  };
  const handler = createHandler({
    config, env, getApp:() => state, logError:(...args) => logs.push(args),
    getAuth:() => ({
      async verifyIdToken(token, checkRevoked) {
        checks.push({ token, checkRevoked });
        if (state.verifyError) throw state.verifyError;
        if (token !== 'issued') throw Object.assign(Error('untrusted'), {code:'auth/invalid-id-token'});
        return state.claims;
      }
    }),
    async request(url, init) {
      if (!init.method) {
        reads.push({ url, init });
        return Response.json(state.root, { headers: state.etag ? {etag: state.etag} : {} });
      }
      writes.push({ url, init });
      if (state.writeError) throw Error('server-only');
      state.beforeWrite?.();
      if (init.headers['If-Match'] !== state.etag) return Response.json(state.root, {status:412});
      state.root = JSON.parse(init.body);
      state.etag += '.next';
      return Response.json(state.root);
    }
  });
  state.post = async (action, body = {}, options = {}) => {
    const request = { method:'POST', url:'/api/cashier?operation=' + action, body,
      headers: {host, origin:'https://' + host, 'content-type':'application/json', authorization:'Bearer issued'} };
    Object.assign(request.headers, options.headers);
    Object.assign(request, options.request);
    const headers = {};
    let result;
    const response = { setHeader(key, value) { headers[key] = value; }, end(text) { result = JSON.parse(text); } };
    await handler(request, response);
    assert.match(headers['Cache-Control'], /no-store/);
    assert.doesNotMatch(JSON.stringify(result), /server-only|authorizedUsers|latestNormalClose/);
    return { status:response.statusCode, result };
  };
  return state;
}

test('hosted cashier refuses non-dev deployments, auth emulation and project or DB mismatches before authentication', async () => {
  for (const mutate of [
    s => s.env.VERCEL_ENV = 'production',
    s => s.env.VERCEL_GIT_COMMIT_REF = 'main',
    s => s.env.FIREBASE_AUTH_EMULATOR_HOST = 'localhost:9099',
    s => s.env.FIREBASE_DATABASE_EMULATOR_HOST = 'localhost:9017',
    s => s.options.projectId = 'wrong-project',
    s => s.config.projectId = 'wrong-project',
    s => s.options.databaseURL = 'https://other.invalid',
    s => s.config.databaseURL = s.options.databaseURL = 'https://other.invalid',
    s => s.config.databaseURL = s.options.databaseURL = 'https://club-genesis-pos-dev-default-rtdb.firebaseio.com',
    s => s.config.databaseURL = s.options.databaseURL = databaseURL + '/pos'
  ]) {
    const s = fixture();
    mutate(s);
    assert.equal((await s.post('export')).status, 503);
    assert.deepEqual(s.checks, []);
    assert.deepEqual(s.reads, []);
  }
});

test('hosted cashier accepts only same-origin POST, a named operation and a JSON object', async () => {
  const s = fixture();
  for (const [status, options] of [
    [405,{request:{method:'GET'}}],
    [403,{headers:{origin:'https://unknown.invalid'}}],
    [403,{headers:{host:'other.invalid',origin:'https://other.invalid'}}],
    [403,{headers:{'sec-fetch-site':'cross-site'}}],
    [415,{headers:{'content-type':'text/plain'}}],
    [401,{headers:{authorization:''}}],
    [400,{request:{body:'['}}],
    [400,{request:{body:[]}}],
    [400,{request:{body:{param:'x'.repeat(65537)}}}],
    [400,{request:{url:'/api/cashier?operation=export&day=' + day}}],
    [400,{request:{url:'/api/cashier?operation=reopen'}}]
  ]) assert.equal((await s.post('export', {}, options)).status, status);
  assert.deepEqual(s.checks, []);
  assert.deepEqual(s.reads, []);
});

test('a Vercel deployment URL is accepted with same-origin POST on the dedicated dev branch', async () => {
  const s = fixture();
  const domain = s.env.VERCEL_URL;
  const payload = confirm(s.root['pos-dev']);
  const options = {headers:{ host:domain, origin:'https://'+domain, 'content-type':'application/json; charset=utf-8', 'sec-fetch-site':'same-origin' }};
  assert.equal((await s.post('close',JSON.stringify(payload),options)).status,200);
  assert.equal((await s.post('export',{},options)).result.payload.businessDate,day);
});

test('hosted cashier requires Admin token verification with revocation and matching project', async () => {
  const s = fixture();
  assert.equal((await s.post('export', {}, {headers:{authorization:'Bearer revoked'}})).status,401);
  for (const [key,value] of [['aud','wrong'],['iss','wrong'],['sub','other']]) {
    const claims = s.claims;
    s.claims = {...claims,[key]:value};
    assert.equal((await s.post('export')).status,401);
    s.claims = claims;
  }
  assert.equal(s.checks.length,4);
  assert.ok(s.checks.every(check=>check.checkRevoked===true));
  assert.deepEqual(s.reads,[]);
  assert.deepEqual(s.logs,[]);
});

test('invalid, revoked, expired and disabled sessions return 401 without operational logs', async () => {
  const s = fixture();
  for (const code of ['auth/id-token-expired', 'auth/id-token-revoked', 'auth/invalid-id-token',
    'auth/argument-error', 'auth/invalid-uid', 'auth/mismatching-tenant-id', 'auth/user-disabled', 'auth/user-not-found']) {
    s.verifyError = Object.assign(Error('server-only'), {code});
    assert.equal((await s.post('export')).status, 401);
  }
  assert.deepEqual(s.logs, []);
  assert.deepEqual(s.reads, []);
  assert.deepEqual(s.writes, []);
});

test('Admin verification outages return 503 and only log one fixed category', async () => {
  for (const [code, category, prefix = ''] of [
    ['auth/argument-error', 'public-keys', 'Error fetching public keys for Google certs: '],
    ['auth/argument-error', 'public-keys', 'Error while making request: '],
    ['app/network-error', 'network'],
    ['app/network-timeout', 'network'],
    ['auth/invalid-credential', 'credential'],
    ['app/invalid-credential', 'credential'],
    ['auth/insufficient-permission', 'permission'],
    ['auth/internal-error', 'unavailable'],
    ['server-only', 'unavailable'],
    [undefined, 'unavailable']
  ]) {
    const s = fixture();
    s.verifyError = Object.assign(Error(prefix + 'server-only'), {code});
    assert.equal((await s.post('export')).status, 503);
    assert.deepEqual(s.logs, [['cashier.auth.' + category]]);
    assert.deepEqual(s.reads, []);
    assert.deepEqual(s.writes, []);
  }
});

test('hosted cashier denies non-cashier roles, historical re-edit and date or correction parameters', async () => {
  for (const mutate of [
    s => s.root.access.roles.operator='op',
    s => s.root.access.roles.operator='list',
    s => s.root.access.authorizedUsers.operator=false,
    s => s.root['pos-dev'].bizDays[day].isReEdit=true,
    s => s.root.pos={}
  ]) {
    const s = fixture();
    mutate(s);
    for (const operation of ['close','payment','export']) {
      assert.equal((await s.post(operation)).status,403);
    }
    assert.deepEqual(s.writes,[]);
  }
  const s = fixture();
  for (const body of [{date:day},{correction:true},{path:'backup-dev'},{rebuildUnsubmitted:true}]) {
    assert.equal((await s.post('export',body)).status,403);
  }
  assert.deepEqual(s.writes,[]);
});

test('hosted correction, close and reissue use a fixed database and return only the permitted output', async () => {
  const s = fixture();
  const pos = s.root['pos-dev'];
  const record = Object.values(pos.history)[0];
  const digest = createHash('sha256').update(fingerprint({history:[record]})).digest('hex');
  const payment = { day,id:record.id,digest,splits:[{method:'cash',amount:6000},{method:'card',amount:24000}] };
  assert.deepEqual(await s.post('payment', payment),{status:200,result:{saved:true}});
  assert.equal((await s.post('close',confirm(pos))).status,409);
  const fresh = confirm(s.root['pos-dev']);
  assert.deepEqual(await s.post('close',fresh),{status:200,result:{closed:true}});
  assert.equal((await s.post('close',fresh)).status,409);
  const first = await s.post('export',Buffer.from('{}'));
  assert.equal(first.status,200);
  assert.deepEqual(validatePayload(first.result.payload),[]);
  assert.equal(first.result.payload.sales.cashSales,6000);
  assert.equal(first.result.payload.sales.cardSales,24000);
  assert.deepEqual(await s.post('export'),first);
  assert.equal(s.writes.length,4);
  assert.ok(s.reads.every(({init}) => init.headers['X-Firebase-ETag'] === 'true'));
  assert.ok(s.writes.every(({init}) => init.method === 'PUT' && init.headers['If-Match']));
  for(const {url,init} of [...s.reads,...s.writes]) {
    assert.equal(url, databaseURL+'/.json');
    assert.equal(init.redirect,'error');
    assert.equal(init.headers.Authorization,'Bearer server-only');
  }
});

test('hosted simultaneous close commits once, and a competing role update blocks a prepared export', async () => {
  const s = fixture();
  const body = confirm(s.root['pos-dev']);
  const results = await Promise.all([s.post('close',body),s.post('close',body)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal(s.root['backup-dev'].latestNormalClose._rev,2);
  s.beforeWrite = () => { s.root.access.roles.operator='list'; s.etag='revoked'; };
  const result = await s.post('export');
  assert.equal(result.status,409);
  assert.equal(result.result.payload,undefined);
  assert.equal(s.root['pos-dev'].gmsExportMeta,undefined);
  assert.equal(s.root.access.roles.operator,'list');
});

test('hosted cashier cannot save without a revision or expose a JSON after failed persistence', async () => {
  const s = fixture();
  const body = confirm(s.root['pos-dev']);
  s.etag = '';
  assert.equal((await s.post('close',body)).status,503);
  assert.deepEqual(s.writes,[]);
  s.etag = 'fresh';
  assert.equal((await s.post('close',body)).status,200);
  s.writeError = true;
  const result = await s.post('export');
  assert.equal(result.status,503);
  assert.equal(result.result.payload,undefined);
  assert.equal(s.root['pos-dev'].gmsExportMeta,undefined);
});
