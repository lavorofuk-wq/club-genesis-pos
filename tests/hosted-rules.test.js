'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {source,fixture,clone,fakeDb,contextFor,emulator}=require('./helpers/scoped-runtime.cjs');
const {devRules}=require('../dev-server/rules.cjs');

const localOnly={skip:process.env.POS_RULES_EMULATOR!=='1'};
const denied=promise=>assert.rejects(promise,{code:'PERMISSION_DENIED'});
async function setup(name,state) {
  const ns='demo-pos-hosted-'+name;
  const op=await emulator(ns,'op');
  const cashier=await emulator(ns,'cashier');
  const list=await emulator(ns,'list');
  await op.request('.settings/rules','PUT',devRules(),true);
  const access={authorizedUsers:{op:true,cashier:true,list:true},roles:{op:'op',cashier:'cashier',list:'list'}};
  await op.request('','PUT',{access,'pos-dev':state},true);
  return {ns,op,cashier,list};
}

test('isolated development policy cannot publish shared paths or mutate shared rules',()=>{
  const shared=require('../database.rules.json');
  const before=clone(shared);
  const {rules}=devRules();
  assert.deepEqual(Object.keys(rules).sort(),['.read','.write','access','backup-dev','pos-dev']);
  assert.equal(rules['.read'],false);
  assert.equal(rules['.write'],false);
  assert.deepEqual(shared,before);
});

test('hosted rules require membership and a current role on every operation',localOnly,async()=>{
  const {ns,op,cashier,list}=await setup('roles',fixture());
  const session='pos-dev/sessions/t1';
  const anonymous=await fetch('http://127.0.0.1:9017/'+session+'.json?ns='+ns);
  assert.ok([401,403].includes(anonymous.status));
  for(const path of ['','pos','backup','pos-prod','backup-prod','other']) {
    await denied(op.request(path));
    await denied(op.request(path+'/x','PUT',true));
  }
  await denied(cashier.request('access'));
  await denied(list.request('access/roles/cashier'));
  await denied(cashier.request('access/roles/cashier','PUT','op'));
  await denied(list.request('access/authorizedUsers/list','PUT',true));
  assert.equal((await cashier.request(session)).sessionId,'s1');
  for(const [authorized,role] of [[null,null],[true,null],[true,'unknown'],[false,'op'],[null,'cashier']]){
    await op.request('access','PATCH',{'authorizedUsers/cashier':authorized,'roles/cashier':role},true);
    for(const path of [session,'pos-dev/history','pos-dev/_bizDayOperation/type','pos-dev/activeBizDay','pos-dev/casts','backup-dev'])await denied(cashier.request(path));
    await denied(cashier.request('pos-dev/sessions/t2','PUT',{sessionId:'s2'}));
  }
  await op.request('access/authorizedUsers/cashier','PUT',true);
  assert.equal((await cashier.request(session)).sessionId,'s1');
  await op.request('access/roles/cashier','PUT','op');
  assert.equal(await cashier.request('backup-dev'),null);
  await op.request('access/roles/cashier','PUT','list');
  await denied(cashier.request('backup-dev'));
  await denied(cashier.request('pos-dev/bizDays'));
});

test('cashier cannot read restored data even if one re-edit signal is absent',localOnly,async()=>{
  const state=fixture();
  const {op,cashier}=await setup('reedit',state);
  const day=state.activeBizDay;
  for(const [operation,reEdit] of [['start',true],['reopen',false]]){
    await op.request('pos-dev','PATCH',{'_bizDayOperation/type':operation,['bizDays/'+day+'/isReEdit']:reEdit},true);
    for(const key of ['activeBizDay','sessions/t1','history','shifts','assignments','tablePreparations','bizDays/'+day,'bizDaySummaries'])await denied(cashier.request('pos-dev/'+key));
    assert.equal(await cashier.request('pos-dev/_bizDayOperation/type'),operation);
    assert.equal((await op.request('pos-dev/sessions/t1')).sessionId,'s1');
  }
});

test('OP closes replace the latest export atomically, while re-edit and cashier start leave it intact',localOnly,async()=>{
  const state={...fixture(),activeBizDay:null,sessions:{},shifts:{},assignments:{}};
  const {op,cashier}=await setup('business',state);
  const latest=()=>op.request('backup-dev/latestNormalClose');
  const cleared={history:null,sessions:null,shifts:null,assignments:null};
  async function operate(type,day,client=op){
    const id=day.id,closing=type==='end';
    const current=await op.request('pos-dev');
    const ctx=contextFor(client.db(),current);
    ctx.window._posRole=client===op?'op':'cashier';
    ctx.window.posCashierApi={isolated:()=>true};
    ctx.BACKUP_ROOT='backup-dev';
    const summary={id,date:id,startedAt:day.startedAt,sales:0,updatedAt:Date.now()};
    const values={['bizDays/'+id]:day,['bizDaySummaries/'+id]:summary,activeBizDay:closing?null:id,...cleared};
    const key=current.bizDays?.[id]?.isReEdit?id+'_edited':id;
    await ctx.guardedAtomicBizDayUpdate(type,id,closing?id:null,closing?null:id,values,
      closing?{['backup-dev/bizDays/'+key]:{date:id,endedAt:day.endedAt}}:{},closing?{backupKey:key}:{});
  }
  const id='2026-09-08',first={id,date:id,startedAt:1};
  const next={id:'2026-09-09',date:'2026-09-09',startedAt:4};
  assert.equal(await latest(),null);
  await operate('start',first);
  await operate('end',{...first,endedAt:2});
  const original=await latest();
  assert.equal(original.endedAt,2);
  assert.deepEqual(original,await op.request('pos-dev/bizDays/'+id));
  await operate('reopen',{...first,isReEdit:true});
  await operate('end',{...first,endedAt:3});
  assert.equal(await op.request('backup-dev/bizDays/'+id+'_edited/endedAt'),3);
  assert.deepEqual(await latest(),original);
  await operate('start',next,cashier);
  assert.deepEqual(await latest(),original);
  await denied(cashier.request('backup-dev/latestNormalClose'));
  await operate('end',{...next,endedAt:5});
  assert.equal((await latest()).id,next.id);
  assert.equal((await latest()).endedAt,5);
});

