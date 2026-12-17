const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {source}=require('./helpers/scoped-runtime.cjs');
const {installAccessRuntime}=require('./helpers/access-runtime.cjs');

function fixture(hosted=true){
  const session=new Map([['genesis_admin','1'],['genesis_settings_draft_v1:pos-dev:qa','shared draft']]);
  const requests=[],previews=[],messages=[];
  const sessionStorage={getItem:key=>session.get(key),setItem:(key,value)=>session.set(key,value),removeItem:key=>session.delete(key)};
  const localStorage={getItem:key=>requests.push(key),setItem:key=>requests.push(key)};
  const ctx={
    window:{firebase:{auth:()=>({currentUser:{uid:'qa'}})},sessionStorage,print:()=>requests.push('print')},
    sessionStorage,localStorage,FB_ROOT:'pos-dev',setTimeout:fn=>fn(),
    fetch:async url=>{requests.push(url);return {ok:true,text:async()=>'<response success="true"/>'};},
    location:{protocol:'https:'},document:{getElementById:()=>null},confirm:()=>true,
    alert:message=>messages.push(message),sbs(){},render(){},
    S:{config:{printerIP:'192.0.2.25'},sessions:{table:{guests:1}},tables:[],history:[]},
    at:'table',estIncludeRoom:false,estIncludeSingle:false,estCustomMin:0,sessionRoomType:()=>null,
    ct:()=>({total:500}),calcEstForMinutes:()=>({total:800}),fmt:String,TAX_RATE:0.3
  };
  if(hosted)ctx.window.posFirebaseEnvironment={mode:'hosted',projectId:'club-genesis-pos-dev'};
  installAccessRuntime(ctx,{role:'op',uid:'qa'});
  vm.runInContext(fs.readFileSync(require.resolve('../settings-actions.js'),'utf8'),ctx);
  for(const [from,to] of [
    ['function gmsLocalMeta','function gmsMetaTime'],
    ['function gmsCanManageSubmissions','function gmsDownloadPayload'],
    ['function printerSettingsHtml','function rAdmin'],
    ['function savePrinterConfig','function uml('],
    ['function splitBillPlan','function buildReceiptHTML'],
    ['function confirmPrint','function _findHistRec']
  ])vm.runInContext(source(from,to),ctx);
  ctx.previewDevPrint=xml=>previews.push(xml);
  return {ctx,session,previews,requests,messages};
}

test('hosted dev ignores old OP session flags, settings drafts and GMS metadata even if the cashier module is missing',()=>{
  const {ctx,session,requests}=fixture();
  assert.equal(session.has(ctx.posAdminStorageKey()),false);
  assert.equal(session.has(ctx.settingsStorageKey()),false);
  assert.match(ctx.settingsStorageKey(),/club-genesis-pos-dev:pos-dev:qa$/);
  assert.deepEqual({...ctx.gmsLocalMeta()},{});
  assert.equal(ctx.gmsPutLocalMeta({}),false);
  assert.deepEqual(requests,[]);
  session.set(ctx.posAdminStorageKey(),'1');
  ctx.window.posClearPrivateState();
  assert.equal(session.has(ctx.posAdminStorageKey()),false);
  assert.equal(session.get('genesis_admin'),'1');
  assert.equal(session.get('genesis_settings_draft_v1:pos-dev:qa'),'shared draft');
});

test('receipts, splits, estimates and browser fallback stay in preview with no local, network or OS printing side effects',async()=>{
  const {ctx,previews,requests,messages}=fixture();
  const bill={tableLabel:'QA',guests:1,total:600,items:[],subtotal:500,tax:100};
  assert.doesNotMatch(ctx.printerSettingsHtml(),/printer-ip|savePrinterConfig|testPrint/);
  ctx.savePrinterConfig();
  ctx.testPrint();
  await ctx.testPrintXML('192.0.2.25',8008);
  await assert.rejects(ctx.postEposSoap('https://example.invalid','test'),/開発環境/);
  assert.equal(messages.length,3);
  ctx.printReceipt(bill,false);
  await ctx.eposPrintXML('192.0.2.25',{...bill,isSplitBill:true,splitPeople:2},false);
  ctx.printEstimate();
  ctx.printReceiptFallback(bill,false);
  assert.equal(previews.length,4);
  assert.match(previews[0],/店 舗 控 え/);
  assert.match(previews[1],/お一人様あたり/);
  assert.match(previews[2],/概算/);
  assert.match(previews[3],/店 舗 控 え/);
  assert.deepEqual(requests,[]);
});

test('other environments retain their original session keys and ePOS configuration',async()=>{
  const {ctx,requests}=fixture(false);
  assert.equal(ctx.posAdminStorageKey(),'genesis_admin');
  assert.equal(ctx.settingsStorageKey(),'genesis_settings_draft_v1:pos-dev:qa');
  assert.match(ctx.printerSettingsHtml(),/printer-ip/);
  await ctx.testPrintXML('192.0.2.25',8008);
  assert.equal(requests.length,1);
  assert.match(requests[0],/^https:\/\/192\.0\.2\.25:8008\/cgi-bin\/epos\//);
});

test('hosted and production OP only broadcast an upgrade so a sign-in cannot invalidate a closing transaction',()=>{
  const src=require('node:fs').readFileSync(require.resolve('../app.js'),'utf8');
  const first=src.indexOf('db.ref(FB_ROOT+"/appVersion").once(');
  const code=src.slice(first,src.indexOf('\n  });',first)+6);
  for(const mode of ['hosted','production'])for(const [role,current,expected] of [['op','6.170',0],['op','6.169',1],['op','6.171',0],['cashier','6.169',0],['list','6.169',0]]){
    const writes=[];
    require('node:vm').runInNewContext(code,{
      db:{ref:()=>({once:(_type,read)=>read({val:()=>current})})}, FB_ROOT:mode==='production'?'pos':'pos-dev',
      window:{posFirebaseEnvironment:{mode},PosAccess:{},_posRole:role},APP_VERSION:'6.170',
      rememberServerAppVersion(){},_verNum:x=>Number(x.replace('.','')),
      guardedSet:async(k,v)=>{writes.push([k,v]);}
    });
    assert.equal(writes.length,expected);
  }
});
