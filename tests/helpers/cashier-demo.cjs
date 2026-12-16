'use strict';
const assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const {dbUrl,admin}=require('../../dev-server/service.cjs');
const {origin}=require('../../dev-server/server.cjs');
const {fingerprint}=require('../../cashier-state.js');
const day='2026-09-11';
const start=Date.parse(day+'T20:00:00+09:00');
const stop=Date.parse('2026-09-12T01:30:00+09:00');
function dayData(id=day){
  const since=Date.parse(id+'T20:00:00+09:00');
  const end=since+stop-start;
  const record={id:since+1,tableId:'1',tableLabel:'1',guests:1,startTime:since+1,endTime:end,
    total:30000,tax:0,discount:0,subtotal:30000,payMethod:'cash',splits:[{method:'cash',amount:10000},{method:'card',amount:20000}],
    items:[{id:'set',label:'セット',price:30000,qty:1,isSet:true}],_rev:1};
  return {activeBizDay:id,_capabilities:{scopedAtomicValidationVersion:614400,bizDayAtomicValidationVersion:614100,tableChangeAtomicValidationVersion:614300},
    bizDays:{[id]:{id,date:id,startedAt:since,_rev:1}},bizDaySummaries:{[id]:{id,date:id,startedAt:since,_dayRev:1,updatedAt:since,sales:0}},
    _bizDayRevisions:{[id]:1},_writeGate:{nonce:'start-'+id,versionNum:616900},
    _bizDayOperation:{type:'start',dayId:id,nonce:'init-'+id},
    history:{[record.id]:record},tables:[{id:'1',label:'1'}],
    casts:[{id:'c1',name:'デモ',active:true,registeredAt:since,castType:'regular',internalNo:1}],
    shifts:{s1:{id:'s1',castId:'c1',castName:'デモ',castType:'regular',clockIn:since,clockOut:end,_rev:1}}};
}
function confirm(pos){
  const id=pos.activeBizDay;
  return {id,revision:pos._bizDayRevisions[id],writeNonce:pos._writeGate.nonce,
    digest:createHash('sha256').update(fingerprint(pos)).digest('hex')};
}
async function db(method='GET',body){
  const response=await fetch(dbUrl,{method,headers:admin,body:JSON.stringify(body),redirect:'error'});
  assert.ok(response.ok,'Local DB '+method+' '+response.status);
  return response.json();
}
async function request(token,action,body={}){
  const res=await fetch(origin+'/cashier/'+action,{method:'POST',redirect:'error',headers:{
    'Content-Type':'application/json',Origin:origin,Authorization:'Bearer '+token},body:JSON.stringify(body)});
  return {status:res.status,...await res.json()};
}
async function demo(){
  const accounts={},access={authorizedUsers:{},roles:{}};
  for(const role of ['cashier','op','list']){
    const credentials={email:role+'-'+randomUUID()+'@example.invalid',password:randomUUID()};
    const res=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...credentials,returnSecureToken:true}),redirect:'error'});
    assert.equal(res.status,200);
    const account=await res.json();
    access.roles[account.localId]=role;
    access.authorizedUsers[account.localId]=true;
    accounts[role]={...credentials,token:account.idToken,uid:account.localId};
  }
  const root=await db();
  assert.ok(!root||root.testDemo===true,'Only an empty or dedicated test DB is supported');
  await db('PUT',{access,'pos-dev':dayData(),testDemo:true});
  return accounts;
}
module.exports={day,dayData,confirm,db,request,demo};
