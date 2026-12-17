'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { releaseAssets } = require('../scripts/build.cjs');
const { createProductionHandler, productionCredential } = require('../server/cashier.cjs');
const { projectId, databaseURL, host } = require('../server/production.cjs');
const { confirm, dayData, day } = require('./helpers/cashier-demo.cjs');
const { fingerprint } = require('../cashier-state.js');
const { validatePayload } = require('../gms-json-core.js');
const prod = {
  VERCEL_ENV:'production', VERCEL_GIT_COMMIT_REF:'main',
  VERCEL_PROJECT_ID:'prj_7Okl8cp8tOAZyB9nCJwKVv0oOKbA', VERCEL_DEPLOYMENT_ID:'dpl_Test'
};

test('only main builds production with the production app and no development bootstrap', async () => {
  for (const patch of [{VERCEL_ENV:'preview'},{VERCEL_ENV:'development'},{VERCEL_GIT_COMMIT_REF:'dev'},
    {VERCEL_PROJECT_ID:'other'},{VERCEL_DEPLOYMENT_ID:undefined},{FIREBASE_DATABASE_EMULATOR_HOST:'localhost'},
    {FIREBASE_AUTH_EMULATOR_HOST:'localhost'}]) {
    const env = {...prod,...patch};
    assert.throws(() => releaseAssets(env));
    await assert.rejects(productionCredential(env,assert.fail,assert.fail).getAccessToken(), /Invalid production/);
  }
  const files = releaseAssets(prod);
  assert.doesNotMatch(files.get('/index.html').toString(), /__posDemo|__posHostedDev/);
  assert.ok(files.get('/firebase-init.js').includes(databaseURL));
  assert.ok(files.get('/sw.js').includes('cashier-api.js'));
  for (const [key,data] of files) {
    assert.match(key,/^\/[\w.-]+\.(?:js|html|css|png|json)$/);
    if (key.endsWith('.json')) assert.equal(key,'/manifest.json');
    assert.doesNotMatch(data.toString(),/iamcredentials\.googleapis|iam\.gserviceaccount|BEGIN PRIVATE KEY/);
  }
});

test('production federation never uses the preview account or pool',async()=>{
  let count=0;
  const credential = productionCredential(prod,async ({audience})=>{
    assert.equal(audience,'https://iam.googleapis.com/projects/591051426146/locations/global/workloadIdentityPools/pos-vercel-prod/providers/production');
    return 'synthetic';
  }, async (url,options)=>{
    count++;
    assert.equal(options.redirect,'error');
    if (url==='https://sts.googleapis.com/v1/token') return Response.json({access_token:'sts'});
    assert.equal(url,'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/pos-production@club-genesis-5cba7.iam.gserviceaccount.com:generateAccessToken');
    assert.equal(JSON.parse(options.body).lifetime,'900s');
    return Response.json({accessToken:'short',expireTime:new Date(Date.now()+890000).toISOString()});
  });
  assert.equal((await credential.getAccessToken()).access_token,'short');
  assert.equal(count,2);
});

function handler(request) {
  const state = {env:{...prod}, options:{projectId,databaseURL,credential:{getAccessToken:async()=>({access_token:'fake'})}},
    claims:{uid:'cashier',sub:'cashier',aud:projectId,iss:'https://securetoken.google.com/'+projectId}};
  const run = createProductionHandler({
    env:state.env, request, getApp:()=>state, getAuth:()=>({async verifyIdToken(token,revoked){
      assert.equal(revoked,true);
      return state.claims;
    }})
  });
  state.post = async (operation,body={},extra={})=>{
    const req = {url:'/api/cashier?operation='+operation,method:'POST',body,
      headers:{host,origin:'https://'+host,'content-type':'application/json',authorization:'Bearer fake',...extra}};
    let result;
    const res = {setHeader(){},end(text){result=JSON.parse(text);}};
    await run(req,res);
    return {status:res.statusCode,...result};
  };
  return state;
}