async function checkout(state,id,amount) {
  const db=fakeDb(clone(state)),ctx=contextFor(db,state);
  ctx.window._posRole='cashier';
  const session=state.sessions.t1;
  const splits=amount?[{method:'cash',amount:3500},{method:'card',amount:amount-3500}]:[{method:'cash',amount:0}];
  await ctx.guardedCloseSession('t1',clone(session),{
    id,tableId:'t1',sessionId:session.sessionId,startTime:session.startTime,endTime:500,
    total:amount,payMethod:'cash',splits,items:clone(session.items)
  });
  return db.writes[0];
}

test('cashier may add a receipt only in its matching atomic checkout',localOnly,async()=>{
  const state={...fixture(),tables:[{id:'t1',label:'1'}]};
  const {op,cashier,list}=await setup('checkout',state);
  const id=1797429825768123,path='pos-dev/history/'+id;
  const payload=await checkout(state,id,6000);
  await denied(list.request('','PATCH',payload));
  for(const change of [
    p=>delete p['pos-dev/sessions/t1'],
    p=>delete p['pos-dev/tablePreparations/t1'],
    p=>delete p['pos-dev/_scopedOperation'],
    p=>p[path].id++,
    p=>p[path].startTime++,
    p=>p[path].endTime++,
    p=>p[path].sessionId='other',
    p=>p[path].tableId='other',
    p=>p[path].payMethod='other',
    p=>delete p[path].splits,
    p=>p[path].total=-1
  ]){
    const invalid=clone(payload);
    change(invalid);
    await denied(cashier.request('','PATCH',invalid));
  }
  assert.equal(await op.request(path),null);
  assert.equal((await op.request('pos-dev/sessions/t1')).sessionId,'s1');
  await cashier.request('','PATCH',payload);
  assert.equal((await cashier.request(path)).total,6000);
  assert.equal(await op.request('pos-dev/sessions/t1'),null);
  await denied(cashier.request('','PATCH',payload));
  await denied(cashier.request(path,'DELETE'));
  await op.request('pos-dev','PUT',state,true);
  await cashier.request('','PATCH',await checkout(state,id,0));
  assert.equal((await op.request(path)).total,0);
});

async function rename(state) {
  const db=fakeDb(clone(state)),ctx=contextFor(db,state);
  ctx.window._posRole='cashier';
  ctx.window.posCashierApi={isolated:()=>true};
  Object.assign(ctx,{MAX_TABLE_COUNT:30,document:{getElementById:()=>null},APP_VERSION:'6.169',_verNum:()=>616900});
  for(const [from,to] of [
    ['function normalizeCasts','function allCasts'],
    ['const LIGHTWEIGHT_SETTING_PATHS','const sessionSaveQueues'],
    ['function settingConflictError','function castIdQueryValues'],
    ['async function guardedUpdate','function canonicalJsonValue'],
    ['function castNameItemValue','function hasVisibleCastName']
  ])vm.runInContext(source(from,to),ctx);
  ctx.currentCastBizDate=()=>ctx.S.activeBizDay;
  ctx.updateRemoteHash('casts',state.casts);
  ctx.updateRemoteHash('castLifecycleLogs',state.castLifecycleLogs);
  await ctx.guardedCastNameChange('c1','Updated');
  return db.writes[0];
}

test('cashier cast rename propagates only names, preserving receipt items, IDs, and amounts',localOnly,async()=>{
  const item={id:'drink',castId:'c1',castName:'Original',backTargetCastIds:['c1'],backTargetCastNames:['Original'],price:6000,qty:1};
  const state={...fixture(),casts:[{id:'c1',name:'Original',active:true,registeredAt:1,sortIndex:0}],
    sessions:{},shifts:{},assignments:{},_settingsRevisions:{castRoster:0},
    history:{h1:{id:'h1',_rev:1,tableId:'t1',total:6000,startTime:100,endTime:500,items:[item]}}};
  const {op,cashier}=await setup('rename',state);
  const payload=await rename(state);
  const record='pos-dev/history/h1/',name=record+'items/0/castName',backName=record+'items/0/backTargetCastNames/0';
  assert.equal(payload[name],'Updated');
  assert.equal(payload[backName],'Updated');
  assert.ok(!(record+'items' in payload));
  for(const [key,value] of [['total',1],['items/0/castId','other'],['items/0/price',1],['items/0/castName',null],['splits',[{method:'card',amount:1}]]]){
    await denied(cashier.request('','PATCH',{...payload,[record+key]:value}));
  }
  const replacement={...payload,[record+'items']:[{...item,price:1}]};
  delete replacement[name];
  delete replacement[backName];
  await denied(cashier.request('','PATCH',replacement));
  const stale={...payload};
  delete stale['pos-dev/_settingsRevisions/castRoster'];
  await denied(cashier.request('','PATCH',stale));
  assert.equal(await op.request(name),'Original');
  await cashier.request('','PATCH',payload);
  assert.deepEqual(await op.request(record+'items/0'),{...item,castName:'Updated',backTargetCastNames:['Updated']});
  await denied(cashier.request('','PATCH',payload));
});
