const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const PosAccess=require('../access-control.js');
const {fingerprint:cashierFingerprint}=require('../cashier-state.js');
const hosted=require('../hosted-config.json');
const host='club-genesis-pos-git-dev-fixture.vercel.app';
const preview='https://'+host;
const production='https://club-genesis-pos.vercel.app';
const demo='http://127.0.0.1:4189';
const config={...hosted,hosts:[host]};
const read=file=>fs.readFileSync(require.resolve('../'+file),'utf8');
const init=read('firebase-init.js'),api=read('cashier-api.js');

// All Firebase SDK calls and HTTP requests are replaced by in-memory mocks.
async function start({origin=preview,settings=config,local=false,raw=false,previous,role='cashier',allowed=true,probeError,source=init}={}){
  const calls={init:0,auth:0,emulators:[],reads:[],http:[],labels:[],subscriptions:[]};
  let ready,listen;
  const initialized=new Promise(resolve=>{ready=resolve;});
  const nodes=new Map();
  const element=()=>({dataset:{},style:{},addEventListener(){}});
  const document={
    readyState:'complete',title:'POS',createElement:element,
    getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);},
    documentElement:{classList:{add(){}}},
    body:{prepend(el){calls.labels.push(el.textContent);}}
  };
  const auth={
    currentUser:{uid:'qa',getIdToken:async()=>'test-token'},
    useEmulator(url){calls.emulators.push(url);},
    async setPersistence(){},
    onAuthStateChanged(callback){listen=callback;ready();},
    async signOut(){this.currentUser=null;}
  };
  const authFactory=()=>{calls.auth++;return auth;};
  authFactory.Auth={Persistence:{SESSION:'session'}};
  const values={'access/authorizedUsers/qa':allowed,'access/roles/qa':role,
    'pos-dev/_writeGate/nonce':'nonce','pos-dev/_bizDayRevisions/day':42,
    'pos/_writeGate/nonce':'prod-nonce','pos/_bizDayRevisions/day':54,'pos/_bizDayOperation/type':'start'};
  const db={
    useEmulator(host,port){calls.emulators.push(host+':'+port);},
    ref(path){
      const snapshot=async()=>{
        calls.reads.push(path);
        if(probeError&&path==='pos/_bizDayOperation/type')throw probeError;
        return {val:()=>values[path]};
      };
      return {once:snapshot,get:snapshot,on(_event,listener){
        calls.subscriptions.push(path);
        if(path==='pos/_bizDayOperation/type')listener({val:()=>values[path]});
      },off(){}};
    }
  };
  const firebase={
    apps:previous?[{options:previous}]:[],
    initializeApp(options){calls.init++;this.apps.push({options});},
    app(){return this.apps[0];},auth:authFactory,database:()=>db
  };
  const ctx={
    location:new URL(origin),firebase,PosAccess,document,Event,CustomEvent,
    setTimeout(){},console:{error(){}},crypto:webcrypto,TextEncoder,AbortSignal,
    S:{activeBizDay:'day'},cashierFingerprint,requireFirebaseReady:()=>true,
    invalidateBusinessDayDialogs(){},posCanView:()=>true,
    dispatchEvent(event){if(event.type==='fbError')ready();},
    async fetch(path,options){
      calls.http.push({path,...options});
      return {ok:true,json:async()=>({payload:{latest:true},closed:true,saved:true})};
    }
  };
  if(settings!==false)ctx.__posHostedDev=settings;
  if(local)ctx.__posDemo=true;
  ctx.window=ctx;
  vm.createContext(ctx);
  vm.runInContext(raw?source:source.replace(/^  const cfg=\{.*\};$/m,'  const cfg=null;'),ctx);
  vm.runInContext(api,ctx);
  const ui=read('access-ui.js');
  vm.runInContext(ui.slice(ui.indexOf('function posCashierPaused'),ui.indexOf('function posCanView')),ctx);
  vm.runInContext(ui.slice(ui.indexOf('function cashierFeatureAvailable'),ui.indexOf('function cashierContext()')),ctx);
  await initialized;
  if(listen)await listen(auth.currentUser);
  return {ctx,auth,calls,client:ctx.posCashierApi};
}

