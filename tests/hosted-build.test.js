'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { previewAssets } = require('../scripts/build-preview.cjs');
const { previewCredential, getApp } = require('../dev-server/hosted-auth.cjs');
const { getAuth } = require('firebase-admin/auth');
const { execFileSync } = require('node:child_process');
const config = require('../hosted-config.json');
const valid = {
  VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'dev',
  VERCEL_PROJECT_ID: 'prj_7Okl8cp8tOAZyB9nCJwKVv0oOKbA', VERCEL_DEPLOYMENT_ID: 'dpl_Test',
  VERCEL_BRANCH_URL: 'pos-git-dev-example.vercel.app', VERCEL_URL: 'pos-test-example.vercel.app'
};

test('the Vercel runtime loads the Firebase Admin dependency on ESM-only jose', () => {
  // Vercel disables require(ESM) unless the function runtime explicitly opts in.
  const { env } = require('../vercel.json');
  const output = execFileSync(process.execPath, ['-e',
    "process.stdout.write(typeof require('./api/cashier.js'))"
  ], {
    cwd: require('node:path').resolve(__dirname, '..'),
    env: { ...process.env, NODE_OPTIONS: env?.NODE_OPTIONS || '--no-experimental-require-module' },
    encoding: 'utf8'
  });
  assert.equal(output, 'function');
});

test('dev preview build refuses production, missing metadata and a foreign branch', () => {
  for (const patch of [{VERCEL_ENV:'production'}, {VERCEL_ENV:undefined}, {VERCEL_GIT_COMMIT_REF:'main'},
    {VERCEL_BRANCH_URL:'pos-git-main-example.vercel.app'}, {VERCEL_URL:'club-genesis-pos.vercel.app'},
    {VERCEL_URL:'example.invalid'}, {VERCEL_URL:'</script>'}]) {
    assert.throws(() => previewAssets({...valid,...patch}), /dev branch/);
  }
});
test('only browser assets enter the Preview, with the dedicated project and URL list', () => {
  const files = previewAssets({...valid,VERCEL_OIDC_TOKEN:'secret-test-value'});
  const html = files.get('/index.html').toString();
  const settings = JSON.parse(html.match(/window\.__posHostedDev=(.*?);<\/script>/)[1]);
  assert.deepEqual(settings, {...config,hosts:[valid.VERCEL_BRANCH_URL,valid.VERCEL_URL]});
  assert.doesNotMatch(html, /__posDemo|example\.invalid/);
  assert.ok(files.has('/sw.js'));
  assert.match(files.get('/account-access-ui.js').toString(), /club-genesis-pos-dev\/authentication/);
  for (const [file,contents] of files) {
    assert.match(file,/^\/[\w.-]+\.(?:js|html|css|png|json)$/);
    if (file.endsWith('.json')) assert.equal(file,'/manifest.json');
    assert.doesNotMatch(contents.toString(),/club-genesis-5cba7|secret-test-value|BEGIN PRIVATE KEY|iamcredentials\.googleapis/);
  }
  assert.equal(getApp().options.projectId,config.projectId);
  assert.equal(getApp().options.databaseURL,config.databaseURL);
  assert.equal(typeof getAuth(getApp()).verifyIdToken,'function');
});
test('credentials are never requested outside the dev preview',async()=>{
  let count=0;
  for (const patch of [{VERCEL_ENV:'production'},{VERCEL_GIT_COMMIT_REF:'main'},{VERCEL_PROJECT_ID:'other'},
    {VERCEL_DEPLOYMENT_ID:undefined},{FIREBASE_AUTH_EMULATOR_HOST:'localhost'},{FIREBASE_DATABASE_EMULATOR_HOST:'localhost'}]) {
    const credential=previewCredential({...valid,...patch},()=>count++,()=>count++);
    await assert.rejects(credential.getAccessToken(),/Invalid preview/);
  }
  assert.equal(count,0);
});
test('deployment federation uses a fixed audience and a short-lived dev-only service account', async()=>{
  let issued=0;
  const requests=[];
  const credential=previewCredential(valid,async({audience})=>{
    issued++;
    assert.equal(audience,'https://iam.googleapis.com/projects/477974275288/locations/global/workloadIdentityPools/pos-vercel/providers/preview-dev');
    return 'synthetic';
  },async(url,init)=>{
    requests.push(url);
    assert.equal(init.redirect,'error');
    const body=JSON.parse(init.body);
    if (url==='https://sts.googleapis.com/v1/token') {
      assert.equal(body.subjectToken,'synthetic');
      assert.ok(!init.headers.Authorization);
      return Response.json({access_token:'exchange'});
    }
    assert.equal(url,'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/pos-preview@club-genesis-pos-dev.iam.gserviceaccount.com:generateAccessToken');
    assert.equal(init.headers.Authorization,'Bearer exchange');
    assert.equal(body.lifetime,'900s');
    return Response.json({accessToken:'dev-only',expireTime:new Date(Date.now()+895000).toISOString()});
  });
  const tokens=await Promise.all([credential.getAccessToken(),credential.getAccessToken()]);
  assert.equal(tokens[0].access_token,'dev-only');
  assert.ok((await credential.getAccessToken()).expires_in<=900);
  assert.equal(issued,1);
  assert.equal(requests.length,2);
});
test('a failed token exchange never yields a credential or leaks the response',async()=>{
  const c=previewCredential(valid,async()=> 'x',async()=>new Response('sensitive',{status:403}));
  await assert.rejects(c.getAccessToken(),/^Error: Preview identity unavailable$/);
});
