(function(){
  const SDKS=[
    "https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js",
    "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth-compat.js",
    "https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js"
  ];
  const cfg={apiKey:"AIzaSyD_7XgXow1D-cp-TNsbqitjMzJCGD5DE64",authDomain:"club-genesis-5cba7.firebaseapp.com",databaseURL:"https://club-genesis-5cba7-default-rtdb.asia-southeast1.firebasedatabase.app",projectId:"club-genesis-5cba7",storageBucket:"club-genesis-5cba7.firebasestorage.app",messagingSenderId:"591051426146",appId:"1:591051426146:web:08a486510b89d6be0e443b"};

  const productionOrigin="https://club-genesis-pos.vercel.app";
  const environmentError="接続先を確認できないため起動を停止しました。POSのURLと環境設定を確認してください。";
  async function fingerprint(value){
    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
    return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
  }
  async function resolveEnvironment(){
    const {origin,hostname}=window.location;
    const hosted=window.__posHostedDev;
    if(window.__posDemo===true){
      if(hosted!==undefined||origin!=="http://127.0.0.1:4189")throw new Error(environmentError);
      return {mode:"demo",origin,options:{
        projectId:"demo-genesis-pos",apiKey:"demo",authDomain:"demo-genesis-pos.firebaseapp.com",
        databaseURL:"https://demo-genesis-pos-default-rtdb.firebaseio.com"
      }};
    }
    if(origin===productionOrigin){
      if(hosted!==undefined||!cfg)throw new Error(environmentError);
      // Pin both Authentication and RTDB. The preview build removes cfg.
      const identity=JSON.stringify([cfg.projectId,cfg.appId,cfg.databaseURL,cfg.authDomain,cfg.apiKey]);
      if(await fingerprint(identity)!=="d700884af7d235750bed84912a9c7241f7d7e53c9e38604698e220cc6f01b2e4")throw new Error(environmentError);
      return {mode:"production",origin,options:cfg};
    }
    // A Preview must match both the deployed origin list and the dedicated
    // Firebase app. The API key selects Authentication independently of RTDB.
    if(!hosted||origin!=="https://"+hostname||!/^[a-z0-9-]+\.vercel\.app$/.test(hostname)||
       !Array.isArray(hosted.hosts)||!hosted.hosts.includes(hostname))throw new Error(environmentError);
    const {projectId,appId,authDomain,databaseURL,apiKey}=hosted;
    if(projectId!=="club-genesis-pos-dev"||appId!=="1:477974275288:web:8db43f1b4c52e04ef1a3ad"||
       authDomain!==projectId+".firebaseapp.com"||
       databaseURL!=="https://club-genesis-pos-dev-default-rtdb.asia-southeast1.firebasedatabase.app"||
       typeof apiKey!=="string")throw new Error(environmentError);
    if(await fingerprint(apiKey)!=="58d5cc80b1f3e3c38872aa657dc4f1423211ab5963c1775a0edaa2c6a9db87db")throw new Error(environmentError);
    return {mode:"hosted",origin,options:{projectId,appId,authDomain,databaseURL,apiKey}};
  }
  function displayDevelopmentLabel(){
    const bar=document.createElement("div");
    bar.id="pos-dev-label";
    bar.textContent="開発環境";
    document.body.prepend(bar);
    document.documentElement.classList.add("pos-development");
    document.getElementById("auth-gate").style.top="var(--pos-dev-height,0px)";
    document.title="【開発環境】"+document.title;
  }
  function setLoading(msg,sub){
    const lmsg=document.getElementById("lmsg");
    const lsub=document.getElementById("lsub");
    if(lmsg)lmsg.textContent=msg;
    if(lsub&&sub!==undefined)lsub.textContent=sub;
  }
  function domReady(){
    if(document.readyState!=="loading")return Promise.resolve();
    return new Promise(resolve=>document.addEventListener("DOMContentLoaded",resolve,{once:true}));
  }
  function loadScript(src,timeoutMs){
    return new Promise((resolve,reject)=>{
      if([].some.call(document.scripts,s=>s.src===src&&s.dataset.ready==="1"))return resolve();
      const existing=[].find.call(document.scripts,s=>s.src===src);
      const s=document.createElement("script");
      let done=false;
      const finish=(err)=>{
        if(done)return;
        done=true;
        clearTimeout(timer);
        if(err)reject(err);else{s.dataset.ready="1";resolve();}
      };
      const timer=setTimeout(()=>finish(new Error("SDK load timeout: "+src)),timeoutMs||12000);
      s.onload=()=>finish();
      s.onerror=()=>finish(new Error("SDK load failed: "+src));
      s.src=existing?(src+(src.includes("?")?"&":"?")+"retry="+Date.now()):src;
      s.async=false;
      document.head.appendChild(s);
    });
  }
  async function ensureFirebaseSdk(){
    if(window.firebase&&firebase.auth&&firebase.database)return;
    for(const src of SDKS)await loadScript(src,15000);
    if(!window.firebase||!firebase.auth||!firebase.database)throw new Error("Firebase SDK is unavailable");
  }
  function authMessage(error){
    const code=error&&error.code;
    if(code==="auth/invalid-email")return "メールアドレスの形式を確認してください";
    if(code==="auth/user-disabled")return "このアカウントは無効になっています";
    if(code==="auth/too-many-requests")return "試行回数が多すぎます。時間をおいて再度お試しください";
    if(code==="auth/network-request-failed")return "ネットワーク接続を確認してください";
    if(code==="auth/invalid-login-credentials"||code==="auth/user-not-found"||code==="auth/wrong-password")return "メールアドレスまたはパスワードが違います";
    return "ログインできませんでした。入力内容と通信環境を確認してください";
  }
  function showLogin(message){
    const gate=document.getElementById("auth-gate");
    const loading=document.getElementById("loading");
    const err=document.getElementById("auth-error");
    if(loading)loading.style.display="none";
    if(gate)gate.style.display="flex";
    if(err){err.textContent=message||"";err.style.display=message?"block":"none";}
    const email=document.getElementById("auth-email");
    if(email)setTimeout(()=>email.focus(),0);
  }
  function hideLogin(){
    const gate=document.getElementById("auth-gate");
    if(gate)gate.style.display="none";
    const loading=document.getElementById("loading");
    if(loading)loading.style.display="flex";
  }
  function setLoginBusy(busy){
    const button=document.getElementById("auth-submit");
    const email=document.getElementById("auth-email");
    const password=document.getElementById("auth-password");
    if(button){button.disabled=busy;button.textContent=busy?"確認中...":"ログイン";}
    if(email)email.disabled=busy;
    if(password)password.disabled=busy;
  }
  function bindLogin(auth){
    const form=document.getElementById("auth-form");
    if(!form||form.dataset.bound==="1")return;
    form.dataset.bound="1";
    form.addEventListener("submit",async event=>{
      event.preventDefault();
      const email=document.getElementById("auth-email");
      const password=document.getElementById("auth-password");
      const err=document.getElementById("auth-error");
      if(err)err.style.display="none";
      setLoginBusy(true);
      try{
        await auth.signInWithEmailAndPassword((email.value||"").trim(),password.value||"");
        password.value="";
      }catch(error){
        showLogin(authMessage(error));
      }finally{
        setLoginBusy(false);
      }
    });
  }
  async function readAuthorization(db,user){
    const [allowed,role]=await Promise.all([
      db.ref("access/authorizedUsers/"+user.uid).once("value"),
      db.ref("access/roles/"+user.uid).once("value")
    ]);
    return allowed.val()===true?window.PosAccess.normalizeRole(role.val()):null;
  }
  async function productionCashierReady(db){
    // Prior rules deny this single field. Keep the existing checkout path
    // for that login only. A network error must never downgrade a session.
    try{
      await db.ref("pos/_bizDayOperation/type").get();
      return true;
    }catch(error){
      if(/^permission_denied$/i.test(error?.code)||/\bpermission[ _]denied\b/i.test(error?.message))return false;
      throw error;
    }
  }
  function clearPrivateView(){
    window._fbReady=false;
    window._fbFirstSync=false;
    window._posAccessInvalidated=true;
    window._posRole=null;
    window._posUid=null;
    window._db=null;
    const app=document.getElementById("app");
    if(app){app.style.display="none";app.setAttribute("inert","");}
    ["m","md","fom-inner","receipt-print-area"].forEach(id=>{
      const el=document.getElementById(id);if(el)el.textContent="";
    });
    const modal=document.getElementById("floor-order-modal");if(modal)modal.style.display="none";
    const password=document.getElementById("auth-password");if(password)password.value="";
    if(typeof window.posClearPrivateState==="function"){
      try{window.posClearPrivateState();}catch(_clearError){}
    }
  }
  function exposeDatabase(db,mode){
    window._db=db;
    const isProd=mode==="production";
    window.FB_ROOT=isProd?"pos":"pos-dev";
    window._fbRoot=window.FB_ROOT;
    window.BACKUP_ROOT=isProd?"backup":"backup-dev";
    window._backupRoot=window.BACKUP_ROOT;
    window._ref=function(database,path){return database.ref(path);};
    window._set=function(ref,val){return ref.set(val);};
    window._on=function(ref,cb,err){ref.on("value",cb,err);};
    window._fbReady=true;
    window.dispatchEvent(new Event("fbReady"));
  }
  async function init(){
    try{
      const {mode,origin,options}=await resolveEnvironment();
      if(mode==="hosted"){
        await domReady();
        displayDevelopmentLabel();
      }
      setLoading("認証機能を読み込み中...","ネットワークを確認しています");
      await ensureFirebaseSdk();
      await domReady();
      setLoading("ログイン状態を確認中...","認証情報を安全に確認しています");
      if(!firebase.apps.length)firebase.initializeApp(options);
      const actual=firebase.app().options;
      if(Object.keys(options).some(key=>actual[key]!==options[key]))throw new Error(environmentError);
      const auth=firebase.auth();
      const db=firebase.database();
      if(mode==="demo"){
        auth.useEmulator("http://127.0.0.1:9099",{disableWarnings:true});
        db.useEmulator("127.0.0.1",9017);
      }
      if(!window.PosAccess)throw new Error("Access policy is unavailable");
      await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
      let productionOperations=false;
      Object.defineProperty(window,"posFirebaseEnvironment",{
        value:Object.freeze({mode,origin,projectId:actual.projectId,databaseURL:actual.databaseURL,appId:actual.appId,
          get productionOperations(){return productionOperations;}})
      });
      bindLogin(auth);
      let authSequence=0;
      let invalidating=false;
      let accessSubscriptions=[];
      function stopAccessSubscriptions(){
        accessSubscriptions.forEach(({ref,listener})=>ref.off("value",listener));
        accessSubscriptions=[];
      }
      async function invalidateAccess(message){
        if(invalidating)return;
        invalidating=true;
        authSequence++;
        productionOperations=false;
        clearPrivateView();
        stopAccessSubscriptions();
        if(typeof db.goOffline==="function")db.goOffline();
        showLogin(message||"");
        try{await auth.signOut();}catch(_signOutError){}finally{window.location.reload();}
      }
      window.posSignOut=()=>invalidateAccess("");
      function watchAuthorization(user,role){
        const checks=[
          ["access/authorizedUsers/"+user.uid,value=>value===true],
          ["access/roles/"+user.uid,value=>value===role]
        ];
        checks.forEach(([path,valid])=>{
          if(invalidating)return;
          const ref=db.ref(path);
          const listener=snap=>{
            if(!valid(snap.val()))invalidateAccess("アクセス権限が変更されました。もう一度ログインしてください");
          };
          accessSubscriptions.push({ref,listener});
          ref.on("value",listener,()=>invalidateAccess("アクセス権限を確認できませんでした。もう一度ログインしてください"));
        });
      }
      auth.onAuthStateChanged(async user=>{
        if(invalidating)return;
        const sequence=++authSequence;
        if(window._fbReady&&(!user||user.uid!==window._posUid)){
          await invalidateAccess("ログイン状態が変更されました。もう一度ログインしてください");return;
        }
        if(!user){showLogin("");return;}
        if(window._fbReady)return;
        hideLogin();
        setLoading("アクセス権限を確認中...","許可されたアカウントか確認しています");
        try{
          const role=await readAuthorization(db,user);
          if(invalidating||sequence!==authSequence)return;
          if(!role){
            await auth.signOut();
            showLogin("このアカウントにはPOSの利用権限がありません。管理者に権限の設定を依頼してください");
            return;
          }
          const enableProduction=mode==="production"&&(role==="op"||
            (role==="cashier"&&await productionCashierReady(db)));
          if(invalidating||sequence!==authSequence)return;
          window._posRole=role;
          window._posUid=user.uid;
          window._posAccessInvalidated=false;
          watchAuthorization(user,role);
          if(invalidating||sequence!==authSequence)return;
          productionOperations=enableProduction;
          exposeDatabase(db,mode);
        }catch(error){
          if(invalidating||sequence!==authSequence)return;
          productionOperations=false;
          stopAccessSubscriptions();
          window._posRole=null;
          window._posUid=null;
          console.error("Authorization check failed",error&&error.code||"unknown");
          try{await auth.signOut();}catch(_signOutError){}
          showLogin("アクセス権限を確認できませんでした。管理者に連絡してください");
        }
      },error=>{
        if(window._fbReady){invalidateAccess("ログイン状態を確認できませんでした。もう一度ログインしてください");return;}
        console.error("Auth state check failed",error&&error.code||"unknown");
        showLogin(authMessage(error));
      });
    }catch(e){
      console.error("Firebase init failed",e);
      window._fbInitError=e;
      await domReady();
      setLoading("認証機能の初期化エラー",e.message===environmentError?environmentError:"ネットワークまたはFirebase SDKの読み込みを確認してください");
      window.dispatchEvent(new CustomEvent("fbError",{detail:e}));
    }
  }
  init();
})();