test('missing, mismatched or ambiguous dev settings never initialize Firebase or use the shared fallback',async()=>{
  const cases=[
    {settings:false,raw:true},{settings:null,raw:true},{settings:{...config,hosts:[]}},
    {origin:production,raw:true},{origin:production,settings:false},{origin:preview,local:true},
    {origin:demo},{origin:demo,local:true},{origin:preview,settings:false,local:true},
    {origin:'http://'+host},{origin:preview+':8080'},{origin:'https://unlisted.vercel.app'},
    {origin:preview+'.invalid',settings:{...config,hosts:[host+'.invalid']}},
    ...Object.keys(hosted).map(field=>({settings:{...config,[field]:'different'}}))
  ];
  for(const opts of cases){
    const {ctx,calls,client}=await start(opts);
    assert.match(ctx._fbInitError?.message,/接続先/);
    assert.equal(calls.init,0);
    assert.equal(calls.auth,0);
    assert.equal(ctx._db,undefined);
    assert.equal(ctx.posFirebaseEnvironment,undefined);
    assert.equal(client.isolated(),false);
    await assert.rejects(client.exportLatest(),/CASHIER_REQUEST_REJECTED/);
    assert.deepEqual(calls.http,[]);
  }
});

test('an unexpected pre-existing default Firebase app cannot authenticate',async()=>{
  const {ctx,calls}=await start({previous:{...hosted,apiKey:'unrecognized'}});
  assert.match(ctx._fbInitError?.message,/接続先/);
  assert.equal(calls.auth,0);
  assert.equal(ctx._fbReady,undefined);
});

test('hosted cashier uses dedicated RTDB and authenticated same-origin POSTs for all operations',async()=>{
  const {ctx,calls,client}=await start();
  assert.equal(ctx._fbReady,true);
  assert.equal(ctx.FB_ROOT,'pos-dev');
  assert.equal(ctx.BACKUP_ROOT,'backup-dev');
  assert.deepEqual({...ctx.firebase.app().options},hosted);
  assert.equal(Object.isFrozen(ctx.posFirebaseEnvironment),true);
  assert.deepEqual(calls.emulators,[]);
  assert.deepEqual(calls.labels,['開発環境']);
  assert.equal(client.available(),true);
  await assert.rejects(client.close('other'),/CASHIER_REQUEST_REJECTED/);
  await assert.rejects(client.exportLatest('other'),/CASHIER_REQUEST_REJECTED/);
  assert.equal(await client.close(),true);
  assert.deepEqual(await client.exportLatest(),{latest:true});
  await client.payment({id:'bill'},[{method:'cash',amount:500}]);
  assert.deepEqual(calls.reads,['access/authorizedUsers/qa','access/roles/qa','pos-dev/_writeGate/nonce','pos-dev/_bizDayRevisions/day']);
  assert.deepEqual(calls.http.map(r=>r.path),['close','export','payment'].map(op=>'/api/cashier?operation='+op));
  for(const request of calls.http){
    assert.equal(request.method,'POST');
    assert.equal(request.mode,'same-origin');
    assert.equal(request.referrerPolicy,'same-origin');
    assert.equal(request.redirect,'error');
    assert.equal(request.cache,'no-store');
    assert.equal(request.headers.Authorization,'Bearer test-token');
    assert.equal(request.headers['Content-Type'],'application/json');
  }
  const [close,exported,payment]=calls.http.map(r=>JSON.parse(r.body));
  assert.match(close.digest,/^[a-f0-9]{64}$/);
  assert.equal(close.id,'day');
  assert.equal(close.revision,42);
  assert.equal(close.writeNonce,'nonce');
  assert.deepEqual(exported,{});
  assert.equal(payment.id,'bill');
  assert.equal(payment.day,'day');
});

test('cashier endpoint is unavailable for other roles, revoked access, changed identity and wrong roots',async()=>{
  for(const opts of [{role:'op'},{role:'list'},{allowed:false}]){
    const {calls,client}=await start(opts);
    assert.ok(!client.available());
    await assert.rejects(client.close(),/CASHIER_REQUEST_REJECTED/);
    await assert.rejects(client.payment({id:'bill'},[]),/CASHIER_REQUEST_REJECTED/);
    await assert.rejects(client.exportLatest(),/CASHIER_REQUEST_REJECTED/);
    assert.deepEqual(calls.http,[]);
  }
  const {ctx,auth,calls,client}=await start();
  auth.currentUser.getIdToken=async()=>{auth.currentUser={uid:'other'};return 'ignored';};
  await assert.rejects(client.exportLatest(),/CASHIER_REQUEST_REJECTED/);
  assert.deepEqual(calls.http,[]);
  ctx.FB_ROOT='pos';
  assert.equal(client.isolated(),false);
  ctx.FB_ROOT='pos-dev';
  ctx.BACKUP_ROOT='backup';
  assert.equal(client.isolated(),false);
});

