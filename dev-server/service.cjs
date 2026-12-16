'use strict';
const {randomUUID,createHash}=require('node:crypto');
const {closeBusiness,correctPayment}=require('./close.cjs');
const {exportLatest}=require('./gms.cjs');
const {fingerprint}=require('../cashier-state.js');
const project='demo-genesis-pos';
const dbUrl='http://127.0.0.1:9017/.json?ns='+project+'-default-rtdb';
const authUrl='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:lookup?key=demo';
const admin={Authorization:'Bearer owner','Content-Type':'application/json'};

function fail(userMessage,status=409) {
  throw Object.assign(new Error('Rejected'),{userMessage,status});
}
function deny(){fail('この機能を利用できません。ログイン状態と権限を確認してください。',403);}
async function userId(token){
  if(!token||token.length>8192)deny();
  // Emulator tokens are unsigned. The entire service is restricted to local
  // demo resources. A hosted implementation must verify signed tokens.
  let claims;
  try {claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url'));}catch{deny();}
  if(claims?.aud!==project||claims.iss!=='https://securetoken.google.com/'+project||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(claims.sub)||!(claims.exp>Date.now()/1000))deny();
  const res=await fetch(authUrl,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({idToken:token}),signal:AbortSignal.timeout(5000),redirect:'error'});
  if(!res.ok)deny();
  const account=(await res.json()).users?.[0];
  if(!account||account.disabled||account.localId!==claims.sub||Number(account.validSince)>claims.auth_time)deny();
  return account.localId;
}
function loadLatest(root){
  const pos=root['pos-dev'];
  const stored=root['backup-dev']?.latestNormalClose;
  if(stored){
    if(!stored.id || !stored.startedAt || stored.id!==stored.date || !stored.endedAt || !stored._rev)
      fail('直近の営業終了データを確認できません。OPに確認してください。');
    const current=pos.bizDays?.[stored.id];
    // Same-date overwrite-start must not erase the preceding closing.
    if(current && !current.endedAt && pos.activeBizDay===stored.id && current._rev>stored._rev)return stored;
    if(!current || current.startedAt!==stored.startedAt || current._rev<stored._rev || !current.endedAt)
      fail('直近の営業日が変更されています。OPに確認してください。');
    if(current._rev!==stored._rev && !pos.gmsExportMeta?.[stored.id])
      fail('営業終了後に変更があります。OPに出力を依頼してください。');
    return current;
  }
  // Legacy days: unedited backups record the original close time, whereas
  // bizDays.endedAt is overwritten on every re-edit. Never skip a doubtful day.
  const backups=root['backup-dev']?.bizDays||{};
  const days=Object.entries(pos.bizDays||{}).filter(([,d])=>d.endedAt);
  if(!days.length)fail('終了済みの営業日がありません。');
  const unknown=()=>fail('直近の通常営業日を特定できません。OPに確認してください。');
  const times=new Set();
  let latest;
  for(const [id,d] of days){
    const b=backups[id];
    if(!b||b.edited||b.date!==id||d.date!==id||b.startedAt!==d.startedAt||
       !Number.isSafeInteger(b.endedAt)||b.endedAt<b.startedAt||times.has(b.endedAt))unknown();
    times.add(b.endedAt);
    if(!latest||latest.endedAt<b.endedAt)latest=b;
  }
  for(const [key,b] of Object.entries(backups)){
    if(!key.endsWith('_edited')&&b.endedAt>=latest.endedAt&&key!==latest.date)unknown();
  }
  const latestDay=pos.bizDays[latest.date];
  if(latestDay.endedAt!==latest.endedAt&&!pos.gmsExportMeta?.[latest.date])unknown();
  return latestDay;
}
function execute(root,uid,action,body,now=Date.now()){
  if(!root || root.pos || root.backup || root.access?.authorizedUsers?.[uid]!==true || root.access.roles?.[uid]!=='cashier')deny();
  const pos=root['pos-dev'];
  if(!pos || pos.bizDays?.[pos.activeBizDay]?.isReEdit || pos._bizDayOperation?.type==='reopen')deny();
  if(!body || typeof body!=='object'||Array.isArray(body))deny();
  if(action==='close'){
    if(Object.keys(body).sort().join(',')!=='digest,id,revision,writeNonce' ||
       body.digest!==createHash('sha256').update(fingerprint(pos)).digest('hex'))
      fail('会計・出勤・配席またはテーブルが変更されました。最新データを確認してから営業終了してください。');
    const day=closeBusiness(root,body,now,randomUUID());
    root['backup-dev'].latestNormalClose=structuredClone(day);
    return {closed:true};
  }
  if(action==='payment'){
    if(Object.keys(body).sort().join(',')!=='day,digest,id,splits')deny();
    const matches=Object.values(pos.history||{}).filter(row=>row.id===body.id);
    if(!body.day||body.day!==pos.activeBizDay||matches.length!==1||
        createHash('sha256').update(fingerprint({history:matches})).digest('hex')!==body.digest)
      fail('会計履歴が他端末で更新されました。支払変更を開き直してください。');
    correctPayment(pos,matches[0],body.splits,now,randomUUID());
    return {saved:true};
  }
  if(action!=='export'||Object.keys(body).length)deny();
  const snapshot=loadLatest(root);
  const {payload,meta}=exportLatest(pos,snapshot,now);
  pos.gmsExportMeta={...pos.gmsExportMeta,[snapshot.date]:meta};
  return {payload};
}

async function transact(token,action,body){
  const uid=await userId(token);
  // Compare-and-set across role, live data, backup and issuance. Only the
  // emulator is reachable. Never replay a stale close or fall back to a date.
  const before=await fetch(dbUrl,{headers:{...admin,'X-Firebase-ETag':'true'},redirect:'error',signal:AbortSignal.timeout(8000)});
  const tag=before.headers.get('etag');
  if(!before.ok||!tag)fail('営業状態を取得できません。');
  const root=await before.json();
  const result=execute(root,uid,action,body);
  const response=await fetch(dbUrl,{method:'PUT',headers:{...admin,'If-Match':tag},
    body:JSON.stringify(root),redirect:'error',signal:AbortSignal.timeout(15000)});
  await response.body?.cancel();
  if(response.status===412)fail('他端末で更新されました。最新状態を確認してください。');
  if(!response.ok)fail('保存できませんでした。接続状態を確認してください。');
  return result;
}
module.exports={execute,transact,dbUrl,admin,project};
