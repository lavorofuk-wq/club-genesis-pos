const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {source,fixture,fakeDb,contextFor,clone}=require('./helpers/scoped-runtime.cjs');
const GMS=require('../gms-json-core.js');

const DAY='2026-12-15',NEXT='2026-12-16';
function invoice(id,method,total,splits){
  return {id,tableId:'1',tableLabel:'卓 1',startTime:Date.parse(DAY+'T23:55:00+09:00'),
    endTime:Date.parse(NEXT+'T01:05:00+09:00'),items:[],guests:1,total,payMethod:method,splits};
}
function submitted(){
  const sample=clone(require('./club-genesis-pos-closing_2026-09-02_sample-v3.json'));
  // Only the primary nominee was eligible at the time of the bottle order.
  const bottle=sample.transactions[0].items.find(item=>item.backType==='champagneWine');
  Object.assign(bottle,{castId:'regular-1',castName:'在籍 花子',backTargetCastIds:['regular-1'],backTargetCastNames:['在籍 花子']});
  sample.checksum=GMS.closingChecksum(sample);
  assert.deepEqual(GMS.validatePayload(sample),[]);
  return sample;
}
function setup(role='cashier',day=DAY){
  const state={...fixture(),activeBizDay:day,history:{1:invoice(1,'cash',30000)},sessions:{},shifts:{},tables:[],casts:[]};
  const db=fakeDb(state),ctx=contextFor(db,state),elements={},alerts=[],downloads=[],calls=[];
  const api={available:()=>true,close:async(...args)=>{calls.push(['close',...args]);return true;},
    exportLatest:async(...args)=>{calls.push(['export',...args]);return submitted();}};
  Object.assign(ctx.window,{_posRole:role,_posUid:'qa-'+role,posCashierApi:api});
  Object.assign(ctx,{md:null,vw:'home',at:null,bizDayBusy:false,editPayHid:1,expandedHist:{},itemCastName:()=>'',historyTimeLabel:()=>'',
    pAmt:value=>'¥'+value,fmt:String,document:{getElementById:id=>elements[id]??={style:{}},querySelectorAll:()=>[]},
    sessionStorage:{getItem:()=>null},alert:msg=>alerts.push(msg),withDataOperation:async(key,job)=>job(),
    gmsDownloadPayload:payload=>downloads.push(payload),validateGmsClosingPayload:GMS.validatePayload});
  ctx.document.querySelector=()=>null;
  for(const [from,to] of [
    ['function updateNav(){','function render(){'],
    ['function rHist(){','function toggleHist'],
    ['function editHistPay(id)','function epToggleMethod'],
    ['function gmsInt(','function gmsUniqueStrings'],
    ['function gmsEscapeHtml','function buildDohanChargeItems'],
    ['function checkoutPaymentError','function setCheckoutProgress'],
    ['function getOnduty(){','function getOndutyIds'],
    ['function om(name)','// ===== SPLIT BILL PRINT ====='],
    ['function rModal(){','function scc('],
    ['async function saveHistPay(){','// ===== 営業日（']
  ])vm.runInContext(source(from,to),ctx);
  return {ctx,api,elements,alerts,calls,downloads,db,state};
}

test('cashier totals follow live invoices, including exact split amounts, midnight, edits and reversals',()=>{
  const {ctx}=setup();
  ctx.S.sessions={live:{total:90000}};
  ctx.S.bizDays={old:{history:[invoice(9,'cash',990000)]}};
  ctx.S.history.push(invoice(2,'card',50000),invoice(3,'cash',50000,[{method:'cash',amount:10000},{method:'card',amount:40000}]));
  const assertTotals=(cash,card)=>{
    const html=ctx.rHist();
    assert.ok(html.includes('現金売上</dt><dd>¥'+cash+'</dd>'));
    assert.ok(html.includes('カード売上</dt><dd>¥'+card+'</dd>'));
    assert.doesNotMatch(html,/現状|未収|合計見込み|会計データ出力|売上データ出力|history-totals|data-rhid|data-dhid/);
  };
  assertTotals(40000,90000);
  ctx.S.history.push({...invoice(5,'cash',123456),endTime:null});
  assertTotals(40000,90000);ctx.S.history.pop();
  ctx.S.history[2].splits=[{method:'card',amount:50000}];assertTotals(30000,100000);
  ctx.S.history.pop();assertTotals(30000,50000);
  ctx.S.activeBizDay=null;assert.equal(ctx.rHist(),'');
  ctx.S.history=[];ctx.S.activeBizDay=NEXT;assertTotals(0,0);
});

