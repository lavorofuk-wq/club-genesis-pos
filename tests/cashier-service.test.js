'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {execute}=require('../dev-server/service.cjs');
const {start}=require('../dev-server/server.cjs');
const {createHash}=require('node:crypto');
const {fingerprint}=require('../cashier-state.js');
const {confirm,day,dayData,demo,db,request}=require('./helpers/cashier-demo.cjs');
function open(){
  return {access:{roles:{test:'cashier'},authorizedUsers:{test:true}},'pos-dev':dayData()};
}
function close(root,now=Date.parse('2026-09-12T02:00:00+09:00')){
  return execute(root,'test','close',confirm(root['pos-dev']),now);
}
const latest=root=>execute(root,'test','export',{}).payload;
function another(root,id='2026-09-12'){
  const pos=root['pos-dev'],next=dayData(id);
  for(const key of ['bizDays','bizDaySummaries','_bizDayRevisions'])next[key]={...pos[key],...next[key]};
  Object.assign(pos,next);
}
test('server chooses latest normal close even after a new day, empty latest never falls back',()=>{
  const root=open();
  assert.throws(()=>latest(root));
  close(root);
  const first=latest(root);
  another(root);
  assert.deepEqual(latest(root),first);
  close(root,Date.parse('2026-09-13T03:00:00+09:00'));
  assert.equal(latest(root).businessDate,'2026-09-12');
  another(root,'2026-09-13');
  delete root['pos-dev'].history;
  close(root,Date.parse('2026-09-14T03:00:00+09:00'));
  assert.throws(()=>latest(root),e=>e.userMessage.includes('会計データがありません'));
});
test('legacy normal backups identify latest even with a later OP re-edit of an older day',()=>{
  const root=open();
  close(root);another(root);close(root,Date.parse('2026-09-13T03:00:00+09:00'));
  const pos=root['pos-dev'];
  delete root['backup-dev'].latestNormalClose;
  pos.bizDays[day].endedAt=Date.parse('2026-09-14T16:00:00+09:00');
  root['backup-dev'].bizDays[day+'_edited']={...pos.bizDays[day],edited:true};
  assert.equal(latest(root).businessDate,'2026-09-12');
  delete root['backup-dev'].bizDays['2026-09-12'];
  assert.throws(()=>latest(root));
});
test('no date argument, previous day, re-edit, deleted day, stale revision or archived details',()=>{
  const root=open();
  close(root);
  assert.throws(()=>execute(root,'test','export',{day}));
  assert.throws(()=>execute(root,'test','export',{correction:true}));
  assert.throws(()=>execute(root,'test','export',{rebuildUnsubmitted:true}));
  const pos=root['pos-dev'],original=structuredClone(pos.bizDays[day]);
  pos._bizDayOperation.type='reopen';
  assert.throws(()=>latest(root));
  pos._bizDayOperation.type='end';
  pos.bizDays[day]._rev++;
  assert.throws(()=>latest(root));
  delete pos.bizDays[day];
  assert.throws(()=>latest(root));
  pos.bizDays[day]=original;
  const first=latest(root);
  pos.activeBizDay=day;
  pos.bizDays[day]={_rev:3,id:day,date:day,startedAt:original.endedAt+1};
  assert.deepEqual(latest(root),first);
});
test('changed detail without gate update prevents close, receipts normalized across SDK key forms',()=>{
  const root=open(),pos=root['pos-dev'];
  const stale=confirm({...pos,history:Object.values(pos.history)});
  assert.deepEqual(stale,confirm(pos));
  Object.values(pos.history)[0].note='edited';
  assert.throws(()=>execute(root,'test','close',stale));
  assert.equal(pos.activeBizDay,day);
  assert.equal(root['backup-dev'],undefined);
});
test('roles and authorization rechecked by server, demo root cannot contain production branches',()=>{
  for(const mutate of [r=>r.access.roles.test='op',r=>r.access.roles.test='list',r=>r.access.authorizedUsers.test=false,
    r=>r.pos={},r=>r.backup={},r=>r['pos-dev'].bizDays[day].isReEdit=true]){
    const root=open();mutate(root);
    assert.throws(()=>close(root),{status:403});
    assert.throws(()=>latest(root),{status:403});
  }
});
function change(pos,amount=30000){
  const record=Object.values(pos.history)[0];
  const digest=createHash('sha256').update(fingerprint({history:[record]})).digest('hex');
  return {id:record.id,day:pos.activeBizDay,digest,splits:[{method:'card',amount}]};
}
test('corrections preserve original contents and reject overpayment, stale invoices and extra fields',()=>{
  const root=open(),pos=root['pos-dev'],request=change(pos);
  const apply=body=>execute(root,'test','payment',body);
  assert.throws(()=>apply(change(pos,29999)));
  assert.throws(()=>apply(change(pos,30001)));
  assert.throws(()=>apply({...request,total:99999}));
  assert.throws(()=>apply({...request,day:'2026-09-10'}));
  apply(request);
  assert.throws(()=>apply(request));
  const record=Object.values(pos.history)[0];
  assert.equal(record.total,30000);
  assert.equal(record._rev,2);
  assert.deepEqual(record.splits,[{method:'card',amount:30000}]);
  close(root);
  assert.equal(latest(root).sales.cardSales,30000);
});
test('real local Auth, DB CAS: two simultaneous requests issue one archive, replay and revoked role blocked',
  {skip:process.env.POS_RULES_EMULATOR!=='1'},async t=>{
    const server=await start();
    t.after(()=>server.close());
    const {cashier,op,list}=await demo(), initial=await db();
    let expectation=confirm(initial['pos-dev']);
    for(const token of ['invalid',list.token,op.token]){
      for(const action of ['export','close']){
        const result=await request(token,action,action==='close'?expectation:{});
        assert.equal(result.status,403);
        assert.equal(result.payload,undefined);
      }
    }
    assert.equal((await request(cashier.token,'export',{date:day})).status,403);
    assert.deepEqual(await db(),initial);
    const correction=change(initial['pos-dev']);
    assert.equal((await request(list.token,'payment',correction)).status,403);
    assert.equal((await request(cashier.token,'payment',change(initial['pos-dev'],1))).status,409);
    assert.equal((await request(cashier.token,'payment',correction)).status,200);
    assert.equal((await request(cashier.token,'payment',correction)).status,409);
    assert.equal((await request(cashier.token,'close',expectation)).status,409);
    expectation=confirm((await db())['pos-dev']);
    const results=await Promise.all([1,2].map(()=>request(cashier.token,'close',expectation)));
    assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
    assert.equal((await request(cashier.token,'close',expectation)).status,409);
    const closed=await db();
    assert.equal(closed['pos-dev'].activeBizDay,undefined);
    assert.equal(closed['backup-dev'].latestNormalClose._rev,2);
    assert.equal(closed['pos-dev'].bizDays[day].history.length,1);
    const first=await request(cashier.token,'export');
    assert.equal(first.status,200);
    assert.equal(first.payload.sales.cardSales,30000);
    assert.deepEqual(await request(cashier.token,'export'),first);
    await db('PATCH',{['access/roles/'+cashier.uid]:'list'});
    assert.equal((await request(cashier.token,'export')).status,403);
  });