test('local demonstration keeps both emulators and its own endpoint',async()=>{
  const local=await start({origin:demo,local:true,settings:false});
  assert.deepEqual(local.calls.emulators,['http://127.0.0.1:9099','127.0.0.1:9017']);
  assert.deepEqual(local.calls.labels,[]);
  await local.client.exportLatest();
  assert.equal(local.calls.http[0].path,'/cashier/export');
});

const productionLogin=opts=>start({origin:production,settings:false,raw:true,...opts});
test('production cashier probes the rules, monitors pos only and posts to the same origin',async()=>{
  const {ctx,calls,client}=await productionLogin();
  assert.equal(ctx._fbReady,true);
  assert.equal(ctx.FB_ROOT,'pos');
  assert.equal(ctx.BACKUP_ROOT,'backup');
  assert.deepEqual(calls.labels,[]);
  assert.deepEqual(calls.emulators,[]);
  assert.equal(client.available(),true);
  assert.equal(ctx.requiresCashierPaymentCheck(),true);
  assert.equal(await client.close(),true);
  await client.exportLatest();
  await client.payment({id:'bill'},[{method:'card',amount:500}]);
  assert.deepEqual(calls.reads,['access/authorizedUsers/qa','access/roles/qa','pos/_bizDayOperation/type',
    'pos/_writeGate/nonce','pos/_bizDayRevisions/day']);
  assert.deepEqual(calls.http.map(r=>r.path),['close','export','payment'].map(op=>'/api/cashier?operation='+op));
  assert.equal(JSON.parse(calls.http[0].body).writeNonce,'prod-nonce');
  assert.equal(JSON.parse(calls.http[0].body).revision,54);
  client.monitor(ctx._db,['history','activeBizDay']);
  assert.deepEqual(calls.subscriptions.slice(-3),['pos/_bizDayOperation/type','pos/history','pos/activeBizDay']);
});

test('production cashier with legacy rules retains direct payment and cannot call the server actions',async()=>{
  for(const probeError of [{code:'PERMISSION_DENIED'},new Error('Permission denied')]){
    const {ctx,calls,client}=await productionLogin({probeError});
    assert.equal(ctx._fbReady,true);
    assert.equal(ctx._posRole,'cashier');
    assert.equal(client.isolated(),false);
    assert.equal(ctx.requiresCashierPaymentCheck(),false);
    await assert.rejects(client.exportLatest(),/CASHIER_REQUEST_REJECTED/);
    await assert.rejects(client.close(),/CASHIER_REQUEST_REJECTED/);
    await assert.rejects(client.payment({},[]),/CASHIER_REQUEST_REJECTED/);
    assert.deepEqual(calls.http,[]);
  }
  const {ctx,auth}=await productionLogin({probeError:new Error('network error')});
  assert.notEqual(ctx._fbReady,true);
  assert.equal(auth.currentUser,null);
  assert.equal(ctx._db,undefined);
});

test('production OP uses the shared closing path without cashier privileges and list has neither',async()=>{
  for(const role of ['op','list']){
    const {ctx,calls,client}=await productionLogin({role});
    assert.equal(ctx._fbReady,true);
    assert.equal(client.isolated(),role==='op');
    assert.deepEqual(calls.reads,['access/authorizedUsers/qa','access/roles/qa']);
    await assert.rejects(client.close(),/CASHIER_REQUEST_REJECTED/);
    assert.deepEqual(calls.http,[]);
  }
});

test('production rejects a changed Firebase identity or wrong root before sending any requests',async()=>{
  for(const key of ['apiKey','authDomain','appId','projectId','databaseURL']){
    const {ctx,calls}=await productionLogin({source:init.replace(key+':"',key+':"changed-')});
    assert.match(ctx._fbInitError?.message,/接続先/);
    assert.equal(calls.init,0);
  }
  for(const key of ['appId','projectId','databaseURL','FB_ROOT','BACKUP_ROOT']){
    const {ctx,calls,client}=await productionLogin();
    assert.equal(client.available(),true);
    if(key.endsWith('_ROOT'))ctx[key]+='-dev';
    else ctx.firebase.app().options[key]='changed';
    assert.equal(client.isolated(),false);
    await assert.rejects(client.exportLatest(),/CASHIER_REQUEST_REJECTED/);
    assert.deepEqual(calls.http,[]);
  }
});