test('production handler denies preview, untrusted tokens, wrong origins, OP and list before reading POS',async()=>{
  const reads=[];
  let role='op';
  const s=handler(async url=>{
    reads.push(url);
    return Response.json(url.includes('/roles/') ? role : true);
  });
  s.env.VERCEL_GIT_COMMIT_REF='dev';
  assert.equal((await s.post('close')).status,503);
  s.env.VERCEL_GIT_COMMIT_REF='main';
  assert.equal((await s.post('export',{}, {authorization:undefined})).status,401);
  assert.equal((await s.post('payment',{}, {origin:'https://other.vercel.app'})).status,403);
  assert.equal((await s.post('payment',{}, {host:'other.vercel.app'})).status,403);
  s.claims.aud='club-genesis-pos-dev';
  assert.equal((await s.post('export')).status,401);
  s.claims.aud=projectId;
  assert.deepEqual(reads,[]);
  for (role of ['op','list',null]) assert.equal((await s.post('close')).status,403);
  assert.equal(reads.length,6);
  assert.ok(reads.every(url=>url.startsWith(databaseURL+'/access/')));
});

test('production routes use one conditional revision and preserve unrelated data in real RTDB emulator',
  {skip:process.env.POS_RULES_EMULATOR!=='1'},async()=>{
  const local='http://127.0.0.1:9017';
  async function db(path,init={}) {
    const url=new URL(local+path);
    assert.equal(url.origin,local);
    url.searchParams.set('ns','demo-pos-transaction-test');
    return fetch(url,{...init,headers:{...init.headers,Authorization:'Bearer owner','Content-Type':'application/json'}});
  }
  const get=async()=> (await db('/.json')).json();
  const change=async(path,data)=>assert.ok((await db(path+'.json',{method:'PUT',body:JSON.stringify(data)})).ok);
  const pos=dayData();
  const other={access:{authorizedUsers:{cashier:true},roles:{cashier:'cashier'}},'pos-dev':{activeBizDay:'private'},
    'backup-dev':{foo:'bar'},another:{3:'x',12:'y'}};
  await change('/',{...other,pos,backup:{other:'keep'}});
  const writes=[];
  let beforeWrite;
  const s=handler(async (url,init)=>{
    assert.ok(url.startsWith(databaseURL+'/'));
    assert.equal(init.headers.Authorization,'Bearer fake');
    assert.equal(init.redirect,'error');
    if (init.method==='PUT') {
      if (beforeWrite) await beforeWrite();
      writes.push(init.headers['If-Match']);
    }
    return db(url.slice(databaseURL.length),init);
  });
  const row=Object.values(pos.history)[0];
  const digest=createHash('sha256').update(fingerprint({history:[row]})).digest('hex');
  const changePayment={day,id:row.id,digest,splits:[{method:'card',amount:22000},{method:'cash',amount:8000}]};
  assert.equal((await s.post('payment',changePayment)).status,200);
  assert.equal((await s.post('payment',changePayment)).status,409);
  const body=confirm((await get()).pos);
  const closes=await Promise.all([s.post('close',body),s.post('close',body)]);
  assert.deepEqual(closes.map(r=>r.status).sort(),[200,409]);
  assert.equal((await s.post('export',{day})).status,403);
  const first=await s.post('export');
  assert.equal(first.status,200);
  assert.deepEqual(validatePayload(first.payload),[]);
  assert.equal(first.payload.sales.cashSales,8000);
  assert.equal(first.payload.sales.cardSales,22000);
  assert.deepEqual(await s.post('export'),first);
  const saved=await get();
  assert.equal(saved.backup.other,'keep');
  assert.equal(saved.backup.latestNormalClose.id,day);
  assert.equal(saved.pos.activeBizDay,undefined);
  for (const [key,val] of Object.entries(other)) assert.deepEqual(saved[key],val);
  beforeWrite=()=>change('/access/roles/cashier','list');
  const failed=await s.post('export');
  assert.equal(failed.status,409);
  assert.equal(failed.payload,undefined);
  assert.equal((await get()).access.roles.cashier,'list');
  assert.ok(writes.length>=5 && writes.every(Boolean));
});