test('cashier-only controls require the isolated API, normal operating day and active account',async()=>{
  for(const reason of ['op','list','revoked','unavailable','reEditing','missingUid','closed']){
    const {ctx,api,elements,calls}=setup(['op','list'].includes(reason)?reason:'cashier',reason==='closed'?null:DAY);
    if(reason==='revoked')ctx.window._posAccessInvalidated=true;
    if(reason==='unavailable')api.available=()=>false;
    if(reason==='missingUid')ctx.window._posUid=null;
    if(reason==='reEditing')ctx.S.cashierReEdit=true;
    ctx.updateNav();
    assert.equal(elements['cashier-close-btn'].style.display,'none',reason);
    assert.equal(ctx.cashierSalesHtml(),'',reason);
    if(reason==='closed')assert.match(ctx.posLimitedHome(),/JSON出力/);
    else {assert.doesNotMatch(ctx.posLimitedHome(),/JSON出力/);await ctx.exportCashierLatest();}
    ctx.openCashierClose();ctx.om('cashierClose');await ctx.confirmCashierClose();
    assert.equal(ctx.md,null,reason);assert.deepEqual(calls,[],reason);
    if(reason==='reEditing'){
      assert.equal(ctx.rHist(),'');assert.doesNotMatch(ctx.posLimitedHome(),/2026-12-15/);
      for(const view of ['list','floor','history','shifts','assignHistory'])assert.equal(ctx.posCanView(view),false,view);
      for(const name of ['editpay','viewHistDetail','opsMenu','startBizDay'])assert.equal(ctx.posCanOpenModal(name),false,name);
    }
  }
});

test('cashier close rechecks unpaid sessions (even zero), shifts, orders and payments at submission',async()=>{
  for(const [label,mutate] of [
    ['未会計',s=>s.sessions.t1={items:[],total:0}],
    ['会計終了時刻',s=>s.history[0].endTime=null],
    ['未退勤',s=>s.shifts.s1={clockIn:123,clockOut:null}],
    ['出勤実績',s=>s.history[0].items.push({category:'castDrink',castId:1,castName:'QA'})],
    ['支払内訳',s=>s.history[0].splits=[{method:'cash',amount:1000}]]
  ]){
    const {ctx,calls,elements}=setup();
    ctx.openCashierClose();
    assert.equal(ctx.md,'cashierClose');assert.doesNotMatch(elements.md.innerHTML,/disabled|会計済み売上|30000/);
    mutate(ctx.S);await ctx.confirmCashierClose();
    assert.match(elements.md.innerHTML,/disabled/);assert.ok(elements.md.innerHTML.includes(label),label);
    assert.deepEqual(calls,[]);
  }
});

test('close context expires on another day, new login or loss of connectivity',async()=>{
  for(const mutate of [
    c=>c.S.activeBizDay=NEXT,c=>c.window._posUid='replacement',c=>c.window._posRole='op',
    c=>c.requireFirebaseReady=()=>false,c=>c.invalidateBusinessDayDialogs(DAY,null)
  ]){
    const {ctx,calls}=setup();
    ctx.openCashierClose();mutate(ctx);await ctx.confirmCashierClose();
    assert.deepEqual(calls,[]);
  }
});

test('only one cashier close submits and its late response leaves the next day intact',async()=>{
  const {ctx,api,calls,elements}=setup();
  let complete;
  api.close=(...args)=>new Promise(done=>{calls.push(['close',...args]);complete=done;});
  ctx.updateNav();assert.equal(elements['cashier-close-btn'].style.display,'');
  ctx.openCashierClose();const pending=ctx.confirmCashierClose();
  assert.match(elements.md.innerHTML,/保存しています/);
  await ctx.confirmCashierClose();await ctx.exportCashierLatest();assert.deepEqual(calls,[['close']]);
  ctx.S.activeBizDay=NEXT;ctx.invalidateBusinessDayDialogs(DAY,NEXT);
  ctx.md='settingsEditor';ctx.vw='settings';complete(true);await pending;
  assert.equal(ctx.md,'settingsEditor');assert.equal(ctx.vw,'settings');assert.equal(ctx.S.activeBizDay,NEXT);
});

