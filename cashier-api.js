(function(){
  'use strict';
  function isolated(){
    const env=window.posFirebaseEnvironment;
    if(!env||env.origin!==location.origin)return false;
    const app=window.firebase?.app().options;
    if(!app||app.projectId!==env.projectId||app.databaseURL!==env.databaseURL)return false;
    if(env.mode==='production'){
      // firebase-init checks the complete production identity before auth
      // and enables this login only after checking the server rules.
      return env.productionOperations===true&&env.origin==='https://club-genesis-pos.vercel.app'&&
        !!env.appId&&app.appId===env.appId&&window.FB_ROOT==='pos'&&window.BACKUP_ROOT==='backup';
    }
    if(window.FB_ROOT!=='pos-dev'||window.BACKUP_ROOT!=='backup-dev')return false;
    return (env.mode==='demo'&&env.projectId==='demo-genesis-pos')||
      (env.mode==='hosted'&&env.projectId==='club-genesis-pos-dev');
  }
  const available=()=>isolated() && !window._posAccessInvalidated && window._posRole==='cashier' &&
    window._posUid && firebase.auth().currentUser?.uid===window._posUid && !S.cashierReEdit;
  const reject=userMessage=>{throw Object.assign(new Error('CASHIER_REQUEST_REJECTED'),{userMessage});};
  function check(uid){
    if(!available()||uid!==window._posUid||!requireFirebaseReady({silent:true}))reject('権限または接続状態を確認して、もう一度実行してください。');
  }
  let generation=0;
  async function post(action,body,uid,epoch){
    check(uid);
    const token=await firebase.auth().currentUser.getIdToken();
    check(uid);
    if(epoch!==generation)reject('営業状態が変わりました。');
    const url=window.posFirebaseEnvironment.mode==='demo'?'/cashier/'+action:'/api/cashier?operation='+action;
    const response=await fetch(url,{method:'POST',cache:'no-store',redirect:'error',mode:'same-origin',referrerPolicy:'same-origin',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
    const result=await response.json();
    if(!response.ok)reject(result.message||'操作に失敗しました。最新データを確認してください。');
    return result;
  }
  async function close(){
    const uid=window._posUid;
    check(uid);
    const id=S.activeBizDay,epoch=generation;
    if(!id || arguments.length)reject('現在営業中の営業日だけ終了できます。');
    const bytes=new TextEncoder().encode(cashierFingerprint(S));
    const [hash,gate,version]=await Promise.all([
      crypto.subtle.digest('SHA-256',bytes),
      window._db.ref(window.FB_ROOT+'/_writeGate/nonce').get(),
      window._db.ref(window.FB_ROOT+'/_bizDayRevisions/'+id).get()
    ]);
    if(S.activeBizDay!==id||epoch!==generation)reject('営業状態が変わりました。');
    const digest=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
    const result=await post('close',{id,digest,writeNonce:gate.val(),revision:version.val()},uid,epoch);
    return result.closed===true;
  }
  async function exportLatest(){
    if(arguments.length)reject('出力日を指定できません。');
    const uid=window._posUid;
    const result=await post('export',{},uid,generation);
    check(uid);
    return result.payload;
  }
  async function payment(expected,splits){
    const uid=window._posUid,day=S.activeBizDay,epoch=generation;
    check(uid);
    const bytes=new TextEncoder().encode(cashierFingerprint({history:[expected]}));
    const hash=await crypto.subtle.digest('SHA-256',bytes);
    const digest=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
    const result=await post('payment',{day,id:expected.id,digest,splits},uid,epoch);
    if(!result.saved)reject('支払方法を保存できませんでした。');
  }
  // Reopening a day temporarily replaces the live collections with history.
  // Detach all subscriptions and clear the previous view even if RTDB cancels
  // its listeners before delivering the operation type.
  function monitor(db,paths){
    const uid=window._posUid;
    let handles=[],mode;
    const current=()=>!window._posAccessInvalidated&&window._posUid===uid&&window._posRole==="cashier";
    function transition(next){
      if(!current()||mode===next)return;
      mode=next;
      S.cashierMode=next;
      const epoch=++generation;
      for(const [ref,listener] of handles)ref.off("value",listener);
      handles=[];
      const previous=S.activeBizDay;
      S.cashierReEdit=true;
      Object.assign(S,{activeBizDay:null,history:[],sessions:{},tablePreparations:{},shifts:{},assignments:{},bizDays:{},bizDaySummaries:{}});
      invalidateBusinessDayDialogs(previous||"loading",null);
      if(window._fbFirstSync){vw="home";render();}
      if(next==="reopen"||next==="blocked"){
        for(const path of [...paths,"$activeBizDayRecord"])finishInitialPosSyncPath(path);
        return;
      }
      const pending=new Set(paths);
      for(const path of paths){
        const ref=db.ref(window.FB_ROOT+"/"+path);
        const listener=snap=>{
          if(!current()||generation!==epoch)return;
          pending.delete(path);
          if(!pending.size)S.cashierReEdit=false;
          applyPosCoreValue(db,path,snap.val());
        };
        handles.push([ref,listener]);
        ref.on("value",listener,()=>{
          if(current()&&epoch===generation)transition("blocked");
        });
      }
    }
    S.cashierReEdit=true;
    db.ref(window.FB_ROOT+"/_bizDayOperation/type").on("value",snap=>transition(snap.val()||"initial"),()=>transition("blocked"));
  }
  window.posCashierApi=Object.freeze({isolated,available,close,exportLatest,payment,monitor});
})();