test('failed cashier close stays open and allows retry without local data loss',async()=>{
  const {ctx,api,alerts,elements}=setup(),initial=JSON.stringify(ctx.S);
  api.close=async()=>{throw Object.assign(new Error(),{userMessage:'他端末の変更があります'});};
  ctx.openCashierClose();await ctx.confirmCashierClose();
  assert.deepEqual(alerts,['他端末の変更があります']);assert.equal(JSON.stringify(ctx.S),initial);
  assert.equal(ctx.md,'cashierClose');assert.doesNotMatch(elements.md.innerHTML,/disabled/);
  api.close=async()=>true;await ctx.confirmCashierClose();assert.equal(ctx.md,null);
});

test('JSON allows no date argument, verifies checksum and downloads the same submission before and after start',async()=>{
  const {ctx,api,downloads,alerts,calls}=setup('cashier',null);
  await ctx.exportCashierLatest('2026-01-01');assert.deepEqual(calls,[]);
  await ctx.exportCashierLatest();ctx.S.activeBizDay=NEXT;await ctx.exportCashierLatest();
  assert.deepEqual(calls,[['export'],['export']]);assert.equal(downloads.length,2);assert.deepEqual(downloads[0],downloads[1]);
  api.exportLatest=async()=>({...downloads[0],checksum:'invalid'});
  await ctx.exportCashierLatest();assert.equal(downloads.length,2);assert.equal(alerts.length,1);
});

test('in-flight JSON is discarded on account or day transition, and duplicate requests are blocked',async()=>{
  for(const mutate of [c=>c.window._posUid='replacement',c=>c.window._posAccessInvalidated=true,c=>c.S.activeBizDay=NEXT,c=>c.S.cashierReEdit=true]){
    const {ctx,api,calls,downloads}=setup();
    let complete;
    api.exportLatest=()=>new Promise(done=>{calls.push('export');complete=done;});
    const pending=ctx.exportCashierLatest();
    await ctx.exportCashierLatest();assert.deepEqual(calls,['export']);
    mutate(ctx);complete(submitted());await pending;
    assert.deepEqual(downloads,[]);
  }
});

test('cashier payment editor and guarded save reject unbalanced or invalid splits, retaining OP behavior',async()=>{
  const {ctx,db,alerts}=setup();
  ctx.DEV='mobile';ctx.editHistPay(1);
  const row=(method,value)=>({dataset:{method},querySelector:()=>({value})});
  for(const amount of ['29999','30001','-1','30000.1','','unknown']){
    ctx.document.querySelectorAll=()=>[row('cash',amount)];
    await ctx.saveHistPay();assert.equal(db.writes.length,0);
  }
  assert.equal(alerts.length,6);
  const h=ctx.S.history[0];
  await assert.rejects(ctx.guardedHistoryRecordUpdate(h,{...h,splits:[{method:'cash',amount:1}]}),/INVALID_PAYMENT/);
  ctx.document.querySelectorAll=()=>[row('cash','10000'),row('card','20000')];
  await ctx.saveHistPay();assert.equal(db.writes.length,1);assert.equal(ctx.S.history[0].splits[1].amount,20000);
  const op=setup('op');op.ctx.document.querySelectorAll=()=>[row('cash','15000')];
  await op.ctx.saveHistPay();assert.equal(op.db.writes.length,1);
});

test('cashier cannot overwrite a payment revised by a second terminal while editing',async()=>{
  const {ctx,db,alerts}=setup();
  ctx.DEV='mobile';ctx.editHistPay(1);
  ctx.document.querySelectorAll=()=>[{dataset:{method:'cash'},querySelector:()=>({value:'30000'})}];
  ctx.S.history[0].payMethod='card';
  await ctx.saveHistPay();
  assert.match(alerts[0],/開き直して/);
  assert.equal(db.writes.length,0);
});

test('a change of login during payment lookup cancels the write',async()=>{
  const {ctx,db}=setup();ctx.DEV='mobile';ctx.editHistPay(1);
  ctx.document.querySelectorAll=()=>[{dataset:{method:'card'},querySelector:()=>({value:'30000'})}];
  const pending=ctx.saveHistPay();
  ctx.window._posUid='replacement';
  await pending;
  assert.equal(db.writes.length,0);
});
