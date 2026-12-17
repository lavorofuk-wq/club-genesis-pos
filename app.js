// ===== DEFAULTS =====
const DC=[{id:1,name:"すず"},{id:2,name:"みお"},{id:3,name:"みゆ"},{id:4,name:"ひなの"},{id:5,name:"れな"},{id:6,name:"まなみ"},{id:7,name:"せりか"},{id:8,name:"あむ"},{id:9,name:"さき"},{id:10,name:"こはる"},{id:11,name:"さり"},{id:12,name:"かのん"},{id:13,name:"かすみ"},{id:14,name:"なな"},{id:15,name:"ゆうか"},{id:16,name:"めぐみ"},{id:17,name:"れみ"},{id:18,name:"ももか"},{id:19,name:"あみ"},{id:20,name:"るな"},{id:21,name:"あゆな"}];
const DM={castCustomItems:[],normalSets:[],sets:[{id:"s1",label:"セット料金",price:8000,minutes:60},{id:"s2",label:"案内所特別①",price:5000,minutes:60},{id:"s3",label:"案内所特別②",price:6000,minutes:60},{id:"s4",label:"案内所特別③",price:7000,minutes:60},{id:"s5",label:"同伴セット",price:12000,minutes:90}],options:[{id:"fd",label:"フリードリンク",price:2000},{id:"hs",label:"本指名料",price:2000},{id:"bs",label:"場内指名料",price:2000},{id:"dh",label:"同伴料",price:3000},{id:"sc",label:"シングルチャージ",price:2000}],extensions:[{id:"e30",label:"延長30分",price:4000,minutes:30},{id:"e60",label:"延長60分",price:8000,minutes:60}],vip:[{id:"v60",label:"VIP室料 60分",price:30000,minutes:60},{id:"v30",label:"VIP室料延長 30分",price:15000,minutes:30}],karaoke:[],castDrinks:[{id:"cd2",label:"キャストドリンク 2,000円",price:2000},{id:"cd3",label:"キャストドリンク 3,000円",price:3000}],drinks:[{id:"so",label:"ソーダ",price:1000},{id:"pi",label:"ピッチャー",price:1000},{id:"o1",label:"その他 1,000円",price:1000},{id:"o2",label:"その他 2,000円",price:2000},{id:"o3",label:"その他 3,000円",price:3000}],champagne:[],keepBottles:[],wine:[],whisky:[],shochu:[],brandy:[]};
const DT=[{id:"t1",label:"テーブル 1",vip:false},{id:"t2",label:"テーブル 2",vip:false},{id:"t3",label:"テーブル 3",vip:false},{id:"t4",label:"テーブル 4",vip:false},{id:"t5",label:"テーブル 5",vip:false},{id:"t6",label:"テーブル 6",vip:false},{id:"t7",label:"テーブル 7",vip:false},{id:"t8",label:"テーブル 8",vip:false},{id:"va",label:"VIP-A",vip:true},{id:"vb",label:"VIP-B",vip:true}];

// ===== STATE =====
const APP_VERSION="6.173";
const GMS_JSON=window.GmsJsonCore;
const POS_SYNC=window.PosSyncCore;
const CAST_ORDER_ATTENDANCE=window.PosCastOrderAttendance;
const CAST_DRINK_CHANGE=window.PosCastDrinkChange;
const POS_CHARGES=window.PosChargeCore;
const MAX_TABLE_COUNT=30;
const TAX_RATE=.30;
const TOTAL_ROUND_UNIT=100;
const HON_SHIMEI_PRICE=2000;
const BANAI_SHIMEI_PRICE=2000;
const BIZ_DAY_ATOMIC_VALIDATION_VERSION=614100;
const TABLE_CHANGE_ATOMIC_VALIDATION_VERSION=614300;
const SCOPED_ATOMIC_VALIDATION_VERSION=614400;
const FREE_DRINK_OPTIONS=[{id:"fd60",label:"\u30d5\u30ea\u30fc\u30c9\u30ea\u30f3\u30af60\u5206",price:2000,minutes:60},{id:"fd30",label:"\u30d5\u30ea\u30fc\u30c9\u30ea\u30f3\u30af30\u5206",price:1000,minutes:30},{id:"fd0",label:"\u30d5\u30ea\u30fc\u30c9\u30ea\u30f3\u30af0\u5186",price:0,minutes:60}];
function _verNum(v){const p=(v||"0").split(".");return parseInt((p[0]||"0").padStart(2,"0")+(p[1]||"0").padStart(2,"0")+(p[2]||"0").padStart(2,"0"),10);}
function applyFixedShimeiPrices(menus){
  if(!menus||!Array.isArray(menus.options))return menus;
  menus.options=menus.options.map(o=>o.id==="hs"?{...o,price:HON_SHIMEI_PRICE}:o.id==="bs"?{...o,price:BANAI_SHIMEI_PRICE}:o);
  return menus;
}
function normalizeMenus(menus){
  const normalized={...(menus||{})};
  delete normalized.discounts;
  // Empty Firebase categories are absent; business screens still consume arrays.
  ["normalSets","sets","options","extensions","vip","karaoke","castDrinks","drinks","champagne","keepBottles","castCustomItems","wine","whisky","shochu","brandy"].forEach(key=>{if(normalized[key]==null)normalized[key]=[];});
  return applyFixedShimeiPrices(normalized);
}
function normalizeCastType(value,isTrial,status){return GMS_JSON.normalizeCastType(value,isTrial,status);}
function normalizeCasts(list){
  return (list||[]).map((cast,idx)=>{
    return {...cast,active:cast.active!==false,registeredAt:cast.registeredAt||0,sortIndex:cast.sortIndex??idx};
  });
}
function allCasts(){return normalizeCasts(S.casts||[]).sort((a,b)=>(Number(a.sortIndex)||0)-(Number(b.sortIndex)||0)||(Number(a.registeredAt)||0)-(Number(b.registeredAt)||0)||String(a.name||"").localeCompare(String(b.name||""),"ja"));}
function nextCastSortIndex(){
  return normalizeCasts(S.casts||[]).reduce((max,cast)=>{
    const index=Number(cast.sortIndex);
    return Number.isFinite(index)?Math.max(max,index):max;
  },-1)+1;
}
function currentCastBizDate(){return (typeof S!=="undefined"&&S.activeBizDay)||getBizDate();}
function isVisibleCast(c){return c&&c.active!==false&&(c.castType!=="trial"||c.trialBizDay===currentCastBizDate());}
function activeRegularCasts(){return allCasts().filter(c=>c&&c.active!==false&&c.castType!=="trial");}
function emptyLifecycle(){return{enteredCasts:[],exitedCasts:[],trialCasts:[]};}
function upsertLifecycleIn(logs,date,key,row,idField){
  if(!logs[date])logs[date]=emptyLifecycle();
  const l=logs[date];
  l.enteredCasts=l.enteredCasts||[];
  l.exitedCasts=l.exitedCasts||[];
  l.trialCasts=l.trialCasts||[];
  const eventType=key==="enteredCasts"?"entered":key==="exitedCasts"?"departed":key==="trialCasts"?"trial":"";
  const timeField=eventType==="entered"?"enteredAt":eventType==="departed"?"exitedAt":"trialRegisteredAt";
  const eventAt=eventType?gmsIso(row.eventAt||row[timeField]||row.registeredAt||date+"T00:00:00+09:00",date+"T00:00:00+09:00"):"";
  const enriched=eventType&&!row.eventId
    ?{...row,eventId:gmsStableId("evt",[date,eventType,String(row.castId||""),eventAt,Number(row.internalNo)||0])}
    :row;
  const id=String(enriched[idField||"castId"]||"");
  const idx=l[key].findIndex(x=>String(x[idField||"castId"]||"")===id);
  if(idx>=0)l[key][idx]={...l[key][idx],...enriched};
  else l[key].push(enriched);
}
function upsertLifecycle(date,key,row,idField){
  if(!S.castLifecycleLogs)S.castLifecycleLogs={};
  upsertLifecycleIn(S.castLifecycleLogs,date,key,row,idField);
}
function upsertLifecycleValue(source,date,key,row,idField){
  const logs=source||{};
  upsertLifecycleIn(logs,date,key,row,idField);
  return logs;
}
function castSnapshot(c,extra={}){
  const castType=normalizeCastType(c.castType,c.isTrial,c.status);
  return{castId:String(c.id||""),internalNo:Number(c.internalNo)||0,castName:c.name||"",castType,isTrial:castType==="trial",...extra};
}
function recordCastDeparture(cast,ts,biz){
  if(cast.castType==="trial"){
    const trialBizDay=cast.trialBizDay||biz;
    upsertLifecycle(trialBizDay,"trialCasts",castSnapshot(cast,{trialBizDay,trialRegisteredAt:cast.trialRegisteredAt||cast.registeredAt||null,trialEndedAt:ts}),"castId");
    return;
  }
  upsertLifecycle(biz,"exitedCasts",castSnapshot(cast,{exitedAt:ts}),"castId");
}
async function saveCastsAndLifecycle(desiredCasts=S.casts,desiredLifecycle=S.castLifecycleLogs||{}){
  desiredCasts=cloneData(desiredCasts);
  desiredLifecycle=cloneData(desiredLifecycle||{});
  if(window._db){
    await waitForSettingSaveQueue("casts");
    const state=settingSaveState("casts");
    const version=++state.requestedVersion;
    state.latest=desiredCasts;
    state.running=true;
    setSettingSaveStatus("casts","saving","");
    const base=state.confirmedHash??window._remoteValueHashes?.casts;
    const lifecycleBase=state.confirmedLifecycleHash??window._remoteValueHashes?.castLifecycleLogs;
    try{
      const res=await guardedLightweightCastRosterSet(desiredCasts,desiredLifecycle,base,lifecycleBase);
      state.confirmedHash=settingValueHash(desiredCasts);
      state.confirmedLifecycleHash=settingValueHash(desiredLifecycle);
      state.savedVersion=version;
      state.running=false;
      updateRemoteHash("casts",desiredCasts);
      updateRemoteHash("castLifecycleLogs",desiredLifecycle);
      settleSettingWaiters(state,version,null);
      setSettingSaveStatus("casts","saved","");
      if(state.savedVersion<state.requestedVersion)drainSettingSaveQueue("casts");
      return res;
    }catch(error){
      error=settingSaveError(error);
      state.running=false;
      settleSettingWaiters(state,state.requestedVersion,error);
      setSettingSaveStatus("casts","error",error.userMessage);
      throw error;
    }
  }
  throw settingSaveError(new Error("Firebase is not ready for cast roster write"));
}
function applyPosCastPolicy(casts){
  const kept=[];
  normalizeCasts(casts).forEach(c=>{
    if(c.active===false&&c.castType!=="trial"){
      const biz=c.exitedBizDay||currentCastBizDate();
      upsertLifecycle(biz,"exitedCasts",castSnapshot(c,{exitedAt:c.exitedAt||null}),"castId");
      return;
    }
    if(c.active===false&&c.castType==="trial"){
      const biz=c.trialBizDay||currentCastBizDate();
      upsertLifecycle(biz,"trialCasts",castSnapshot(c,{trialBizDay:biz,trialRegisteredAt:c.trialRegisteredAt||c.registeredAt||null,trialEndedAt:c.trialEndedAt||null}),"castId");
      return;
    }
    kept.push(c);
  });
  return kept;
}
let S={casts:normalizeCasts(DC),menus:normalizeMenus(DM),tables:DT,sessions:{},tablePreparations:{},history:[],shifts:{},assignments:{},bizDays:{},bizDaySummaries:{},castLifecycleLogs:{},gmsExportMeta:{},gmsTargetCorrections:{},activeBizDay:null,config:{printerIP:'192.168.150.76',printerPort:8008},backups:{},loMode:false,loStatus:{}};
let vw="home",at=null,md=null,cds=0,cdc=null; // vw初期値をhomeに
let offDutyCastSelection=false,endBizDayAttendanceIssues=null;
let castDrinkChangeState=null;
let ci={guests:1,setMenu:null,setType:null,honShimeis:[],douhan:false,douhanCastIds:[],freedrink:false,single:false,note:""};
let etv="",stab="cast",ncn="",ntn="",cp="",cl="",dhi=null,qm=null,qv=1,nmi={},ntl="",ntv=false;
let _rcChoices={}; // 全件復旧コンフリクト選択 { date: bkKey }
let now=Date.now();
let priceHidden=false;
let expandedHist={};
let histFilter={from:"",to:"",fromTime:"19:00",toTime:"18:59"};
let analysisSt={mode:null,castId:null,castName:null,days:null,loading:false,error:"",requestId:0};
let coState={payMethod:null,splits:[]}; // 会計終了ステート（splits:分割払い）
let splitPrintState=null;
let checkoutBusy=false;
let checkoutProgress=null;
let checkoutError="";
let checkoutSlowTimer=null;
let checkinBusy=false;
let tablePreparationBusy=false,tablePreparationPrompt=null,tablePreparationError="";
let tableDeleteBusy=false;
let bizDayBusy=false;
let editPayHid=null; // 履歴支払変更対象ID
let estCustomMin=0; // 概算カスタム延長分
let estIncludeRoom=false; // 概算に現在の室料を含めるか
let estIncludeSingle=false;
let extRoomIncluded=false,extSingleIncluded=false;
let extensionGuests=null,setPriceState=null;
let chargeTargetId="base",chargeLegacyId="",chargeSessionIdentity=null;
let chargeSaveBusy=false;
let chargeSaveFailure=null;
let banaiExtCastIds=[]; // 場内延長キャスト選択用（複数対応）
let gmsTargetEdit={dayId:null,historyIndex:-1,selections:{}}; // 締め済み営業日の同伴・ボトル対象修正

// ===== DEVICE DETECTION =====
function getDevice(){
  const ua=navigator.userAgent;
  const isIpad=(/iPad/.test(ua))||(/Macintosh/.test(ua)&&'ontouchend' in document);
  const isIphone=/iPhone/.test(ua);
  const isAndroid=/Android/.test(ua);
  const w=window.innerWidth;
  if(isIpad||(w>=768&&w<=1366&&('ontouchend' in document)))return"tablet";
  if(isIphone||isAndroid||w<768)return"mobile";
  return"desktop";
}
let DEV=getDevice();

// iPadOS 14系など、古いSafariのレイアウト機能を実測して必要な補正だけ有効にする
function supportsFlexGap(){
  const flex=document.createElement("div");
  flex.style.cssText="position:absolute;left:-9999px;display:flex;flex-direction:column;row-gap:1px;";
  flex.appendChild(document.createElement("div"));
  flex.appendChild(document.createElement("div"));
  document.body.appendChild(flex);
  const supported=flex.scrollHeight===1;
  flex.remove();
  return supported;
}
const legacyNoAspectRatio=!(window.CSS&&CSS.supports&&CSS.supports("aspect-ratio","1 / 1"));
const legacyNoFlexGap=!supportsFlexGap();
if(legacyNoAspectRatio)document.documentElement.classList.add("legacy-no-aspect-ratio");
if(legacyNoFlexGap)document.documentElement.classList.add("legacy-no-flex-gap");

let legacyLayoutFrame=0;
function syncLegacyFloorCardSizes(){
  if(!legacyNoAspectRatio)return;
  cancelAnimationFrame(legacyLayoutFrame);
  legacyLayoutFrame=requestAnimationFrame(()=>{
    document.querySelectorAll(".floor-table-card").forEach(card=>{
      card.style.setProperty("height",Math.round(card.getBoundingClientRect().width)+"px","important");
    });
  });
}
window.addEventListener("resize",()=>{DEV=getDevice();syncLegacyFloorCardSizes();});
window.addEventListener("orientationchange",syncLegacyFloorCardSizes);

function clampNum(value,min,max){return Math.max(min,Math.min(max,value));}
function floorGridLayout(){
  const count=Math.max(1,(S.tables||[]).length);
  const fallback="repeat(auto-fit,minmax(min(100%,clamp(118px,22vw,220px)),1fr))";
  if(DEV==="mobile"||typeof window==="undefined")return{cols:fallback,gap:"clamp(8px,1.6vw,14px)",fit:false,side:160};
  const main=document.querySelector("main");
  const ms=main?getComputedStyle(main):null;
  const padX=(parseFloat(ms?.paddingLeft)||16)+(parseFloat(ms?.paddingRight)||16);
  const padY=(parseFloat(ms?.paddingTop)||24)+(parseFloat(ms?.paddingBottom)||24);
  const contentW=Math.max(280,Math.min(main?.clientWidth||window.innerWidth,1280)-padX);
  const headerH=document.querySelector("header")?.getBoundingClientRect().height||72;
  const availableH=Math.max(260,window.innerHeight-headerH-padY-40);
  const gap=clampNum(window.innerWidth*0.016,8,14);
  const hasPreparation=(S.tables||[]).some(table=>S.tablePreparations?.[table.id]);
  const minSide=hasPreparation?132:DEV==="tablet"?72:78;
  const maxSide=220;
  let best=null;
  for(let cols=1;cols<=count;cols++){
    const rawSide=(contentW-gap*(cols-1))/cols;
    if(rawSide<minSide)continue;
    const side=Math.min(rawSide,maxSide);
    const rows=Math.ceil(count/cols);
    const totalH=rows*side+gap*(rows-1);
    if(totalH<=availableH){
      best={cols,rows,side,totalH};
      break;
    }
  }
  if(!best){
    if(hasPreparation)return{cols:"repeat(auto-fit,minmax(min(100%,132px),1fr))",gap:Math.round(gap)+"px",fit:false,side:132};
    const cols=count;
    const side=clampNum((contentW-gap*(cols-1))/cols,52,maxSide);
    best={cols,rows:1,side,totalH:side};
  }
  const gridW=Math.floor(best.cols*best.side+gap*(best.cols-1));
  return{
    cols:"repeat("+best.cols+",minmax(0,1fr))",
    gap:Math.round(gap)+"px",
    fit:true,
    side:best.side,
    maxWidth:gridW+"px",
    labelFs:clampNum(Math.floor(best.side/12),10,14),
    timeFs:clampNum(Math.floor(best.side/17),9,11),
    timerFs:clampNum(Math.floor(best.side/8.5),13,20),
    nomFs:clampNum(Math.floor(best.side/13),8,14),
    nomBothFs:clampNum(Math.floor(best.side/17),7,11)
  };
}

// ===== UTILS =====
function fmt(n){return Number(n||0).toLocaleString("ja-JP");}
function roundCharge(n){return Math.ceil(Math.max(0,Number(n)||0)/TOTAL_ROUND_UNIT)*TOTAL_ROUND_UNIT;}
function ts(ms){const s=Math.max(0,Math.floor(ms/1000));return[Math.floor(s/3600),Math.floor((s%3600)/60),s%60].map(x=>String(x).padStart(2,"0")).join(":");}
function sessionGrossSubtotal(ses){
  return(ses?.items||[]).filter(i=>i&&!i.isDiscount).reduce((sum,item)=>sum+Math.max(0,Number(item.price)||0)*Math.max(1,Number(item.qty)||1),0);
}
function recordSalesSubtotal(rec){
  if(rec?.subtotal==null)return Math.max(0,Number(rec?.total)||0);
  const subtotal=Number(rec?.subtotal);
  if(Number.isFinite(subtotal))return Math.max(0,subtotal);
  return Math.max(0,Number(rec?.total)||0);
}
function recordSalesScale(items,salesSubtotal){
  const grossSubtotal=sessionGrossSubtotal({items});
  if(salesSubtotal==null)return 1;
  const subtotal=Number(salesSubtotal);
  if(grossSubtotal<=0||!Number.isFinite(subtotal))return 1;
  return Math.max(0,Math.min(1,subtotal/grossSubtotal));
}
function standardChargeFromSubtotal(subtotal){
  const sub=Math.max(0,Math.round(Number(subtotal)||0));
  const rawTax=Math.floor(sub*TAX_RATE);
  const total=roundCharge(sub+rawTax);
  return{subtotal:sub,tax:Math.max(0,total-sub),total};
}
function adjustedChargeFromTotal(total,fixedTax){
  const finalTotal=Math.max(0,Math.round(Number(total)||0));
  // Keep legacy in-progress discounts unchanged until the operator reapplies them.
  const subtotal=fixedTax==null
    ?Math.floor(finalTotal/(1+TAX_RATE)/TOTAL_ROUND_UNIT)*TOTAL_ROUND_UNIT
    :finalTotal-Number(fixedTax);
  return{subtotal,tax:Math.max(0,finalTotal-subtotal),total:finalTotal};
}
function hasActiveAdjustedTotal(ses,grossSubtotal){
  if(!ses||!Object.prototype.hasOwnProperty.call(ses,"adjustedTotal"))return false;
  const total=Number(ses.adjustedTotal);
  const base=Number(ses.adjustedTotalBaseSubtotal);
  const tax=ses.adjustedTotalTax;
  return Number.isFinite(total)&&total>=0&&total%TOTAL_ROUND_UNIT===0&&Number.isFinite(base)&&base===grossSubtotal
    &&(tax==null||(Number.isFinite(Number(tax))&&Number(tax)>=0&&total>=Number(tax)));
}
function clearAdjustedTotalFields(ses){
  if(!ses)return;
  delete ses.adjustedTotal;
  delete ses.adjustedTotalBaseSubtotal;
  delete ses.adjustedTotalTax;
}
function stripLegacyActiveDiscounts(sessions){
  Object.values(sessions||{}).forEach(session=>{
    if(Array.isArray(session?.items))session.items=session.items.filter(item=>item&&!item.isDiscount);
  });
  return sessions||{};
}
function ct(ses){
  if(!ses||!Array.isArray(ses.items))return{grossSubtotal:0,subtotal:0,discount:0,subDiscAmt:0,totalDiscAmt:0,tax:0,total:0,rate:TAX_RATE,discountMode:""};
  const grossSubtotal=sessionGrossSubtotal(ses);
  const standard=standardChargeFromSubtotal(grossSubtotal);
  if(hasActiveAdjustedTotal(ses,grossSubtotal)){
    const adjusted=adjustedChargeFromTotal(ses.adjustedTotal,ses.adjustedTotalTax);
    if(adjusted.total<standard.total&&adjusted.subtotal>=0&&adjusted.subtotal<=grossSubtotal){
      const discount=Math.max(0,grossSubtotal-adjusted.subtotal);
      return{grossSubtotal,subtotal:adjusted.subtotal,discount,subDiscAmt:discount,totalDiscAmt:0,tax:adjusted.tax,total:adjusted.total,rate:TAX_RATE,discountMode:"finalTotal"};
    }
  }
  return{grossSubtotal,subtotal:grossSubtotal,discount:0,subDiscAmt:0,totalDiscAmt:0,tax:standard.tax,total:standard.total,rate:TAX_RATE,discountMode:""};
}
function isV(id){return S.tables.find(t=>t.id===id)?.vip||false;}
function sc(){return allCasts().filter(isVisibleCast);}
function rem(e){return e?e-now:null;}
function sbs(ok,msg){const el=document.getElementById("sb");if(!el)return;el.style.color=ok?"#4ade80":"#ff6b6b";el.style.borderColor=ok?"rgba(74,222,128,.2)":"rgba(255,80,80,.2)";el.style.background=ok?"rgba(74,222,128,.06)":"rgba(255,80,80,.06)";el.textContent="⟳ "+msg;}
const LIGHTWEIGHT_SETTING_PATHS=new Set(["menus","tables","casts","config"]);
const settingSaveStates={};
function settingSaveState(path){
  if(!settingSaveStates[path])settingSaveStates[path]={path,running:false,requestedVersion:0,savedVersion:0,latest:null,confirmedHash:window._remoteValueHashes?.[path],confirmedLifecycleHash:path==="casts"?window._remoteValueHashes?.castLifecycleLogs:undefined,waiters:[],status:"idle",message:"",lastRemoteValue:undefined};
  return settingSaveStates[path];
}
function isSettingSaveDirty(path){
  const state=settingSaveStates[path];
  return !!state&&(state.running||state.requestedVersion>state.savedVersion||state.status==="error");
}
function hasPendingSettingSaves(){return Object.keys(settingSaveStates).some(isSettingSaveDirty);}
function settingsSyncView(){
  const states=Object.values(settingSaveStates);
  const error=states.find(state=>state.status==="error");
  if(error)return{status:"error",text:error.message||"設定を保存できませんでした。最新状態を確認してください。"};
  if(states.some(state=>state.running||state.requestedVersion>state.savedVersion))return{status:"saving",text:"設定を保存中..."};
  return{status:"saved",text:"設定は同期済み ✓"};
}
function refreshSettingsSyncIndicator(){
  const el=document.getElementById("settings-sync-state");if(!el)return;
  const view=settingsSyncView();
  el.textContent=view.text;
  el.style.color=view.status==="error"?"#b91c1c":view.status==="saving"?"#9a3412":"#047857";
  el.style.borderColor=view.status==="error"?"#fca5a5":view.status==="saving"?"#fdba74":"#86efac";
  el.style.background=view.status==="error"?"#fef2f2":view.status==="saving"?"#fff7ed":"#f0fdf4";
}
function setSettingSaveStatus(path,status,message){
  const state=settingSaveState(path);
  state.status=status;
  state.message=message||"";
  if(status==="saving")sbs(false,"設定を保存中...");
  else if(status==="saved"&&!hasPendingSettingSaves())sbs(true,"同期済み ✓");
  else if(status==="error")sbs(false,"設定保存エラー");
  refreshSettingsSyncIndicator();
}
const sessionSaveQueues={};
const sessionSaveStates={};
const sessionSaveLastOwn={};
let bizDayAtomicValidationVersion=0;
let tableChangeAtomicValidationVersion=0;
let scopedAtomicValidationVersion=0;
let tableChangeBusy=false;
let entryTimeBusy=false;
function isSessionSaving(tableId){return sessionSaveStates[tableId]?.status==="saving";}
function setSessionSaveState(tableId,status,message){
  if(!tableId)return;
  sessionSaveStates[tableId]={status,message:message||"",updatedAt:Date.now()};
  if(status==="saving")sbs(false,"\u4fdd\u5b58\u4e2d...");
  else if(status==="saved"&&!tableChangeBusy)sbs(true,"\u540c\u671f\u6e08\u307f \u2713");
  else if(status==="error")sbs(false,"\u4fdd\u5b58\u30a8\u30e9\u30fc");
  refreshFloorModal();
  if(status==="saved"){
    setTimeout(()=>{
      if(sessionSaveStates[tableId]?.status==="saved"){
        delete sessionSaveStates[tableId];
        refreshFloorModal();
      }
    },1200);
  }
}
function waitForSessionSaveQueue(tableId){return sessionSaveQueues[tableId]||Promise.resolve();}
function sameSessionIdOnly(a,b){
  if(!a||!b)return false;
  if(a.sessionId&&b.sessionId)return String(a.sessionId)===String(b.sessionId);
  return Number(a.startTime||0)===Number(b.startTime||0);
}
function prepareQueuedSession(tableId,desiredSession){
  if(!desiredSession)return null;
  const session=markSessionGuard(cloneData(desiredSession));
  const latest=S.sessions[tableId];
  const lastOwn=sessionSaveLastOwn[tableId];
  if(latest&&lastOwn&&sameSessionIdOnly(session,latest)&&sameSessionIdOnly(lastOwn,latest)&&sessionGuardRev(session)!==sessionGuardRev(latest)&&Number(lastOwn.rev||0)===sessionGuardRev(latest)){
    session._rev=Number(latest._rev||0);
    markSessionGuard(session);
  }
  return session;
}
function queueSessionUpdate(tableId,makeUpdates,options={}){
  const desiredSession=options.session?cloneData(options.session):(S.sessions[tableId]?cloneData(S.sessions[tableId]):null);
  const previous=sessionSaveQueues[tableId]||Promise.resolve();
  const run=previous.catch(()=>{}).then(async()=>{
    setSessionSaveState(tableId,"saving","\u4fdd\u5b58\u4e2d...");
    const session=prepareQueuedSession(tableId,desiredSession);
    if(!session&&!options.allowMissing)throw new Error("session is missing");
    const updates=typeof makeUpdates==="function"?makeUpdates(session):makeUpdates;
    const res=options.sessionOnly
      ?await guardedQueuedSessionSave(tableId,session,options)
      :await guardedSessionNodeUpdate(tableId,session,updates,options);
    const saved=getPathValue(res,"sessions/"+tableId);
    if(saved)sessionSaveLastOwn[tableId]={sessionId:saved.sessionId,startTime:saved.startTime,rev:Number(saved._rev||0)};
    setSessionSaveState(tableId,"saved","\u4fdd\u5b58\u5b8c\u4e86");
    return res;
  }).catch(e=>{
    const msg=e.userMessage||"\u4fdd\u5b58\u3067\u304d\u306a\u304b\u3063\u305f\u30aa\u30fc\u30c0\u30fc\u304c\u3042\u308a\u307e\u3059\u3002\u6700\u65b0\u72b6\u614b\u3092\u78ba\u8a8d\u3057\u3066\u304f\u3060\u3055\u3044\u3002";
    setSessionSaveState(tableId,"error",msg);
    throw e;
  });
  sessionSaveQueues[tableId]=run.catch(()=>{});
  return run;
}
function queueSessionSave(tableId,session,options={}){
  return queueSessionUpdate(tableId,session=>({[FB_ROOT+"/sessions/"+tableId]:session}),{...options,session,sessionOnly:true});
}
function iso(i){const id=String(i?.id||"");const label=String(i?.label||"");if(i.isSet)return 0;if(i.isHonShimei)return 1;if(i.isBanaiShimei)return 2;if(id==="dh"||label.includes("\u540c\u4f34"))return 3;if(isFreeDrinkItem(i))return 4;if(label.includes("\u30b7\u30f3\u30b0\u30eb\u30c1\u30e3\u30fc\u30b8"))return 5;if(i.isRoomCharge||i.isVipCharge||i.isKaraokeCharge)return 6;if(i.isExtension)return 7;if(i.isDiscount)return 11;if(id.startsWith("cd_"))return 9;return 8;}
function itemCastName(i){
  if(!i)return"";
  const c=S.casts.find(c=>String(c.id)===String(i.castId));
  return c?.name||i.castName||String(i.label||"").replace(/^.*\(/,"").replace(/\).*$/,"").replace("本指名料","").replace("場内指名料","").trim();
}
function pAmt(n){return priceHidden?"¥****":"¥"+fmt(n);}
function togglePriceHide(){
  priceHidden=!priceHidden;
  const btn=document.getElementById("price-toggle");
  if(btn){btn.textContent=priceHidden?"¥非表示":"¥表示";btn.style.color=priceHidden?"#ff6b6b":"#888";btn.style.borderColor=priceHidden?"rgba(255,80,80,.3)":"rgba(255,255,255,.1)";}
  render();
}

// ===== FIREBASE =====
const POS_CORE_SYNC_PATHS=["appVersion","casts","castLifecycleLogs","menus","tables","sessions","tablePreparations","history","shifts","assignments","activeBizDay","loMode","loStatus","config","_capabilities"];
const BIZ_DAYS_VIEWS=new Set(["backupDetail"]);
const HISTORY_PAGE_SIZE=24;
const BACKUP_VIEWS=new Set(["admin","backupDetail"]);
const lazyDataState={
  bizDays:{status:"idle",loadedAt:0,promise:null},
  bizDayList:{status:"idle",loadedAt:0,promise:null,ids:[],oldestKey:null,hasMore:true},
  backups:{status:"idle",loadedAt:0,promise:null}
};
let initialPosSyncPending=null;
let activeBizDayRecordRef=null;
let activeBizDayRecordId=null;
function clientUpdateRequired(){
  return Math.max(_verNum(window._posServerAppVersion||"0"),_verNum(window._posServiceWorkerVersion||"0"))>_verNum(APP_VERSION);
}
function showClientUpdateRequired(){
  if(!clientUpdateRequired())return false;
  const overlay=document.getElementById("version-overlay");if(overlay)overlay.style.display="flex";
  sbs(false,"更新が必要です");
  return true;
}
function rememberServerAppVersion(value){
  if(typeof value==="string"&&_verNum(value)>_verNum(window._posServerAppVersion||"0"))window._posServerAppVersion=value;
  window._posVersionCheckFailed=false;
  if(window._fbFirstSync)showClientUpdateRequired();
}
function finishInitialPosSyncPath(path){
  if(!initialPosSyncPending)return;
  initialPosSyncPending.delete(path);
  if(initialPosSyncPending.size||window._fbFirstSync)return;
  window._fbFirstSync=true;
  const loading=document.getElementById("loading");if(loading)loading.style.display="none";
  vw="home";
  if(!hasPendingSettingSaves())sbs(true,"同期済み ✓");
  render();
  showClientUpdateRequired();
  if(window._posVersionCheckFailed)showFirebaseLock("バージョンを確認できませんでした。接続状態を確認し、再読み込みしてください。");
}
function handlePosSyncRender(settingsChanged=false){
  if(!window._fbFirstSync)return;
  if(at&&!checkoutBusy&&!tableChangeBusy&&!(md&&String(md).indexOf("ci-")===0)&&!S.sessions[at]){
    at=null;vw="floor";closeM();const modal=document.getElementById("floor-order-modal");if(modal)modal.style.display="none";render();return;
  }
  if(S.activeBizDay===null&&["floor","list","tableDetail","assignHistory","shifts","history"].includes(vw)){
    vw="home";closeM();render();return;
  }
  window._settingsSyncRenderNeeded=!!window._settingsSyncRenderNeeded||settingsChanged;
  if(window._fbRenderTimer)clearTimeout(window._fbRenderTimer);
  window._fbRenderTimer=setTimeout(()=>{const changed=window._settingsSyncRenderNeeded;window._settingsSyncRenderNeeded=false;scheduleFirebaseRender(changed);refreshFloorModal();},80);
}
function subscribeActiveBizDayRecord(db,bizDayId){
  const nextId=bizDayId?String(bizDayId):null;
  if(activeBizDayRecordRef&&activeBizDayRecordId===nextId)return;
  if(activeBizDayRecordRef)activeBizDayRecordRef.off();
  activeBizDayRecordRef=null;
  activeBizDayRecordId=nextId;
  if(!nextId||(window.PosAccess&&!window.PosAccess.canReadPath(window._posRole,"bizDays"))){finishInitialPosSyncPath("$activeBizDayRecord");return;}
  const ref=db.ref(FB_ROOT+"/bizDays/"+nextId);
  activeBizDayRecordRef=ref;
  ref.on("value",snap=>{
    const day=snap.val();
    if(day)S.bizDays={...(S.bizDays||{}),[nextId]:day};
    else if(S.bizDays)delete S.bizDays[nextId];
    updateRemoteHash("bizDays/"+nextId,day||null);
    finishInitialPosSyncPath("$activeBizDayRecord");
    handlePosSyncRender(false);
  },()=>{finishInitialPosSyncPath("$activeBizDayRecord");sbs(false,"接続エラー");});
}
function applyPosCoreValue(db,path,value){
  let settingsChanged=false;
  if(path==="appVersion"){
    rememberServerAppVersion(value);
  }else if(path==="castLifecycleLogs"){
    if(settingSaveStates.casts&&(settingSaveStates.casts.running||settingSaveStates.casts.requestedVersion>settingSaveStates.casts.savedVersion))settingSaveState("casts").lastRemoteLifecycle=cloneData(value||{});
    else{
      S.castLifecycleLogs=value||{};
      updateRemoteHash("castLifecycleLogs",S.castLifecycleLogs);
      const state=settingSaveStates.casts;if(state)state.confirmedLifecycleHash=window._remoteValueHashes.castLifecycleLogs;
    }
  }else if(path==="casts"){
    settingsChanged=acceptRemoteSettingValue("casts",value,next=>{S.casts=applyPosCastPolicy(next||[]);})||settingsChanged;
  }else if(path==="menus"){
    settingsChanged=acceptRemoteSettingValue("menus",value,next=>{
      S.menus=normalizeMenus(next);
      if(!S.menus.champagne)S.menus.champagne=[];
      if(!S.menus.keepBottles)S.menus.keepBottles=[];
      if(!S.menus.normalSets)S.menus.normalSets=[];
      if(!S.menus.castCustomItems)S.menus.castCustomItems=[];
      if(!S.menus.karaoke)S.menus.karaoke=[];
    })||settingsChanged;
  }else if(path==="tables"){
    settingsChanged=acceptRemoteSettingValue("tables",value,next=>{S.tables=next||[];})||settingsChanged;
  }else if(path==="sessions"){
    S.sessions=mergeRemoteSessionCollection(stripLegacyActiveDiscounts(value||{}));
    markSessionGuards(S.sessions);
    if(vw==="settings"&&stab==="tables")settingsChanged=true;
  }else if(path==="tablePreparations"){
    S.tablePreparations=value||{};
    if(vw==="settings"&&stab==="tables")settingsChanged=true;
  }else if(path==="history"){
    S.history=value?(Array.isArray(value)?value:Object.values(value)).sort((a,b)=>b.startTime-a.startTime):[];
  }else if(path==="shifts"){
    S.shifts=mergeRemoteVersionedCollection("shifts",value);
  }else if(path==="assignments"){
    S.assignments=mergeRemoteVersionedCollection("assignments",value);
  }else if(path==="activeBizDay"){
    const previous=S.activeBizDay;
    S.activeBizDay=value||null;
    if(previous!==S.activeBizDay){
      invalidateBusinessDayDialogs(previous,S.activeBizDay);
      updateNav();
      const listState=lazyDataState.bizDayList;
      listState.status="idle";listState.ids=[];listState.oldestKey=null;listState.hasMore=true;
    }
    subscribeActiveBizDayRecord(db,S.activeBizDay);
  }else if(path==="loMode"){
    S.loMode=!!value;
  }else if(path==="loStatus"){
    S.loStatus=value||{};
  }else if(path==="_capabilities"){
    bizDayAtomicValidationVersion=Number(value?.bizDayAtomicValidationVersion)||0;
    tableChangeAtomicValidationVersion=Number(value?.tableChangeAtomicValidationVersion)||0;
    scopedAtomicValidationVersion=Number(value?.scopedAtomicValidationVersion)||0;
  }else if(path==="config"&&value){
    settingsChanged=acceptRemoteSettingValue("config",value,next=>{
      S.config={printerIP:next.printerIP||"192.168.150.76",printerPort:next.printerPort||8008};
    })||settingsChanged;
  }
  finishInitialPosSyncPath(path);
  if(!hasPendingSettingSaves()&&!tableChangeBusy&&window._fbFirstSync&&!clientUpdateRequired())sbs(true,"同期済み ✓");
  handlePosSyncRender(settingsChanged);
}
function subscribePosCoreData(db){
  const paths=POS_CORE_SYNC_PATHS.filter(path=>!window.PosAccess||window.PosAccess.canReadPath(window._posRole,path));
  initialPosSyncPending=new Set([...paths,"$activeBizDayRecord"]);
  if(window._posRole==="cashier"&&window.posCashierApi?.isolated?.()){
    const live=new Set(["activeBizDay","history","assignments","shifts","sessions","tablePreparations"]);
    window.posCashierApi.monitor(db,paths.filter(key=>live.has(key)));
    for(const key of live){
      const index=paths.indexOf(key);
      if(index>=0)paths.splice(index,1);
    }
  }
  paths.forEach(path=>{
    db.ref(FB_ROOT+"/"+path).on("value",snap=>applyPosCoreValue(db,path,snap.val()),()=>{
      if(path==="appVersion")window._posVersionCheckFailed=true;
      finishInitialPosSyncPath(path);
      sbs(false,"接続エラー");
    });
  });
}
function updateBizDayRemoteHashes(days){
  updateRemoteHash("bizDays",days||{});
  Object.entries(days||{}).forEach(([id,day])=>updateRemoteHash("bizDays/"+id,day));
}
async function ensureBizDaysLoaded(force=false){
  const state=lazyDataState.bizDays;
  if(state.promise)return state.promise;
  if(!force&&state.status==="loaded")return true;
  if(!window._db)return false;
  state.status="loading";
  state.promise=window._db.ref(FB_ROOT+"/bizDays").once("value").then(daysSnap=>{
    const days=daysSnap.val()||{};
    S.bizDays=days;
    updateBizDayRemoteHashes(days);
    state.status="loaded";state.loadedAt=Date.now();
    return true;
  }).catch(()=>{
    state.status="error";
    sbs(false,"データ取得エラー");
    return false;
  }).finally(()=>{state.promise=null;if(BIZ_DAYS_VIEWS.has(vw))render();});
  return state.promise;
}
function bizDaySummary(day,id){
  const value=day||{};
  return{
    id:String(value.id||id||""),date:String(value.date||id||""),_dayRev:Number(value._rev)||0,
    startedAt:Number(value.startedAt)||0,endedAt:Number(value.endedAt)||null,
    sales:(value.history||[]).reduce((sum,row)=>sum+(Number(row?.total)||0),0),
    updatedAt:Date.now()
  };
}
function historyPageEntries(snapshot){
  return Object.entries(snapshot?.val?.()||{}).sort(([a],[b])=>String(b).localeCompare(String(a)));
}
async function readHistoryPage(path,beforeKey){
  let query=window._db.ref(FB_ROOT+"/"+path).orderByKey();
  if(beforeKey)query=query.endAt(beforeKey);
  return historyPageEntries(await query.limitToLast(HISTORY_PAGE_SIZE+1).once("value"));
}
function persistBizDaySummaries(rows){
  if(!rows.length||!window._db)return;
  const updates={};
  rows.forEach(([id,summary])=>{updates[FB_ROOT+"/bizDaySummaries/"+id]=summary;});
  guardedUpdate(updates,{silent:true}).catch(error=>console.warn("business day summary save failed",error));
}
async function ensureBizDayListLoaded(reset=false){
  const state=lazyDataState.bizDayList;
  if(state.promise)return state.promise;
  if(!reset&&state.status==="loaded")return true;
  if(!window._db)return false;
  if(reset){state.ids=[];state.oldestKey=null;state.hasMore=true;}
  state.status="loading";
  state.promise=(async()=>{
    const seen=new Set(state.ids);
    const before=state.oldestKey;
    let rows=(await readHistoryPage("bizDaySummaries",before))
      .filter(([id])=>id!==before&&!seen.has(id));
    const generated=[];
    if(rows.length<HISTORY_PAGE_SIZE){
      const fallbackBefore=rows.length?rows[rows.length-1][0]:before;
      const fullRows=await readHistoryPage("bizDays",fallbackBefore);
      fullRows.forEach(([id,day])=>{
        if(id===fallbackBefore||id===before||seen.has(id)||rows.some(([rowId])=>rowId===id))return;
        const summary=bizDaySummary(day,id);
        rows.push([id,summary]);generated.push([id,summary]);
        S.bizDays={...(S.bizDays||{}),[id]:day};
        updateRemoteHash("bizDays/"+id,day);
      });
    }
    rows.sort(([a],[b])=>String(b).localeCompare(String(a)));
    const page=rows.slice(0,HISTORY_PAGE_SIZE);
    page.forEach(([id,summary])=>{S.bizDaySummaries[id]=summary;});
    state.ids=[...state.ids,...page.map(([id])=>id)];
    state.oldestKey=state.ids[state.ids.length-1]||null;
    state.hasMore=page.length===HISTORY_PAGE_SIZE;
    state.status="loaded";state.loadedAt=Date.now();
    persistBizDaySummaries(generated);
    return true;
  })().catch(error=>{
    console.warn("business day list load failed",error);
    state.status="error";sbs(false,"データ取得エラー");return false;
  }).finally(()=>{state.promise=null;if(vw==="histlog")render();});
  return state.promise;
}
async function loadMoreBizDayHistory(){
  const state=lazyDataState.bizDayList;
  if(state.promise||!state.hasMore)return;
  state.status="idle";
  await ensureBizDayListLoaded(false);
}
async function ensureBizDayDetail(dayId,force=false){
  const id=String(dayId||"");
  if(!id||!window._db)return null;
  if(!force&&S.bizDays?.[id])return S.bizDays[id];
  const snap=await window._db.ref(FB_ROOT+"/bizDays/"+id).once("value");
  const day=snap.val()||null;
  if(day){
    S.bizDays={...(S.bizDays||{}),[id]:day};
    S.bizDaySummaries={...(S.bizDaySummaries||{}),[id]:bizDaySummary(day,id)};
    updateRemoteHash("bizDays/"+id,day);
  }
  return day;
}
async function togglePastBizDay(dayId){
  const key="day_"+dayId;
  if(expandedHist[key]){expandedHist[key]=false;render();return;}
  try{
    const day=await ensureBizDayDetail(dayId);
    if(!day)throw new Error("business day not found");
    expandedHist[key]=true;render();
    ensureGmsDayLoaded(day.date||dayId).then(()=>{if(expandedHist[key]&&vw==="histlog")render();}).catch(error=>console.warn("GMS day data load failed",error));
  }catch(error){console.warn("business day detail load failed",error);alert("営業日の詳細を取得できませんでした。接続状態を確認してください。");}
}
async function openPastBizDayModal(kind,dayId){
  try{
    const day=await ensureBizDayDetail(dayId);
    if(!day)throw new Error("business day not found");
    md=kind+"_"+dayId;rModal();
  }catch(error){console.warn("business day modal load failed",error);alert("営業日のデータを取得できませんでした。接続状態を確認してください。");}
}
const gmsDayLoadPromises={};
async function ensureGmsDayLoaded(dayId,force=false){
  const id=String(dayId||"");
  if(!id||!window._db)return false;
  if(window.PosAccess&&!posIsOp())throw new Error("GMS_ACCESS_DENIED");
  const requester=window._posUid;
  if(!force&&Object.prototype.hasOwnProperty.call(S.gmsExportMeta||{},id)&&Object.prototype.hasOwnProperty.call(S.gmsTargetCorrections||{},id))return true;
  if(gmsDayLoadPromises[id])return gmsDayLoadPromises[id];
  gmsDayLoadPromises[id]=Promise.all([
    window._db.ref(FB_ROOT+"/gmsExportMeta/"+id).once("value"),
    window._db.ref(FB_ROOT+"/gmsTargetCorrections/"+id).once("value")
  ]).then(([metaSnap,targetSnap])=>{
    if(window.PosAccess&&(!posIsOp()||requester!==window._posUid))throw new Error("GMS_ACCESS_DENIED");
    S.gmsExportMeta={...(S.gmsExportMeta||{}),[id]:metaSnap.val()||null};
    S.gmsTargetCorrections={...(S.gmsTargetCorrections||{}),[id]:targetSnap.val()||{}};
    return true;
  }).finally(()=>{delete gmsDayLoadPromises[id];});
  return gmsDayLoadPromises[id];
}
async function ensureBackupsLoaded(force=false){
  const state=lazyDataState.backups;
  if(state.promise)return state.promise;
  if(!force&&state.status==="loaded")return true;
  if(!window._db)return false;
  state.status="loading";
  state.promise=window._db.ref(BACKUP_ROOT+"/bizDays").once("value").then(snap=>{
    S.backups={bizDays:snap.val()||{}};
    state.status="loaded";state.loadedAt=Date.now();
    return true;
  }).catch(()=>{
    state.status="error";
    sbs(false,"バックアップ取得エラー");
    return false;
  }).finally(()=>{state.promise=null;if(BACKUP_VIEWS.has(vw))render();});
  return state.promise;
}
function cacheBackupDay(key,day){
  if(!key||!day)return;
  if(!S.backups)S.backups={};
  S.backups.bizDays={...(S.backups.bizDays||{}),[key]:cloneData(day)};
}
function removeCachedBackupDay(key){
  if(S.backups?.bizDays)delete S.backups.bizDays[key];
}
function startLazyViewDataLoad(view,refresh=false){
  if(window.PosAccess&&(!window.PosAccess.canView(window._posRole,view)||window._posRole!=="op"))return null;
  const tasks=[];
  const bizState=lazyDataState.bizDays;
  const listState=lazyDataState.bizDayList;
  const backupState=lazyDataState.backups;
  const refreshBiz=refresh&&bizState.status==="loaded"&&Date.now()-bizState.loadedAt>60000;
  const refreshList=refresh&&listState.status==="loaded"&&Date.now()-listState.loadedAt>60000;
  const refreshBackups=refresh&&backupState.status==="loaded"&&Date.now()-backupState.loadedAt>60000;
  if(BIZ_DAYS_VIEWS.has(view)&&(bizState.status==="idle"||bizState.status==="loading"||refreshBiz))tasks.push(ensureBizDaysLoaded(refreshBiz));
  if(view==="histlog"&&(listState.status==="idle"||listState.status==="loading"||refreshList))tasks.push(ensureBizDayListLoaded(refreshList));
  if(BACKUP_VIEWS.has(view)&&(backupState.status==="idle"||backupState.status==="loading"||refreshBackups))tasks.push(ensureBackupsLoaded(refreshBackups));
  return tasks.length?Promise.all(tasks):null;
}
function lazyViewDataState(view){
  if(window.PosAccess&&window._posRole!=="op")return null;
  if(view==="admin")return null;
  const states=[];
  if(BIZ_DAYS_VIEWS.has(view))states.push(lazyDataState.bizDays);
  if(view==="histlog")states.push(lazyDataState.bizDayList);
  if(BACKUP_VIEWS.has(view))states.push(lazyDataState.backups);
  if(states.some(state=>state.status==="loading"||state.status==="idle"))return{status:"loading",message:"データを読み込み中..."};
  const error=states.find(state=>state.status==="error");
  return error?{status:"error",message:"データを取得できませんでした"}:null;
}
function retryLazyViewData(view){
  if(BIZ_DAYS_VIEWS.has(view))lazyDataState.bizDays.status="idle";
  if(view==="histlog"){lazyDataState.bizDayList.status="idle";lazyDataState.bizDayList.ids=[];lazyDataState.bizDayList.oldestKey=null;lazyDataState.bizDayList.hasMore=true;}
  if(BACKUP_VIEWS.has(view))lazyDataState.backups.status="idle";
  startLazyViewDataLoad(view,true);render();
}
function renderLazyViewState(view,state){
  if(state.status==="loading")return '<div style="padding:32px;text-align:center;color:#666;font-size:13px;"><div class="sp" style="margin:0 auto 14px;"></div>'+state.message+'</div>';
  return '<div style="padding:28px;text-align:center;color:#b91c1c;font-size:13px;">'+state.message+'<br><button class="btn" data-view="'+view+'" onclick="retryLazyViewData(this.dataset.view)" style="margin-top:14px;padding:8px 16px;">再読み込み</button></div>';
}
// Firebase config
function initFB(){
  const db=window._db;
  if(!db)return;
  if(window._fbListening)return;
  window._fbListening=true;
  sbs(false,"接続中…");
  // 自分が最新バージョンならFirebaseにブロードキャスト（古い端末への再読み込み要求用）
  db.ref(FB_ROOT+"/appVersion").once("value",snap=>{
rememberServerAppVersion(snap.val());
// A same-version OP sign-in must not invalidate a pending close.
const shouldPublish=["hosted","production"].includes(window.posFirebaseEnvironment?.mode)
  ?_verNum(APP_VERSION)>_verNum(snap.val()||"0")
  :_verNum(APP_VERSION)>=_verNum(snap.val()||"0");
if((!window.PosAccess||window._posRole==="op")&&shouldPublish)guardedSet("appVersion",APP_VERSION,{allowBeforeFirstSync:true,silent:true}).catch(()=>{});
  });
  // Service Workerの更新を即座にチェック
  if('serviceWorker' in navigator){
navigator.serviceWorker.getRegistration().then(reg=>{if(reg)reg.update();}).catch(()=>{});
// SW更新通知を受信したら再読み込みオーバーレイを表示
navigator.serviceWorker.addEventListener('message',e=>{
  handleServiceWorkerUpdate(e.data);
});
  }

  // ===== 接続状態監視 =====
  db.ref(".info/connected").on("value",(snap)=>{
const connected=snap.val()===true;
const wasConnected=window._fbConnected===true;
window._fbConnected=connected;
// 初回sync前はオーバーレイを出さない（ページ読み込み中の瞬断を避ける）
if(window._fbFirstSync){
  const ov=document.getElementById("offline-overlay");
  if(ov)ov.style.display=connected?"none":"flex";
}
if(window._fbFirstSync&&!connected){
  window._posWriteLocked=true;
  window._posNeedsReloadAfterDisconnect=true;
  showFirebaseLock("Firebase接続が切れました。会計データ保護のため、保存系操作を停止しています。");
}else if(window._fbFirstSync&&connected&&window._posNeedsReloadAfterDisconnect){
  window._posWriteLocked=true;
  showFirebaseLock("Firebase接続は復帰しました。操作を再開する前に、最新データへ更新してください。");
}else if(connected&&!window._posNeedsReloadAfterDisconnect&&wasConnected===false){
  window._posWriteLocked=false;
}
if(connected){if(!hasPendingSettingSaves())sbs(true,"同期済み ✓");}
else{sbs(false,"⚠ オフライン");}
  });

  subscribePosCoreData(db);
}
async function save(path,val){
  const rootPath=String(path||"").split("/")[0];
  if(!requireFirebaseReady()){
    if(LIGHTWEIGHT_SETTING_PATHS.has(rootPath)){
      const state=settingSaveState(path);
      state.latest=cloneData(val);
      state.requestedVersion++;
      setSettingSaveStatus(path,"error","Firebaseへ接続できないため設定を保存していません。入力内容は保持されています。");
    }
    return false;
  }
  try{
    if(path.startsWith("sessions/")&&val){
      await queueSessionSave(path.split("/")[1],val);
    }else if(LIGHTWEIGHT_SETTING_PATHS.has(rootPath)){
      await queueSettingSave(path,val);
    }else if(rootPath==="bizDays"){
      throw new Error("Business days require a scoped operation");
    }else{
      await guardedSet(path,val);
    }
    if(!LIGHTWEIGHT_SETTING_PATHS.has(rootPath)||!hasPendingSettingSaves())sbs(true,"同期済み ✓");
    return true;
  }
  catch(e){sbs(false,LIGHTWEIGHT_SETTING_PATHS.has(rootPath)?"設定保存エラー":"保存エラー");return false;}
}
function writeGate(){
  const ts=(window.firebase&&firebase.database&&firebase.database.ServerValue)?firebase.database.ServerValue.TIMESTAMP:Date.now();
  return{appVersion:APP_VERSION,versionNum:_verNum(APP_VERSION),nonce:Date.now()+"_"+Math.random().toString(36).slice(2),updatedAt:ts};
}
function withWriteGate(updates){return{...updates,[FB_ROOT+"/_writeGate"]:writeGate()};}
function showFirebaseLock(msg){
  window._firebaseLockMessage=msg||"Firebase接続が正しく確認できないため、会計データ保護のため保存系操作を停止しています。";
  sbs(false,"操作停止");
  md="firebaseLock";
  rModal();
}
function reloadForFirebaseResume(){location.reload();}
function requireFirebaseReady(options={}){
  if(clientUpdateRequired()){
    if(!options.silent)showClientUpdateRequired();
    return false;
  }
  if(window._posVersionCheckFailed){
    if(!options.silent)showFirebaseLock("バージョンを確認できませんでした。接続状態を確認し、再読み込みしてください。");
    return false;
  }
  if(options.allowBeforeFirstSync&&window._db&&window._fbConnected!==false&&!window._posNeedsReloadAfterDisconnect)return true;
  if(!window._db){
    if(!options.silent)showFirebaseLock("Firebaseが初期化されていません。保存系操作はできません。");
    return false;
  }
  if(!window._fbFirstSync){
    if(!options.silent)showFirebaseLock("Firebase初回同期が完了していません。同期完了まで保存系操作はできません。");
    return false;
  }
  if(window._fbConnected!==true){
    window._posWriteLocked=true;
    if(!options.silent)showFirebaseLock("Firebase接続が確認できません。会計データ保護のため保存系操作を停止しています。");
    return false;
  }
  if(window._posNeedsReloadAfterDisconnect){
    window._posWriteLocked=true;
    if(!options.silent)showFirebaseLock("Firebase接続が一度切断されました。操作再開前に最新データへ更新してください。");
    return false;
  }
  if(window._posWriteLocked){
    if(!options.silent)showFirebaseLock("保存系操作は現在ロックされています。最新データへ更新してから再開してください。");
    return false;
  }
  return true;
}
async function guardedUpdate(updates,options={}){
  if(!requireFirebaseReady(options))throw new Error("Firebase is not ready for write");
  return window._db.ref("/").update(withWriteGate(updates));
}
async function guardedRootUpdate(values,options={}){
  const updates={};
  Object.entries(values||{}).forEach(([k,v])=>{updates[FB_ROOT+"/"+k]=v;});
  return guardedUpdate(updates,options);
}
async function guardedSet(path,val,options={}){
  const updates={};
  updates[FB_ROOT+"/"+path]=val;
  return guardedUpdate(updates,options);
}
async function guardedRemove(path){return guardedSet(path,null);}
function canonicalJsonValue(v){
  if(Array.isArray(v))return v.map(canonicalJsonValue);
  if(v&&typeof v==="object"){
    const out={};
    Object.keys(v).sort().forEach(key=>{if(v[key]!==undefined)out[key]=canonicalJsonValue(v[key]);});
    return out;
  }
  return v;
}
function stableJson(v){try{return JSON.stringify(canonicalJsonValue(v===undefined?null:v));}catch(e){return "";}}
function firebaseComparableValue(value){
  if(value==null||typeof value!=="object")return value??null;
  const result={};
  Object.keys(value).sort().forEach(key=>{
    const child=firebaseComparableValue(value[key]);
    if(child!==null)result[key]=child;
  });
  return Object.keys(result).length?result:null;
}
function sameFirebaseValue(a,b){return stableJson(firebaseComparableValue(a))===stableJson(firebaseComparableValue(b));}
function settingValueHash(value){return stableJson(firebaseComparableValue(value));}
function settingHashMatches(value,expectedHash){
  if(expectedHash===undefined)return true;
  // Accept hashes from older callers while comparing the Firebase wire representation.
  try{return settingValueHash(value)===settingValueHash(JSON.parse(expectedHash));}
  catch(error){return false;}
}
function updateRemoteHash(path,val){
  if(!window._remoteValueHashes)window._remoteValueHashes={};
  window._remoteValueHashes[path]=stableJson(val);
}
function acceptRemoteSettingValue(path,value,apply){
  const state=settingSaveStates[path];
  const remoteHash=settingValueHash(value);
  if(state&&(state.running||state.requestedVersion>state.savedVersion)){
    state.lastRemoteValue=cloneData(value);
    return false;
  }
  const previousHash=window._remoteValueHashes?.[path];
  updateRemoteHash(path,value);
  if(state)state.confirmedHash=remoteHash;
  if(previousHash!==undefined&&settingHashMatches(value,previousHash))return false;
  apply(value);
  return true;
}
function cloneData(v){return v==null?null:JSON.parse(JSON.stringify(v));}
function stripRootPath(path){path=String(path||"");return path.indexOf(FB_ROOT+"/")===0?path.slice(FB_ROOT.length+1):path;}
const VERSIONED_RECORD_COLLECTIONS=new Set(["shifts","assignments"]);
const dataOperationLocks=new Set();
function versionedRecordPathInfo(path){
  const relative=stripRootPath(path);
  const parts=relative.split("/").filter(Boolean);
  if(parts.length!==2||!VERSIONED_RECORD_COLLECTIONS.has(parts[0]))return null;
  return{collection:parts[0],id:parts[1],relative};
}
function recordConflictMessage(collection){
  return collection==="shifts"
    ?"出退勤情報が他端末で更新されています。最新状態を確認してください。"
    :"付け回し情報が他端末で更新されています。最新状態を確認してください。";
}
function prepareVersionedRecordUpdates(root,updates,options={}){
  const prepared={...updates};
  const addedAssignmentTables=new Set();
  Object.entries(updates||{}).forEach(([path,desired])=>{
    const info=versionedRecordPathInfo(path);
    if(!info)return;
    const remote=getPathValue(root,info.relative)||null;
    if(desired===null){
      const expected=options.expectedRecords?.[info.relative];
      if(!expected||!POS_SYNC.sameRecord(remote,expected)){
        throw Object.assign(new Error("record changed"),{userMessage:recordConflictMessage(info.collection)});
      }
      prepared[path]=null;
      return;
    }
    const explicitExpected=options.expectedRecords?.[info.relative];
    const expectCreate=(options.createRecords||[]).includes(info.relative);
    if(remote){
      if(expectCreate||!POS_SYNC.sameRecord(remote,explicitExpected||desired)){
        throw Object.assign(new Error("record changed"),{userMessage:recordConflictMessage(info.collection)});
      }
    }else if(explicitExpected||!POS_SYNC.canCreate(remote,desired)){
      throw Object.assign(new Error("record create conflict"),{userMessage:recordConflictMessage(info.collection)});
    }
    prepared[path]=POS_SYNC.nextRecord(
      remote,
      cloneData(desired),
      _verNum(APP_VERSION),
      Date.now()+"_"+Math.random().toString(36).slice(2)
    );
    if(info.collection==="assignments"&&(!remote||(remote.endTime&&!desired.endTime)))addedAssignmentTables.add(desired.tableId);
  });
  if(tableChangeAtomicValidationVersion>=TABLE_CHANGE_ATOMIC_VALIDATION_VERSION){
    addedAssignmentTables.forEach(tableId=>{
      const relative="_tableAssignmentRevisions/"+tableId;
      prepared[FB_ROOT+"/"+relative]=(Number(getPathValue(root,relative))||0)+1;
    });
  }
  return prepared;
}
async function guardedRecordSet(collection,id,expected,desired,options={}){
  const relative=collection+"/"+id;
  const result=await guardedCheckedNodeUpdate({[FB_ROOT+"/"+relative]:desired},options.checker,{
    ...options,expectedRecords:{...(options.expectedRecords||{}),[relative]:expected}
  });
  return getPathValue(result,relative)||null;
}
async function withDataOperation(key,operation){
  if(dataOperationLocks.has(key)){
    sbs(false,"保存中...");
    return false;
  }
  dataOperationLocks.add(key);
  sbs(false,"保存中...");
  try{return await operation();}
  finally{dataOperationLocks.delete(key);}
}
function getPathValue(obj,path){
  const parts=stripRootPath(path).split("/").filter(Boolean);
  let cur=obj;
  for(const p of parts){if(cur==null||typeof cur!=="object")return undefined;cur=cur[p];}
  return cur;
}
function setPathValue(obj,path,val){
  const parts=stripRootPath(path).split("/").filter(Boolean);
  if(!parts.length)return;
  let cur=obj;
  for(let i=0;i<parts.length-1;i++){
    const p=parts[i];
    if(!cur[p]||typeof cur[p]!=="object")cur[p]={};
    cur=cur[p];
  }
  const last=parts[parts.length-1];
  if(val===null||val===undefined)delete cur[last];
  else cur[last]=val;
}
function applyRootUpdates(root,updates){
  Object.entries(updates||{}).forEach(([path,val])=>setPathValue(root,path,cloneData(val)));
  return root;
}
async function readRemoteRelative(path){
  const snap=await window._db.ref(FB_ROOT+"/"+stripRootPath(path)).once("value");
  return snap.val();
}
function settingConflictError(){
  return Object.assign(new Error("setting changed"),{_txConflict:true,settingKind:"conflict",userMessage:"他端末で設定が変更されています。入力内容は保持しています。最新の設定を確認してから再実行してください。"});
}
function classifySettingSaveError(error){
  const code=String(error?.code||"").toLowerCase();
  const detail=String(error?.message||"").toLowerCase();
  let kind=error?.settingKind||"unknown",message="設定を保存できませんでした。入力内容を保持しています。もう一度お試しください。",retryable=true;
  if(error?._txConflict||kind==="conflict"||/setting changed|history changed|scoped conflict/.test(detail)){
    kind="conflict";message="他端末で設定が変更されています。入力内容は保持しています。最新の設定を確認してから再実行してください。";retryable=false;
  }else if(/permission.?denied|unauthorized|unauthenticated|auth\//.test(code+" "+detail)){
    kind="permission";message="設定の保存権限を確認できませんでした。ログイン状態を確認してください。入力内容は保持しています。";retryable=false;
  }else if(/offline|disconnected|network|unavailable|timeout|not ready/.test(code+" "+detail)){
    kind="offline";message="接続を確認できないため設定を保存していません。接続状態を確認してから再実行してください。入力内容は保持しています。";
  }else if(/invalid|validation|table removal blocked/.test(code+" "+detail)){
    kind="validation";message="入力内容または対象データの状態を確認してください。設定は保存されていません。";retryable=false;
  }
  return{kind,message:error?.userMessage||message,retryable};
}
function settingSaveError(error){
  const result=error&&typeof error==="object"?error:new Error(String(error||"Setting save failed"));
  const info=classifySettingSaveError(result);
  result.settingKind=info.kind;result.userMessage=info.message;result.retryable=info.retryable;
  return result;
}
function tableRemovalBlockedError(){
  return Object.assign(new Error("table removal blocked"),{userMessage:"使用中・会計終了済のテーブルは削除できません。会計とテーブル準備を完了してから再実行してください。"});
}
async function tableSettingsProof(previous,next){
  const desired=next||[];
  if(!Array.isArray(desired)||desired.length>MAX_TABLE_COUNT||desired.some(t=>!t||typeof t.id!=="string"||!t.id||/[.#$\[\]\/]/.test(t.id))||new Set(desired.map(t=>t.id)).size!==desired.length){
    throw Object.assign(new Error("invalid tables"),{userMessage:"テーブル設定のIDまたは件数が正しくありません。最新状態を確認してください。"});
  }
  const previousIndices={};
  await Promise.all(Object.entries(previous||{}).filter(([,t])=>t).map(async([oldIndex,table])=>{
    const index=desired.findIndex(t=>t.id===table.id);
    if(index>=0){previousIndices[oldIndex]={index:String(index)};return;}
    const [session,preparation]=await Promise.all(["sessions","tablePreparations"].map(path=>window._db.ref(FB_ROOT+"/"+path+"/"+table.id).once("value")));
    if(session.val()||preparation.val())throw tableRemovalBlockedError();
    previousIndices[oldIndex]={removed:true};
  }));
  return previousIndices;
}
async function guardedLightweightSettingSet(path,value,expectedHash){
  if(!requireFirebaseReady())throw new Error("Firebase is not ready for setting write");
  const revisionPath="_settingsRevisions/"+path;
  const [valueSnap,revisionSnap]=await Promise.all([
    window._db.ref(FB_ROOT+"/"+path).once("value"),
    window._db.ref(FB_ROOT+"/"+revisionPath).once("value")
  ]);
  const remoteValue=valueSnap.val();
  if(!settingHashMatches(remoteValue,expectedHash))throw settingConflictError();
  const revision=Math.max(0,Number(revisionSnap.val())||0)+1;
  const nonce=Date.now()+"_"+Math.random().toString(36).slice(2);
  const previousIndices=path==="tables"?await tableSettingsProof(remoteValue,value):null;
  await guardedRootUpdate({
    [path]:cloneData(value),
    [revisionPath]:revision,
    ["_settingsWriteMeta/"+path]:{revision,version:_verNum(APP_VERSION),nonce,updatedAt:Date.now(),...(previousIndices?{previousIndices}:{})}
  });
  return{revision,nonce,value:cloneData(value)};
}
async function guardedLightweightCastRosterSet(casts,lifecycle,expectedCastsHash,expectedLifecycleHash){
  if(!requireFirebaseReady())throw new Error("Firebase is not ready for cast roster write");
  const revisionPath="_settingsRevisions/castRoster";
  const [castsSnap,lifecycleSnap,revisionSnap]=await Promise.all([
    window._db.ref(FB_ROOT+"/casts").once("value"),
    window._db.ref(FB_ROOT+"/castLifecycleLogs").once("value"),
    window._db.ref(FB_ROOT+"/"+revisionPath).once("value")
  ]);
  if(!settingHashMatches(castsSnap.val(),expectedCastsHash))throw settingConflictError();
  if(!settingHashMatches(lifecycleSnap.val(),expectedLifecycleHash))throw settingConflictError();
  const revision=Math.max(0,Number(revisionSnap.val())||0)+1;
  const nonce=Date.now()+"_"+Math.random().toString(36).slice(2);
  await guardedRootUpdate({
    casts:cloneData(casts),
    castLifecycleLogs:cloneData(lifecycle||{}),
    [revisionPath]:revision,
    "_settingsWriteMeta/castRoster":{revision,version:_verNum(APP_VERSION),nonce,updatedAt:Date.now()}
  });
  return{revision,nonce};
}
function settleSettingWaiters(state,version,error){
  const remaining=[];
  state.waiters.forEach(waiter=>{
    if(waiter.version<=version){if(error)waiter.reject(error);else waiter.resolve(true);}
    else remaining.push(waiter);
  });
  state.waiters=remaining;
}
async function drainSettingSaveQueue(path){
  const state=settingSaveState(path);
  if(state.running)return;
  state.running=true;
  while(state.savedVersion<state.requestedVersion){
    const targetVersion=state.requestedVersion;
    const desired=path==="tables"&&(!state.latest||!state.latest.length)?null:cloneData(state.latest);
    const desiredHash=settingValueHash(desired);
    setSettingSaveStatus(path,"saving","");
    try{
      await guardedLightweightSettingSet(path,desired,state.confirmedHash);
    }catch(error){
      let alreadySaved=false;
      try{alreadySaved=settingHashMatches(await readRemoteRelative(path),desiredHash);}catch(readError){}
      if(!alreadySaved){
        error=settingSaveError(error);
        state.running=false;
        setSettingSaveStatus(path,"error",error.userMessage);
        settleSettingWaiters(state,state.requestedVersion,error);
        return;
      }
    }
    state.confirmedHash=desiredHash;
    state.savedVersion=targetVersion;
    state.lastRemoteValue=cloneData(desired);
    updateRemoteHash(path,desired);
    settleSettingWaiters(state,targetVersion,null);
  }
  state.running=false;
  setSettingSaveStatus(path,"saved","");
}
function queueSettingSave(path,value){
  const state=settingSaveState(path);
  state.latest=cloneData(value);
  const version=++state.requestedVersion;
  const promise=new Promise((resolve,reject)=>state.waiters.push({version,resolve,reject}));
  setSettingSaveStatus(path,"saving","");
  drainSettingSaveQueue(path).catch(error=>{
    error=settingSaveError(error);
    state.running=false;
    setSettingSaveStatus(path,"error",error.userMessage);
    settleSettingWaiters(state,state.requestedVersion,error);
  });
  return promise;
}
async function waitForSettingSaveQueue(path){
  let state=settingSaveStates[path];
  while(state&&(state.running||state.requestedVersion>state.savedVersion)){
    if(state.status==="error")throw Object.assign(new Error("setting save failed"),{userMessage:state.message});
    const version=state.requestedVersion;
    await new Promise((resolve,reject)=>state.waiters.push({version,resolve,reject}));
    state=settingSaveStates[path];
  }
}
function castIdQueryValues(castId){
  const values=[String(castId)];
  const n=Number(castId);
  if(Number.isFinite(n)&&!values.includes(n))values.push(n);
  return values;
}
async function readRemoteActiveAssignmentsForCast(castId){
  const found={};
  await Promise.all(castIdQueryValues(castId).map(async value=>{
    const snap=await window._db.ref(FB_ROOT+"/assignments").orderByChild("castId").equalTo(value).get();
    Object.entries(snap.val()||{}).forEach(([id,a])=>{
      if(a&&String(a.castId)===String(castId)&&!a.endTime)found[id]=a;
    });
  }));
  return found;
}
async function readRemoteShiftsForCast(castId){
  const found={};
  await Promise.all(castIdQueryValues(castId).map(async value=>{
    const snap=await window._db.ref(FB_ROOT+"/shifts").orderByChild("castId").equalTo(value).get();
    Object.entries(snap.val()||{}).forEach(([id,sh])=>{
      if(sh&&String(sh.castId)===String(castId))found[id]=sh;
    });
  }));
  return found;
}
async function readRemoteActiveShiftsForCast(castId){
  const shifts=await readRemoteShiftsForCast(castId);
  return Object.fromEntries(Object.entries(shifts).filter(([,sh])=>!sh.clockOut));
}
async function guardedShiftDelete(shiftId,expected,expectedActiveBizDay=S.activeBizDay){
  if(!posRequireAttendanceBusinessDay(expectedActiveBizDay))throw Object.assign(new Error("ATTENDANCE_BUSINESS_CLOSED"),{userMessage:"営業開始後に出勤画面を開き直してください。"});
  const relative="shifts/"+shiftId;
  await guardedCheckedNodeUpdate({[FB_ROOT+"/"+relative]:null},root=>{
    if(!expected.clockOut&&remoteActiveAssign(root,expected.castId))return{ok:false,message:"付け回し中の出退勤記録は削除できません。先に付け回しを終了してください。"};
    return{ok:true};
  },{expectedActiveBizDay,expectedRecords:{[relative]:expected},readActiveAssignCasts:expected.clockOut?[]:[expected.castId]});
  return true;
}
function syncVersionedRecordsFromPrepared(prepared){
  Object.entries(prepared||{}).forEach(([path,val])=>{
    const info=versionedRecordPathInfo(path);
    if(!info)return;
    if(val)S[info.collection][info.id]=val;
    else delete S[info.collection][info.id];
  });
}
function requireScopedAtomic(){
  if(!requireFirebaseReady())throw new Error("Firebase is not ready for write");
  if(scopedAtomicValidationVersion<SCOPED_ATOMIC_VALIDATION_VERSION)throw Object.assign(new Error("scoped rules unavailable"),{userMessage:"保存ルールの更新を確認できません。画面を再読み込みしてください。"});
}
function scopedRecordInfo(path){
  const relative=stripRootPath(path),parts=relative.split("/");
  return parts.length===2&&["sessions","shifts","assignments","history","bizDays","tablePreparations"].includes(parts[0])
    ?{collection:parts[0],id:parts[1],relative}:null;
}
function scopedChangedCounters(updates,expectedRecords={}){
  const paths=new Set();
  const add=(collection,id)=>{if(id!=null)paths.add(collection+"/"+String(id));};
  Object.entries(updates).forEach(([path,next])=>{
    const info=scopedRecordInfo(path);if(!info)return;
    const prev=expectedRecords[info.relative]||null;
    if(info.collection==="bizDays"){add("_bizDayRevisions",info.id);return;}
    if(info.collection==="assignments"){
      const was=!!prev&&!prev.endTime,active=!!next&&!next.endTime;
      if(was!==active||String(prev?.castId)!==String(next?.castId)){
        if(was)add("_castAssignmentRevisions",prev.castId);
        if(active)add("_castAssignmentRevisions",next.castId);
      }
      if(!prev||!next||was!==active||prev.tableId!==next.tableId){
        if(prev)add("_tableAssignmentRevisions",prev.tableId);
        if(next)add("_tableAssignmentRevisions",next.tableId);
      }
    }
    if(info.collection==="shifts"){
      const was=!!prev&&!prev.clockOut,active=!!next&&!next.clockOut;
      if(was!==active||String(prev?.castId)!==String(next?.castId)){
        if(was)add("_castShiftRevisions",prev.castId);
        if(active)add("_castShiftRevisions",next.castId);
      }
    }
  });
  return paths;
}
async function readScopedPaths(paths,root={}){
  const keys=[...new Set(paths)];
  if(keys.some(path=>!String(path)||!String(path).includes("/")&&path!=="activeBizDay"))throw new Error("Whole collection read is not allowed");
  const snapshots=await Promise.all(keys.map(path=>window._db.ref(FB_ROOT+"/"+path).get()));
  keys.forEach((path,i)=>setPathValue(root,path,snapshots[i].val()));
  return root;
}
async function guardedScopedCommit(root,updates,options={}){
  requireScopedAtomic();
  const nonce=Date.now()+"_"+Math.random().toString(36).slice(2);
  const expectedActive=options.expectedActiveBizDay===undefined?S.activeBizDay||null:options.expectedActiveBizDay;
  if((root.activeBizDay||null)!==expectedActive)throw Object.assign(new Error("business day changed"),{userMessage:"営業状態が他端末で変更されています。最新状態を確認してください。"});
  const operation={version:SCOPED_ATOMIC_VALIDATION_VERSION,nonce,expectedActiveBizDay:expectedActive,records:{},counters:{}};
  if(options.sessionMoves)operation.sessionMoves=cloneData(options.sessionMoves);
  // Deletions also carry a surviving revision proof, checked atomically by the rules.
  const expectedRecords=options.expectedRecords||{};
  const prepared=prepareVersionedRecordUpdates(root,updates,{...options,expectedRecords});
  const recordPaths=new Set([...(options.recordPaths||[]),...Object.keys(updates).map(stripRootPath)]);
  recordPaths.forEach(path=>{
    const info=scopedRecordInfo(path);if(!info)return;
    const remote=getPathValue(root,path)||null;
    const write=Object.prototype.hasOwnProperty.call(updates,FB_ROOT+"/"+path);
    const desired=updates[FB_ROOT+"/"+path];
    if(write){
      const hasExpected=Object.prototype.hasOwnProperty.call(expectedRecords,path);
      const expected=hasExpected?expectedRecords[path]:desired;
      const matches=expected==null?!remote:info.collection==="sessions"?sameSession(remote,expected):info.collection==="bizDays"?sameFirebaseValue(remote,expected):POS_SYNC.sameRecord(remote,expected);
      if(!matches)throw Object.assign(new Error("record changed"),{userMessage:"対象データが他端末で変更されています。最新状態を確認してください。"});
      if(desired){
        const revision=info.collection==="bizDays"?(Number(getPathValue(root,"_bizDayRevisions/"+info.id))||0)+1:(Number(remote?._rev)||0)+1;
        prepared[FB_ROOT+"/"+path]={...cloneData(desired),_rev:revision,_nodeWriteVersion:_verNum(APP_VERSION),_nodeWriteNonce:nonce};
        if(info.collection==="bizDays"&&prepared[FB_ROOT+"/bizDaySummaries/"+info.id])prepared[FB_ROOT+"/bizDaySummaries/"+info.id]={...prepared[FB_ROOT+"/bizDaySummaries/"+info.id],_dayRev:revision};
      }
    }
    const next=write?prepared[FB_ROOT+"/"+path]:remote;
    if(!operation.records[info.collection])operation.records[info.collection]={};
    operation.records[info.collection][info.id]={
      exists:!!remote,rev:Number(remote?._rev)||0,startTime:remote?.startTime??null,sessionId:remote?.sessionId??null,
      write,deleted:!next,nextRev:Number(next?._rev)||0
    };
  });
  const changed=scopedChangedCounters(updates,expectedRecords);
  (options.counterWrites||[]).forEach(path=>changed.add(path));
  const counters=new Set([...(options.counterPaths||[]),...changed]);
  counters.forEach(path=>{
    const [collection,id]=path.split("/");
    const rev=Number(getPathValue(root,path))||0;
    if(changed.has(path))prepared[FB_ROOT+"/"+path]=rev+1;
    if(!operation.counters[collection])operation.counters[collection]={};
    operation.counters[collection][id]={rev,nextRev:changed.has(path)?rev+1:rev};
  });
  prepared[FB_ROOT+"/_scopedOperation"]=operation;
  const writeSet={...prepared};
  // The cashier may propagate a cast rename to item names. Payment fields
  // on existing invoices are saved exclusively by the isolated endpoint.
  if(prepared[FB_ROOT+"/_settingsRevisions/castRoster"]&&window._posRole==="cashier"&&window.posCashierApi?.isolated?.()){
    for(const path of Object.keys(prepared)){
      if(!path.startsWith(FB_ROOT+"/history/"))continue;
      delete writeSet[path];
      const original=getPathValue(root,stripRootPath(path));
      for(const key of ["_rev","_nodeWriteNonce","_nodeWriteVersion"])writeSet[path+"/"+key]=prepared[path][key];
      prepared[path].items.forEach((item,index)=>{
        if(!item)return;
        const before=original.items[index],itemPath=path+"/items/"+index;
        if(item.castName!==before.castName)writeSet[itemPath+"/castName"]=item.castName;
        if(Array.isArray(item.backTargetCastNames))item.backTargetCastNames.forEach((name,target)=>{
          if(name!==before.backTargetCastNames?.[target])writeSet[itemPath+"/backTargetCastNames/"+target]=name;
        });
      });
    }
  }
  try{await window._db.ref("/").update(withWriteGate(writeSet));}
  catch(error){
    if(isFirebasePermissionDenied(error))throw Object.assign(new Error("scoped conflict"),{userMessage:"対象データが他端末で変更されたか、保存ルールが更新されています。最新状態を確認してから再実行してください。"});
    throw error;
  }
  if(!options.deferLocalApply&&(S.activeBizDay||null)===expectedActive){
    Object.keys(updates).forEach(path=>{
      const info=scopedRecordInfo(path);
      if(info?.collection==="sessions")syncRemoteSession(info.id,prepared[path]||null);
      if(info?.collection==="tablePreparations")setPathValue(S,info.relative,prepared[path]||null);
    });
    syncVersionedRecordsFromPrepared(prepared);
  }
  return applyRootUpdates(root,prepared);
}
async function guardedCheckedNodeUpdate(updates,checker,options={}){
  requireScopedAtomic();
  const expectedActiveBizDay=options.expectedActiveBizDay===undefined?S.activeBizDay||null:options.expectedActiveBizDay;
  const expectedRecords={...(options.expectedRecords||{})};
  const readPaths=new Set(["activeBizDay",...(options.readPaths||[])]);
  Object.entries(updates).forEach(([path,value])=>{
    const info=scopedRecordInfo(path);if(!info)return;
    readPaths.add(info.relative);
    if(!Object.prototype.hasOwnProperty.call(expectedRecords,info.relative))expectedRecords[info.relative]=(options.createRecords||[]).includes(info.relative)?null:cloneData(value);
  });
  const counterPaths=scopedChangedCounters(updates,expectedRecords);
  (options.readActiveAssignCasts||[]).forEach(id=>counterPaths.add("_castAssignmentRevisions/"+String(id)));
  (options.readActiveShiftCasts||[]).forEach(id=>counterPaths.add("_castShiftRevisions/"+String(id)));
  (options.readAllShiftCasts||[]).forEach(id=>counterPaths.add("_castShiftRevisions/"+String(id)));
  const root=await readScopedPaths([...readPaths,...counterPaths]);
  // Capture membership revisions before querying so an intervening insert cannot be missed.
  await Promise.all([
    ...(options.readActiveAssignCasts||[]).map(async id=>{Object.assign(root.assignments||(root.assignments={}),await readRemoteActiveAssignmentsForCast(id));}),
    ...(options.readActiveShiftCasts||[]).map(async id=>{Object.assign(root.shifts||(root.shifts={}),await readRemoteActiveShiftsForCast(id));}),
    ...(options.readAllShiftCasts||[]).map(async id=>{Object.assign(root.shifts||(root.shifts={}),await readRemoteShiftsForCast(id));})
  ]);
  const ok=checker?checker(root):{ok:true};
  if(ok===false||ok?.ok===false)throw Object.assign(new Error(ok?.message||"conflict"),{userMessage:ok?.message});
  return guardedScopedCommit(root,updates,{...options,expectedRecords,expectedActiveBizDay,counterPaths:[...counterPaths],recordPaths:[...readPaths]});
}
const optimisticRootPaths=new Set();
function optimisticRelativePaths(updates){
  return Object.keys(updates||{}).map(stripRootPath);
}
function markOptimisticPaths(updates){
  optimisticRelativePaths(updates).forEach(path=>optimisticRootPaths.add(path));
}
function unmarkOptimisticPaths(updates){
  optimisticRelativePaths(updates).forEach(path=>optimisticRootPaths.delete(path));
}
function isOptimisticPath(path){
  return optimisticRootPaths.has(stripRootPath(path));
}
function mergeRemoteVersionedCollection(collection,remote){
  const merged={...(remote||{})};
  optimisticRootPaths.forEach(path=>{
    const info=versionedRecordPathInfo(path);
    if(!info||info.collection!==collection)return;
    const local=getPathValue(S,info.relative);
    if(local==null)delete merged[info.id];
    else merged[info.id]=cloneData(local);
  });
  return merged;
}
function mergeRemoteSessionCollection(remote){
  const merged={...(remote||{})};
  optimisticRootPaths.forEach(path=>{
    const parts=stripRootPath(path).split("/").filter(Boolean);
    if(parts.length!==2||parts[0]!=="sessions")return;
    const local=getPathValue(S,path);
    if(local==null)delete merged[parts[1]];
    else merged[parts[1]]=cloneData(local);
  });
  return merged;
}
function isPendingAssignment(aid){
  return !!aid&&isOptimisticPath("assignments/"+aid);
}
function isPendingCastShift(castId){
  const sh=getShiftByCastId(castId);
  return !!sh&&isOptimisticPath("shifts/"+sh.id);
}
function isPendingCastMove(castId,assignId){
  return isPendingAssignment(assignId)||isPendingCastShift(castId);
}
function snapshotLocalRootPaths(updates){
  const snap={};
  optimisticRelativePaths(updates).forEach(relative=>{
    snap[relative]=cloneData(getPathValue(S,relative));
  });
  return snap;
}
function restoreLocalRootSnapshot(snap){
  Object.entries(snap||{}).forEach(([path,val])=>setPathValue(S,path,val));
}
function applyLocalRootUpdates(updates){
  Object.entries(updates||{}).forEach(([path,val])=>setPathValue(S,stripRootPath(path),cloneData(val)));
}
function refreshAfterOptimisticUpdate(){
  render();
  refreshFloorModal();
}
async function guardedCheckedUpdateOptimistic(updates,checker,options={}){
  // Attendance waits for server acceptance so a day switch cannot restore an
  // optimistic snapshot from the previous business day into the new one.
  if(options.deferOptimistic)return guardedCheckedNodeUpdate(updates,checker,{...options,...options.nodeUpdate});
  const snap=snapshotLocalRootPaths(updates);
  markOptimisticPaths(updates);
  applyLocalRootUpdates(updates);
  refreshAfterOptimisticUpdate();
  try{
    const result=await guardedCheckedNodeUpdate(updates,checker,{...options,...options.nodeUpdate});
    unmarkOptimisticPaths(updates);
    return result;
  }catch(e){
    restoreLocalRootSnapshot(snap);
    unmarkOptimisticPaths(updates);
    refreshAfterOptimisticUpdate();
    throw e;
  }
}
function bizDayOperation(type,dayId,expectedActiveBizDay,nextActiveBizDay,extra={}){
  return{
    version:BIZ_DAY_ATOMIC_VALIDATION_VERSION,
    nonce:Date.now()+"_"+Math.random().toString(36).slice(2),
    type,dayId:String(dayId||""),
    expectedActiveBizDay:expectedActiveBizDay||null,
    nextActiveBizDay:nextActiveBizDay||null,
    updatedAt:Date.now(),...extra
  };
}
async function guardedAtomicBizDayUpdate(type,dayId,expectedActiveBizDay,nextActiveBizDay,values,extraUpdates={},operationExtra={}){
  const cashierStart=posCanStartBusiness()&&window._posRole==="cashier"&&type==="start";
  if(!posIsOp()&&!cashierStart)throw Object.assign(new Error("BUSINESS_DAY_ACCESS_DENIED"),{userMessage:"この営業操作の利用権限がありません。"});
  requireScopedAtomic();
  if(bizDayAtomicValidationVersion<BIZ_DAY_ATOMIC_VALIDATION_VERSION)throw new Error("Business day rules are unavailable");
  const expectedDay=cashierStart?null:cloneData(Object.prototype.hasOwnProperty.call(operationExtra,"expectedDay")?operationExtra.expectedDay:S.bizDays[dayId]||null);
  const expectedCasts=Object.prototype.hasOwnProperty.call(values,"casts")?cloneData(S.casts):null;
  const expectedLifecycle=expectedCasts?cloneData(S.castLifecycleLogs):null;
  const path="bizDays/"+dayId,counterPath="_bizDayRevisions/"+dayId;
  // Cashiers never read archived day contents. The rules atomically require a
  // previously absent day, an idle business state, and a complete start payload.
  const root=await readScopedPaths(cashierStart?["activeBizDay",counterPath]:["activeBizDay",path,counterPath]);
  if((root.activeBizDay||null)!==(expectedActiveBizDay||null)||(!cashierStart&&!sameFirebaseValue(getPathValue(root,path),expectedDay)))throw Object.assign(new Error("business day changed"),{userMessage:"営業日が他端末で変更されています。最新状態を確認してください。"});
  const extra={...operationExtra};delete extra.expectedDay;
  if(type==="end"){
    const livePaths=["history","shifts","assignments","sessions"];
    extra.expectedWriteNonce=(await window._db.ref(FB_ROOT+"/_writeGate/nonce").get()).val();
    // Closing archives these live collections; ordinary order writes stay record-scoped.
    await Promise.all([...livePaths,"tables"].map(async key=>{root[key]=(await window._db.ref(FB_ROOT+"/"+key).get()).val();}));
    const issues=CAST_ORDER_ATTENDANCE.missingOrders(root.history,root.shifts,root.sessions,S.tables,S.casts);
    if(issues.length)throw Object.assign(new Error("cast attendance missing"),{castAttendanceIssues:issues,userMessage:"出勤実績のないキャストへのオーダーがあります。"});
    const day=values[path],byId=rows=>Object.values(rows||{}).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
    if(!sameFirebaseValue(byId(root.history),byId(day.history))||!sameFirebaseValue(root.shifts,day.shifts)||!sameFirebaseValue(root.assignments,day.assignments)||!sameFirebaseValue(root.sessions,S.sessions)){
      throw Object.assign(new Error("business data changed"),{userMessage:"注文・会計履歴・出勤記録が変更されています。最新状態で営業終了をやり直してください。"});
    }
    extra.endStateVersion=1;
    const tableIds=new Set([...Object.values(root.tables||{}).map(table=>String(table.id)),...Object.keys(root.sessions||{})]);
    extra.expectedSessionStates=Object.fromEntries([...tableIds].map(tableId=>{
      const session=root.sessions?.[tableId];
      return[tableId,{exists:!!session,revision:Number(session?._rev)||0,nonce:session?._nodeWriteNonce||""}];
    }));
  }
  const revision=(Number(getPathValue(root,counterPath))||0)+1;
  const operation=bizDayOperation(type,dayId,expectedActiveBizDay,nextActiveBizDay,{...extra,version:SCOPED_ATOMIC_VALIDATION_VERSION,expectedDayRev:Number(getPathValue(root,path)?._rev)||0,expectedDayExists:!!getPathValue(root,path),expectedDayCounter:revision-1});
  values[path]={...values[path],_rev:revision};
  if(values["bizDaySummaries/"+dayId])values["bizDaySummaries/"+dayId]._dayRev=revision;
  if(Object.prototype.hasOwnProperty.call(values,"casts")){
    const revisionSnap=await window._db.ref(FB_ROOT+"/_settingsRevisions/castRoster").get();
    const [castsSnap,logsSnap]=await Promise.all([window._db.ref(FB_ROOT+"/casts").get(),window._db.ref(FB_ROOT+"/castLifecycleLogs").get()]);
    if(!sameFirebaseValue(castsSnap.val(),expectedCasts)||!sameFirebaseValue(logsSnap.val(),expectedLifecycle))throw settingConflictError();
    const rosterRevision=(Number(revisionSnap.val())||0)+1;
    values["_settingsRevisions/castRoster"]=rosterRevision;
    values["_settingsWriteMeta/castRoster"]={revision:rosterRevision,version:_verNum(APP_VERSION),nonce:operation.nonce,updatedAt:Date.now()};
  }
  const updates={...extraUpdates,[FB_ROOT+"/_bizDayOperation"]:operation};
  if(type==="end"&&posIsOp()&&!expectedDay?.isReEdit&&window.posCashierApi?.isolated?.()){
    updates[BACKUP_ROOT+"/latestNormalClose"]=values[path];
  }
  Object.entries(values||{}).forEach(([path,value])=>{updates[FB_ROOT+"/"+path]=value;});
  updates[FB_ROOT+"/"+counterPath]=revision;
  await guardedUpdate(updates);
  return true;
}
function sessionGuardStart(s){return Number(s?._sessionGuardStartTime||s?.startTime||0);}
function sessionGuardRev(s){return Number(s?._sessionGuardRev??s?._rev??0)||0;}
function markSessionGuard(s){
  if(!s||typeof s!=="object")return s;
  try{Object.defineProperty(s,"_sessionGuardStartTime",{value:Number(s.startTime||0),writable:true,configurable:true,enumerable:false});}catch(e){s._sessionGuardStartTime=Number(s.startTime||0);}
  try{Object.defineProperty(s,"_sessionGuardRev",{value:Number(s._rev||0),writable:true,configurable:true,enumerable:false});}catch(e){s._sessionGuardRev=Number(s._rev||0);}
  return s;
}
function markSessionGuards(sessions){Object.values(sessions||{}).forEach(markSessionGuard);}
function ensureSessionId(s){
  if(s&&!s.sessionId)s.sessionId="ses_"+(s.startTime||Date.now())+"_"+Math.random().toString(36).slice(2,8);
  return s;
}
function sameSession(remote,expected){
  if(!remote||!expected)return false;
  const sameId=remote.sessionId&&expected.sessionId?String(remote.sessionId)===String(expected.sessionId):Number(remote.startTime||0)===sessionGuardStart(expected);
  return sameId&&Number(remote._rev||0)===sessionGuardRev(expected);
}
function isFirebasePermissionDenied(error){
  const code=String(error?.code||"").toUpperCase();
  const message=String(error?.message||"").toUpperCase();
  return code.includes("PERMISSION_DENIED")||message.includes("PERMISSION_DENIED")||message.includes("PERMISSION DENIED");
}
function syncRemoteSession(tableId,remote){
  if(!tableId)return;
  if(remote){S.sessions[tableId]=markSessionGuard(remote);}
  else delete S.sessions[tableId];
}
function showSessionConflict(msg){
  window._sessionConflictMessage=msg||"このテーブルは他端末で更新されています。最新状態を確認してください。";
  sbs(false,"保存停止");
  md="sessionConflict";
  rModal();
}
function closeSessionConflict(){
  window._sessionConflictMessage=null;
  location.reload();
}
async function readRemoteSession(tableId){
  if(!requireFirebaseReady())throw new Error("Firebase is not ready for read");
  const snap=await window._db.ref(FB_ROOT+"/sessions/"+tableId).once("value");
  return snap.val();
}
async function guardedSessionNodeTransaction(tableId,session,options={}){
  if(!requireFirebaseReady(options))throw new Error("Firebase is not ready for session write");
  if(options.expectEmpty||options.expectCreate){
    const snap=await window._db.ref(FB_ROOT+"/tablePreparations/"+tableId).get();
    if(snap.val())throw tablePreparationRequiredError();
  }
  ensureSessionId(session);
  let conflict=null;
  const writeNonce=Date.now()+"_"+Math.random().toString(36).slice(2);
  const ref=window._db.ref(FB_ROOT+"/sessions/"+tableId);
  const res=await ref.transaction(remote=>{
    conflict=null;
    if(options.expectEmpty||options.expectCreate){
      if(remote){conflict={remote,message:"このテーブルは他端末で使用中です。最新状態を確認してください。"};return;}
    }else{
      if(!remote){conflict={remote:null,message:"このテーブルは他端末で会計済み、または削除済みです。保存せず最新状態へ戻します。"};return;}
      if(!sameSession(remote,session)){conflict={remote,message:"このテーブルは他端末で更新されています。保存せず最新状態へ戻します。"};return;}
    }
    return ensureSessionId({
      ...cloneData(session),
      _rev:remote?Number(remote._rev||0)+1:1,
      _nodeWriteVersion:_verNum(APP_VERSION),
      _nodeWriteNonce:writeNonce
    });
  },null,false);
  if(!res.committed){
    if(conflict){
      syncRemoteSession(tableId,conflict.remote);
      showSessionConflict(conflict.message);
    }
    const err=new Error(conflict?"session conflict":"session transaction aborted");
    if(conflict)err.userMessage=conflict.message;
    throw err;
  }
  const saved=res.snapshot.val();
  if(saved){
    session._rev=saved._rev;
    syncRemoteSession(tableId,saved);
  }
  markSessionGuard(session);
  return{sessions:{[tableId]:saved}};
}
async function guardedQueuedSessionSave(tableId,session,options={}){
  return guardedSessionNodeTransaction(tableId,session,options);
}
async function guardedSessionNodeUpdate(tableId,session,updates,options={}){
  ensureSessionId(session);
  return guardedCheckedNodeUpdate(updates,options.checker,{
    ...options,expectedRecords:{...(options.expectedRecords||{}),["sessions/"+tableId]:session}
  });
}

// ===== SESSIONS =====
async function startSession(){
  if(checkinBusy||!at)return;
  if(tablePreparationPending(at)){openTablePreparation(at);return;}
  const{guests,setMenu,honShimeis,freedrink,single}=ci;
  if(!setMenu)return;
  const douhanCastIds=gmsUniqueStrings(ci.douhanCastIds||[]);
  const douhanCasts=douhanCastIds.map(id=>S.casts.find(c=>String(c.id)===id)).filter(Boolean);
  if(douhanCasts.length!==douhanCastIds.length){alert("同伴キャストの情報を確認できません。選択し直してください。");return;}
  const tableId=at;
  const items=[];
  const sm=[...(S.menus.normalSets||[]),...(S.menus.sets||[])].find(s=>s.id===setMenu);
  if(sm)items.push({id:sm.id,label:sm.label,price:sm.price,qty:guests,minutes:sm.minutes,isSet:true});
  honShimeis.forEach(cid=>{const c=S.casts.find(c=>c.id===cid);items.push({id:"hs_"+cid,label:"本指名料 ("+c?.name+")",price:HON_SHIMEI_PRICE,qty:1,castId:cid,castName:c?.name||"",isHonShimei:true});});
  const douhanPrice=Number((S.menus.options||[]).find(o=>o.id==="dh")?.price)||3000;
  items.push(...buildDohanChargeItems(douhanCasts,douhanPrice,Date.now()));
  if(freedrink)items.push({id:"fd",label:freeDrinkLabel(60),price:freeDrinkPriceForMinutes(60),qty:guests,isFreeDrink:true,freeDrinkMinutes:60});
  if(single)items.push({id:"sc",label:"シングルチャージ",price:singleChargePrice(),qty:guests,chargeRole:"single"});
  let st=Date.now();
  if(etv)st=hhmm2ts(etv);
  const si=items.find(i=>i.isSet);
  const desired=markSessionGuard({sessionId:"ses_"+st+"_"+Math.random().toString(36).slice(2,8),tableId,startTime:st,guests,totalGuests:guests,items,singleChargeDefault:!!single,setEndTime:si?st+si.minutes*60000:null,honShimeis,banaiShimeis:[],note:ci.note||""});
  checkinBusy=true;
  rModal();
  try{
    // Firebaseでテーブル作成が確定するまで、オーダー操作を開始させない。
    await queueSessionSave(tableId,desired,{expectCreate:true});
    sbs(true,"同期済み ✓");
    at=tableId;vw="floor";md=null;resetCheckinState();
    render();openFloorDetail(tableId);
  }catch(e){
    sbs(false,"保存エラー");
    if(md&&String(md).indexOf("ci-")===0){
      alert(e.userMessage||"チェックインを保存できませんでした。入力内容を保持したまま再試行してください。");
    }
  }finally{
    checkinBusy=false;
    if(md&&String(md).indexOf("ci-")===0)rModal();
  }
}
function roomTypeFromItem(item){
  if(!item)return"";
  if(item.roomType==="karaoke"||item.isKaraokeCharge||String(item.label||"").includes("カラオケ室料"))return"karaoke";
  if(item.roomType==="vip"||item.isVipCharge)return"vip";
  return"";
}
function sessionRoomType(s){
  return POS_CHARGES.availableRoomType(s);
}
function roomTypeLabel(type){return type==="karaoke"?"カラオケ":"VIP";}
function roomMenuItems(type){return type==="karaoke"?(S.menus.karaoke||[]):(S.menus.vip||[]);}
function roomChargeItem(type,menu,guests,options={}){
  if(!menu)return null;
  const minutes=Math.max(0,Number(options.minutes)||Number(menu.minutes)||0);
  const baseMinutes=Math.max(1,Number(menu.minutes)||minutes||1);
  const price=Math.max(0,options.scaleToMinutes?Math.round((Number(menu.price)||0)*minutes/baseMinutes):Number(menu.price)||0);
  const isExtension=options.isExtension===true;
  const label=options.scaleToMinutes?roomTypeLabel(type)+"室料延長 "+minutes+"分":String(menu.label||roomTypeLabel(type)+"室料");
  return{
    id:(options.idPrefix||"room")+"_"+String(menu.id||type)+"_"+Date.now(),label,price,
    qty:type==="karaoke"?Math.max(1,Number(guests)||1):1,
    category:type==="karaoke"?"karaokeRoom":"vipRoom",isRoomCharge:true,roomType:type,roomMinutes:minutes,isRoomExtension:isExtension,
    ...(type==="vip"?{isVipCharge:true}:{isKaraokeCharge:true}),...(isExtension?{isExtension:true}:{})
  };
}
function roomChargeItemForMinutes(type,minutes,guests,options={}){
  const targetMinutes=Math.max(1,Number(minutes)||0);
  const menus=roomMenuItems(type).filter(item=>(Number(item.price)||0)>=0&&Number(item.minutes)>0);
  const exact=menus.find(item=>Number(item.minutes)===targetMinutes);
  const base=exact||menus.slice().sort((a,b)=>Number(a.minutes)-Number(b.minutes))[0];
  if(!base)return null;
  return roomChargeItem(type,base,guests,{...options,minutes:targetMinutes,scaleToMinutes:!exact});
}
function chargeErrorMessage(error){
  return error.userMessage||({
    "set-guests-invalid":"人数は1〜99名の整数で入力してください。",
    "set-guest-history":"セットごとの人数と現在人数の整合を確認できません。人数の訂正は保存していません。明細を確認してください。",
    "single-guest-required":"シングルチャージありは、訂正対象セットが1名の場合のみ選択できます。人数を1名にするか、シングルチャージを「なし」にしてください。",
    "set-unchanged":"変更内容がありません。",
    "set-price-invalid":"単価は0〜10,000,000円の整数で入力してください。",
    "set-price-access":"指定単価の入力はOPのみ利用できます。",
    "set-time-missing":"セット終了時刻を確認できません。初回セットと入店時刻を確認してください。",
    "set-extension-duration":"延長料金の訂正は同じ時間のメニューを選択してください。時間を変える場合は延長を取り消して登録し直してください。",
    "set-remove-order":"人数変更を含むセットは、後の延長を取り消してから削除してください。",
    "charge-target-missing":"対象のセット・延長が変更されています。画面を開き直してください。",
    "charge-duplicate":"対象には既にこの料金が登録されています。明細を確認してください。",
    "charge-legacy-quantity":"このSCは数量を確認してから対象を設定してください。",
    "charge-unresolved":"対象未設定の手動SCがあります。SC追加画面で対象を設定してください。",
    "charge-block-conflict":"延長の変更によりSCの対象時間が重複しています。セット明細のSCを確認してください。金額の自動補正は行っていません。"
  })[error.message]||"保存できませんでした。明細を保持しています。最新状態を確認して再操作してください。";
}
function chargeInputSignature(s){return JSON.stringify([s?.guests,s?.totalGuests,s?.items,s?.setEndTime,s?.adjustedTotal,s?.adjustedTotalTax]);}
async function saveChargeChange(change,options={}){
  if(!posRequireView("floor")||checkoutBusy||tableChangeBusy||entryTimeBusy)return false;
  if(chargeSaveBusy||!at||!S.sessions[at]||!requireFirebaseReady())return false;
  const tableId=at,identity=cloneData(chargeSessionIdentity||S.sessions[at]),businessDate=S.activeBizDay,actor=window._posUid,role=window._posRole;
  let attemptedSave=false;
  chargeSaveBusy=true;rModal();
  try{
    await waitForSessionSaveQueue(tableId);
    if(!posCanView("floor")||S.activeBizDay!==businessDate||at!==tableId||window._posUid!==actor||window._posRole!==role)throw new Error("charge-target-missing");
    const errorState=sessionSaveStates[tableId];
    const ownFailure=chargeSaveFailure?.tableId===tableId&&chargeSaveFailure.state===errorState&&sameSessionIdOnly(identity,chargeSaveFailure.identity)&&chargeInputSignature(S.sessions[tableId])===chargeSaveFailure.signature;
    if(errorState?.status==="error"&&!ownFailure)throw Object.assign(new Error("unsaved orders"),{userMessage:"未保存のオーダーがあります。保存エラーを解消してから再操作してください。"});
    const current=S.sessions[tableId];
    if(!sameSessionIdOnly(current,identity)||chargeInputSignature(current)!==chargeInputSignature(identity))throw new Error("charge-target-missing");
    const desired=cloneData(current);
    change(desired);
    attemptedSave=true;
    await queueSessionSave(tableId,desired);
    chargeSessionIdentity=null;chargeSaveFailure=null;chargeSaveBusy=false;
    if(!posCanView("floor")||S.activeBizDay!==businessDate||at!==tableId||window._posUid!==actor||window._posRole!==role)return true;
    if(options.close!==false)closeM();
    render();renderOrderPartial();refreshFloorModal();sbs(true,"同期済み ✓");
    return true;
  }catch(error){
    if(attemptedSave)chargeSaveFailure={tableId,identity,signature:chargeInputSignature(identity),state:sessionSaveStates[tableId]};
    sbs(false,"保存エラー");alert(chargeErrorMessage(error));return false;
  }finally{chargeSaveBusy=false;if(md)rModal();}
}
function castDrinkChangeAllowed(){
  return posIsOp()&&posCanView("floor")&&!checkoutBusy&&!tableChangeBusy&&!entryTimeBusy;
}
function openCastDrinkChange(itemId,kind){
  if(!castDrinkChangeAllowed())return posDenyAccess();
  if(chargeSaveBusy||!at||!S.sessions[at]||!requireFirebaseReady())return false;
  if(sessionSaveStates[at]?.status==="saving"||sessionSaveStates[at]?.status==="error"){
    alert("オーダーの保存状態を確認してから再操作してください。");return false;
  }
  const session=S.sessions[at],items=(session.items||[]).filter(i=>String(i.id)===String(itemId));
  if(items.length!==1||!(kind==="banai"?CAST_DRINK_CHANGE.isBanai:CAST_DRINK_CHANGE.isDrink)(items[0]))return false;
  if(kind==="banai"){
    try{CAST_DRINK_CHANGE.banaiPlan(session,itemId,session.items.indexOf(items[0]));}
    catch(error){alert(drinkChangeError(error));return false;}
  }
  castDrinkChangeState={tableId:at,dayId:S.activeBizDay,actorUid:window._posUid,session:cloneData(session),itemId:String(itemId),castId:null,offDuty:false,error:"",kind:kind==="banai"?"banai":"drink",mode:kind==="banai"?"order":"cast",position:session.items.indexOf(items[0]),extensions:{}};
  md="castDrinkChange";rModal();return true;
}
function openCastDrinkEdit(itemId){
  if(!openCastDrinkChange(itemId))return false;
  setDrinkChangeMode("choose");return true;
}
function openBanaiOrderChange(itemId){return openCastDrinkChange(itemId,"banai");}
function setDrinkChangeMode(mode){
  const st=castDrinkChangeState;
  if(!castDrinkChangeAllowed()||chargeSaveBusy||!st||!["choose","cast","price","order"].includes(mode))return;
  if(st.kind==="banai")return;
  const item=st.session.items[CAST_DRINK_CHANGE.targetIndex(st.session,st.itemId)];
  st.mode=mode;st.error="";
  if(mode==="price"){st.priceSource="current";st.price=item.price;st.qty=item.qty||1;st.menu=null;st.customPrice="";}
  if(mode==="order")st.position=CAST_DRINK_CHANGE.targetIndex(st.session,st.itemId);
  rModal();
}
function drinkChangeError(error){
  return error.userMessage||({
    "drink-discount":"割引設定済みです。割引を解除してから金額・数量を変更し、割引を設定し直してください。",
    "drink-price-invalid":"単価は0〜10,000,000円の整数で入力してください。",
    "drink-qty-invalid":"数量は1〜999杯の整数で入力してください。",
    "drink-unchanged":"変更内容がありません。",
    "drink-menu-changed":"ドリンクメニューが変更されています。画面を開き直してください。",
    "drink-target-missing":"対象の注文が変更されています。画面を開き直してください。",
    "banai-selection-required":"影響する延長ごとに対象キャストを選択してください。",
    "banai-selection-invalid":"延長より前の場内指名から対象キャストを選び直してください。",
    "banai-group-invalid":"延長とSC・室料の関連を確認できません。順番変更は保存していません。明細を確認してください。",
    "banai-group-split":"延長と付随するSC・室料の間には移動できません。"
  })[error.message]||"変更を保存できませんでした。最新状態を確認して再操作してください。";
}
function drinkEditDesired(session,st){
  if(st.kind==="banai"){
    if(st.mode!=="order")throw new Error("drink-target-missing");
    if(st.position===CAST_DRINK_CHANGE.targetIndex(session,st.itemId,"banai"))throw new Error("drink-unchanged");
    return CAST_DRINK_CHANGE.reorderBanai(session,st.itemId,st.position,st.extensions,gmsItemCategory);
  }
  if(st.mode==="cast")return CAST_DRINK_CHANGE.change(session,st.itemId,sc().find(c=>String(c.id)===st.castId));
  if(st.mode==="price"){
    if(st.priceSource==="menu"){
      const matches=(S.menus.castDrinks||[]).filter(m=>String(m.id)===String(st.menu?.id));
      if(matches.length!==1||!sameFirebaseValue(matches[0],st.menu))throw new Error("drink-menu-changed");
    }
    return CAST_DRINK_CHANGE.reprice(session,st.itemId,{price:st.price,qty:st.qty,
      ...(st.priceSource==="menu"?{menuId:st.menu.id,menuLabel:st.menu.label}:st.priceSource==="custom"?{menuLabel:"その他",menuId:""}:{})});
  }
  if(st.mode==="order"){
    if(st.position===CAST_DRINK_CHANGE.targetIndex(session,st.itemId))throw new Error("drink-unchanged");
    return CAST_DRINK_CHANGE.reorder(session,st.itemId,st.position);
  }
  throw new Error("drink-target-missing");
}
function selectDrinkChangeMenu(id){
  const st=castDrinkChangeState;
  if(!castDrinkChangeAllowed()||chargeSaveBusy||st?.mode!=="price")return;
  const matches=(S.menus.castDrinks||[]).filter(m=>String(m.id)===String(id));if(matches.length!==1)return;
  st.menu=cloneData(matches[0]);st.price=st.menu.price;st.priceSource="menu";st.customPrice="";st.error="";rModal();
}
function setDrinkEditField(field,value){
  const st=castDrinkChangeState;
  if(!castDrinkChangeAllowed()||chargeSaveBusy||st?.mode!=="price")return;
  if(field==="price"){st.customPrice=value;st.price=value;st.priceSource="custom";st.menu=null;}
  else if(field==="qty")st.qty=value;
  st.error="";updateDrinkEditPreview();
}
function moveDrinkEdit(delta){
  const st=castDrinkChangeState;
  if(!castDrinkChangeAllowed()||chargeSaveBusy||st?.mode!=="order"||![-1,1].includes(delta))return;
  st.position=st.kind==="banai"?CAST_DRINK_CHANGE.nextBanaiPosition(st.session,st.itemId,st.position,delta):Math.max(0,Math.min(st.session.items.length-1,st.position+delta));
  st.extensions={};st.error="";rModal();
  document.getElementById("drink-order-current")?.scrollIntoView({block:"nearest"});
}
function selectBanaiOrderCast(extensionId,castId,checked){
  const st=castDrinkChangeState;
  if(!castDrinkChangeAllowed()||chargeSaveBusy||st?.kind!=="banai"||st.mode!=="order")return;
  const group=CAST_DRINK_CHANGE.banaiPlan(st.session,st.itemId,st.position).extensions.find(g=>g.id===extensionId);
  if(!group)return;
  if(castId===""){
    if(checked)st.extensions[extensionId]=[];else delete st.extensions[extensionId];
  }else{
    if(!group.candidates.some(c=>c.id===castId))return;
    const selected=st.extensions[extensionId]||[];
    st.extensions[extensionId]=checked?[...new Set([...selected,castId])]:selected.filter(id=>id!==castId);
  }
  const content=document.querySelector(".drink-edit-content"),list=document.querySelector(".drink-order-list");
  const contentTop=content?.scrollTop||0,listTop=list?.scrollTop||0;
  st.error="";rModal();
  const nextContent=document.querySelector(".drink-edit-content"),nextList=document.querySelector(".drink-order-list");
  if(nextContent)nextContent.scrollTop=contentTop;
  if(nextList)nextList.scrollTop=listTop;
}
function banaiOrderSelectionsHtml(plan){
  const st=castDrinkChangeState;
  return plan.extensions.map(group=>{
    const selected=st.extensions[group.id],attrs=' data-eid="'+chargeHtml(group.id)+'"';
    const option=(id,name,checked)=>'<label><input type="checkbox"'+attrs+' data-cid="'+chargeHtml(id)+'" onchange="selectBanaiOrderCast(this.dataset.eid,this.dataset.cid,this.checked)" '+(checked?'checked ':'')+(chargeSaveBusy?'disabled':'')+'>'+chargeHtml(name)+'</label>';
    return '<fieldset class="banai-order-targets"><legend>延長 '+group.number+' / '+chargeHtml(group.label)+'</legend><div class="banai-order-before">変更前：'+chargeHtml(group.beforeIds.map(id=>gmsCastName(id,"")).join("・")||"対象なし")+'</div>'
      +group.candidates.map(c=>option(c.id,gmsCastName(c.id,c.name),selected?.includes(c.id))).join("")+option("","対象なし",Array.isArray(selected)&&selected.length===0)+'</fieldset>';
  }).join("");
}
function banaiOrderBottleImpactHtml(before,after){
  return after.items.filter(i=>["champagneWine","keepBottle"].includes(gmsItemCategory(i))).map(item=>{
    const old=before.items.find(i=>String(i.id)===String(item.id));
    if(sameFirebaseValue(old.backTargetCastIds||[],item.backTargetCastIds||[]))return"";
    const names=row=>(row.backTargetCastIds||[]).map((id,n)=>gmsCastName(id,row.backTargetCastNames?.[n]||"")).join("・")||"対象なし";
    return '<div>'+chargeHtml(item.label)+' バック対象<br>'+chargeHtml(names(old))+' → '+chargeHtml(names(item))+'</div>';
  }).join("");
}
function drinkEditImpactHtml(before,after){
  const old=ct(before),next=ct(after);
  const prevRows=gmsCastSales([{...before,subtotal:old.subtotal}]),nextRows=gmsCastSales([{...after,subtotal:next.subtotal}]);
  const rows=nextRows.map(row=>{
    const prev=prevRows.find(r=>r.castId===row.castId)||{};
    return [["本指名売上","honShimeiSales"],["場内延長売上","jonaiExtensionSales"]].filter(([,key])=>(prev[key]||0)!==(row[key]||0))
      .map(([label,key])=>'<div>'+chargeHtml(row.castName)+' '+label+'<br>¥'+fmt(prev[key]||0)+' → ¥'+fmt(row[key]||0)+'</div>').join("");
  }).join("");
  return '<strong>会計合計 ¥'+fmt(old.total)+' → ¥'+fmt(next.total)+'</strong>'+rows;
}
function updateDrinkEditPreview(){
  const st=castDrinkChangeState,target=document.getElementById("drink-edit-preview"),button=document.getElementById("drink-edit-save");
  if(!st||!target||!button)return;
  try{
    const desired=drinkEditDesired(st.session,st);
    target.innerHTML=drinkEditImpactHtml(st.session,desired)+(st.kind==="banai"?banaiOrderBottleImpactHtml(st.session,desired):"");button.disabled=chargeSaveBusy||!castDrinkChangeAllowed();
  }catch(error){target.textContent=error.message==="drink-unchanged"?"":drinkChangeError(error);button.disabled=true;}
}
function castDrinkMenuOptionsHtml(cid,editing=false){
  const st=castDrinkChangeState;
  const buttons=(S.menus.castDrinks||[]).map(d=>'<button type="button" class="btn drink-menu-option'+(editing&&st.priceSource==="menu"&&String(st.menu?.id)===String(d.id)?' gbg':'')+'" aria-label="'+chargeHtml(d.label)+'" data-did="'+chargeHtml(d.id)+'" '+(editing?'onclick="selectDrinkChangeMenu(this.dataset.did)"':'data-cid="'+chargeHtml(cid)+'" onclick="addCD(this.dataset.cid,this.dataset.did)"')+'>'+chargeHtml(d.label)+'<span>¥'+fmt(d.price)+'</span></button>').join("");
  return '<div class="drink-menu-options">'+buttons+'</div><div class="drink-custom-amount"><input type="number" inputmode="numeric" class="ip" id="'+(editing?'drink-edit-price':'cdp')+'" aria-label="その他の金額" placeholder="その他の金額" min="0" max="10000000" step="1" '+(editing?'value="'+chargeHtml(st.customPrice)+'" oninput="setDrinkEditField(\'price\',this.value)"':'')+'/>'
    +(editing?'':'<button type="button" class="btn gbg" onclick="addCDC()">追加</button>')+'</div>';
}
function selectDrinkChangeCast(id){
  if(!castDrinkChangeAllowed()||chargeSaveBusy||castDrinkChangeState?.mode!=="cast")return false;
  const cast=sc().find(c=>String(c.id)===String(id));if(!cast)return false;
  castDrinkChangeState.castId=String(cast.id);castDrinkChangeState.error="";rModal();return true;
}
function toggleDrinkChangeOffDuty(){
  if(!castDrinkChangeAllowed()||chargeSaveBusy||castDrinkChangeState?.mode!=="cast")return;
  castDrinkChangeState.offDuty=!castDrinkChangeState.offDuty;rModal();
}
function cancelCastDrinkChange(){
  if(chargeSaveBusy)return;
  const target=castDrinkChangeState?.kind==="banai"?"setDetail":"castDetail";
  castDrinkChangeState=null;om(target);
}
async function saveCastDrinkChange(){
  if(!castDrinkChangeAllowed())return posDenyAccess();
  const state=castDrinkChangeState;
  if(chargeSaveBusy||!state||!["cast","price","order"].includes(state.mode)||md!=="castDrinkChange"||!requireFirebaseReady())return false;
  const selection=cloneData(state);
  chargeSaveBusy=true;rModal();
  try{
    await waitForSessionSaveQueue(state.tableId);
    const current=S.sessions[state.tableId];
    if(castDrinkChangeState!==state||!sameFirebaseValue(state,selection)||window._posUid!==state.actorUid||!castDrinkChangeAllowed()||at!==state.tableId||S.activeBizDay!==state.dayId||!sameFirebaseValue(current,state.session)){
      throw Object.assign(new Error("drink-target-changed"),{userMessage:"会計またはオーダーが変更されています。画面を開き直してください。"});
    }
    if(sessionSaveStates[state.tableId]?.status==="error"||!requireFirebaseReady())throw new Error("unsaved orders");
    const desired=drinkEditDesired(current,selection);
    const cast=state.mode==="cast"?sc().find(c=>String(c.id)===state.castId):null;
    const castPath=cast?"casts/"+S.casts.findIndex(c=>String(c.id)===String(cast.id)):null;
    const previous=current.items.find(i=>String(i.id)===state.itemId),changedAt=Date.now();
    const auditId="cdc_"+changedAt+"_"+Math.random().toString(36).slice(2,10);
    const audit={id:auditId,businessDate:state.dayId,tableId:state.tableId,sessionId:current.sessionId||"",startTime:current.startTime,
      itemId:previous.id,price:previous.price??0,qty:previous.qty||1,fromCastId:String(previous.castId??""),fromCastName:previous.castName||"",
      toCastId:String(cast?.id??previous.castId??""),toCastName:cast?.name||previous.castName||"",changedAt,actorUid:window._posUid,expectedRevision:Number(current._rev)||0,
      kind:state.mode,before:cloneData(previous),after:cloneData(desired.items.find(i=>String(i.id)===state.itemId)),
      fromIndex:CAST_DRINK_CHANGE.targetIndex(current,state.itemId,state.kind),toIndex:CAST_DRINK_CHANGE.targetIndex(desired,state.itemId,state.kind),
      ...(state.kind==="banai"?{extensions:cloneData(selection.extensions),changedItems:desired.items.filter(item=>!sameFirebaseValue(item,current.items.find(i=>String(i.id)===String(item.id)))).map(item=>({before:cloneData(current.items.find(i=>String(i.id)===String(item.id))),after:cloneData(item)}))}:{}),
      ...(state.mode==="order"?{beforeOrder:current.items.map(i=>String(i.id||"")),afterOrder:desired.items.map(i=>String(i.id||""))}:{})};
    // Read the roster revision first, then bind both snapshots to the atomic commit.
    const rosterPath="_settingsRevisions/castRoster";
    const menuPath="_settingsRevisions/menus",usesMenu=state.mode==="price"&&state.priceSource==="menu";
    const counters=cast?[rosterPath]:usesMenu?[menuPath]:[];
    const root=await readScopedPaths(counters);
    await readScopedPaths(["activeBizDay","sessions/"+state.tableId,...(cast?[castPath]:[]),...(usesMenu?["menus/castDrinks"]:[])],root);
    const remoteCast=cast?getPathValue(root,castPath):null;
    if(castDrinkChangeState!==state||!castDrinkChangeAllowed()||md!=="castDrinkChange"||at!==state.tableId||S.activeBizDay!==state.dayId
      ||!sameFirebaseValue(state,selection)||window._posUid!==state.actorUid
      ||!sameFirebaseValue(S.sessions[state.tableId],state.session)
      ||(cast&&(!remoteCast||String(remoteCast.id)!==String(cast.id)||remoteCast.name!==cast.name||!isVisibleCast(remoteCast)))){
      throw Object.assign(new Error("drink-target-changed"),{userMessage:"会計またはキャスト情報が変更されています。画面を開き直してください。"});
    }
    if(usesMenu){
      const matches=Object.values(getPathValue(root,"menus/castDrinks")||{}).filter(m=>String(m.id)===String(selection.menu.id));
      if(matches.length!==1||!sameFirebaseValue(matches[0],selection.menu))throw new Error("drink-menu-changed");
    }
    if(!sameFirebaseValue(drinkEditDesired(S.sessions[state.tableId],selection),desired)||!requireFirebaseReady())throw new Error("drink-target-missing");
    // The audit collection is OP-only under the existing database rules. Save both atomically.
    await guardedScopedCommit(root,{
      [FB_ROOT+"/sessions/"+state.tableId]:desired,
      [FB_ROOT+(state.kind==="banai"?"/banaiOrderChanges/":"/castDrinkChanges/")+state.dayId+"/"+auditId]:audit
    },{expectedActiveBizDay:state.dayId,expectedRecords:{["sessions/"+state.tableId]:current},counterPaths:counters});
    if(castDrinkChangeState===state&&S.activeBizDay===state.dayId&&posIsOp()){
      castDrinkChangeState=null;md=state.kind==="banai"?"setDetail":"castDetail";render();renderOrderPartial();refreshFloorModal();sbs(true,"同期済み ✓");
    }
    return true;
  }catch(error){
    if(castDrinkChangeState===state){
      state.error=drinkChangeError(error);
      sbs(false,"保存エラー");
    }
    return false;
  }finally{chargeSaveBusy=false;if(md)rModal();}
}
function castDrinkChangeHtml(){
  const state=castDrinkChangeState;if(!state)return"";
  if(state.mode!=="cast")return castDrinkEditHtml();
  const item=state.session.items.find(i=>String(i.id)===state.itemId),onIds=new Set(getOnduty().map(sh=>String(sh.castId)));
  const target=sc().find(c=>String(c.id)===state.castId);
  const casts=sc().filter(c=>state.offDuty?!onIds.has(String(c.id)):onIds.has(String(c.id)));
  const buttons=casts.map(c=>'<button type="button" class="btn drink-change-cast'+(String(c.id)===state.castId?' gbg':'')+'" data-cid="'+chargeHtml(c.id)+'" onclick="selectDrinkChangeCast(this.dataset.cid)" aria-pressed="'+(String(c.id)===state.castId)+'">'+chargeHtml(c.name)+'</button>').join("");
  return '<div class="mo" onclick="closeM()"><div class="mb drink-change-dialog" onclick="event.stopPropagation()">'
    +'<h3>キャストDrink キャスト変更</h3><div class="drink-change-summary">'+chargeHtml(item.label)+' × '+chargeHtml(item.qty||1)+'<strong>¥'+fmt((item.price||0)*(item.qty||1))+'</strong></div>'
    +'<div class="st">'+(state.offDuty?"休み":"出勤中")+'</div><div class="drink-change-casts">'+(buttons||'<p>対象キャストなし</p>')+'</div>'
    +'<button type="button" class="btn off-duty-cast-button" onclick="toggleDrinkChangeOffDuty()" aria-pressed="'+state.offDuty+'">'+(state.offDuty?"出勤中に戻る":"休み")+'</button>'
    +'<div class="drink-change-target">変更先：<strong>'+chargeHtml(target?.name||"未選択")+'</strong></div>'
    +(state.error?'<p class="drink-change-error" role="alert">'+chargeHtml(state.error)+'</p>':'')
    +'<div class="drink-change-actions"><button type="button" class="btn" onclick="cancelCastDrinkChange()">戻る</button><button type="button" class="btn gbg" onclick="saveCastDrinkChange()" '+(!target||String(target.id)===String(item.castId)?'disabled':'')+'>キャスト変更を確定</button></div></div></div>';
}
function castDrinkEditHtml(){
  const st=castDrinkChangeState,item=st.session.items[CAST_DRINK_CHANGE.targetIndex(st.session,st.itemId,st.kind)];
  let body='',orderTools='',title="キャストDrink 変更";
  if(st.mode==="choose")body='<div class="drink-edit-modes"><button class="btn" onclick="setDrinkChangeMode(\'cast\')">キャスト変更</button><button class="btn" onclick="setDrinkChangeMode(\'price\')">金額変更</button><button class="btn" onclick="setDrinkChangeMode(\'order\')">順番変更</button></div>';
  if(st.mode==="price"){
    title="キャストDrink 金額・数量変更";
    body=castDrinkMenuOptionsHtml(item.castId,true)+'<label class="charge-field">数量（杯）<input class="ip" id="drink-edit-qty" type="number" inputmode="numeric" min="1" max="999" step="1" value="'+chargeHtml(st.qty)+'" oninput="setDrinkEditField(\'qty\',this.value)"></label>';
  }
  if(st.mode==="order"){
    title=st.kind==="banai"?"場内指名 順番変更":"キャストDrink 順番変更";
    const plan=st.kind==="banai"?CAST_DRINK_CHANGE.banaiPlan(st.session,st.itemId,st.position):null;
    const preview=plan?plan.session:CAST_DRINK_CHANGE.reorder(st.session,st.itemId,st.position);
    body='<ol class="drink-order-list">'+preview.items.map(row=>'<li '+(String(row.id)===st.itemId?'id="drink-order-current" aria-current="true"':'')+'><span>'+chargeHtml(row.label)+' × '+(row.qty||1)+'</span><span>¥'+fmt(row.price*(row.qty||1))+'</span></li>').join("")+'</ol>';
    if(plan)body+=banaiOrderSelectionsHtml(plan);
    const canMove=delta=>!chargeSaveBusy&&(plan?CAST_DRINK_CHANGE.nextBanaiPosition(st.session,st.itemId,st.position,delta)!==st.position:st.position+delta>=0&&st.position+delta<st.session.items.length);
    orderTools='<div class="drink-order-tools"><button type="button" class="btn" title="注文順を1つ前へ" aria-label="注文順を1つ前へ" onclick="moveDrinkEdit(-1)" '+(!canMove(-1)?'disabled':'')+'>↑</button><span>'+(st.position+1)+' / '+st.session.items.length+'</span><button type="button" class="btn" title="注文順を1つ後へ" aria-label="注文順を1つ後へ" onclick="moveDrinkEdit(1)" '+(!canMove(1)?'disabled':'')+'>↓</button></div>';
  }
  return '<div class="mo" onclick="closeM()"><div class="mb drink-change-dialog drink-edit-dialog" onclick="event.stopPropagation()"><h3>'+title+'</h3><div class="drink-change-summary">'+chargeHtml(item.label)+' × '+(item.qty||1)+'<strong>¥'+fmt(item.price*(item.qty||1))+'</strong></div><div class="drink-edit-content">'+body
    +(st.mode==="choose"?'':'<div class="drink-edit-preview" id="drink-edit-preview" aria-live="polite"></div>')
    +(st.error?'<p class="drink-change-error" role="alert">'+chargeHtml(st.error)+'</p>':'')
    +'</div>'+orderTools+'<div class="drink-change-actions"><button class="btn" onclick="'+(st.mode==="choose"||st.kind==="banai"?'cancelCastDrinkChange()':'setDrinkChangeMode(\'choose\')')+'">戻る</button>'
    +(st.mode==="choose"?'':'<button class="btn gbg" id="drink-edit-save" onclick="saveCastDrinkChange()" disabled>変更を確定</button>')+'</div></div></div>';
}
function requireSetChangeReady(s){
  if(!posCanView("floor"))throw Object.assign(new Error("set-access"),{userMessage:"キャッシャーまたはOPで操作してください。"});
  if(Object.prototype.hasOwnProperty.call(s,"adjustedTotal"))throw Object.assign(new Error("set-discount"),{userMessage:"割引設定済みです。割引を解除してからセットを変更し、変更後の金額で割引を設定し直してください。"});
}
function setChangeSnapshot(s){
  return{guests:s.guests,totalGuests:POS_CHARGES.guestTotal(s),setEndTime:s.setEndTime||null,
    items:(s.items||[]).filter(i=>i.isSet||POS_CHARGES.isParent(i)).map(i=>({id:String(i.id||""),label:String(i.label||""),price:Number(i.price)||0,qty:Number(i.qty)||1,minutes:Number(i.extMinutes||i.minutes)||0})),...ct(s)};
}
function recordSetChange(s,before,kind,reason){
  s.setChanges=[...(s.setChanges||[]),{id:"set_"+Date.now()+"_"+Math.random().toString(36).slice(2,8),kind,
    changedAt:Date.now(),actorUid:window._posUid||"",actorRole:window._posRole||"",reason:String(reason||"").trim(),before,after:setChangeSnapshot(s)}];
}
function setChangesHtml(s){
  const rows=Array.isArray(s?.setChanges)?s.setChanges:[];
  if(!rows.length)return "";
  return '<details class="set-change-history"><summary>セット変更履歴（'+rows.length+'件）</summary>'+rows.map(row=>{
    const changed=(row.after?.items||[]).flatMap(item=>{const before=(row.before?.items||[]).find(i=>i.id===item.id);return before&&before.qty!==item.qty?['<div>'+chargeHtml(item.label)+'：'+chargeHtml(before.qty)+'名 → '+chargeHtml(item.qty)+'名</div>']:[];}).join('');
    return '<div class="set-change-entry"><strong>'+chargeHtml(row.reason||(row.kind==='price'?'セット料金・人数訂正':'セット変更'))+'</strong><div>'+chargeHtml(new Date(row.changedAt).toLocaleString("ja-JP"))+' / '+chargeHtml(row.actorRole)+' / '+chargeHtml(row.actorUid)+'</div>'+changed+'<div>'+chargeHtml(row.before?.guests)+'名 → '+chargeHtml(row.after?.guests)+'名 / 合計 ¥'+fmt(row.before?.total||0)+' → ¥'+fmt(row.after?.total||0)+'</div></div>';
  }).join("")+'</details>';
}
function setPriceMenus(item){
  const menus=POS_CHARGES.isParent(item)?S.menus.extensions:[...(S.menus.normalSets||[]),...(S.menus.sets||[])];
  return(menus||[]).filter(menu=>!POS_CHARGES.isParent(item)||Number(menu.minutes)===Number(item.extMinutes));
}
function openSetPrice(itemId){
  if(!posRequireView("floor")||chargeSaveBusy||checkoutBusy)return;
  const s=S.sessions[at];if(!s)return;
  try{
    const item=POS_CHARGES.priceItem(s,itemId);
    chargeSessionIdentity=cloneData(s);
    setPriceState={itemId:String(item.id),menuId:"",keepPrice:true,custom:false,price:String(item.price),qty:String(item.qty||1),singleIncluded:POS_CHARGES.priceSingleIncluded(s,item.id),singlePrice:singleChargePrice()};
    om("setPrice");
  }catch(error){alert(chargeErrorMessage(error));}
}
function applySetPriceCorrection(s,state){
  requireSetChangeReady(s);
  const item=POS_CHARGES.priceItem(s,state.itemId),signature=chargeInputSignature(s);
  if(!state.keepPrice){
    const menus=setPriceMenus(item).filter(m=>String(m.id)===state.menuId);
    if(!state.custom&&(menus.length!==1||JSON.stringify(menus[0])!==JSON.stringify(state.menu)))throw new Error("charge-target-missing");
    POS_CHARGES.setPrice(s,state.itemId,menus[0],{custom:state.custom,price:state.price,allowCustom:posIsOp()});
  }
  POS_CHARGES.setGuests(s,state.itemId,Object.prototype.hasOwnProperty.call(state,"qty")?state.qty:item.qty);
  if(state.singleIncluded&&Number(POS_CHARGES.priceItem(s,state.itemId).qty)!==1)throw new Error("single-guest-required");
  if(state.singleIncluded&&!POS_CHARGES.priceSingleIncluded(s,state.itemId)&&state.singlePrice!==singleChargePrice())throw new Error("charge-target-missing");
  if(typeof state.singleIncluded==='boolean')POS_CHARGES.setPriceSingle(s,state.itemId,state.singleIncluded,offset=>({
    id:"sc_correct_"+Date.now()+"_"+offset+"_"+Math.random().toString(36).slice(2,8),
    label:"シングルチャージ"+(POS_CHARGES.priceTarget(s,state.itemId)==='base'?'':'（延長）'),price:singleChargePrice()
  }));
  if(signature===chargeInputSignature(s))throw new Error("set-unchanged");
  return s;
}
function setPricePreview(s){
  if(!setPriceState)throw new Error("charge-target-missing");
  return applySetPriceCorrection(cloneData(s),setPriceState);
}
function updateSetPricePreview(){
  const target=document.getElementById("set-price-preview"),button=document.getElementById("set-price-save");
  if(!target||!button||!S.sessions[at])return;
  try{
    const desired=setPricePreview(S.sessions[at]),item=POS_CHARGES.priceItem(desired,setPriceState.itemId);
    target.textContent="セット料金 ¥"+fmt(item.price*(item.qty||1))+"（"+item.qty+"名） / 合計 ¥"+fmt(ct(desired).total)+" / 終了 "+new Date(desired.setEndTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"})+" / 現在 "+desired.guests+"名 / 来店人数 "+POS_CHARGES.guestTotal(desired)+"名";
    button.disabled=chargeSaveBusy;
  }catch(error){target.textContent=error.message==="set-unchanged"?"":chargeErrorMessage(error);button.disabled=true;}
}
function setPriceField(field,value){
  if(!setPriceState||chargeSaveBusy)return;
  if(field==="menuId"){
    setPriceState.keepPrice=value==="";
    setPriceState.custom=value==="custom"&&posIsOp();setPriceState.menuId=setPriceState.custom?"":value;
    const item=POS_CHARGES.priceItem(S.sessions[at],setPriceState.itemId);
    setPriceState.menu=cloneData(setPriceMenus(item).find(m=>String(m.id)===value)||null);rModal();
  }else if(field==="price"||field==="qty")setPriceState[field]=value;
  else if(field==="singleIncluded"){
    if(value&&Number(setPriceState.qty)!==1)return;
    setPriceState.singleIncluded=!!value;
  }
  const single=document.getElementById("set-price-single");
  if(single)single.disabled=chargeSaveBusy||(!setPriceState.singleIncluded&&Number(setPriceState.qty)!==1);
  updateSetPricePreview();
}
async function saveSetPrice(){
  if(!posRequireView("floor")||!setPriceState||md!=="setPrice")return false;
  const state=cloneData(setPriceState);
  return saveChargeChange(s=>{
    const before=setChangeSnapshot(s);
    applySetPriceCorrection(s,state);
    recordSetChange(s,before,"price","");
  });
}
function setPriceModalHtml(s){
  if(!setPriceState)return "";
  const item=(s.items||[]).find(i=>String(i.id)===setPriceState.itemId);if(!item)return "";
  const st=setPriceState,disabled=chargeSaveBusy?" disabled":"",singleDisabled=chargeSaveBusy||(!st.singleIncluded&&Number(st.qty)!==1)?" disabled":"";
  const menus=setPriceMenus(item).map(m=>'<option value="'+chargeHtml(m.id)+'" '+(!st.custom&&String(m.id)===st.menuId?'selected':'')+'>'+chargeHtml(m.label)+' / '+m.minutes+'分 / ¥'+fmt(m.price)+'</option>').join("");
  return '<div class="mo" onclick="closeM()"><div class="mb set-price-modal" onclick="event.stopPropagation()"><h3>セット料金訂正</h3>'
    +'<div class="charge-breakdown">'+chargeHtml(item.label)+' × '+(item.qty||1)+' / ¥'+fmt(item.price*(item.qty||1))+'</div>'
    +'<label class="charge-field">変更先<select class="ip" id="set-price-menu" onchange="setPriceField(\'menuId\',this.value)"'+disabled+'><option value="" '+(st.keepPrice?'selected':'')+'>現在の料金を維持</option>'+menus+(posIsOp()?'<option value="custom" '+(st.custom?'selected':'')+'>指定単価（OP）</option>':'')+'</select></label>'
    +(st.custom&&posIsOp()?'<label class="charge-field">指定単価<input id="set-price-value" class="ip" type="number" inputmode="numeric" min="0" max="10000000" step="1" value="'+chargeHtml(st.price)+'" oninput="setPriceField(\'price\',this.value)"'+disabled+'></label>':'')
    +'<label class="charge-field">人数<input id="set-price-guests" class="ip" type="number" inputmode="numeric" min="1" max="99" step="1" value="'+chargeHtml(st.qty)+'" oninput="setPriceField(\'qty\',this.value)"'+disabled+'></label>'
    +'<label class="charge-toggle"><span>シングルチャージ</span><span><input id="set-price-single" type="checkbox" '+(st.singleIncluded?'checked ':'')+singleDisabled+' onchange="setPriceField(\'singleIncluded\',this.checked);this.nextElementSibling.textContent=this.checked?\'あり\':\'なし\'" aria-label="シングルチャージ"><span>'+(st.singleIncluded?'あり':'なし')+'</span></span></label>'
    +'<div style="font-size:11px;color:#888;margin:-4px 0 8px;">1名の場合のみ「あり」を選択できます</div>'
    +'<div id="set-price-preview" class="set-change-preview" aria-live="polite"></div><button id="set-price-save" class="btn gbg charge-secondary" onclick="saveSetPrice()" disabled>訂正を確定</button><button class="btn charge-secondary" onclick="closeM()"'+disabled+'>キャンセル</button></div></div>';
}
function extensionAdditions(s,ext,options={}){
  s={...s,guests:POS_CHARGES.guestCount(options.guests??s.guests)};
  const minutes=Number(ext.minutes);
  if(!Number.isFinite(minutes)||minutes<=0)throw new Error("charge-target-missing");
  const gid=options.groupId||"eg_"+Date.now()+"_"+Math.random().toString(36).slice(2,8);
  const roomType=options.roomIncluded?sessionRoomType(s):"";
  const room=roomType?roomChargeItemForMinutes(roomType,minutes,s.guests,{isExtension:true,idPrefix:"roomext"}):null;
  const offsets=options.singleIncluded?POS_CHARGES.nextSCOffsets(s,minutes):[];
  const unresolved=offsets.length>0&&POS_CHARGES.unresolvedSC(s).length>0;
  const extra=options.castIds?.length?{isBanaiExtension:true,banaiExtCastIds:[...options.castIds],banaiExtCastNames:options.castIds.map(id=>S.casts.find(c=>String(c.id)===String(id))?.name||"")}:{};
  const added=[{id:"e_"+gid,label:ext.label,price:ext.price,qty:s.guests,isExtension:true,extMinutes:minutes,groupId:gid,chargeRole:"extension",roomTypeSelection:roomType,roomTypeHint:sessionRoomType(s),singleChargeIncluded:!!options.singleIncluded,...extra}];
  offsets.forEach(offset=>added.push({id:"sc_"+gid+"_"+offset,label:"シングルチャージ（延長）",price:singleChargePrice(),qty:1,isExtension:true,groupId:gid,chargeRole:"single",scBlockOffset:offset,...extra}));
  if(hasFreeDrinkItem(s))added.push({id:"fd_"+gid,label:freeDrinkLabel(minutes,true),price:freeDrinkPriceForMinutes(minutes),qty:s.guests,groupId:gid,isFreeDrink:true,freeDrinkMinutes:minutes});
  if(room)added.push({...room,id:"room_"+gid,groupId:gid,chargeRole:"room",...extra});
  return{items:added,roomType,roomChargeMissing:!!(roomType&&!room),singleChargeUnresolved:unresolved,singleChargeConflict:!!options.singleIncluded&&POS_CHARGES.blockState(s).conflicts.length>0};
}
function addExt(ext,wsc,options={}){
  ext=cloneData(ext);
  const selected=options.guests??(typeof extensionGuests!=="undefined"?extensionGuests:null)??S.sessions[at]?.guests;
  const selection={roomIncluded:options.roomIncluded??extRoomIncluded,singleIncluded:wsc,castIds:[...banaiExtCastIds],guests:selected};
  return saveChargeChange(s=>{
    requireSetChangeReady(s);
    if(ext.id&&JSON.stringify(S.menus.extensions.find(m=>m.id===ext.id))!==JSON.stringify(ext))throw new Error("charge-target-missing");
    const before=setChangeSnapshot(s);
    const result=extensionAdditions(s,ext,selection);
    if(result.roomChargeMissing)throw Object.assign(new Error("room menu missing"),{userMessage:roomTypeLabel(result.roomType)+"室料が未設定です。設定を確認するか、今回の室料をなしにしてください。"});
    if(result.singleChargeUnresolved)throw new Error("charge-unresolved");
    if(result.singleChargeConflict)throw new Error("charge-block-conflict");
    result.items[0].guestsBefore=s.guests;result.items[0].totalGuestsBefore=POS_CHARGES.guestTotal(s);
    POS_CHARGES.setNextGuests(s,selected);
    s.items.push(...result.items);s.setEndTime=(s.setEndTime||Date.now())+Number(ext.minutes)*60000;
    recordSetChange(s,before,"extension","延長人数・料金の確定");
  }).then(saved=>{if(saved)banaiExtCastIds=[];return saved;});
}
function addRoomCharge(type,itemId){
  const targetId=chargeTargetId;
  return saveChargeChange(s=>{
    const group=POS_CHARGES.target(s,targetId),menu=roomMenuItems(type).find(item=>String(item.id)===String(itemId));
    const item=roomChargeItem(type,menu,group?group.parent.qty:s.guests);
    if(!item)throw new Error("charge-target-missing");
    POS_CHARGES.addRoom(s,targetId,item);
  });
}
function chargeHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);}
function openChargeTarget(kind){
  const s=S.sessions[at];if(!s||chargeSaveBusy)return;
  chargeSessionIdentity=cloneData(s);
  chargeTargetId=POS_CHARGES.groups(s).slice(-1)[0]?.id||"base";
  chargeLegacyId=kind==="sc-add"?(POS_CHARGES.unresolvedSC(s)[0]?.id||""):"";
  om(kind);
}
function chargeTargetSelect(s){
  const options=[{id:"base",label:"初回セット"},...POS_CHARGES.groups(s).map((g,index)=>({id:g.id,label:"延長"+(index+1)+" · "+g.parent.extMinutes+"分"}))];
  return '<label class="charge-field">対象セット<select aria-label="対象セット" class="ip" onchange="chargeTargetId=this.value;rModal()">'+options.map(o=>'<option value="'+chargeHtml(o.id)+'" '+(chargeTargetId===o.id?'selected':'')+'>'+chargeHtml(o.label)+'</option>').join("")+'</select></label>';
}
function chargeToggle(label,checked,handler,disabled=false){
  return '<label class="charge-toggle"><span>'+chargeHtml(label)+'</span><span><input type="checkbox" '+(checked?'checked ':'')+(disabled?'disabled ':'')+'onchange="'+handler+'(this.checked)" aria-label="'+chargeHtml(label)+'">'+(checked?'あり':'なし')+'</span></label>';
}
function setExtensionRoomIncluded(value){extRoomIncluded=!!value;rModal();}
function setExtensionSingleIncluded(value){extSingleIncluded=!!value;rModal();}
function setExtensionGuests(value){
  if(chargeSaveBusy||!posCanView("floor"))return;
  extensionGuests=Number(value);
  if(Number.isSafeInteger(extensionGuests)&&extensionGuests>=1&&extensionGuests<=99){
    const s={...S.sessions[at],guests:extensionGuests};extSingleIncluded=POS_CHARGES.defaultSC(s);
  }
  const controls=document.getElementById("extension-options"),buttons=document.getElementById("extension-choices"),error=document.getElementById("extension-error");
  if(controls&&buttons&&error){
    const content=extensionChoiceContent(S.sessions[at],extensionGuests);
    controls.innerHTML=content.controls;buttons.innerHTML=content.buttons;error.textContent=content.valid?"":"人数は1〜99名で入力してください。";
  }else rModal();
}
function extensionChoiceContent(s,count){
  const valid=Number.isSafeInteger(Number(count))&&Number(count)>=1&&Number(count)<=99;
  s={...s,guests:valid?Number(count):s.guests};
  const roomType=sessionRoomType(s),eligible=isSingleChargeExtensionEligible(s);
  const controls=(roomType?chargeToggle(roomTypeLabel(roomType)+"室料",extRoomIncluded,"setExtensionRoomIncluded"):"")+chargeToggle("シングルチャージ",extSingleIncluded,"setExtensionSingleIncluded",!eligible);
  const buttons=S.menus.extensions.map(ext=>{
    const result=extensionAdditions(s,ext,{roomIncluded:extRoomIncluded,singleIncluded:extSingleIncluded,groupId:"preview"});
    const total=result.items.reduce((sum,i)=>sum+i.price*(i.qty||1),0),blocked=!valid||chargeSaveBusy||result.roomChargeMissing||result.singleChargeUnresolved||result.singleChargeConflict;
    const fees=result.items.slice(1).map(i=>'<div class="charge-breakdown">'+chargeHtml(i.label)+(i.qty>1?' × '+i.qty:'')+' ¥'+fmt(i.price*(i.qty||1))+'</div>').join("");
    const scCovered=extSingleIncluded&&!result.items.some(POS_CHARGES.isSC)?'<div class="charge-breakdown">SC ¥0（この時間分は'+(POS_CHARGES.blockState(s).paid.has(Math.floor(extensionMinutesTotal(s)/60))?'計上済み':'取消済み')+'）</div>':"";
    return '<button class="btn charge-extension" data-eid="'+chargeHtml(ext.id)+'" '+(blocked?'disabled':'onclick="addExt2(this.dataset.eid)"')+'><strong>'+ext.minutes+'分</strong><span>追加 ¥'+fmt(total)+'</span><div class="charge-breakdown">延長料金 ¥'+fmt(ext.price*s.guests)+'</div>'+fees+scCovered+(result.roomChargeMissing?'<div class="charge-error">室料未設定</div>':'')+(result.singleChargeUnresolved?'<div class="charge-error">手動SCの対象未設定</div>':'')+(result.singleChargeConflict?'<div class="charge-error">SC対象時間の重複</div>':'')+'</button>';
  }).join("");
  return{valid,controls,buttons};
}
function extensionModalHtml(s){
  const count=(typeof extensionGuests!=="undefined"?extensionGuests:null)??s.guests;
  const {valid,controls,buttons}=extensionChoiceContent(s,count);
  return '<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:460px;"><h3>延長</h3><label class="charge-field">次セットの人数<input id="extension-guests" class="ip" type="number" inputmode="numeric" min="1" max="99" step="1" value="'+chargeHtml(count)+'" oninput="setExtensionGuests(this.value)" '+(chargeSaveBusy?'disabled':'')+'></label><div id="extension-error" class="charge-error" role="alert">'+(valid?'':'人数は1〜99名で入力してください。')+'</div><div id="extension-options" class="charge-options">'+controls+'</div><div id="extension-choices" class="charge-extension-grid">'+buttons+'</div>'+(POS_CHARGES.unresolvedSC(s).length?'<button class="btn charge-secondary" onclick="openChargeTarget(\'sc-add\')">手動SCの対象設定</button>':'')+'<button class="btn charge-secondary" onclick="closeM()">キャンセル</button></div></div>';
}
function singleChargeModalHtml(s){
  const unresolved=POS_CHARGES.unresolvedSC(s);
  const source=unresolved.length?'<label class="charge-field">操作<select class="ip" aria-label="SC操作" onchange="chargeLegacyId=this.value;rModal()"><option value="" '+(!chargeLegacyId?'selected':'')+'>新規追加</option>'+unresolved.map((i,n)=>'<option value="'+chargeHtml(i.id)+'" '+(chargeLegacyId===i.id?'selected':'')+'>対象未設定SC '+(n+1)+' · ¥'+fmt(i.price*(i.qty||1))+'</option>').join("")+'</select></label>':"";
  const copy=cloneData(s);if(chargeLegacyId)copy.items=copy.items.filter(i=>i.id!==chargeLegacyId);
  let count=0;try{count=POS_CHARGES.manualSCOffsets(copy,chargeTargetId).length;}catch(_){}
  const amount=chargeLegacyId?0:count*singleChargePrice();
  return '<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:420px;"><h3>シングルチャージ</h3>'+chargeTargetSelect(s)+source+'<div class="charge-options">'+(chargeLegacyId?'金額変更なし':'追加 ¥'+fmt(amount)+(count>1?'（'+count+'回分）':''))+'</div>'+(!count?'<div class="charge-error">この対象時間分のSCは登録済みです</div>':'')+'<button class="btn gbg charge-secondary" '+(!count?'disabled':'onclick="addSCToSession()"')+'>'+(chargeLegacyId?'対象を設定':'追加する')+'</button><button class="btn charge-secondary" onclick="closeM()">キャンセル</button></div></div>';
}
function assignmentWithType(assignment,newType,changedAt=Date.now()){
  if(!assignment)return null;
  const desired=cloneData(assignment);
  const start=Number(assignment.startTime)||0;
  const rawEnd=Number(assignment.endTime);
  const end=Number.isFinite(rawEnd)&&rawEnd>=start&&assignment.endTime!=null?rawEnd:Infinity;
  const clip=time=>Math.max(start,Math.min(end,time));
  const entries=(Array.isArray(assignment.typeHistory)?assignment.typeHistory:[])
    .filter(entry=>entry&&typeof entry.type==="string"&&Number.isFinite(Number(entry.startTime)))
    .map(entry=>({type:entry.type,startTime:clip(Number(entry.startTime))}))
    .sort((a,b)=>a.startTime-b.startTime);
  if(!entries.length)entries.push({type:assignment.type,startTime:start});
  entries[0].startTime=start;
  const history=[];
  entries.forEach(entry=>{if(history[history.length-1]?.type!==entry.type)history.push(entry);});
  const last=history[history.length-1];
  const time=Number(changedAt);
  // Keep the original type and conversion boundary even when a manual time edit
  // places the assignment in the future or closes it before the current time.
  if(last.type!==newType)history.push({type:newType,startTime:Math.max(last.startTime,clip(Number.isFinite(time)?time:Date.now()))});
  desired.type=newType;
  desired.typeHistory=history;
  return desired;
}
async function addBanai(cid){
  if(!requireCastOrderTarget(cid))return;
  const c=S.casts.find(c=>String(c.id)===String(cid));if(!c)return;
  cid=c.id;
  const tableId=at;
  const current=S.sessions[tableId];if(!current)return;
  if((current.items||[]).some(i=>i.isHonShimei&&i.castId===cid))return;
  if((current.items||[]).some(i=>i.isBanaiShimei&&i.castId===cid))return;
  const desiredSession=cloneData(current);
  desiredSession.items=[...desiredSession.items,{id:"b_"+cid+"_"+Date.now(),label:"場内指名料 ("+c.name+")",price:BANAI_SHIMEI_PRICE,qty:1,castId:cid,castName:c.name,isBanaiShimei:true}];
  desiredSession.banaiShimeis=[...(desiredSession.banaiShimeis||[]),cid];
  const freeA=Object.values(S.assignments||{}).find(a=>String(a.castId)===String(cid)&&a.tableId===tableId&&!a.endTime&&a.type==="free");
  const desiredAssignment=freeA?assignmentWithType(freeA,"banai"):null;
  if(!requireFirebaseReady())return;
  const updates={[FB_ROOT+"/sessions/"+tableId]:desiredSession};
  if(desiredAssignment)updates[FB_ROOT+"/assignments/"+freeA.id]=desiredAssignment;
  const localSnapshot=snapshotLocalRootPaths(updates);
  markOptimisticPaths(updates);
  applyLocalRootUpdates(updates);
  closeM();
  renderOrderPartial();
  try{
    if(desiredAssignment){
      await queueSessionUpdate(tableId,session=>({...updates,[FB_ROOT+"/sessions/"+tableId]:session}),{
        session:desiredSession,
        expectedRecords:{["assignments/"+freeA.id]:cloneData(freeA)}
      });
    }else{
      await queueSessionSave(tableId,desiredSession);
    }
    unmarkOptimisticPaths(updates);
    sbs(true,"同期済み ✓");
    refreshFloorModal();
  }catch(e){
    restoreLocalRootSnapshot(localSnapshot);
    unmarkOptimisticPaths(updates);
    try{
      const reads=[readRemoteSession(tableId)];
      if(freeA)reads.push(readRemoteRelative("assignments/"+freeA.id));
      const latest=await Promise.all(reads);
      syncRemoteSession(tableId,latest[0]);
      if(freeA){
        if(latest[1])S.assignments[freeA.id]=latest[1];
        else delete S.assignments[freeA.id];
      }
    }catch(readError){}
    refreshAfterOptimisticUpdate();
    sbs(false,"保存エラー");
    alert(e.userMessage||"場内指名の保存に失敗しました。最新状態を確認してください。");
  }
}
function assignmentMatchesSession(a,session){
  if(!a||!session)return false;
  if(a.sessionId!=null){
    const key=String(a.sessionId);
    // Older entry-time edits left this link at the timestamp embedded in the stable ID.
    const original=String(session.sessionId||"").match(/^ses_(\d+)_[a-z0-9]+$/i)?.[1];
    return key===String(session.startTime)||key===String(session.sessionId)||(original!=null&&key===original);
  }
  return a.startTime>=session.startTime-60000&&(!session.endTime||a.startTime<=session.endTime);
}
function tableSessionAssignments(assignments,tableId,session){
  if(!session)return[];
  return Object.entries(assignments||{}).filter(([,a])=>a.tableId===tableId&&assignmentMatchesSession(a,session));
}
async function guardedEntryTimeUpdate(tableId,expected,newStart){
  requireScopedAtomic();
  if(!Number.isFinite(newStart)||newStart<=0)throw new Error("invalid entry time");
  const expectedActiveBizDay=S.activeBizDay||null;
  const tableCounter="_tableAssignmentRevisions/"+tableId;
  const root=await readScopedPaths(["activeBizDay","sessions/"+tableId,tableCounter]);
  const session=root.sessions?.[tableId];
  if(!session||!sameSession(session,expected))throw Object.assign(new Error("session changed"),{userMessage:"対象テーブルの注文が変更されています。最新状態を確認してから再実行してください。"});
  // Read membership first so a concurrent cast insert cannot escape the atomic check.
  const snap=await window._db.ref(FB_ROOT+"/assignments").orderByChild("tableId").equalTo(tableId).get();
  root.assignments=snap.val()||{};
  const desired=cloneData(session),delta=newStart-Number(session.startTime);
  desired.startTime=newStart;
  if(desired.setEndTime)desired.setEndTime+=delta;
  if(desired.vipEndTime)desired.vipEndTime+=delta;
  const updates={[FB_ROOT+"/sessions/"+tableId]:desired};
  const expectedRecords={["sessions/"+tableId]:session};
  tableSessionAssignments(root.assignments,tableId,session).forEach(([id,a])=>{
    // sessionId is the legacy entry-time link; cast working times must stay unchanged.
    updates[FB_ROOT+"/assignments/"+id]={...cloneData(a),sessionId:newStart};
    expectedRecords["assignments/"+id]=a;
  });
  return guardedScopedCommit(root,updates,{expectedRecords,expectedActiveBizDay,counterPaths:[tableCounter]});
}
async function applyET(){
  if(entryTimeBusy||tableChangeBusy||!at||!S.sessions[at])return;
  const v=document.getElementById("eti")?.value||etv;
  if(!v){closeM();return;}
  const ns=hhmm2ts(v);
  const tableId=at,identity=cloneData(S.sessions[tableId]);
  await withDataOperation("table:"+tableId,async()=>{
    entryTimeBusy=true;etv=v;
    try{
      rModal();
      await waitForSessionSaveQueue(tableId);
      if(sessionSaveStates[tableId]?.status==="error")throw Object.assign(new Error("unsaved orders"),{userMessage:"未保存のオーダーがあります。保存エラーを解消してから変更してください。"});
      const session=cloneData(S.sessions[tableId]);
      if(!sameSessionIdOnly(session,identity)||Number(session.startTime)!==Number(identity.startTime))throw Object.assign(new Error("session changed"),{userMessage:"対象テーブルは会計または変更されています。最新状態を確認してください。"});
      if(tableSessionAssignments(S.assignments,tableId,session).some(([id])=>isPendingAssignment(id)))throw Object.assign(new Error("pending assignment"),{userMessage:"付け回しの保存中です。保存完了後に変更してください。"});
      await guardedEntryTimeUpdate(tableId,session,ns);
      entryTimeBusy=false;
      sbs(true,"同期済み ✓");closeM();render();refreshFloorModal();
    }catch(error){
      sbs(false,"保存エラー");
      alert(error.userMessage||"入店時刻を保存できませんでした。入力内容を確認して再実行してください。");
    }finally{
      entryTimeBusy=false;
      if(md==="et")rModal();
    }
  });
}
async function remItem(id){
  const current=S.sessions[at];const t=current?.items?.find(i=>i.id===id);if(!t)return;
  if(POS_CHARGES.isParent(t)||POS_CHARGES.isRoom(t)||POS_CHARGES.isSC(t)){
    return saveChargeChange(s=>{
      if(POS_CHARGES.isParent(t))requireSetChangeReady(s);
      const before=POS_CHARGES.isParent(t)?setChangeSnapshot(s):null;
      POS_CHARGES.remove(s,id);
      if(before)recordSetChange(s,before,"removeExtension","延長の取消");
    },{close:false});
  }
  if(t.isSet&&t.guestSetTarget){
    return saveChargeChange(s=>{
      requireSetChangeReady(s);
      const before=setChangeSnapshot(s);
      POS_CHARGES.removeGuestSet(s,id);
      recordSetChange(s,before,"removeJoin","人数追加の取消");
    },{close:false});
  }
  const desired=cloneData(current);
  let assignmentExpected=null;
  let assignmentDesired=null;
  if(t.isSet){
const n=t.addedGuests||0;
if(n>0&&t.guestSetTarget&&t.guestSetTarget!==(POS_CHARGES.groups(current).slice(-1)[0]?.id||"base")){
  alert("後のセットが登録されています。人数追加を取り消す場合は、後の延長から取り消してください。");return false;
}
desired.items=(desired.items||[]).filter(i=>i.id!==id);
if(n>0){
  desired.guests=Math.max(1,desired.guests-n);
  if(current.totalGuests!=null)desired.totalGuests=Math.max(desired.guests,POS_CHARGES.guestTotal(current)-n);
  recordSetChange(desired,setChangeSnapshot(current),"removeJoin","人数追加の取消");
}
const hasSet=(desired.items||[]).some(i=>i.isSet);
if(!hasSet)desired.setEndTime=null;
  }else if(t.isHonShimei){
desired.items=(desired.items||[]).filter(i=>i.id!==id);
desired.honShimeis=(desired.honShimeis||[]).filter(cid=>cid!==t.castId);
  }else if(t.isBanaiShimei){
desired.items=(desired.items||[]).filter(i=>i.id!==id);
desired.banaiShimeis=(desired.banaiShimeis||[]).filter(cid=>cid!==t.castId);
// リストタブ: banaiアサインをfreeに戻す。sessionsと同一書き込みで競合を防ぐ
const banaiA=Object.values(S.assignments||{}).find(a=>a.tableId===at&&String(a.castId)===String(t.castId)&&!a.endTime&&a.type==="banai");
if(banaiA){
  assignmentExpected=cloneData(banaiA);
  assignmentDesired=assignmentWithType(banaiA,"free");
}
  }else{
desired.items=(desired.items||[]).filter(i=>i.id!==id);
  }
  try{
    if(assignmentDesired){
      const updates={
        [FB_ROOT+"/sessions/"+at]:desired,
        [FB_ROOT+"/assignments/"+assignmentDesired.id]:assignmentDesired
      };
      await queueSessionUpdate(at,session=>({...updates,[FB_ROOT+"/sessions/"+at]:session}),{
        session:desired,
        expectedRecords:{["assignments/"+assignmentDesired.id]:assignmentExpected}
      });
    }else{
      await queueSessionSave(at,desired);
    }
    sbs(true,"同期済み ✓");
  }catch(e){
    sbs(false,"保存エラー");
    alert(e.userMessage||"明細削除に失敗しました。最新状態を確認してください。");
    return false;
  }
  if(t.isSet)render();else renderOrderPartial();
  return true;
}
// qty モーダル: DOM再構築なしで表示を更新（iPad キーボード維持用）
function updateQtyDisplay(v){
  qv=Math.max(1,parseInt(v)||1);
  const inp=document.getElementById('qty-inp');
  if(inp&&parseInt(inp.value)!==qv)inp.value=qv;
  const pr=document.getElementById('qty-preview');
  const unit=qm?.unitLabel||"個";
  if(pr)pr.innerHTML='<span style="font-size:13px;color:#888;">'+qv+unit+' × ¥'+fmt(qm?.price||0)+' = </span><span style="font-size:18px;font-weight:700;color:#d4a017;">¥'+fmt(qv*(qm?.price||0))+'</span>';
  document.querySelectorAll('[data-qbtn]').forEach(b=>{
const n=parseInt(b.dataset.qbtn);
const sel=n===qv;
b.style.background=sel?'linear-gradient(135deg,#b8960c,#e8c84a)':'rgba(255,255,255,.06)';
b.style.color=sel?'#1a1200':'#e8dcc8';
  });
}
// 営業日選択モーダル: 選択した日付だけFirebaseへ確認する
let bizDateWarnRequest=0;
async function updateBizDateWarn(val){
  if(!posCanStartBusiness())return;
  window._selBizDate=val;
  const el=document.getElementById('biz-date-warn');
  if(!el)return;
  const request=++bizDateWarnRequest;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(val||""))){el.style.display='none';return;}
  const canOverwrite=posIsOp();
  const warning=canOverwrite?'この日付は記録済みです。開始すると上書きされます。':'この日付は記録済みです。別の日付を選ぶか、OPに確認してください。';
  if(S.bizDays[val]){el.textContent=warning;el.style.display='';return;}
  if(!window._db){el.style.display='none';return;}
  el.textContent='この日付の記録を確認中...';el.style.display='';
  try{
    const day=await readRemoteRelative('bizDays/'+val+(canOverwrite?'':'/id'));
    if(request!==bizDateWarnRequest||window._selBizDate!==val)return;
    if(day&&canOverwrite){S.bizDays={...(S.bizDays||{}),[val]:day};updateRemoteHash('bizDays/'+val,day);}
    el.textContent=warning;
    el.style.display=day?'':'none';
  }catch(e){if(request===bizDateWarnRequest)el.style.display='none';}
}
function confQty(){
  if(!qm)return;const qty=Math.max(1,qv);
  const s=S.sessions[at];
  if(!s)return;
  const isCastDrink=qm.category==="castDrink";
  if(isCastDrink&&!requireCastOrderTarget(qm.itemData?.castId))return;
  const isPaidBottle=(qm.category==="champagneWine"||qm.category==="keepBottle")&&Number(qm.price)>0;
  const eligibleBottleCastIds=isPaidBottle?gmsBottleBackEligibleCastIds(s?.items||[]):[];
  const selectedBottleCastIds=gmsUniqueStrings(qm.itemData?.backTargetCastIds||[]);
  if(eligibleBottleCastIds.length&&!gmsSameStringSet(selectedBottleCastIds,eligibleBottleCastIds)){
    alert("ボトルバックは本指名・場内延長の売上対象キャスト全員を選択してください。");return;
  }
  if(isPaidBottle&&!eligibleBottleCastIds.length)qm.itemData=null;
  s.items=[...s.items,{id:qm.id+"_"+Date.now(),label:qm.itemLabel||qm.label,price:qm.price,qty,category:qm.category||"",...(qm.itemData||{})}];
  save("sessions/"+at,S.sessions[at]);qm=null;qv=1;
  if(isCastDrink){cds=0;cdc=null;}
  closeM();renderOrderPartial();
}
function openCastDrinkQty(cid,price,drinkLabel){
  const c=S.casts.find(c=>String(c.id)===String(cid));
  const amount=Number(price);
  if(!c||price==null||String(price).trim()===""||!["number","string"].includes(typeof price)||!Number.isFinite(amount)||amount<0)return;
  if(!requireCastOrderTarget(cid))return;
  qv=1;
  qm={
    id:"cd",label:String(drinkLabel||"キャストDrink")+" ("+c.name+")",itemLabel:"キャストDrink ("+c.name+")",price:amount,category:"castDrink",
    qtyLabel:"杯数を選択",unitLabel:"杯",confirmLabel:"オーダーする",
    itemData:{castId:c.id,castName:c.name,backTargetCastIds:[String(c.id)],backTargetCastNames:[c.name],backType:"castDrink",backAllocation:"orderedCast"}
  };
  om("qty");
}
function addCD(cid,did){
  const d=S.menus.castDrinks.find(d=>String(d.id)===String(did));
  if(d)openCastDrinkQty(cid,d.price,d.label);
}
function selectLiquorBackCast(cid){
  if(!qm||(qm.category!=="champagneWine"&&qm.category!=="keepBottle"))return;
  const candidates=gmsBottleBackTargetCasts(S.sessions[at]?.items||[]);
  const c=candidates.find(c=>String(c.id)===String(cid));if(!c)return;
  const current=gmsUniqueStrings(qm.itemData?.backTargetCastIds||[]);
  const id=String(c.id);
  const next=current.includes(id)?current.filter(value=>value!==id):[...current,id];
  const selected=next.map(value=>candidates.find(cast=>String(cast.id)===value)).filter(Boolean);
  qm.itemData={
    castId:selected[0]?.id||"",castName:selected[0]?.name||"",
    backTargetCastIds:selected.map(cast=>String(cast.id)),backTargetCastNames:selected.map(cast=>cast.name),
    backType:qm.category,backAllocation:selected.length>1?"equal":selected.length===1?"single":""
  };
  rModal();
}
function confirmLiquorBackCasts(){
  if(!qm||(qm.category!=="champagneWine"&&qm.category!=="keepBottle"))return;
  const eligible=gmsBottleBackEligibleCastIds(S.sessions[at]?.items||[]);
  const selected=gmsUniqueStrings(qm.itemData?.backTargetCastIds||[]);
  if(!eligible.length){qm.itemData=null;om("qty");return;}
  if(!gmsSameStringSet(selected,eligible)){alert("本指名・場内延長の売上対象キャスト全員を選択してください。");return;}
  om("qty");
}
function addCustom(){
  const lEl=document.getElementById("cu-label");
  const pEl=document.getElementById("cu-price");
  const p=parseInt(pEl?.value||"",10);
  if(isNaN(p)||p<0){if(pEl)pEl.focus();return;}
  const l=lEl?.value||"その他";
  const s=S.sessions[at];
  s.items=[...s.items,{id:"cu_"+Date.now(),label:l,price:p,qty:1}];
  save("sessions/"+at,S.sessions[at]);closeM();renderOrderPartial();
}
function addGuestCustom(){
  const lEl=document.getElementById("gcu-label");
  const pEl=document.getElementById("gcu-price");
  const p=parseInt(pEl?.value||"",10);
  if(isNaN(p)||p<0){if(pEl)pEl.focus();return;}
  const l=lEl?.value||"その他";
  const s=S.sessions[at];
  s.items=[...s.items,{id:"gcu_"+Date.now(),label:l,price:p,qty:1}];
  save("sessions/"+at,S.sessions[at]);closeM();renderOrderPartial();
}
function addCastCustomItem(itemId){
  const item=(S.menus.castCustomItems||[]).find(x=>x.id===itemId);if(!item)return;
  const s=S.sessions[at];
  s.items=[...s.items,{id:"cci_"+itemId+"_"+Date.now(),label:item.label,price:item.price,qty:1}];
  save("sessions/"+at,S.sessions[at]);closeM();renderOrderPartial();
}
function adjustedTotalResult(s,value){
  const grossSubtotal=sessionGrossSubtotal(s);
  const standard=standardChargeFromSubtotal(grossSubtotal);
  const raw=String(value??"").trim();
  if(raw==="")return{valid:false,empty:true,grossSubtotal,standard};
  const targetTotal=Number(raw);
  if(!Number.isFinite(targetTotal)||targetTotal<0)return{valid:false,message:"0円以上の合計金額を入力してください。",grossSubtotal,standard};
  if(targetTotal%TOTAL_ROUND_UNIT!==0)return{valid:false,message:"割引後合計は100円単位で入力してください。",grossSubtotal,standard};
  if(targetTotal>standard.total)return{valid:false,message:"通常合計以下の金額を入力してください。",grossSubtotal,standard};
  if(targetTotal<standard.tax)return{valid:false,message:"Tax+SC（¥"+fmt(standard.tax)+"）を下回る合計にはできません。",grossSubtotal,standard};
  if(targetTotal===standard.total)return{valid:true,clear:true,grossSubtotal,standard,...standard,discount:0};
  const adjusted=adjustedChargeFromTotal(targetTotal,standard.tax);
  if(adjusted.subtotal>grossSubtotal)return{valid:false,message:"この金額では割引後小計が通常小計を超えます。",grossSubtotal,standard};
  return{valid:true,clear:false,grossSubtotal,standard,...adjusted,discount:Math.max(0,grossSubtotal-adjusted.subtotal)};
}
function adjustedTotalPreviewHtml(result){
  if(!result||result.empty)return'<div style="height:92px;"></div>';
  if(!result.valid)return'<div style="padding:10px 12px;background:#fef2f2;border:1px solid #fca5a5;border-radius:6px;color:#b91c1c;font-size:12px;font-weight:700;">'+result.message+'</div>';
  return'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">'
    +'<div style="padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;"><div style="font-size:10px;color:#64748b;margin-bottom:3px;">割引後小計</div><div style="font-size:16px;font-weight:800;color:#0f172a;">¥'+fmt(result.subtotal)+'</div></div>'
    +'<div style="padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;"><div style="font-size:10px;color:#64748b;margin-bottom:3px;">Tax+SC ('+Math.round(TAX_RATE*100)+'%)</div><div style="font-size:16px;font-weight:800;color:#0f172a;">¥'+fmt(result.tax)+'</div></div>'
    +'<div style="grid-column:1 / -1;padding:10px;background:#eff6ff;border:1px solid #93c5fd;border-radius:6px;display:flex;justify-content:space-between;align-items:center;"><span style="font-size:11px;color:#1d4ed8;font-weight:700;">割引後合計</span><span style="font-size:20px;color:#0f4ab8;font-weight:900;">¥'+fmt(result.total)+'</span></div>'
    +'</div>';
}
function updateAdjustedTotalPreview(){
  const s=S.sessions[at];if(!s)return;
  const input=document.getElementById("adjusted-total-input");
  const preview=document.getElementById("adjusted-total-preview");
  const applyBtn=document.getElementById("adjusted-total-apply");
  const result=adjustedTotalResult(s,input?.value);
  if(preview)preview.innerHTML=adjustedTotalPreviewHtml(result);
  if(applyBtn)applyBtn.disabled=!result.valid;
}
function applyAdjustedTotal(){
  const s=S.sessions[at];if(!s)return;
  const input=document.getElementById("adjusted-total-input");
  const result=adjustedTotalResult(s,input?.value);
  if(!result.valid){if(input)input.focus();return;}
  s.items=(s.items||[]).filter(item=>item&&!item.isDiscount);
  if(result.clear)clearAdjustedTotalFields(s);
  else{
    s.adjustedTotal=result.total;
    s.adjustedTotalBaseSubtotal=result.grossSubtotal;
    s.adjustedTotalTax=result.tax;
  }
  save("sessions/"+at,s);closeM();renderOrderPartial();
}
function clearAdjustedTotal(){
  const s=S.sessions[at];if(!s)return;
  s.items=(s.items||[]).filter(item=>item&&!item.isDiscount);
  clearAdjustedTotalFields(s);
  save("sessions/"+at,s);closeM();renderOrderPartial();
}
// 後からセット/指名を追加
function addSetToSession(setId, addGuests){
  const menu=cloneData([...(S.menus.normalSets||[]),...(S.menus.sets||[])].find(x=>String(x.id)===String(setId))||null);
  return saveChargeChange(s=>{
    requireSetChangeReady(s);
    const matches=[...(S.menus.normalSets||[]),...(S.menus.sets||[])].filter(x=>String(x.id)===String(setId));
    if(matches.length!==1||JSON.stringify(matches[0])!==JSON.stringify(menu))throw new Error("charge-target-missing");
    const before=setChangeSnapshot(s);
    POS_CHARGES.addGuestSet(s,matches[0],addGuests,"joined_"+Date.now()+"_"+Math.random().toString(36).slice(2,8));
    recordSetChange(s,before,"join","途中合流の人数・セット料金追加");
  });
}
function reduceGuests(n){
  if(!posRequireView("floor")||chargeSaveBusy)return;
  tryExt();setExtensionGuests(n);
}
function addHonShimeiToSession(cid){
  const s=S.sessions[at];if(!s)return;
  const c=S.casts.find(c=>c.id===cid);if(!c)return;
  if((s?.items||[]).some(i=>i.isHonShimei&&i.castId===cid))return;
  s.items=[...s.items,{id:"hs_"+cid+"_"+Date.now(),label:"本指名料 ("+c.name+")",price:HON_SHIMEI_PRICE,qty:1,castId:cid,castName:c.name,isHonShimei:true}];
  s.honShimeis=[...(s.honShimeis||[]),cid];
  save("sessions/"+at,S.sessions[at]);renderOrderPartial();
}
function tablePreparationPending(tableId){return !!S.tablePreparations?.[tableId];}
function tablePreparationRequiredError(){
  return Object.assign(new Error("table preparation required"),{userMessage:"テーブル準備が完了していません。フロアまたはリストで準備完了を確認してください。"});
}
function tablePreparationTimestamp(value){
  const time=typeof value==="number"||typeof value==="string"?Number(value):0;
  return time>0&&Number.isFinite(new Date(time).getTime())?time:0;
}
function tablePreparationTimes(record){
  // Older markers have no snapshot; use only their exact matching receipt.
  const source=record&&Object.prototype.hasOwnProperty.call(record,"startTime")&&Object.prototype.hasOwnProperty.call(record,"setEndTime")
    ?record:(S.history||[]).find(h=>record&&String(h.id)===record.sessionId&&h.tableId===record.tableId&&h.endTime===record.completedAt);
  const start=tablePreparationTimestamp(source?.startTime);
  const end=tablePreparationTimestamp(source?.setEndTime);
  return{start,end:end>start?end:0};
}
function tablePreparationStatusHtml(tableId){
  const {start,end}=tablePreparationTimes(S.tablePreparations?.[tableId]);
  const timeLabel=time=>time?new Date(time).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}):"--:--";
  return '<div class="table-preparation-status" role="status">会計終了済</div>'
    +'<div class="table-preparation-times"><div class="table-preparation-caption">セット開始 → セット終了</div>'
    +'<div class="table-preparation-range"><span>'+timeLabel(start)+'</span> → <span>'+timeLabel(end)+'</span></div>'
    +'<div class="table-preparation-overtime"><span>超過</span> <span'+(end?' data-preparation-end="'+end+'"':'')+'>'+(end?ts(Date.now()-end):"--:--:--")+'</span></div></div>';
}
function openTablePreparation(tableId){
  if(checkoutBusy||tableChangeBusy||entryTimeBusy||chargeSaveBusy||tablePreparationBusy)return;
  const record=S.tablePreparations?.[tableId];if(!record)return;
  const floorModal=document.getElementById("floor-order-modal");if(floorModal)floorModal.style.display="none";
  tablePreparationPrompt={tableId,record:cloneData(record)};
  tablePreparationError="";at=null;md="tablePreparation";rModal();
}
async function guardedCompleteTablePreparation(tableId,expected){
  const path="tablePreparations/"+tableId;
  const root=await readScopedPaths(["activeBizDay",path,"sessions/"+tableId]);
  if(!getPathValue(root,path)||!sameFirebaseValue(getPathValue(root,path),expected)||root.sessions?.[tableId]){
    throw Object.assign(new Error("table preparation changed"),{userMessage:"テーブルの状態が他端末で変更されています。最新状態を確認し、テーブルを選択し直してください。"});
  }
  return guardedScopedCommit(root,{[FB_ROOT+"/"+path]:null},{
    expectedRecords:{[path]:expected},recordPaths:["sessions/"+tableId]
  });
}
async function answerTablePreparation(ready){
  if(tablePreparationBusy||!tablePreparationPrompt)return;
  if(!ready){
    tablePreparationPrompt=null;tablePreparationError="";md=null;at=null;vw="floor";render();
    alert("完了後にチェックイン可能です。");
    return;
  }
  const prompt=tablePreparationPrompt;
  tablePreparationBusy=true;tablePreparationError="";rModal();
  try{
    await guardedCompleteTablePreparation(prompt.tableId,prompt.record);
    tablePreparationPrompt=null;md=null;at=null;vw="floor";sbs(true,"同期済み ✓");
  }catch(error){
    tablePreparationError=error.userMessage||"準備完了を保存できませんでした。通信状態を確認してから再試行してください。";
    sbs(false,"保存エラー");
  }finally{
    tablePreparationBusy=false;render();rModal();
  }
}
function tablePreparationModalHtml(){
  return '<div class="mo"><div class="mb" role="dialog" aria-modal="true" aria-labelledby="preparation-question" style="max-width:420px;">'
    +'<h3 id="preparation-question" style="font-size:18px;line-height:1.6;margin-bottom:20px;">テーブル準備は完了していますか？</h3>'
    +(tablePreparationError?'<div role="alert" style="color:#ff6b6b;font-size:13px;line-height:1.6;margin-bottom:16px;">'+gmsEscapeHtml(tablePreparationError)+'</div>':"")
    +'<div style="display:flex;gap:12px;"><button class="btn gbg" onclick="answerTablePreparation(true)" '+(tablePreparationBusy?'disabled':"")+' style="flex:1;min-height:48px;border-radius:6px;font-size:16px;">'+(tablePreparationBusy?"保存中...":"はい")+'</button>'
    +'<button class="btn" onclick="answerTablePreparation(false)" '+(tablePreparationBusy?'disabled':"")+' style="flex:1;min-height:48px;border:1px solid #888;border-radius:6px;font-size:16px;">いいえ</button></div></div></div>';
}
async function guardedCloseSession(tableId,expected,historyRecord=null){
  if(!historyRecord&&!posIsOp())throw Object.assign(new Error("SESSION_DELETE_ACCESS_DENIED"),{code:"SESSION_DELETE_ACCESS_DENIED",userMessage:"テーブルの削除はOPアカウントで操作してください。"});
  requireScopedAtomic();
  const expectedActiveBizDay=S.activeBizDay||null;
  const tableCounter="_tableAssignmentRevisions/"+tableId;
  const preparationPath="tablePreparations/"+tableId;
  const root=await readScopedPaths(["activeBizDay","sessions/"+tableId,tableCounter,...(historyRecord?[preparationPath]:[])]);
  const session=root.sessions?.[tableId];
  if(!session||!sameSession(session,expected))throw Object.assign(new Error("session changed"),{userMessage:"対象テーブルの注文が変更されています。最新状態を確認してから再実行してください。"});
  const snap=await window._db.ref(FB_ROOT+"/assignments").orderByChild("tableId").equalTo(tableId).get();
  root.assignments=snap.val()||{};
  const active=Object.entries(root.assignments).filter(([,a])=>!a.endTime);
  const casts=[...new Set(active.map(([,a])=>String(a.castId)))];
  const counterPaths=[tableCounter,...casts.flatMap(id=>["_castAssignmentRevisions/"+id,"_castShiftRevisions/"+id])];
  await readScopedPaths(counterPaths.filter(path=>path!==tableCounter),root);
  await Promise.all(casts.map(async id=>{Object.assign(root.shifts||(root.shifts={}),await readRemoteActiveShiftsForCast(id));}));
  const updates={[FB_ROOT+"/sessions/"+tableId]:null};
  const expectedRecords={["sessions/"+tableId]:session};
  const now=historyRecord?.endTime||Date.now();
  active.forEach(([id,a])=>{
    updates[FB_ROOT+"/assignments/"+id]=historyRecord?{...cloneData(a),endTime:now}:null;
    expectedRecords["assignments/"+id]=a;
  });
  Object.entries(root.shifts||{}).forEach(([id,shift])=>{
    updates[FB_ROOT+"/shifts/"+id]=shiftWithStatus(shift,"waiting",now);
    expectedRecords["shifts/"+id]=shift;
  });
  if(historyRecord){
    if(getPathValue(root,preparationPath))throw tablePreparationRequiredError();
    const path="history/"+historyRecord.id;
    await readScopedPaths([path],root);
    updates[FB_ROOT+"/"+path]=historyRecord;
    expectedRecords[path]=null;
    // Explicit zero values preserve unknown times when Firebase removes null fields.
    updates[FB_ROOT+"/"+preparationPath]={tableId,sessionId:String(historyRecord.id),completedAt:now,businessDate:expectedActiveBizDay,
      startTime:tablePreparationTimestamp(historyRecord.startTime),setEndTime:tablePreparationTimestamp(historyRecord.setEndTime)};
    expectedRecords[preparationPath]=null;
  }
  return guardedScopedCommit(root,updates,{expectedRecords,expectedActiveBizDay,counterPaths});
}
async function checkout(){
  if(!at||!S.sessions[at])return;
  if(checkoutBusy)return;
  const checkoutTableId=at;
  const identity=cloneData(S.sessions[checkoutTableId]);
  if(!coState.splits?.length)coState.splits=[{method:coState.payMethod||"cash",amount:ct(identity).total}];
  document.querySelectorAll(".sp-amt").forEach((el,i)=>{
  if(coState.splits[i])coState.splits[i].amount=el.value.trim()===""?NaN:Number(el.value);
  });
  const splits=coState.splits.map(sp=>({...sp}));
  const initialPaymentError=checkoutPaymentError(ct(identity).total,splits);
  if(initialPaymentError){failCheckout({userMessage:initialPaymentError});return;}
  const shouldPrintStoreCopy=confirm(typeof window!=="undefined"&&window.posFirebaseEnvironment?.mode==="hosted"
    ?"開発環境で店舗控えをプレビューしますか？ プリンターには送信しません。"
    :"支払方法などを記載した完成された店舗控えを印刷しますか？");
  checkoutBusy=true;
  checkoutError="";
  setCheckoutProgress("未保存のオーダーを保存中",20);
  startCheckoutSlowNotice();
  await waitForCheckoutPaint();
  let s;
  try{
    await waitForSessionSaveQueue(checkoutTableId);
    if(sessionSaveStates[checkoutTableId]?.status==="error")throw Object.assign(new Error("unsaved orders"),{userMessage:"未保存のオーダーがあります。保存エラーを解消してから会計してください。"});
    s=cloneData(S.sessions[checkoutTableId]);
    if(!sameSessionIdOnly(s,identity))throw new Error("session changed");
    setCheckoutProgress("会計データを確認中",45);
  }catch(e){
    failCheckout(e,"会計データを確認できませんでした。入力内容を保持したまま再試行できます。");
    return;
  }
  const totals=ct(s);
  const paymentError=checkoutPaymentError(totals.total,splits);
  if(paymentError){failCheckout({userMessage:paymentError});return;}
  const payMethod=splits[0].method;
  const now_co=Date.now();
  const rec={
id:now_co*1000+Math.floor(Math.random()*1000),
sessionId:s.sessionId||null,
tableId:checkoutTableId,
tableLabel:S.tables.find(t=>t.id===checkoutTableId)?.label,
startTime:s.startTime,
setEndTime:historySetEndTime(s),
endTime:now_co,
guests:s.guests,
receiptGuests:POS_CHARGES.tableGuestCount(s),
...(s.totalGuests!=null?{totalGuests:s.totalGuests}:{}),
setChanges:cloneData(s.setChanges||[]),
items:s.items,
note:s.note||"",
payMethod,
splits:splits||null,
...totals
  };
  setCheckoutProgress("会計を確定・同期中",75);
  try{
    const saved=await guardedCloseSession(checkoutTableId,s,rec);
    Object.assign(rec,saved.history[String(rec.id)]);
  }catch(e){
    failCheckout(e,"会計保存に失敗しました。テーブルは閉じていません。入力内容を保持したまま再試行できます。");
    return;
  }
  clearCheckoutSlowNotice();
  try{
    S.history=[rec,...S.history.filter(h=>String(h.id)!==String(rec.id))];
    setCheckoutProgress("会計完了 \u2713",100);
    if(shouldPrintStoreCopy){
      try{eposPrint({...rec,isGuest:false},false);}
      catch(e){console.warn("checkout store copy print failed",e);}
    }
    await new Promise(resolve=>setTimeout(resolve,500));
  }finally{
    const fomEl=document.getElementById("floor-order-modal");if(fomEl)fomEl.style.display="none";
    at=null;vw="floor";coState={payMethod:null,splits:[]};
    checkoutBusy=false;checkoutProgress=null;checkoutError="";
    closeM();render();
  }
}
function checkoutPaymentError(total,splits){
  if(!Number.isSafeInteger(total)||total<0)return "会計の合計金額を確認してください。";
  if(!Array.isArray(splits)||!splits.length||splits.some(sp=>!sp||!["cash","card"].includes(sp.method)||!Number.isSafeInteger(sp.amount)||sp.amount<0)){
    return "支払金額は0円以上の整数で入力し、支払方法を確認してください。";
  }
  if(splits.reduce((sum,sp)=>sum+sp.amount,0)!==total)return "支払内訳と現在の合計金額が一致していません。金額を確認して再入力してください。";
  return "";
}
function setCheckoutProgress(message,percent){
  checkoutProgress={
    message:String(message||""),
    percent:Math.max(0,Math.min(100,Math.round(Number(percent)||0))),
    slow:!!checkoutProgress?.slow
  };
  sbs(checkoutProgress.percent===100,checkoutProgress.percent===100?"同期済み ✓":"保存中...");
  if(md==="co2")rModal();
}
function startCheckoutSlowNotice(){
  clearCheckoutSlowNotice();
  checkoutSlowTimer=setTimeout(()=>{
    if(!checkoutBusy||!checkoutProgress)return;
    checkoutProgress={...checkoutProgress,slow:true};
    if(md==="co2")rModal();
  },4000);
}
function clearCheckoutSlowNotice(){
  if(checkoutSlowTimer){clearTimeout(checkoutSlowTimer);checkoutSlowTimer=null;}
}
function waitForCheckoutPaint(){
  return new Promise(resolve=>{
    if(typeof requestAnimationFrame==="function")requestAnimationFrame(()=>resolve());
    else setTimeout(resolve,0);
  });
}
function failCheckout(error,fallback){
  clearCheckoutSlowNotice();
  checkoutBusy=false;
  checkoutProgress=null;
  checkoutError=error?.userMessage||fallback||"会計保存に失敗しました。入力内容を確認して再試行してください。";
  sbs(false,"保存エラー");
  if(md==="co2")rModal();
}
function tableChangeAssignments(assignments,tableId,session){
  return Object.entries(assignments||{}).filter(([,a])=>
    a.tableId===tableId&&(!a.endTime||assignmentMatchesSession(a,session))
  );
}
function tableChangeUpdates(oldId,newId,session,assignments){
  const updates={
    [FB_ROOT+"/sessions/"+oldId]:null,
    [FB_ROOT+"/sessions/"+newId]:{...cloneData(session),tableId:newId}
  };
  const expectedRecords={};
  tableChangeAssignments(assignments,oldId,session).forEach(([id,a])=>{
    updates[FB_ROOT+"/assignments/"+id]={...cloneData(a),tableId:newId};
    expectedRecords["assignments/"+id]=cloneData(a);
  });
  return{updates,expectedRecords};
}
async function guardedAtomicTableChange(oldId,newId,expected,trace=()=>{}){
  if(!requireFirebaseReady())throw new Error("Firebase is not ready for table change");
  const paths=["sessions/"+oldId,"sessions/"+newId,"tablePreparations/"+newId,"_tableAssignmentRevisions/"+oldId,"_tableAssignmentRevisions/"+newId,"activeBizDay"];
  const root={};
  const snapshots=await Promise.all(paths.map(path=>window._db.ref(FB_ROOT+"/"+path).get()));
  paths.forEach((path,i)=>setPathValue(root,path,snapshots[i].val()));
  const remote=root.sessions?.[oldId];
  if(!remote||!sameSession(remote,expected))throw Object.assign(new Error("source session changed"),{userMessage:"移動元の注文が他端末で変更されています。最新状態を確認してから再実行してください。"});
  if(root.sessions?.[newId])throw Object.assign(new Error("target occupied"),{userMessage:"移動先テーブルは他端末で使用中になりました。"});
  if(root.tablePreparations?.[newId])throw tablePreparationRequiredError();
  // 追加番号を先に取得し、その後で対象卓の付け回しを取得する。途中の追加はルールが拒否する。
  const snap=await window._db.ref(FB_ROOT+"/assignments").orderByChild("tableId").equalTo(oldId).get();
  root.assignments=snap.val()||{};
  const {updates,expectedRecords}=tableChangeUpdates(oldId,newId,remote,root.assignments);
  if(Object.values(expectedRecords).some(a=>a.endTime&&a.sessionId!==remote.startTime)){
    // The legacy TC proof accepts only unchanged entry-time links. Repair known links
    // with the existing scoped record proofs in the same atomic move instead.
    Object.entries(expectedRecords).forEach(([path,a])=>{
      if(assignmentMatchesSession(a,remote))updates[FB_ROOT+"/"+path].sessionId=remote.startTime;
    });
    updates[FB_ROOT+"/sessions/"+newId]=ensureSessionId(updates[FB_ROOT+"/sessions/"+newId]);
    trace("validated",{assignmentCount:Object.keys(expectedRecords).length,pathCount:Object.keys(updates).length});
    trace("saveStart");
    await guardedScopedCommit(root,updates,{
      expectedRecords:{...expectedRecords,["sessions/"+oldId]:remote,["sessions/"+newId]:null},
      expectedActiveBizDay:root.activeBizDay||null,
      sessionMoves:{[oldId]:newId},
      counterWrites:["_tableAssignmentRevisions/"+oldId,"_tableAssignmentRevisions/"+newId]
    });
    trace("saveDone");
    return;
  }
  const prepared=prepareVersionedRecordUpdates(root,updates,{expectedRecords});
  const nonce=Date.now()+"_"+Math.random().toString(36).slice(2);
  const moved=ensureSessionId({...prepared[FB_ROOT+"/sessions/"+newId],_rev:1,_nodeWriteVersion:_verNum(APP_VERSION),_nodeWriteNonce:nonce});
  prepared[FB_ROOT+"/sessions/"+newId]=moved;
  const assignmentRevs={};
  Object.keys(expectedRecords).forEach(path=>{assignmentRevs[path.split("/")[1]]=Number(getPathValue(root,path)._rev)||0;});
  prepared[FB_ROOT+"/_tableChangeOperations/"+oldId]={
    version:TABLE_CHANGE_ATOMIC_VALIDATION_VERSION,nonce,toTableId:newId,
    expectedSessionRev:Number(remote._rev)||0,expectedStartTime:remote.startTime,
    expectedSessionId:remote.sessionId||null,expectedActiveBizDay:root.activeBizDay||null,
    expectedFromAssignmentsRev:Number(root._tableAssignmentRevisions?.[oldId])||0,
    expectedToAssignmentsRev:Number(root._tableAssignmentRevisions?.[newId])||0,
    assignments:assignmentRevs,updatedAt:Date.now()
  };
  [oldId,newId].forEach(id=>{prepared[FB_ROOT+"/_tableAssignmentRevisions/"+id]=(Number(root._tableAssignmentRevisions?.[id])||0)+1;});
  trace("validated",{assignmentCount:Object.keys(assignmentRevs).length,pathCount:Object.keys(prepared).length});
  try{
    trace("saveStart");
    await window._db.ref("/").update(withWriteGate(prepared));
  }catch(error){
    if(isFirebasePermissionDenied(error))throw Object.assign(new Error("table change conflict"),{userMessage:"注文・付け回し・移動先が他端末で変更されています。最新状態を確認してから再実行してください。"});
    throw error;
  }
  syncRemoteSession(oldId,null);
  syncRemoteSession(newId,moved);
  syncVersionedRecordsFromPrepared(prepared);
  trace("saveDone");
}
async function tableChange(newId){
  if(tableChangeBusy||!at||!newId||newId===at||!S.sessions[at])return;
  if(S.sessions[newId]){alert("移動先のテーブルは使用中です");return;}
  const oldId=at;
  const identity=cloneData(S.sessions[oldId]);
  return withDataOperation("table:"+oldId,()=>withDataOperation("table:"+newId,async()=>{
    tableChangeBusy=true;
    const started=performance.now();
    const opId="tableChange_"+Date.now();
    const trace=(phase,details={})=>{if(window.POS_PERF===true)console.info("[POS_PERF]",{opId,phase,elapsedMs:Math.round((performance.now()-started)*10)/10,...details});};
    trace("queueWaitStart");
    try{
      rModal();
      await Promise.all([waitForSessionSaveQueue(oldId),waitForSessionSaveQueue(newId)]);
      if([oldId,newId].some(id=>sessionSaveStates[id]?.status==="error"))throw Object.assign(new Error("unsaved orders"),{userMessage:"未保存のオーダーがあります。保存エラーを解消してから移動してください。"});
      const session=cloneData(S.sessions[oldId]);
      if(!sameSessionIdOnly(session,identity))throw Object.assign(new Error("session changed"),{userMessage:"移動元テーブルが変更されています。最新状態を確認してください。"});
      if(tableChangeAssignments(S.assignments,oldId,session).some(([id])=>isPendingAssignment(id)))throw Object.assign(new Error("pending assignment"),{userMessage:"付け回しの保存中です。保存完了後に移動してください。"});
      trace("queueWaitDone");
      requireScopedAtomic();
      await guardedAtomicTableChange(oldId,newId,session,trace);
      at=newId;
      tableChangeBusy=false;
      sbs(true,"同期済み ✓");
      closeM();render();refreshFloorModal();
      trace("done");
    }catch(error){
      trace("failed",{code:error.code||error.message});
      sbs(false,"保存エラー");
      alert(error.userMessage||"テーブル移動に失敗しました。最新状態を確認してから再実行してください。");
    }finally{
      tableChangeBusy=false;
      if(md==="tc"){
        if(S.sessions[oldId])rModal();
        else{at=null;vw="floor";closeM();render();refreshFloorModal();}
      }
    }
  }));
}

// ===== RENDER ENGINE =====
// order画面の差分更新（スクロール位置を保持する）
let _floorModalRefreshPending=false;
function renderOrderPartial(){refreshFloorModal();}


function updateNav(){
  const inBiz=!!S.activeBizDay;
  const isAdmin=posIsOp()&&sessionStorage.getItem(posAdminStorageKey())==="1";
  const nav=document.getElementById("main-nav");
  if(nav)nav.style.display="flex"; // 常時表示
  const opsBtn=document.getElementById("ops-btn");
  if(opsBtn)opsBtn.style.display=inBiz&&posCanView("floor")?"":"none";
  refreshCashierActions();
  [["nf","floor"],["nli","list"],["nsh","shifts"],["nh","history"],["nan","analysis"],["ns","settings"],["nm","admin"]].forEach(([id,v])=>{
const el=document.getElementById(id);if(!el)return;
if(!posCanView(v)){el.style.display="none";return;}
// フロア・リスト・出勤・売上は営業中のみ表示
const bizOnly=["floor","list","shifts","history"].includes(v);
if(bizOnly){el.style.display=inBiz?"":"none";}
// 管理は管理モード時のみ
else if(v==="admin"){el.style.display=posIsOp()?"":"none";}
// 設定は常時表示
else{el.style.display="";}
el.className="nb"+((v==="floor"&&vw==="floor")||(v==="list"&&["list","tableDetail","assignHistory"].includes(vw))||(v===vw)?" ac":"");
  });
  // 営業ボタン: LOモード中は赤ハイライト
  const opsBtn2=document.getElementById("ops-btn");
  if(opsBtn2&&S.loMode){opsBtn2.style.background="rgba(255,68,68,.18)";opsBtn2.style.color="#ff4444";opsBtn2.style.borderColor="rgba(255,68,68,.4)";}
  else if(opsBtn2){opsBtn2.style.background="rgba(212,160,23,.12)";opsBtn2.style.color="#d4a017";opsBtn2.style.borderColor="rgba(212,160,23,.3)";}
  // 管理ボタン: 管理モード中はゴールドハイライト
  const mgmtBtn=document.getElementById("mgmt-btn");
  if(mgmtBtn)mgmtBtn.style.display=posIsOp()?"":"none";
  const accountBtn=document.getElementById("account-access-btn");
  if(accountBtn)accountBtn.style.display=posIsOp()?"":"none";
  const roleLabel=document.getElementById("account-role-label");
  if(roleLabel)roleLabel.textContent=window.PosAccess?.label(window._posRole)||"";
  if(mgmtBtn&&isAdmin){mgmtBtn.style.background="rgba(212,160,23,.15)";mgmtBtn.style.color="#d4a017";mgmtBtn.style.borderColor="rgba(212,160,23,.3)";}
  else if(mgmtBtn){mgmtBtn.style.background="rgba(255,80,80,.12)";mgmtBtn.style.color="#ff6b6b";mgmtBtn.style.borderColor="rgba(255,80,80,.3)";}
  // 管理モード中のヘッダー強調
  const header=document.querySelector("header");
  if(header){header.style.borderBottom=isAdmin?"2px solid rgba(212,160,23,.5)":"";header.style.background=isAdmin?"rgba(212,160,23,.04)":"";}
}
function render(){
  if(window._posAccessInvalidated)return;
  if(!posCanView(vw))vw=posDefaultView();
  updateNav();
  const m=document.getElementById("m");if(!m)return;
  try{
startLazyViewDataLoad(vw,false);
const lazyState=lazyViewDataState(vw);
if(lazyState)m.innerHTML=renderLazyViewState(vw,lazyState);
else if(vw==="home"||(!S.activeBizDay&&!["history","settings","histlog","admin","backupDetail","analysis","accounts"].includes(vw)))m.innerHTML=rHome();
else if(vw==="floor")m.innerHTML=rFloor();
else if(vw==="list")m.innerHTML=rList();
else if(vw==="tableDetail")m.innerHTML=rTableDetail();
else if(vw==="assignHistory")m.innerHTML=rAssignHistory();
else if(vw==="history")m.innerHTML=rHist();
else if(vw==="analysis")m.innerHTML=rAnalysis();
else if(vw==="shifts")m.innerHTML=rShifts();
else if(vw==="settings")m.innerHTML=rSettings();
else if(vw==="admin")m.innerHTML=rAdmin();
else if(vw==="backupDetail")m.innerHTML=rBackupDetail();
else if(vw==="histlog")m.innerHTML=rHistLog();
else if(vw==="accounts")m.innerHTML=rAccountAccess();
  }catch(e){
console.error("render error:",vw,e);
m.innerHTML='<div style="padding:20px;color:#ff6b6b;font-size:13px;">表示エラー: '+e.message+'<br><button class="btn" onclick="sv(\'home\')" style="margin-top:12px;padding:8px 16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:4px;">ホームへ戻る</button></div>';
  }
  syncLegacyFloorCardSizes();
  if(md==="cashierClose")rModal();
  if(!md)document.getElementById("md").innerHTML="";
}
let _renderPending=false;
function scheduleRender(){
  if(_renderPending)return;
  _renderPending=true;
  const schedule=window.requestAnimationFrame||function(fn){return setTimeout(fn,16);};
  schedule(()=>{_renderPending=false;render();});
}
function settingsInputIsActive(){
  const active=document.activeElement;
  return vw==="settings"&&!!active&&active!==document.body&&!!active.closest?.("#m");
}
function scheduleFirebaseRender(settingsChanged){
  if(vw==="settings"){
    if(!settingsChanged)return;
    if(settingsInputIsActive()){
      window._settingsRenderDeferred=true;
      return;
    }
  }
  scheduleRender();
}
document.addEventListener("focusout",()=>{
  if(!window._settingsRenderDeferred)return;
  window._settingsRenderDeferred=false;
  setTimeout(()=>{if(vw==="settings")scheduleRender();},0);
});
function sv(v,extra){
  if(!posRequireView(v))return;
  if(typeof settingsSaving==="function"&&settingsSaving())return;
  if(md==="settingsEditor"){settingsClose();if(md==="settingsEditor")return;}
  if(checkoutBusy||tableChangeBusy||entryTimeBusy||chargeSaveBusy||tablePreparationBusy)return;
  if(v==="tableDetail"&&tablePreparationPending(extra)){openTablePreparation(extra);return;}
  const _fom=document.getElementById("floor-order-modal");if(_fom)_fom.style.display="none";
  // 管理タブは管理モード時のみアクセス可
  if(v==="admin"&&!posIsOp())return;
  // 設定とOPの過去データ閲覧は営業前も可能。出勤・フロア・リストは営業中のみ。
  const alwaysOk=["home","histlog","history","analysis","settings","backupDetail","admin","accounts"];
  if(!S.activeBizDay&&!alwaysOk.includes(v))return;
  if(v==="tableDetail"&&extra)window._detailTid=extra;
  vw=v;if(!["tableDetail","assignHistory"].includes(v))at=null;
  if(v==="accounts")ensureAccountAccessLoaded();
  startLazyViewDataLoad(v,true);
  render();
}
function tc2(id){if(tablePreparationPending(id)){openTablePreparation(id);}else if(!S.sessions[id]){openCheckinWizard(id);}else{openFloorDetail(id);}}
function openFloorDetail(id){
  if(!posRequireView("floor"))return;
  if(checkoutBusy||tableChangeBusy||entryTimeBusy||chargeSaveBusy)return;
  at=id;etv=new Date(S.sessions[id].startTime).toTimeString().slice(0,5);
  const fom=document.getElementById("floor-order-modal");if(!fom)return;
  fom.style.display="flex";
  const inner=document.getElementById("fom-inner");
  if(inner){
if(DEV==="mobile"){inner.style.maxWidth="100vw";inner.style.maxHeight="100dvh";inner.style.padding="10px";inner.style.borderRadius="6px";}
else if(DEV==="tablet"){inner.style.maxWidth="min(900px,96vw)";inner.style.maxHeight="94vh";inner.style.padding="14px";inner.style.borderRadius="10px";}
else{inner.style.maxWidth="min(1400px,98vw)";inner.style.maxHeight="96vh";inner.style.padding="18px";inner.style.borderRadius="10px";}
inner.innerHTML=buildFloorOrderContent();
  }
}
function closeFloorDetail(){
  if(checkoutBusy||tableChangeBusy||chargeSaveBusy)return;
  const fom=document.getElementById("floor-order-modal");if(fom)fom.style.display="none";
  at=null;render();
}
function refreshFloorModal(){
  if(!posCanView("floor"))return;
  const fom=document.getElementById("floor-order-modal");
  if(!fom||fom.style.display==="none")return;
  if(_floorModalRefreshPending)return;
  _floorModalRefreshPending=true;
  const schedule=window.requestAnimationFrame||function(fn){return setTimeout(fn,16);};
  schedule(()=>{
  _floorModalRefreshPending=false;
  const inner=document.getElementById("fom-inner");
  if(inner)inner.innerHTML=buildFloorOrderContent();
  });
}
function buildFloorOrderContent(){
  if(!posCanView("floor"))return "";
  const s=S.sessions[at];if(!s)return'';
  const tl=S.tables.find(t=>t.id===at)?.label||'';
  const hn=(s.items||[]).filter(i=>i.isHonShimei).map(itemCastName).filter(Boolean);
  const bn=(s.items||[]).filter(i=>i.isBanaiShimei).map(itemCastName).filter(Boolean);
  const hasDh=(s.items||[]).some(i=>i.id==='dh'||i.label==='同伴料');
  const rv=rem(s.setEndTime);
  const urg=rv!==null&&rv>0&&rv<600000;const ovr=rv!==null&&rv<=0;
  const tc3=ovr?'#ff4444':urg?'#ff8c00':'#d4a017';
  const td=rv===null?'—':ovr?'- '+ts(-rv):ts(rv);
  const timeStr=new Date(s.startTime).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'})+(s.setEndTime?' → '+new Date(s.setEndTime).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'}):'');
  const{total}=ct(s);
  const ondutyIds=getOndutyIds();
  // デバイス別サイズ
  const _m=DEV==="mobile",_t=DEV==="tablet";
  const fTbl=_m?'16px':_t?'18px':'20px';
  const fInfo=_m?'11px':_t?'12px':'13px';
  const fMeta=_m?'10px':_t?'11px':'12px';
  const fTimer=_m?'16px':_t?'18px':'20px';
  const fColH=_m?'9px':'10px';
  const fItem=_m?'11px':'12px';
  const fTotal=_m?'18px':_t?'20px':'22px';
  const colH=_m?'110px':_t?'140px':'160px';
  const colPad=_m?'8px':_t?'9px':'10px';
  const bPad=_m?'8px 10px':_t?'9px 12px':'10px 14px';
  const bFs=_m?'12px':'13px';
  const btnSm=`padding:${_m?'2px 7px':'3px 9px'};border-radius:4px;font-size:${_m?'10px':'11px'};touch-action:manipulation;`;
  const cols='repeat(auto-fill,minmax(100px,1fr))';
  const setCount=(s.items||[]).filter(isSetCatItem).length;
  const guestCount=(s.items||[]).filter(isGuestCatItem).length;
  const castCount=(s.items||[]).filter(isCastCatItem).length;
  const dtSt=`flex-shrink:0;width:100%;padding:5px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:4px;font-size:${fColH};touch-action:manipulation;margin-top:6px;`;
  // Item list helper for each column — fixed height + scroll
  const colItems=(items,color)=>{
const inner=items.length?items.map(i=>{
  const lb=i.qty>1?i.label+' ×'+i.qty:i.label;
  return '<div style="display:flex;justify-content:space-between;gap:4px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.04);">'
    +'<span style="font-size:'+fItem+';color:#ccc;flex:1;line-height:1.4;word-break:break-all;">'+lb+'</span>'
    +'<span style="font-size:'+fItem+';color:'+color+';white-space:nowrap;">¥'+fmt(Math.abs(i.price*(i.qty||1)))+'</span>'
    +'</div>';
}).join(''):'<div style="font-size:'+fItem+';color:#3a3a3a;padding:6px 0;">なし</div>';
return '<div style="height:'+colH+';overflow-y:auto;margin-bottom:6px;">'+inner+'</div>';
  };
  const setItems=(s.items||[]).filter(isSetCatItem);
  const guestItems=(s.items||[]).filter(isGuestCatItem);
  const castItems=(s.items||[]).filter(isCastCatItem);
  const saveState=sessionSaveStates[at]||null;
  const saveWarn=saveState?.status==="error"?'<div style="flex-shrink:0;margin-bottom:8px;padding:8px 10px;background:rgba(255,80,80,.12);border:1px solid rgba(255,80,80,.35);color:#ffb4b4;border-radius:6px;font-size:'+fInfo+';line-height:1.5;font-weight:700;">'+saveState.message+'</div>':"";
  const saveOverlay=saveState?.status==="saving"?'<div style="position:absolute;inset:0;z-index:20;background:rgba(10,10,12,.58);backdrop-filter:blur(1px);display:flex;align-items:center;justify-content:center;pointer-events:auto;"><div style="padding:12px 18px;background:rgba(0,0,0,.72);border:1px solid rgba(212,160,23,.45);border-radius:8px;color:#d4a017;font-size:'+fInfo+';font-weight:900;letter-spacing:.04em;">\u4fdd\u5b58\u4e2d...</div></div>':"";
  let html='<div style="position:relative;display:flex;flex-direction:column;height:100%;min-height:0;">'
// HEADER
+'<div style="flex-shrink:0;padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,.07);margin-bottom:8px;">'
+'<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap;">'
+'<h3 style="font-family:\'Cormorant Garamond\',serif;font-size:'+fTbl+';color:#d4a017;margin:0;">'+tl+'</h3>'
+(isV(at)?'<span class="tag tv2">VIP</span>':"")
+'<span style="font-size:'+fInfo+';color:#e8dcc8;font-weight:600;">'+POS_CHARGES.tableGuestCount(s)+'名</span>'
+(hasDh?'<span style="background:rgba(255,160,0,.18);border:1px solid #ffa000;color:#ffa000;border-radius:4px;padding:1px 6px;font-size:'+fColH+';font-weight:700;">同伴</span>':"")
+'<button class="btn" onclick="om(\'add-set\')" style="'+btnSm+'background:rgba(212,160,23,.12);border:1px solid rgba(212,160,23,.3);color:#d4a017;">人数追加</button>'
+'<button class="btn" onclick="tryExt()" style="'+btnSm+'background:rgba(56,189,248,.08);border:1px solid rgba(56,189,248,.25);color:#38bdf8;">次セット人数</button>'
+'<span style="font-size:'+fColH+';color:'+(hn.length?'#ff4444':'#555')+'">'+(hn.length?'本指名 '+hn.join('・'):'フリー')+'</span>'
+'<button class="btn" onclick="om(\'add-hon\')" style="'+btnSm+'background:rgba(212,160,23,.12);border:1px solid rgba(212,160,23,.3);color:#d4a017;">本指名追加</button>'
+'<button class="btn" onclick="om(\'tc\')" style="'+btnSm+'background:rgba(0,200,255,.08);border:1px solid rgba(0,200,255,.25);color:#38bdf8;">TC</button>'
+'<button class="btn" onclick="closeFloorDetail()" style="width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);color:#888;font-size:15px;margin-left:auto;flex-shrink:0;touch-action:manipulation;">×</button>'
+'</div>'
+'<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;">'
+'<span id="fom-starttime" style="font-size:'+fMeta+';color:#888;">'+timeStr+'</span>'
+'<span id="fom-timer" style="font-size:'+fTimer+';font-family:monospace;font-weight:700;color:'+tc3+';" class="'+(urg||ovr?'urg':'')+'">'+td+'</span>'
+'<button class="btn" onclick="etv=new Date(S.sessions[at].startTime).toTimeString().slice(0,5);om(\'et\')" style="padding:3px 10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:4px;font-size:'+fColH+';touch-action:manipulation;">時刻変更</button>'
+'</div>'
+'<input type="text" class="ip" placeholder="備考（タップして編集）" maxlength="40" value="'+(s.note||'')+'" oninput="S.sessions[at]&&(S.sessions[at].note=this.value)" onblur="saveNoteInline(this.value)" style="font-size:'+fMeta+';color:#ffa500;height:28px;padding:2px 10px;border-color:rgba(255,165,0,.2);background:rgba(255,165,0,.04);">'
+(bn.length?'<div style="margin-top:5px;display:flex;gap:4px;flex-wrap:wrap;">'+bn.map(n=>'<span style="font-size:'+fColH+';color:#4ade80;background:rgba(74,222,128,.08);border:1px solid rgba(74,222,128,.2);border-radius:3px;padding:1px 6px;">場 '+n+'</span>').join('')+'</div>':"")
+'</div>'
+saveWarn
// CENTER 3-COLUMN — 注文済みアイテム + 詳細ボタン
+'<div style="flex:1;overflow:hidden;margin-bottom:8px;min-height:0;">'
+'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;height:100%;">'
// SET column
+'<div class="glass" style="border-radius:6px;padding:'+colPad+';display:flex;flex-direction:column;min-height:0;">'
+'<div style="font-size:'+fColH+';color:#d4a017;letter-spacing:.1em;margin-bottom:6px;font-weight:700;flex-shrink:0;">SET</div>'
+colItems(setItems,'#d4a017')
+'<button class="btn" onclick="om(\'setDetail\')" style="'+dtSt+'">詳細'+(setCount?' ('+setCount+')':'')+'</button>'
+'</div>'
// GUEST column
+'<div class="glass" style="border-radius:6px;padding:'+colPad+';display:flex;flex-direction:column;min-height:0;">'
+'<div style="font-size:'+fColH+';color:#38bdf8;letter-spacing:.1em;margin-bottom:6px;font-weight:700;flex-shrink:0;">GUEST</div>'
+colItems(guestItems,'#38bdf8')
+'<button class="btn" onclick="om(\'guestDetail\')" style="'+dtSt+'">詳細'+(guestCount?' ('+guestCount+')':'')+'</button>'
+'</div>'
// CAST column
+'<div class="glass" style="border-radius:6px;padding:'+colPad+';display:flex;flex-direction:column;min-height:0;">'
+'<div style="font-size:'+fColH+';color:#a78bfa;letter-spacing:.1em;margin-bottom:6px;font-weight:700;flex-shrink:0;">CAST</div>'
+colItems(castItems,'#a78bfa')
+'<button class="btn" onclick="om(\'castDetail\')" style="'+dtSt+'">詳細'+(castCount?' ('+castCount+')':'')+'</button>'
+'</div>'
+'</div></div>';
// BOTTOM
const _isAdmin=posIsOp()&&sessionStorage.getItem(posAdminStorageKey())==="1";
html+='<div style="flex-shrink:0;display:flex;align-items:center;gap:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,.06);">'
+'<div style="flex:1;"><div style="font-size:'+fColH+';color:#666;margin-bottom:2px;">合計</div>'
+'<div style="font-size:'+fTotal+';font-weight:700;color:#d4a017;" id="fom-total">'+pAmt(total)+'</div></div>'
+'<button class="btn gbg" onclick="om(\'co\')" style="padding:'+bPad+';font-size:'+bFs+';font-weight:700;border-radius:6px;touch-action:manipulation;">会計</button>'
+'<button class="btn" onclick="openEstimate()" style="padding:'+bPad+';background:rgba(255,215,0,.08);border:1px solid rgba(255,215,0,.25);color:#ffd700;border-radius:6px;font-size:'+bFs+';font-weight:700;touch-action:manipulation;">概算</button>'
+'<button class="btn" onclick="om(\'disc\')" style="padding:'+bPad+';background:rgba(255,80,80,.1);border:1px solid rgba(255,80,80,.3);color:#ff6b6b;border-radius:6px;font-size:'+bFs+';font-weight:700;touch-action:manipulation;">割引</button>'
+(_isAdmin?'<button class="btn" onclick="om(\'deleteSession\')" style="padding:'+bPad+';background:rgba(255,30,30,.12);border:1px solid rgba(255,30,30,.35);color:#ff4444;border-radius:6px;font-size:'+bFs+';font-weight:700;touch-action:manipulation;">削除</button>':'')
+'</div>'
+saveOverlay
+'</div>'
return html;
}

// ===== HOME & 営業日管理 =====
function rHome(){
  if(!posIsOp())return posLimitedHome();
  const active=S.activeBizDay?S.bizDays[S.activeBizDay]:null;
  let html='<div class="pos-home" style="max-width:480px;margin:0 auto;padding-top:32px;">';
  html+='<div style="text-align:center;margin-bottom:40px;">';
  html+='<div class="pos-home-title">営業管理</div>';
  html+='</div>';

  if(active){
// 営業中
html+='<div class="glass" style="border-radius:12px;padding:20px;margin-bottom:20px;text-align:center;border-color:rgba(212,160,23,.3);">';
html+='<div style="font-size:11px;color:#d4a017;letter-spacing:.15em;margin-bottom:6px;">営業中</div>';
html+='<div style="font-size:28px;font-weight:700;color:#e8dcc8;margin-bottom:4px;">'+active.date+'</div>';
html+='<div style="font-size:12px;color:#888;">開始: '+new Date(active.startedAt).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"})+'</div>';
html+='</div>';
// 当日の売上サマリー
// 営業中の会計履歴はS.historyが最新。active.historyは営業終了時の保存用スナップショット。
const todaySales=(S.history||[]).reduce((a,h)=>a+h.total,0);
const pendingSales=Object.values(S.sessions).reduce((a,s)=>a+ct(s).total,0);
html+='<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:20px;">';
html+='<div style="text-align:center;padding:12px;background:rgba(74,222,128,.06);border:1px solid rgba(74,222,128,.15);border-radius:8px;"><div style="font-size:10px;color:#888;margin-bottom:4px;">会計済み</div><div style="font-size:15px;font-weight:700;color:#4ade80;">'+pAmt(todaySales)+'</div></div>';
html+='<div style="text-align:center;padding:12px;background:rgba(255,165,0,.06);border:1px solid rgba(255,165,0,.15);border-radius:8px;"><div style="font-size:10px;color:#888;margin-bottom:4px;">未収</div><div style="font-size:15px;font-weight:700;color:#ffa500;">'+pAmt(pendingSales)+'</div></div>';
html+='<div style="text-align:center;padding:12px;background:rgba(212,160,23,.06);border:1px solid rgba(212,160,23,.15);border-radius:8px;"><div style="font-size:10px;color:#888;margin-bottom:4px;">合計見込み</div><div style="font-size:15px;font-weight:700;color:#d4a017;">'+pAmt(todaySales+pendingSales)+'</div></div>';
html+='</div>';
// フロアへ
html+='<button class="btn gbg" onclick="sv(\'floor\')" style="width:100%;padding:16px;font-size:18px;font-weight:700;border-radius:10px;margin-bottom:12px;touch-action:manipulation;">フロアへ</button>';
html+='<button class="btn" onclick="sv(\'histlog\')" style="width:100%;padding:12px;font-size:14px;font-weight:700;border-radius:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;margin-bottom:12px;touch-action:manipulation;">過去の営業履歴</button>';
html+='<button class="btn" onclick="om(\'endBizDay\')" style="width:100%;padding:14px;font-size:15px;font-weight:700;border-radius:10px;background:rgba(255,80,80,.1);border:1px solid rgba(255,80,80,.3);color:#ff6b6b;touch-action:manipulation;">営業終了</button>';
  } else {
// 未営業
html+='<div style="text-align:center;margin-bottom:32px;">';
html+='<div style="font-size:13px;color:#555;margin-bottom:4px;">現在営業中の日はありません</div>';
html+='</div>';
html+='<button class="btn gbg" onclick="om(\'startBizDay\')" style="width:100%;padding:18px;font-size:18px;font-weight:700;border-radius:10px;margin-bottom:16px;touch-action:manipulation;">営業を開始する</button>';
html+='<button class="btn" onclick="sv(\'histlog\')" style="width:100%;padding:14px;font-size:15px;font-weight:700;border-radius:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;touch-action:manipulation;">過去の営業履歴</button>';
  }
  html+='</div>';
  return html;
}

function rHistLog(){
  const listState=lazyDataState.bizDayList;
  const days=(listState.ids||[]).map(id=>S.bizDaySummaries?.[id]).filter(Boolean);
  let html='<div style="max-width:720px;margin:0 auto;">';
  html+='<div style="display:flex;align-items:center;gap:12px;margin-bottom:20px;">';
  html+='<button class="btn" onclick="sv(\'home\')" style="font-size:12px;color:#888;padding:4px 0;background:none;">← ホーム</button>';
  html+='<h2 style="font-family:\'Cormorant Garamond\',serif;font-size:22px;color:#d4a017;">過去の営業履歴</h2>';
  html+='</div>';
  if(!days.length){html+='<div style="color:#555;font-size:14px;">履歴がありません</div></div>';return html;}
  days.forEach(day=>{
const sales=Number(day.sales)||0;
const exp=expandedHist["day_"+day.id];
html+='<div class="glass" style="border-radius:8px;margin-bottom:10px;overflow:hidden;">';
// ヘッダー行
html+='<div style="padding:14px 16px;display:flex;justify-content:space-between;align-items:center;">';
html+='<div data-dayid="'+day.id+'" onclick="togglePastBizDay(this.dataset.dayid)" style="flex:1;cursor:pointer;">';
html+='<div style="font-size:16px;font-weight:700;color:#e8dcc8;">'+day.date+'</div>';
html+='<div style="font-size:11px;color:#666;margin-top:2px;">'+new Date(day.startedAt).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"})+(day.endedAt?' 〜 '+new Date(day.endedAt).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}):' 〜 営業中')+'</div>';
html+='</div>';
html+='<div style="display:flex;align-items:center;gap:8px;">';
html+='<span style="font-size:15px;font-weight:700;color:#d4a017;">'+pAmt(sales)+'</span>';
html+='<button class="btn" data-dayid="'+day.id+'" onclick="event.stopPropagation();openPastBizDayModal(\'loadBizDayConfirm\',this.dataset.dayid)" style="padding:4px 10px;background:rgba(56,189,248,.08);border:1px solid rgba(56,189,248,.2);color:#38bdf8;border-radius:4px;font-size:11px;touch-action:manipulation;">読み込み</button>';
html+='<button class="btn" data-dayid="'+day.id+'" onclick="event.stopPropagation();openPastBizDayModal(\'deleteBizDay\',this.dataset.dayid)" style="padding:4px 10px;background:rgba(255,80,80,.1);border:1px solid rgba(255,80,80,.2);color:#ff6b6b;border-radius:4px;font-size:11px;touch-action:manipulation;">削除</button>';
html+='<span data-dayid="'+day.id+'" onclick="event.stopPropagation();togglePastBizDay(this.dataset.dayid)" style="color:#555;font-size:16px;cursor:pointer;padding:4px;">'+(exp?"▲":"▼")+'</span>';
html+='</div></div>';
if(exp&&S.bizDays?.[day.id]){html+=rDayDetail(S.bizDays[day.id]);}
html+='</div>';
  });
  if(listState.hasMore)html+='<button class="btn" onclick="loadMoreBizDayHistory()" style="width:100%;padding:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#aaa;border-radius:6px;font-size:13px;">さらに読み込む</button>';
  html+='</div>';
  return html;
}


function pastAssignSessionKey(day,a){
  const hist=day?.history||[];
  if(a.sessionId!=null)return String(a.tableId||"")+"::"+String(a.sessionId);
  const rec=hist.find(h=>String(h.tableId||"")===String(a.tableId||"")&&Number(a.startTime||0)>=(Number(h.startTime||0)-60000)&&Number(a.startTime||0)<=((Number(h.endTime||0)||Number(h.startTime||0))+60000));
  return String(a.tableId||"")+"::"+String(rec?.startTime||a.startTime||a.id||"unknown");
}
function findPastAssignHistRec(day,tableId,sessionId,assigns){
  const hist=day?.history||[];
  let rec=hist.find(h=>String(h.tableId||"")===String(tableId||"")&&String(h.startTime||"")===String(sessionId||""));
  if(rec)return rec;
  const first=assigns?.[0];
  if(!first)return null;
  return hist.find(h=>String(h.tableId||"")===String(tableId||"")&&Number(first.startTime||0)>=(Number(h.startTime||0)-60000)&&Number(first.startTime||0)<=((Number(h.endTime||0)||Number(h.startTime||0))+60000))||null;
}
function rPastAssignHistory(day){
  const allA=Object.values(day?.assignments||{}).filter(Boolean).sort((a,b)=>(a.startTime||0)-(b.startTime||0));
  if(!allA.length)return "";
  const groups={};
  allA.forEach(a=>{
    const key=pastAssignSessionKey(day,a);
    if(!groups[key])groups[key]={tableId:a.tableId,sessionId:a.sessionId||null,assigns:[]};
    groups[key].assigns.push(a);
  });
  const sessions=Object.values(groups).sort((a,b)=>{
    const ta=a.assigns[0]?.sessionId||a.assigns[0]?.startTime||0;
    const tb=b.assigns[0]?.sessionId||b.assigns[0]?.startTime||0;
    return ta-tb;
  });
  const areaTypes=[
    {key:"hon",label:"\u672c\u6307\u540d",col:"#ff4444",types:["hon"]},
    {key:"free",label:"\u30d5\u30ea\u30fc",col:"#38bdf8",types:["free","harem"]},
    {key:"help",label:"\u30d8\u30eb\u30d7",col:"#e8dcc8",types:["help"]},
    {key:"banai",label:"\u5834\u5185\u6307\u540d",col:"#4ade80",types:["banai"]}
  ];
  let html='<div class="st" style="margin-top:14px;margin-bottom:10px;">\u4ed8\u3051\u56de\u3057\u5c65\u6b74 ('+allA.length+'\u4ef6)</div>';
  sessions.forEach(group=>{
    const assigns=group.assigns.sort((a,b)=>(a.startTime||0)-(b.startTime||0));
    const table=S.tables.find(t=>String(t.id)===String(group.tableId));
    const histRec=findPastAssignHistRec(day,group.tableId,group.sessionId,assigns);
    const sessionTs=histRec?.startTime||assigns[0]?.sessionId||assigns[0]?.startTime;
    const inTime=sessionTs?new Date(sessionTs).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}):"--:--";
    const guests=histRec?.receiptGuests??histRec?.guests??"?";
    const honNames=histRec?(histRec.items||[]).filter(i=>i.isHonShimei).map(itemCastName).filter(Boolean):[];
    const banaiNames=histRec?(histRec.items||[]).filter(i=>i.isBanaiShimei).map(itemCastName).filter(Boolean):[];
    html+='<div class="glass" style="border-radius:8px;margin-bottom:10px;overflow:hidden;border:1px solid rgba(255,255,255,.08);">';
    html+='<div style="padding:9px 12px;background:rgba(212,160,23,.06);border-bottom:1px solid rgba(212,160,23,.18);display:flex;align-items:center;flex-wrap:wrap;gap:7px;">';
    html+='<span style="font-size:14px;font-weight:700;color:#d4a017;">'+(table?.label||group.tableId||"\u30c6\u30fc\u30d6\u30eb\u4e0d\u660e")+'</span>';
    if(histRec?.note)html+='<span style="font-size:11px;color:#ffa500;">'+histRec.note+'</span>';
    html+='<span style="font-size:11px;color:#888;">'+inTime+'</span>';
    html+='<span style="font-size:11px;color:#aaa;">'+guests+'\u540d</span>';
    if(honNames.length)html+='<span style="font-size:10px;color:#ff4444;background:rgba(255,68,68,.1);padding:1px 6px;border-radius:8px;">\u672c: '+honNames.join("\u30fb")+'</span>';
    if(banaiNames.length)html+='<span style="font-size:10px;color:#4ade80;background:rgba(74,222,128,.1);padding:1px 6px;border-radius:8px;">\u5834: '+banaiNames.join("\u30fb")+'</span>';
    if(histRec)html+='<span data-hid="'+histRec.id+'" onclick="event.stopPropagation();window._viewHistRec=_findHistRec(Number(this.dataset.hid));window._histDetailBack=null;if(window._viewHistRec){md=\'viewHistDetail\';rModal();}" style="margin-left:auto;font-size:10px;color:#d4a017;padding:1px 7px;border:1px solid rgba(212,160,23,.35);border-radius:3px;cursor:pointer;">\u4f1d\u7968\u8a73\u7d30</span>';
    html+='</div>';
    areaTypes.forEach(area=>{
      const aItems=assigns.filter(a=>area.types.includes(a.type));
      if(!aItems.length)return;
      html+='<div style="padding:6px 12px 2px;">';
      html+='<div style="font-size:10px;font-weight:700;color:'+area.col+';padding:3px 8px;background:'+area.col+'12;border-left:2px solid '+area.col+';border-radius:0 3px 3px 0;margin-bottom:4px;">'+area.label+' ('+aItems.length+'\u4ef6)</div>';
      aItems.forEach(a=>{
        const sT=a.startTime?new Date(a.startTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}):"--:--";
        const eT=a.endTime?new Date(a.endTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}):"\u672a\u7d42\u4e86";
        const dur=a.endTime&&a.startTime?fmtDur(a.endTime-a.startTime):"";
        html+='<div style="display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.03);">';
        html+='<span style="font-size:13px;font-weight:700;color:#e8dcc8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+(a.castName||"\u540d\u524d\u306a\u3057")+'</span>';
        html+='<span style="font-size:11px;color:#888;white-space:nowrap;text-align:right;">'+sT+' \u2192 '+eT+(dur?' <span style="color:#555;">('+dur+')</span>':"")+'</span>';
        html+='</div>';
      });
      html+='</div>';
    });
    html+='</div>';
  });
  return html;
}

function rDayDetail(day){
  let html='<div style="padding:16px;border-top:1px solid rgba(255,255,255,.08);">';
  // 売上
  const hist=[...(day.history||[])].sort((a,b)=>a.startTime-b.startTime);
  const sales=hist.reduce((a,h)=>a+h.total,0);
  html+='<div class="st" style="margin-bottom:10px;">売上 ('+hist.length+'件 合計 '+pAmt(sales)+')</div>';
  hist.forEach(h=>{
const honN=(h.items||[]).filter(i=>i.isHonShimei).map(itemCastName).filter(Boolean);
const banN=(h.items||[]).filter(i=>i.isBanaiShimei).map(itemCastName).filter(Boolean);
html+='<div data-hid="'+h.id+'" onclick="window._viewHistRec=_findHistRec(Number(this.dataset.hid));window._histDetailBack=null;if(window._viewHistRec){md=\'viewHistDetail\';rModal();}" style="padding:7px 0;border-bottom:1px solid rgba(255,255,255,.04);display:flex;flex-wrap:wrap;align-items:center;gap:5px;cursor:pointer;">';
html+='<span style="font-size:13px;font-weight:700;color:#d4a017;">'+h.tableLabel+'</span>';
html+='<span style="font-size:12px;color:#aaa;">'+gmsGuestCount(h)+'名</span>';
if(h.note)html+='<span style="font-size:11px;color:#ffa500;background:rgba(255,165,0,.1);padding:1px 6px;border-radius:8px;">'+h.note+'</span>';
if(honN.length)html+='<span style="font-size:10px;color:#ff4444;background:rgba(255,68,68,.1);padding:1px 6px;border-radius:8px;">本: '+honN.join("・")+'</span>';
if(banN.length)html+='<span style="font-size:10px;color:#4ade80;background:rgba(74,222,128,.1);padding:1px 6px;border-radius:8px;">場: '+banN.join("・")+'</span>';
html+='<span style="margin-left:auto;font-size:12px;color:#d4a017aa;">'+pAmt(h.total)+'</span>';
html+='<span style="font-size:10px;color:#d4a017;padding:1px 6px;border:1px solid rgba(212,160,23,.3);border-radius:3px;flex-shrink:0;">明細 ▶</span>';
html+='</div>';
  });
  // 出退勤
  const shifts=Object.values(day.shifts||{});
  if(shifts.length){
html+='<div class="st" style="margin-top:14px;margin-bottom:10px;">出退勤 ('+shifts.length+'名)</div>';
shifts.sort((a,b)=>a.clockIn-b.clockIn).forEach(sh=>{
  const inT=new Date(sh.clockIn).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
  const outT=sh.clockOut?new Date(sh.clockOut).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}):"退勤なし";
  const dur=sh.clockOut?fmtDur(sh.clockOut-sh.clockIn):"";
  const durStr=dur?"("+dur+")":"";
  html+='<div class="ir" style="font-size:13px;"><span style="color:#bbb;">'+sh.castName+'</span><span style="color:#888;">'+inT+' → '+outT+' '+durStr+'</span></div>';
});
  }
  html+=rPastAssignHistory(day);
  // CSV出力ボタン
  const gmsMeta=gmsGetExportMeta(day.date||day.id);
  const hasGmsSubmission=!!(gmsMeta&&gmsMeta.schemaVersion===3&&gmsMeta.submissionId&&gmsMeta.payload);
  const targetEditableCount=hist.filter(record=>gmsTargetEntries(record).length).length;
  html+='<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;">';
  html+='<button class="btn" data-dayid="'+day.id+'" onclick="exportDayCSV(this.dataset.dayid)" style="padding:8px 16px;background:rgba(74,222,128,.1);border:1px solid rgba(74,222,128,.25);color:#4ade80;border-radius:4px;font-size:12px;font-weight:600;touch-action:manipulation;">CSV出力</button>';
  if(targetEditableCount&&day.id!==S.activeBizDay)html+='<button class="btn" data-dayid="'+day.id+'" onclick="openGmsTargetDayEdit(this.dataset.dayid)" style="padding:8px 16px;background:rgba(167,139,250,.1);border:1px solid rgba(167,139,250,.3);color:#a78bfa;border-radius:4px;font-size:12px;font-weight:700;touch-action:manipulation;">同伴・ボトル対象修正</button>';
  html+='<button class="btn" data-dayid="'+day.id+'" onclick="exportGmsClosingJSON(this.dataset.dayid,false)" style="padding:8px 16px;background:rgba(56,189,248,.1);border:1px solid rgba(56,189,248,.25);color:#0284c7;border-radius:4px;font-size:12px;font-weight:700;touch-action:manipulation;">'+(hasGmsSubmission?'GMS取込JSON再確認':'GMS取込JSON')+'</button>';
  if(hasGmsSubmission)html+='<button class="btn" data-dayid="'+day.id+'" onclick="rebuildUnsubmittedGmsClosingJSON(this.dataset.dayid)" style="padding:8px 16px;background:rgba(56,189,248,.06);border:1px solid rgba(56,189,248,.25);color:#0284c7;border-radius:4px;font-size:12px;font-weight:700;touch-action:manipulation;">未送信JSONの作り直し</button>';
  html+='<button class="btn" data-dayid="'+day.id+'" onclick="exportGmsClosingJSON(this.dataset.dayid,true)" '+(hasGmsSubmission?'':'disabled title="通常版の出力履歴がありません"')+' style="padding:8px 16px;background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.25);color:#d97706;border-radius:4px;font-size:12px;font-weight:700;touch-action:manipulation;'+(hasGmsSubmission?'':'opacity:.4;cursor:not-allowed;')+'">\u8a02\u6b63\u7248JSON</button>';
  html+='</div>';
  html+='</div>';
  return html;
}

function closedBizDayConflictMessage(){
  return "対象の営業履歴が他端末で更新されています。履歴画面を閉じて最新データを読み込み直してから再実行してください。";
}
function closedBizDaySaveErrorMessage(error){
  if(error?.userMessage)return error.userMessage;
  if(isFirebasePermissionDenied(error))return "Firebaseの書込権限を確認できませんでした。ログイン状態とこの端末の利用権限を確認してください。";
  return "Firebaseへ保存できませんでした。接続状態を確認し、履歴画面を読み込み直してから再実行してください。";
}
function syncScopedBizDays(root,ids){
  ids.forEach(id=>{
    const day=cloneData(root?.bizDays?.[id]||null);
    if(day)S.bizDays={...(S.bizDays||{}),[id]:day};else delete S.bizDays[id];
    updateRemoteHash("bizDays/"+id,day);
  });
  return S.bizDays;
}
async function guardedReplaceClosedBizDay(dayId,expectedDay,nextDay){
  const id=String(dayId||"");
  if(!id)throw Object.assign(new Error("business day is required"),{userMessage:"対象の営業日を確認できません。"});
  const result=await guardedCheckedNodeUpdate(
    {[FB_ROOT+"/bizDays/"+id]:cloneData(nextDay),[FB_ROOT+"/bizDaySummaries/"+id]:nextDay?bizDaySummary(nextDay,id):null},
    root=>{
      if(String(root.activeBizDay||"")===id)return{ok:false,message:"営業中の日は変更できません。営業終了後に再実行してください。"};
      const remote=getPathValue(root,"bizDays/"+id);
      if(!sameFirebaseValue(remote,expectedDay))return{ok:false,message:closedBizDayConflictMessage()};
      return{ok:true};
    },{expectedRecords:{["bizDays/"+id]:expectedDay}}
  );
  const days=syncScopedBizDays(result,[id]);
  if(nextDay)S.bizDaySummaries={...(S.bizDaySummaries||{}),[id]:bizDaySummary(days[id],id)};
  else{
    if(S.bizDaySummaries)delete S.bizDaySummaries[id];
    lazyDataState.bizDayList.ids=lazyDataState.bizDayList.ids.filter(value=>value!==id);
  }
  sbs(true,"同期済み ✓");
  return days[id]||null;
}
async function guardedMoveClosedBizDay(dayId,expectedDay,newDayId,nextDay){
  const oldId=String(dayId||""),newId=String(newDayId||"");
  if(!oldId||!newId)throw Object.assign(new Error("business day is required"),{userMessage:"変更前後の営業日を確認できません。"});
  if(oldId===newId)return guardedReplaceClosedBizDay(oldId,expectedDay,nextDay);
  const result=await guardedCheckedNodeUpdate(
    {
      [FB_ROOT+"/bizDays/"+oldId]:null,[FB_ROOT+"/bizDays/"+newId]:cloneData(nextDay),
      [FB_ROOT+"/bizDaySummaries/"+oldId]:null,[FB_ROOT+"/bizDaySummaries/"+newId]:bizDaySummary(nextDay,newId)
    },
    root=>{
      const active=String(root.activeBizDay||"");
      if(active===oldId||active===newId)return{ok:false,message:"営業中の日付へは変更できません。営業終了後に再実行してください。"};
      if(!sameFirebaseValue(getPathValue(root,"bizDays/"+oldId),expectedDay))return{ok:false,message:closedBizDayConflictMessage()};
      if(getPathValue(root,"bizDays/"+newId)!=null)return{ok:false,message:"変更先の日付には既に営業履歴があります。別の日付を指定してください。"};
      return{ok:true};
    },{expectedRecords:{["bizDays/"+oldId]:expectedDay,["bizDays/"+newId]:null}}
  );
  const days=syncScopedBizDays(result,[oldId,newId]);
  if(S.bizDaySummaries)delete S.bizDaySummaries[oldId];
  S.bizDaySummaries={...(S.bizDaySummaries||{}),[newId]:bizDaySummary(days[newId],newId)};
  lazyDataState.bizDayList.ids=lazyDataState.bizDayList.ids.map(value=>value===oldId?newId:value).sort((a,b)=>String(b).localeCompare(String(a)));
  sbs(true,"同期済み ✓");
  return days[newId]||null;
}
async function confirmDeleteBizDay(dayId){
  const day=S.bizDays[dayId];if(!day)return;
  try{
    const result=await withDataOperation("bizDay:"+dayId,()=>guardedReplaceClosedBizDay(dayId,cloneData(day),null));
    if(result===false)return;
    closeM();render();
  }catch(error){
    console.error("営業履歴の削除に失敗しました",error);
    sbs(false,"保存エラー");
    alert("営業履歴を削除できませんでした。\n\n"+closedBizDaySaveErrorMessage(error));
  }
}
async function saveBizDayEdit(dayId){
  const day=S.bizDays[dayId];if(!day)return;
  const dateEl=document.getElementById("edit-biz-date");
  const newDate=String(dateEl?.value||day.date||dayId);
  if(newDate===String(day.date||dayId)){closeM();render();return;}
  const newDay={...cloneData(day),id:newDate,date:newDate};
  try{
    const result=await withDataOperation("bizDay:"+dayId,()=>guardedMoveClosedBizDay(dayId,cloneData(day),newDate,newDay));
    if(result===false)return;
    closeM();render();
  }catch(error){
    console.error("営業日の変更に失敗しました",error);
    sbs(false,"保存エラー");
    alert("営業日を変更できませんでした。\n\n"+closedBizDaySaveErrorMessage(error));
  }
}
async function deleteBizDayHist(dayId,idx){
  const day=S.bizDays[dayId];if(!day)return;
  const nextDay={...cloneData(day),history:(day.history||[]).filter((_,i)=>i!==idx)};
  try{
    const result=await withDataOperation("bizDay:"+dayId,()=>guardedReplaceClosedBizDay(dayId,cloneData(day),nextDay));
    if(result===false)return;
    md="editBizDay_"+dayId;rModal();render();
  }catch(error){
    console.error("会計履歴の削除に失敗しました",error);
    sbs(false,"保存エラー");
    alert("会計履歴を削除できませんでした。\n\n"+closedBizDaySaveErrorMessage(error));
  }
}

function gmsEscapeHtml(value){return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);}
function buildDohanChargeItems(casts,price,stamp){
  return(casts||[]).map((cast,index)=>({id:"dh_"+String(cast.id)+"_"+String(stamp||Date.now())+"_"+index,label:"同伴料",price:Number(price)||0,qty:1,category:"dohan",castId:cast.id,castName:cast.name,backTargetCastIds:[String(cast.id)],backTargetCastNames:[cast.name],backType:"dohan",backAllocation:"single"}));
}
function gmsDohanEligibleCastIds(items){
  return gmsUniqueStrings((items||[]).filter(item=>item?.isHonShimei).map(item=>item.castId));
}
function gmsTargetEntries(record){
  const items=record?.items||[];
  const dohanIndexes=[],bottles=[];
  let dohanCount=0;
  items.forEach((item,index)=>{
    const category=gmsItemCategory(item);
    if(category==="dohan"){
      dohanIndexes.push(index);
      dohanCount+=Math.max(1,Math.floor(Number(item.qty)||1));
    }else if((category==="champagneWine"||category==="keepBottle")&&Number(item.price)*Math.max(1,Number(item.qty)||1)>=1){
      const eligibleCastIds=gmsBottleBackEligibleCastIds(items,index);
      if(eligibleCastIds.length)bottles.push({key:"item_"+index,category,itemIndexes:[index],requiredCount:eligibleCastIds.length,eligibleCastIds,label:String(item.label||"ボトル"),amount:Number(item.price)*Math.max(1,Number(item.qty)||1)});
    }
  });
  const dohanEligibleCastIds=gmsDohanEligibleCastIds(items);
  return[...(dohanIndexes.length?[{key:"dohan",category:"dohan",itemIndexes:dohanIndexes,requiredCount:dohanCount,eligibleCastIds:dohanEligibleCastIds,label:"同伴料",amount:dohanIndexes.reduce((sum,index)=>sum+Number(items[index]?.price||0)*Math.max(1,Number(items[index]?.qty)||1),0)}]:[]),...bottles];
}
function gmsTargetSelectionComplete(entry,ids){
  const selected=gmsUniqueStrings(ids||[]);
  if(entry?.category!=="dohan")return gmsSameStringSet(selected,entry?.eligibleCastIds||[]);
  const eligible=gmsUniqueStrings(entry?.eligibleCastIds||[]);
  return selected.length===entry.requiredCount&&selected.every(id=>eligible.includes(id));
}
function gmsTargetCandidates(day,record){
  const candidates=new Map();
  const add=row=>{
    const id=String(row?.castId??row?.id??"").trim();
    const name=String(row?.castName||row?.name||"").trim();
    if(!id||!name)return;
    if(!candidates.has(id))candidates.set(id,{id,name,castType:normalizeCastType(row?.castType,row?.isTrial,row?.status)});
  };
  (day?.rosterSnapshot?.casts||[]).forEach(add);
  Object.values(day?.shifts||{}).forEach(add);
  Object.values(day?.assignments||{}).forEach(add);
  const lifecycle=(S.castLifecycleLogs||{})[day?.date||day?.id]||{};
  ["enteredCasts","exitedCasts","trialCasts"].forEach(key=>(lifecycle[key]||[]).forEach(add));
  (record?.items||[]).forEach(item=>{
    const ids=gmsUniqueStrings(item?.backTargetCastIds||[]),names=Array.isArray(item?.backTargetCastNames)?item.backTargetCastNames:[];
    ids.forEach((id,index)=>add({castId:id,castName:names[index]||(String(item.castId||"")===id?item.castName:"")}));
    if(item?.castId&&item?.castName)add(item);
    (item?.banaiExtCastIds||[]).forEach(id=>add({castId:id,castName:gmsCastName(id,"")}));
  });
  if(!day?.rosterSnapshot)allCasts().forEach(add);
  return[...candidates.values()].sort((a,b)=>String(a.name).localeCompare(String(b.name),"ja"));
}
function gmsTargetRecordFingerprint(record){
  const basis={
    id:String(record?.id??""),
    tableId:String(record?.tableId??""),
    startTime:Number(record?.startTime)||0,
    items:(record?.items||[]).map(item=>({
      id:String(item?.id??""),label:String(item?.label||""),category:gmsItemCategory(item),
      price:Number(item?.price)||0,qty:Math.max(1,Number(item?.qty)||1),
      castId:item?.isHonShimei||item?.isBanaiShimei?String(item?.castId||""):"",
      isHonShimei:!!item?.isHonShimei,isBanaiShimei:!!item?.isBanaiShimei,
      isExtension:!!item?.isExtension,isBanaiExtension:!!item?.isBanaiExtension,
      banaiExtCastIds:gmsUniqueStrings(item?.banaiExtCastIds||[])
    }))
  };
  return GMS_JSON.sha256Hex(stableJson(basis));
}
function gmsTargetCorrectionKey(record,index){
  const recordId=String(record?.id??"").trim();
  const identity=recordId?"id|"+recordId:["legacy",record?.tableId,record?.startTime,record?.endTime,Number(index)||0].map(value=>String(value??"")).join("|");
  return"tx_"+GMS_JSON.sha256Hex(identity).slice(0,32);
}
function gmsGetTargetCorrection(dayId,record,index){
  return S.gmsTargetCorrections?.[String(dayId)]?.[gmsTargetCorrectionKey(record,index)]||null;
}
function gmsSetTargetCorrectionLocal(dayId,key,value){
  const id=String(dayId),days={...(S.gmsTargetCorrections||{})},day={...(days[id]||{})};
  if(value)day[key]=cloneData(value);else delete day[key];
  if(Object.keys(day).length)days[id]=day;else delete days[id];
  S.gmsTargetCorrections=days;
}
function gmsTargetCandidatesWithCorrection(day,record,correction){
  const candidates=new Map(gmsTargetCandidates(day,record).map(cast=>[String(cast.id),cast]));
  (correction?.casts||[]).forEach(cast=>{
    const id=String(cast?.castId??cast?.id??"").trim(),name=String(cast?.castName||cast?.name||"").trim();
    if(id&&name&&!candidates.has(id))candidates.set(id,{id,name,castType:normalizeCastType(cast.castType,cast.isTrial,cast.status)});
  });
  return[...candidates.values()].sort((a,b)=>String(a.name).localeCompare(String(b.name),"ja"));
}
function gmsInitialTargetSelections(record){
  const selections={};
  gmsTargetEntries(record).forEach(entry=>{
    selections[entry.key]=gmsUniqueStrings(entry.itemIndexes.flatMap(index=>record.items[index]?.backTargetCastIds||[]));
  });
  return selections;
}
function gmsApplyTargetSelections(record,selections,candidates){
  const entries=gmsTargetEntries(record),candidateMap=new Map((candidates||[]).map(c=>[String(c.id),c]));
  const errors=[];
  entries.forEach(entry=>{
    const ids=gmsUniqueStrings(selections?.[entry.key]||[]);
    const missing=ids.filter(id=>!candidateMap.has(id));
    if(missing.length)errors.push(entry.label+"の対象キャストを確認できません: "+missing.join(", "));
    if(entry.category==="dohan"){
      const eligible=gmsUniqueStrings(entry.eligibleCastIds||[]),outside=ids.filter(id=>!eligible.includes(id));
      if(!eligible.length)errors.push("同伴料がありますが、本指名キャストを確認できません。本指名内容を確認してください");
      if(outside.length)errors.push("同伴対象は本指名キャストだけ選択できます: "+outside.map(id=>candidateMap.get(id)?.name||id).join("、"));
      if(ids.length!==entry.requiredCount)errors.push("同伴料は"+entry.requiredCount+"本のため、本指名キャストから同伴した"+entry.requiredCount+"名を選択してください（現在"+ids.length+"名）");
    }
    if(entry.category!=="dohan"&&!gmsSameStringSet(ids,entry.eligibleCastIds||[])){
      const eligibleNames=(entry.eligibleCastIds||[]).map(id=>candidateMap.get(String(id))?.name||id);
      errors.push(entry.label+"のボトルバックは売上対象キャスト全員を選択してください: "+eligibleNames.join("、"));
    }
  });
  if(errors.length)return{record:null,errors};
  const entryMap=new Map(entries.map(entry=>[entry.key,entry]));
  const dohanIds=gmsUniqueStrings(selections?.dohan||[]);
  let dohanOffset=0;
  const nextItems=[];
  (record?.items||[]).forEach((source,index)=>{
    const item=cloneData(source),category=gmsItemCategory(item);
    if(category==="dohan"&&entryMap.has("dohan")){
      const count=Math.max(1,Math.floor(Number(item.qty)||1));
      for(let n=0;n<count;n++){
        const target=candidateMap.get(dohanIds[dohanOffset++]);
        nextItems.push({...item,id:count===1?String(item.id||"dh"):String(item.id||"dh")+"_"+String(target.id)+"_"+index+"_"+n,qty:1,category:"dohan",castId:target.id,castName:target.name,backTargetCastIds:[target.id],backTargetCastNames:[target.name],backType:"dohan",backAllocation:"single"});
      }
      return;
    }
    const entry=entryMap.get("item_"+index);
    if(entry){
      const ids=gmsUniqueStrings(selections?.[entry.key]||[]),targets=ids.map(id=>candidateMap.get(id));
      nextItems.push({...item,category:entry.category,castId:targets[0].id,castName:targets[0].name,backTargetCastIds:targets.map(target=>target.id),backTargetCastNames:targets.map(target=>target.name),backType:entry.category,backAllocation:targets.length>1?"equal":"single"});
      return;
    }
    nextItems.push(item);
  });
  return{record:{...cloneData(record),items:nextItems},errors:[]};
}
function gmsApplyStoredTargetCorrection(dayId,day,record,index){
  const correction=gmsGetTargetCorrection(dayId,record,index);
  if(!correction)return{record:cloneData(record),errors:[]};
  if(String(correction.recordFingerprint||"")!==gmsTargetRecordFingerprint(record)){
    return{record:cloneData(record),errors:["会計「"+String(record?.tableLabel||record?.id||index+1)+"」は対象指定の保存後に注文明細が更新されています。対象キャストを設定し直してください"]};
  }
  const candidates=gmsTargetCandidatesWithCorrection(day,record,correction);
  const applied=gmsApplyTargetSelections(record,correction.selections||{},candidates);
  if(applied.errors.length)return{record:cloneData(record),errors:applied.errors.map(error=>"会計「"+String(record?.tableLabel||record?.id||index+1)+"」: "+error)};
  return applied;
}
function gmsEffectiveHistoryResult(dayId){
  const day=S.bizDays?.[dayId];
  if(!day)return{history:[],errors:["出力対象の営業日が見つかりません"]};
  const history=[],errors=[];
  (day.history||[]).forEach((record,index)=>{
    const applied=gmsApplyStoredTargetCorrection(dayId,day,record,index);
    history.push(applied.record);
    errors.push(...applied.errors);
  });
  return{history,errors};
}
function gmsBuildTargetCorrection(dayId,record,index,selections,candidates){
  const normalizedSelections={};
  gmsTargetEntries(record).forEach(entry=>{normalizedSelections[entry.key]=gmsUniqueStrings(selections?.[entry.key]||[]);});
  const candidateMap=new Map((candidates||[]).map(cast=>[String(cast.id),cast]));
  const selectedIds=gmsUniqueStrings(Object.values(normalizedSelections).flat());
  return{
    schemaVersion:1,dayId:String(dayId),transactionId:gmsTargetCorrectionKey(record,index),
    sourceTransactionId:String(record?.id??""),recordFingerprint:gmsTargetRecordFingerprint(record),
    selections:normalizedSelections,
    casts:selectedIds.map(id=>{const cast=candidateMap.get(id);return{castId:id,castName:String(cast?.name||""),castType:normalizeCastType(cast?.castType,cast?.isTrial,cast?.status),isTrial:normalizeCastType(cast?.castType,cast?.isTrial,cast?.status)==="trial"};}),
    updatedAt:Date.now()
  };
}
async function saveGmsTargetCorrection(dayId,record,index,selections,candidates){
  const id=String(dayId||"");
  if(!id)throw Object.assign(new Error("business day is required"),{userMessage:"対象の営業日を確認できません。"});
  if(S.activeBizDay===id)throw Object.assign(new Error("active business day"),{userMessage:"営業中の日は変更できません。営業終了後に再実行してください。"});
  if(!requireFirebaseReady())throw Object.assign(new Error("Firebase is not ready for write"),{userMessage:"Firebaseへ接続できません。接続状態を確認してください。"});
  const historyRef=window._db.ref(FB_ROOT+"/bizDays/"+id+"/history");
  const recordId=record?.id,startTime=Number(record?.startTime)||0;
  let latestSnapshot;
  if(recordId!=null&&String(recordId)!=="")latestSnapshot=await historyRef.orderByChild("id").equalTo(recordId).limitToFirst(2).once("value");
  else if(startTime)latestSnapshot=await historyRef.orderByChild("startTime").equalTo(startTime).limitToFirst(5).once("value");
  else latestSnapshot=await historyRef.child(String(index)).once("value");
  const latestValue=latestSnapshot.val();
  const latestRows=Array.isArray(latestValue)?latestValue.filter(Boolean)
    :latestValue&&typeof latestValue==="object"&&!(latestValue.items||latestValue.id||latestValue.tableId)?Object.values(latestValue).filter(Boolean)
    :latestValue?[latestValue]:[];
  const expectedFingerprint=gmsTargetRecordFingerprint(record);
  const latestRecord=latestRows.find(row=>gmsTargetRecordFingerprint(row)===expectedFingerprint)||null;
  if(!latestRecord){
    const changedRecord=latestRows.find(row=>recordId!=null&&String(row?.id??"")===String(recordId))||latestRows[0]||null;
    if(changedRecord&&S.bizDays?.[id]?.history){
      const localIndex=(S.bizDays[id].history||[]).findIndex(row=>recordId!=null&&String(row?.id??"")===String(recordId));
      if(localIndex>=0)S.bizDays[id].history[localIndex]=cloneData(changedRecord);
    }
    throw Object.assign(new Error("history record changed"),{userMessage:"対象の会計が他端末で更新されています。最新データを読み込みました。内容を確認してから対象キャストを設定し直してください。"});
  }
  const desired=gmsBuildTargetCorrection(id,record,index,selections,candidates),key=desired.transactionId;
  const expected=gmsGetTargetCorrection(id,record,index),expectedRev=Number(expected?._rev)||0;
  let conflict=null;
  const correctionRef=window._db.ref(FB_ROOT+"/gmsTargetCorrections/"+id+"/"+key);
  const nonce=Date.now()+"_"+Math.random().toString(36).slice(2);
  const result=await correctionRef.transaction(remote=>{
    conflict=null;
    const remoteRev=Number(remote?._rev)||0;
    if(remoteRev!==expectedRev){conflict=remote||null;return;}
    return{...cloneData(desired),_rev:remoteRev+1,_nodeWriteVersion:_verNum(APP_VERSION),_nodeWriteNonce:nonce};
  },null,false);
  if(!result.committed){
    gmsSetTargetCorrectionLocal(id,key,conflict);
    throw Object.assign(new Error("target correction conflict"),{userMessage:"対象キャストの指定が他端末で更新されています。最新の指定を読み込みました。内容を確認してから再実行してください。"});
  }
  const saved=result.snapshot.val();
  gmsSetTargetCorrectionLocal(id,key,saved);
  sbs(true,"同期済み ✓");
  return saved;
}
function gmsTargetCorrectionSaveErrorMessage(error){
  if(error?.userMessage)return error.userMessage;
  if(isFirebasePermissionDenied(error))return"対象指定の保存権限を確認できませんでした。POSが最新版であること、ログイン状態、営業終了済みであることを確認してください。";
  return"対象指定をFirebaseへ保存できませんでした。接続状態を確認して、もう一度実行してください。";
}
async function openGmsTargetDayEdit(dayId){
  try{
    const day=await ensureBizDayDetail(dayId);
    if(!day||dayId===S.activeBizDay)return;
    await ensureGmsDayLoaded(day.date||dayId);
    md="editBizDay_"+dayId;rModal();
  }catch(error){console.warn("GMS target data load failed",error);alert("対象データを取得できませんでした。接続状態を確認してください。");}
}
function openGmsTargetEdit(dayId,historyIndex){
  const day=S.bizDays[dayId],index=parseInt(historyIndex,10),record=day?.history?.[index];
  if(!day||dayId===S.activeBizDay||!record){alert("修正対象の会計を確認できません");return;}
  if(!gmsTargetEntries(record).length){alert("この会計には修正対象の同伴料・有料ボトルがありません");return;}
  const applied=gmsApplyStoredTargetCorrection(dayId,day,record,index);
  if(applied.errors.length)alert("保存済みの対象指定をそのまま使用できません。再設定してください。\n\n"+applied.errors.join("\n"));
  gmsTargetEdit={dayId,historyIndex:index,selections:gmsInitialTargetSelections(applied.errors.length?record:applied.record)};
  md="gmsTargetEdit";rModal();
}
function toggleGmsTargetCast(key,castId){
  const day=S.bizDays[gmsTargetEdit.dayId],record=day?.history?.[gmsTargetEdit.historyIndex];
  const entry=gmsTargetEntries(record).find(row=>row.key===String(key));if(!entry)return;
  const id=String(castId),selected=gmsUniqueStrings(gmsTargetEdit.selections[key]||[]);
  if(selected.includes(id))gmsTargetEdit.selections[key]=selected.filter(value=>value!==id);
  else if(!gmsUniqueStrings(entry.eligibleCastIds||[]).includes(id))return;
  else if(entry.category==="dohan"&&selected.length>=entry.requiredCount){alert("同伴料は"+entry.requiredCount+"本です。別のキャストを外してから選択してください。");return;}
  else gmsTargetEdit.selections[key]=[...selected,id];
  rModal();
}
async function saveGmsTargetEdit(){
  const dayId=gmsTargetEdit.dayId,index=gmsTargetEdit.historyIndex,day=S.bizDays[dayId],record=day?.history?.[index];
  if(!day||!record)return;
  const candidates=gmsTargetCandidatesWithCorrection(day,record,gmsGetTargetCorrection(dayId,record,index));
  const applied=gmsApplyTargetSelections(record,gmsTargetEdit.selections,candidates);
  if(applied.errors.length){alert("対象キャストを保存できません。\n\n"+applied.errors.join("\n"));return;}
  try{
    const saved=await withDataOperation("gmsTarget:"+dayId+":"+gmsTargetCorrectionKey(record,index),()=>saveGmsTargetCorrection(dayId,cloneData(record),index,gmsTargetEdit.selections,candidates));
    if(saved===false)return;
  }catch(error){
    console.error("同伴・ボトルバック対象キャストの保存に失敗しました",error);
    sbs(false,"保存エラー");
    alert("対象キャストを保存できませんでした。\n\n"+gmsTargetCorrectionSaveErrorMessage(error));
    return;
  }
  gmsTargetEdit={dayId:null,historyIndex:-1,selections:{}};
  md="editBizDay_"+dayId;rModal();render();
  alert("同伴・ボトルバック対象キャストを保存しました。\n会計金額・決済・指名内容は変更していません。");
}

function historySalesCSV(hist,includeDetails=false){
  const header=["日時","テーブル","人数","小計","割引","税+SC","合計","支払方法",...(includeDetails?["明細"]:[]),"現金金額","カード金額"];
  const rows=hist.map(h=>{
    const {cashTotal,cardTotal}=_paymentBreakdownFromHist([h]);
    const method=cashTotal>0&&cardTotal>0?"現金・カード":cardTotal>0?"カード":cashTotal>0?"現金":(h.splits?.[0]?.method||h.payMethod)==="card"?"カード":"現金";
    const row=[new Date(h.startTime).toLocaleString("ja-JP"),h.tableLabel||"",gmsGuestCount(h),h.subtotal||0,h.discount||0,h.tax||0,h.total||0,method];
    if(includeDetails)row.push((h.items||[]).map(i=>(i.qty>1?i.label+"×"+i.qty:i.label)+"(¥"+fmt(Math.abs(i.price*(i.qty||1)))+")").join("／"));
    return [...row,cashTotal,cardTotal];
  });
  const cell=value=>{
    const text=String(value??"");
    return /[",\r\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;
  };
  return "\uFEFF"+[header,...rows].map(row=>row.map(cell).join(",")).join("\n");
}
function exportDayCSV(dayId){
  const day=S.bizDays[dayId];if(!day)return;
  const hist=day.history||[];
  if(!hist.length){alert("この営業日の売上データがありません");return;}
  const csv=historySalesCSV(hist);
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download="genesis_"+day.date+".csv";a.click();URL.revokeObjectURL(url);
}

function gmsInt(v){return Math.max(0,Math.floor(Number(v)||0));}
function gmsGuestCount(record){return gmsInt(record?.totalGuests??record?.guests);}
function gmsHHMM(ms){return ms?new Date(Math.round(Number(ms)/60000)*60000).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit",hour12:false}):"";}
function gmsMinutes(t){if(!/^\d{2}:\d{2}$/.test(t||""))return null;const[h,m]=t.split(":").map(Number);return h>=0&&h<=23&&m>=0&&m<=59?h*60+m:null;}
function gmsHours(start,end,breakMinutes){
  const s=gmsMinutes(start),e0=gmsMinutes(end);if(s==null||e0==null)return 0;
  let e=e0;if(e<s)e+=1440;
  return Math.round((Math.max(0,e-s-(parseInt(breakMinutes)||0))/60)*100)/100;
}
function gmsPaymentTotals(hist){
  let cash=0,card=0;
  (hist||[]).forEach(h=>{
    if(h.splits&&h.splits.length)h.splits.forEach(sp=>{if(sp.method==="card")card+=gmsInt(sp.amount);else cash+=gmsInt(sp.amount);});
    else if(h.payMethod==="card")card+=gmsInt(h.total);
    else cash+=gmsInt(h.total);
  });
  return{cash,card};
}
function gmsUniqueStrings(list){return[...new Set((list||[]).filter(x=>x!=null&&x!=="").map(String))];}
function gmsSameStringSet(left,right){
  const a=gmsUniqueStrings(left),b=gmsUniqueStrings(right);
  return a.length===b.length&&a.every(id=>b.includes(id));
}
function gmsBottleBackEligibleCastIds(items,itemIndex){
  const src=(items||[]).filter(Boolean);
  const honIds=gmsUniqueStrings(src.filter(item=>item.isHonShimei).map(item=>item.castId));
  if(honIds.length)return honIds;
  const end=itemIndex==null?src.length:Math.max(0,Math.min(src.length,Number(itemIndex)||0));
  let currentIds=[];
  for(let index=0;index<end;index++){
    const item=src[index];
    if(item.isBanaiExtension)currentIds=gmsUniqueStrings([...(item.banaiExtCastIds||[]),item.banaiExtCastId,item.castId]);
  }
  return currentIds;
}
function gmsBottleBackTargetCasts(items,itemIndex){
  const casts=allCasts();
  return gmsBottleBackEligibleCastIds(items,itemIndex).map(id=>casts.find(cast=>String(cast.id)===id)).filter(Boolean);
}
function gmsBottleBackItemData(casts,category){
  const targets=casts||[];
  return{
    castId:targets[0]?.id||"",castName:targets[0]?.name||"",
    backTargetCastIds:targets.map(cast=>String(cast.id)),backTargetCastNames:targets.map(cast=>cast.name),
    backType:category,backAllocation:targets.length>1?"equal":targets.length===1?"single":""
  };
}
function gmsItemCategory(item){
  if(item.category)return item.category;
  const id=String(item.id||"");
  if(item.isKaraokeCharge||item.roomType==="karaoke")return"karaokeRoom";
  if(item.isVipCharge)return"vipRoom";
  if(item.isFreeDrink||id.startsWith("fd"))return"freeDrink";
  if(item.isHonShimei)return"honShimei";
  if(item.isBanaiShimei)return"banaiShimei";
  if(item.id==="dh"||item.label==="\u540c\u4f34\u6599")return"dohan";
  if(id.startsWith("cd_"))return"castDrink";
  if(item.isExtension)return item.isBanaiExtension?"banaiExtension":"extension";
  if(/\u30b7\u30e3\u30f3\u30d1\u30f3|\u30ef\u30a4\u30f3/.test(item.label||""))return"champagneWine";
  if(/\u30ad\u30fc\u30d7|\u30dc\u30c8\u30eb/.test(item.label||""))return"keepBottle";
  return"";
}
function gmsIsBanaiBackItem(item){const c=gmsItemCategory(item);return c==="champagneWine"||c==="keepBottle";}
function gmsBanaiExtensionSalesPhases(items){
  const phases=new Map();
  let currentIds=[];
  (items||[]).forEach(i=>{
    if(i.isBanaiExtension)currentIds=gmsUniqueStrings([...(i.banaiExtCastIds||[]),i.banaiExtCastId,i.castId]);
    if(!currentIds.length||i.isDiscount)return;
    const ids=[...currentIds].sort(),key=ids.join("|");
    if(!phases.has(key))phases.set(key,{ids,total:0,backTotal:0});
    const amount=gmsInt((i.price||0)*(i.qty||1));
    if(gmsIsBanaiBackItem(i))phases.get(key).backTotal+=amount;
    else phases.get(key).total+=amount;
  });
  return[...phases.values()].filter(p=>p.ids.length);
}
function gmsCastIdentityResult(day,businessDate,hist){
  const claims=new Map();
  const add=(idValue,nameValue,path)=>{
    const id=String(idValue??"").trim(),name=String(nameValue??"").trim();
    if(!id||!name)return;
    if(!claims.has(id))claims.set(id,new Map());
    const byName=claims.get(id);
    if(!byName.has(name))byName.set(name,[]);
    byName.get(name).push(path);
  };
  const addRow=(row,path)=>add(row?.castId??row?.id,row?.castName||row?.name,path);
  (day?.rosterSnapshot?.casts||[]).forEach((row,index)=>addRow(row,"rosterSnapshot.casts["+index+"]"));
  Object.entries(day?.shifts||{}).forEach(([key,row])=>addRow(row,"castWork元データ shifts["+key+"]"));
  Object.entries(day?.assignments||{}).forEach(([key,row])=>addRow(row,"付け回し assignments["+key+"]"));
  ["entered","exited","trial"].forEach(type=>gmsRawLifecycleRows(businessDate,type).forEach((row,index)=>addRow(row,type+"Casts["+index+"]")));
  (hist||[]).forEach((record,transactionIndex)=>(record?.items||[]).forEach((item,itemIndex)=>{
    const base="transactions["+transactionIndex+"].items["+itemIndex+"]";
    add(item?.castId,item?.castName,base+".castName");
    const ids=Array.isArray(item?.backTargetCastIds)?item.backTargetCastIds:[];
    const names=Array.isArray(item?.backTargetCastNames)?item.backTargetCastNames:[];
    ids.forEach((id,index)=>add(id,names[index],base+".backTargetCastNames["+index+"]"));
  }));
  const names=new Map(),errors=[];
  claims.forEach((byName,id)=>{
    if(byName.size===1){names.set(id,byName.keys().next().value);return;}
    const details=[...byName.entries()].map(([name,paths])=>"「"+name+"」="+paths.join("、")).join(" / ");
    errors.push("営業日 "+businessDate+": 対象ID「"+id+"」／対象者「"+[...byName.keys()].join(" / ")+"」／問題箇所 "+details+": 記録間でキャスト名が一致しません。正しい名前を確認してください");
  });
  return{names,errors};
}
function gmsCastName(id,fallback,nameMap){
  const key=String(id??"");
  if(nameMap instanceof Map)return nameMap.get(key)||String(fallback||"").trim();
  const c=allCasts().find(c=>String(c.id)===String(id));
  return c?.name||fallback||"";
}
function gmsCastSales(hist,nameMap){
  const map={};
  const ensure=(id,name)=>{
    const k=String(id||name||"unknown");
    if(!map[k])map[k]={castId:String(id||""),castName:name||"",honShimeiSales:0,jonaiExtensionSales:0,jonaiExtensionBackSales:0,drinkSales:0,totalAttributedSales:0};
    else if(!map[k].castName&&name)map[k].castName=name;
    return map[k];
  };
  (hist||[]).forEach(h=>{
    const items=h.items||[];
    const hon=[...new Map(items.filter(i=>i.isHonShimei&&i.castId!=null).map(i=>[String(i.castId),i])).values()];
    if(hon.length){
      const share=Math.floor(recordSalesSubtotal(h)/hon.length);
      hon.forEach(i=>{ensure(i.castId,gmsCastName(i.castId,i.castName||(nameMap instanceof Map?"":itemCastName(i)),nameMap)).honShimeiSales+=share;});
    }else{
      const salesScale=recordSalesScale(items,h.subtotal);
      gmsBanaiExtensionSalesPhases(items).forEach(phase=>{
        const share=Math.floor(((phase.total||0)+(phase.backTotal||0))*salesScale/phase.ids.length);
        const backShare=Math.floor((phase.backTotal||0)*salesScale/phase.ids.length);
        phase.ids.forEach(id=>{const row=ensure(id,gmsCastName(id,"",nameMap));row.jonaiExtensionSales+=share;row.jonaiExtensionBackSales+=backShare;});
      });
    }
    items.filter(i=>gmsItemCategory(i)==="castDrink").forEach(i=>{
      const ids=gmsUniqueStrings(i.backTargetCastIds?.length?i.backTargetCastIds:[i.castId]);
      ids.forEach(id=>{ensure(id,gmsCastName(id,i.castName,nameMap)).drinkSales+=gmsInt((i.price||0)*(i.qty||1));});
    });
  });
  return Object.values(map).map(r=>({...r,totalAttributedSales:r.honShimeiSales+r.jonaiExtensionSales})).sort((a,b)=>b.totalAttributedSales-a.totalAttributedSales);
}
function gmsCastSalesSummary(rows){
  return(rows||[]).reduce((sum,row)=>({
    honShimeiSales:sum.honShimeiSales+gmsInt(row.honShimeiSales),
    jonaiExtensionSales:sum.jonaiExtensionSales+gmsInt(row.jonaiExtensionSales),
    jonaiExtensionBackSales:sum.jonaiExtensionBackSales+gmsInt(row.jonaiExtensionBackSales),
    drinkSales:sum.drinkSales+gmsInt(row.drinkSales),
    totalAttributedSales:sum.totalAttributedSales+gmsInt(row.totalAttributedSales)
  }),{honShimeiSales:0,jonaiExtensionSales:0,jonaiExtensionBackSales:0,drinkSales:0,totalAttributedSales:0});
}
function gmsTransactionItems(items,nameMap){
  const src=(items||[]).filter(Boolean);
  return src.map((item,itemIndex)=>{
    const category=gmsItemCategory(item);
    const isBottle=category==="champagneWine"||category==="keepBottle";
    const isPaidBottle=isBottle&&Number(item.price)*Math.max(1,Number(item.qty)||1)>=1;
    const eligibleBottleCastIds=isPaidBottle?gmsBottleBackEligibleCastIds(src,itemIndex):[];
    const bottleBackEligible=eligibleBottleCastIds.length>0;
    let backTargetCastIds=gmsUniqueStrings(item.backTargetCastIds);
    const storedTargetNames=Array.isArray(item.backTargetCastNames)?item.backTargetCastNames.map(String):[];
    let backType=item.backType||"",backAllocation=item.backAllocation||"";
    if(isBottle&&!bottleBackEligible){
      backTargetCastIds=[];backType="";backAllocation="";
    }
    if(category==="castDrink"){
      backTargetCastIds=backTargetCastIds.length?backTargetCastIds:gmsUniqueStrings([item.castId]);
      backType=backType||"castDrink";backAllocation=backAllocation||"orderedCast";
    }else if(bottleBackEligible||category==="dohan"){
      backType=backType||category;
      if(backTargetCastIds.length===1)backAllocation=backAllocation||"single";
      else if(backTargetCastIds.length>1)backAllocation=backAllocation||"equal";
    }
    const backTargetCastNames=backTargetCastIds.map((id,index)=>gmsCastName(id,storedTargetNames[index]||(String(item.castId||"")===id?String(item.castName||""):""),nameMap));
    const primaryTargetId=backTargetCastIds[0]||"";
    const targetCategory=category==="champagneWine"||category==="keepBottle"||category==="dohan";
    const suppressBottleTarget=isBottle&&!bottleBackEligible;
    const castId=suppressBottleTarget?"":targetCategory&&primaryTargetId?primaryTargetId:item.castId==null||item.castId===""?primaryTargetId:String(item.castId);
    const castName=suppressBottleTarget?"":castId?gmsCastName(castId,targetCategory&&primaryTargetId?backTargetCastNames[0]:String(item.castName||"")||(primaryTargetId?backTargetCastNames[0]:""),nameMap):"";
    return{
      itemId:String(item.id||""),label:String(item.label||""),category,
      price:Number(item.price)||0,quantity:Math.max(0,Number(item.qty)||1),
      castId,castName,
      banaiExtCastIds:gmsUniqueStrings([...(item.banaiExtCastIds||[]),...(item.isBanaiExtension?[item.banaiExtCastId,item.castId]:[])]),
      isSet:!!item.isSet,isHonShimei:!!item.isHonShimei,isBanaiShimei:!!item.isBanaiShimei,
      isExtension:!!item.isExtension,isBanaiExtension:!!item.isBanaiExtension,isVipCharge:!!item.isVipCharge,isRoomCharge:!!(item.isRoomCharge||item.isVipCharge||item.isKaraokeCharge),isKaraokeCharge:!!item.isKaraokeCharge,roomType:String(item.roomType||roomTypeFromItem(item)||""),roomMinutes:Number(item.roomMinutes)||0,isRoomExtension:!!item.isRoomExtension,isDiscount:!!item.isDiscount,isFreeDrink:!!item.isFreeDrink,freeDrinkMinutes:Number(item.freeDrinkMinutes)||0,
      backTargetCastIds,backTargetCastNames,backType,backAllocation
    };
  });
}
function gmsTransactions(hist,nameMap){
  return(hist||[]).map(h=>({
    transactionId:String(h.id||""),tableId:String(h.tableId||""),tableLabel:String(h.tableLabel||""),
    startTime:Number(h.startTime)||0,endTime:Number(h.endTime)||0,guests:gmsGuestCount(h),note:String(h.note||""),
    payMethod:h.payMethod==="card"?"card":"cash",
    splits:(h.splits&&h.splits.length?h.splits:[{method:h.payMethod==="card"?"card":"cash",amount:h.total}]).map(sp=>({method:sp.method==="card"?"card":"cash",amount:gmsInt(sp.amount)})),
    subtotal:gmsInt(h.subtotal),discount:gmsInt(h.discount),tax:gmsInt(h.tax),total:gmsInt(h.total),
    items:gmsTransactionItems(h.items||[],nameMap)
  })).sort((a,b)=>a.startTime-b.startTime);
}
function gmsRawLifecycleRows(date,type){
  const log=(S.castLifecycleLogs||{})[date]||{};
  const list=type==="entered"?log.enteredCasts:type==="exited"?log.exitedCasts:log.trialCasts;
  return(Array.isArray(list)?list:[]).map(c=>({...c,castId:String(c.castId||""),castName:c.castName||c.name||"",internalNo:Number(c.internalNo)||0}));
}
function gmsCastTypeForDay(day,businessDate,castId,shift){
  const id=String(castId||"");
  const trial=gmsRawLifecycleRows(businessDate,"trial").find(row=>String(row.castId)===id);
  if(trial)return"trial";
  const roster=(day?.rosterSnapshot?.casts||[]).find(row=>String(row.castId??row.id??"")===id);
  if(roster)return normalizeCastType(roster.castType,roster.isTrial,roster.status);
  const lifecycle=[...gmsRawLifecycleRows(businessDate,"entered"),...gmsRawLifecycleRows(businessDate,"exited")].find(row=>String(row.castId)===id);
  if(lifecycle)return normalizeCastType(lifecycle.castType,lifecycle.isTrial,lifecycle.status);
  if(shift&&(shift.castType!=null||shift.isTrial!=null))return normalizeCastType(shift.castType,shift.isTrial,shift.status);
  const current=allCasts().find(c=>String(c.id)===id);
  return normalizeCastType(current?.castType,current?.isTrial,current?.status);
}
function gmsCastTypeSourceErrors(day,businessDate){
  const errors=[],claims=new Map();
  const add=(row,path,forcedType)=>{
    const id=String(row?.castId??row?.id??"");if(!id)return;
    const name=String(row?.castName||row?.name||id);
    const hasClaim=!!forcedType||row.castType!=null||typeof row.isTrial==="boolean"||row.status==="trial";
    if(!hasClaim)return;
    if(row.castType!=null&&!['regular','trial','dispatch'].includes(row.castType)){errors.push(name+" ("+id+") の "+path+".castType「"+row.castType+"」が不正です");return;}
    const castType=forcedType||normalizeCastType(row.castType,row.isTrial,row.status);
    if(typeof row.isTrial==="boolean"&&row.isTrial!==(castType==="trial"))errors.push(name+" ("+id+") の区分が不一致です: "+path+".castType="+castType+", isTrial="+row.isTrial);
    if(forcedType&&row.castType&&row.castType!==forcedType)errors.push(name+" ("+id+") の区分が不一致です: "+path+".castType="+row.castType+", 必須区分="+forcedType);
    const prev=claims.get(id);
    if(prev&&prev.castType!==castType)errors.push(name+" ("+id+") の区分が不一致です: "+prev.path+"="+prev.castType+", "+path+"="+castType);
    else if(!prev)claims.set(id,{castType,path});
  };
  (day?.rosterSnapshot?.casts||[]).forEach((row,index)=>add(row,"rosterSnapshot.casts["+index+"]"));
  gmsRawLifecycleRows(businessDate,"entered").forEach((row,index)=>add(row,"enteredCasts["+index+"]"));
  gmsRawLifecycleRows(businessDate,"exited").forEach((row,index)=>add(row,"exitedCasts["+index+"]"));
  gmsRawLifecycleRows(businessDate,"trial").forEach((row,index)=>add(row,"trialCasts["+index+"]","trial"));
  Object.values(day?.shifts||{}).forEach((row,index)=>add(row,"shifts["+index+"]"));
  const relevantIds=new Set([...claims.keys(),...Object.values(day?.shifts||{}).map(row=>String(row.castId||""))]);
  allCasts().filter(c=>relevantIds.has(String(c.id))).forEach((row,index)=>add(row,"casts["+index+"]"));
  return[...new Set(errors)];
}
function gmsCastWork(day,businessDate,nameMap){
  return Object.values(day.shifts||{}).sort((a,b)=>(a.clockIn||0)-(b.clockIn||0)).map(sh=>{
    const cast=allCasts().find(c=>String(c.id)===String(sh.castId));
    const startTime=gmsHHMM(sh.clockIn),endTime=gmsHHMM(sh.clockOut||day.endedAt);
    const castType=gmsCastTypeForDay(day,businessDate||day.date||day.id,sh.castId,sh);
    const name=gmsCastName(sh.castId,sh.castName||(nameMap instanceof Map?"":cast?.name)||"",nameMap);
    return{castId:String(sh.castId||""),castName:name,name,castType,isTrial:castType==="trial",startTime,endTime,breakMinutes:0,hours:gmsHours(startTime,endTime,0)};
  });
}
function gmsLifecycleRows(date,type,day,nameMap){
  return gmsRawLifecycleRows(date,type).map(row=>{
    const castType=type==="trial"?"trial":gmsCastTypeForDay(day,date,row.castId,row);
    const castName=gmsCastName(row.castId,row.castName||row.name||"",nameMap);
    return{...row,castName,...(row.name!=null?{name:castName}:{}),castType,isTrial:castType==="trial"};
  });
}
function gmsIso(value,fallback){
  const v=value||fallback||Date.now();
  const d=new Date(typeof v==="number"?v:String(v));
  return isNaN(d.getTime())?new Date(fallback||Date.now()).toISOString():d.toISOString();
}
function gmsIsoForEvent(row,field,businessDate,day){
  const v=row?.[field]||row?.eventAt||row?.registeredAt||row?.ts||day?.startedAt||businessDate+"T00:00:00+09:00";
  return gmsIso(v,businessDate+"T00:00:00+09:00");
}
function gmsStableHash(text,seed){
  return GMS_JSON.stableHash(text,seed);
}
function gmsStableId(prefix,parts){
  return GMS_JSON.stableId(prefix,parts);
}
function gmsRosterSnapshot(capturedAt,day,businessDate,hist,nameMap){
  // 名簿0件の営業日でも、RTDBが空配列を省略した後に完全性とチェックサムを維持する。
  if(day?.rosterSnapshot?.complete===true&&day.rosterSnapshot.casts==null&&gmsIsolated()){
    return GMS_JSON.createRosterSnapshot([],day.rosterSnapshot.capturedAt||capturedAt,true);
  }
  if(day?.rosterSnapshot&&Array.isArray(day.rosterSnapshot.casts)){
    return GMS_JSON.createRosterSnapshot(
      day.rosterSnapshot.casts.map(row=>{
        const castName=gmsCastName(row.castId??row.id,row.castName||row.name||"",nameMap);
        return{...row,name:castName,castName};
      }),
      day.rosterSnapshot.capturedAt||capturedAt,
      day.rosterSnapshot.complete===true
    );
  }
  // 保存済み名簿がない過去日は、現在のマスタ名で上書きせず同日の記録だけから不完全名簿を再構成する。
  const rows=[];
  if(nameMap instanceof Map)nameMap.forEach((name,id)=>{
    const shift=Object.values(day?.shifts||{}).find(row=>String(row?.castId||"")===id);
    rows.push({castId:id,name,castName:name,castType:gmsCastTypeForDay(day,businessDate,id,shift),isTrial:gmsCastTypeForDay(day,businessDate,id,shift)==="trial"});
  });
  return GMS_JSON.createRosterSnapshot(rows,capturedAt,false);
}
function gmsLifecycleEvents(businessDate,day,nameMap){
  const entered=gmsLifecycleRows(businessDate,"entered",day,nameMap).map(row=>({row,eventType:"entered",timeField:"enteredAt"}));
  const departed=gmsLifecycleRows(businessDate,"exited",day,nameMap).map(row=>({row,eventType:"departed",timeField:"exitedAt"}));
  const trial=gmsLifecycleRows(businessDate,"trial",day,nameMap).map(row=>({row,eventType:"trial",timeField:"trialRegisteredAt"}));
  return[...entered,...departed,...trial].map(({row,eventType,timeField})=>{
    const eventAt=gmsIsoForEvent(row,timeField,businessDate,day);
    const castId=String(row.castId||"");
    const eventId=String(row.eventId||gmsStableId("evt",[businessDate,eventType,castId,eventAt,Number(row.internalNo)||0]));
    return{eventId,eventType,eventAt,castId,castName:String(row.castName||row.name||""),castType:row.castType,isTrial:row.isTrial,entryDate:String(row.entryDate||row.trialBizDay||businessDate),internalNo:Number(row.internalNo)||0};
  }).sort((a,b)=>a.eventAt.localeCompare(b.eventAt)||a.eventId.localeCompare(b.eventId));
}
function gmsLocalMeta(){
  if(!gmsCanManageSubmissions()||gmsIsolated())return{};
  try{return JSON.parse(localStorage.getItem("genesis_gms_export_meta_v3")||"{}")||{};}catch(e){return{};}
}
function gmsPutLocalMeta(meta){
  if(!gmsCanManageSubmissions()||gmsIsolated())return false;
  try{localStorage.setItem("genesis_gms_export_meta_v3",JSON.stringify(meta||{}));return true;}catch(e){return false;}
}
function gmsMetaTime(meta){const value=Date.parse(meta?.updatedAt||meta?.generatedAt||"");return Number.isNaN(value)?0:value;}
function gmsGetExportMeta(date){
  if(!gmsCanManageSubmissions())return{};
  const remote=(S.gmsExportMeta||{})[date]||null;
  // OPとキャッシャーはFirebaseの提出履歴を共有する。
  if(gmsIsolated()){
    if(remote?.submissionId&&remote.checksum){
      try{
        let payload;
        if(remote.payloadJson!=null){
          payload=JSON.parse(remote.payloadJson);
        }else if(window.posFirebaseEnvironment?.mode==="production"&&remote.payload&&GMS_JSON.validatePayload(remote.payload).length){
          // 旧版のFirebaseで省略された空配列・nullだけを復元する。
          // 端末側の提出情報で日付や提出履歴を上書きしない。
          payload=JSON.parse(localStorage.getItem("genesis_gms_export_meta_v3")||"{}")?.[date]?.payload;
        }
        if(payload?.businessDate===date&&payload.submissionId===remote.submissionId&&
           payload.checksum===remote.checksum&&!GMS_JSON.validatePayload(payload).length)return{...remote,payload};
      }catch(error){}
    }
    return remote||{};
  }
  const local=gmsLocalMeta()[date]||null;
  if(!local)return remote||{};
  if(!remote)return local;
  return gmsMetaTime(local)>gmsMetaTime(remote)?local:remote;
}
async function gmsSaveExportMeta(date,meta){
  if(!gmsCanManageSubmissions())throw new Error("GMS_ACCESS_DENIED");
  const isolated=gmsIsolated(),requester=window._posUid;
  // RTDBで省略される空配列・nullを含む提出済みファイルの再出力用。
  if(isolated)meta={...meta,payloadJson:JSON.stringify(meta.payload),expectedSubmission:String(S.gmsExportMeta?.[date]?.submissionId||"")};
  const localSaved=!isolated&&gmsPutLocalMeta({...gmsLocalMeta(),[date]:meta});
  if(!window._db)throw new Error(localSaved?"POS Firebaseに接続できません。共有提出履歴を保存できないため出力を中止しました。":"提出履歴を保存できません。");
  await guardedSet("gmsExportMeta/"+date,meta,{silent:true});
  if(!gmsCanManageSubmissions()||requester!==window._posUid)throw new Error("GMS_ACCESS_DENIED");
  S.gmsExportMeta={...(S.gmsExportMeta||{}),[date]:meta};
  return{localSaved,remoteSaved:true};
}
function gmsChecksum(payload){
  return GMS_JSON.closingChecksum(payload);
}
function validateGmsClosingPayload(payload){
  return GMS_JSON.validatePayload(payload);
}
function gmsClosingBasePayload(dayId){
  const day=S.bizDays[dayId];if(!day)return null;
  const effective=gmsEffectiveHistoryResult(dayId);
  if(effective.errors.length)return{_gmsError:"保存済みの同伴・ボトルバック対象を確認してください。\n"+effective.errors.slice(0,12).join("\n"),_gmsMeta:{previous:{}}};
  const hist=effective.history,pay=gmsPaymentTotals(hist);
  const totalSales=hist.reduce((a,h)=>a+gmsInt(h.total),0),totalCustomers=hist.reduce((a,h)=>a+gmsGuestCount(h),0);
  const businessDate=day.date||dayId,identity=gmsCastIdentityResult(day,businessDate,hist);
  if(identity.errors.length)return{_gmsError:"キャスト名の不一致を修正してから再度出力してください。\n"+identity.errors.slice(0,12).join("\n"),_gmsMeta:{previous:{}}};
  const transactions=gmsTransactions(hist,identity.names),castSales=gmsCastSales(hist,identity.names);
  const capturedAt=gmsIso(day.endedAt||Date.now());
  return{
    schema:"club-genesis-pos-closing",schemaVersion:3,
    businessDate,status:"submitted",
    sales:{totalSales,cashSales:pay.cash,cardSales:pay.card,discountTotal:hist.reduce((a,h)=>a+gmsInt(h.discount),0),taxServiceTotal:hist.reduce((a,h)=>a+gmsInt(h.tax),0)},
    customers:{groupCount:hist.length,totalCustomers,customerUnitPrice:totalCustomers?Math.floor(totalSales/totalCustomers):0},
    nominations:{honShimeiCount:hist.reduce((a,h)=>a+(h.items||[]).filter(i=>i.isHonShimei).length,0),jonaiCount:hist.reduce((a,h)=>a+(h.items||[]).filter(i=>i.isBanaiShimei).length,0)},
    transactions,castSales,castWork:gmsCastWork(day,businessDate,identity.names),
    enteredCasts:gmsLifecycleRows(businessDate,"entered",day,identity.names),exitedCasts:gmsLifecycleRows(businessDate,"exited",day,identity.names),trialCasts:gmsLifecycleRows(businessDate,"trial",day,identity.names),
    rosterSnapshot:gmsRosterSnapshot(capturedAt,day,businessDate,hist,identity.names),lifecycleEvents:gmsLifecycleEvents(businessDate,day,identity.names),
    source:{exportMethod:"file",exportedBy:"POS",businessStartedAt:day.startedAt||null,businessEndedAt:day.endedAt||null},
    checksumAlgorithm:"sha256",checksumCanonicalization:"recursive-key-sort-v1"
  };
}
function gmsClosingPayload(dayId,opts={}){
  const base=gmsClosingBasePayload(dayId);if(!base)return null;
  if(base._gmsError)return base;
  const sourceTypeErrors=gmsCastTypeSourceErrors(S.bizDays[dayId],base.businessDate);
  if(sourceTypeErrors.length)return{_gmsError:"キャスト区分の不一致を修正してから再度出力してください。\n"+sourceTypeErrors.slice(0,12).join("\n"),_gmsMeta:{previous:{}}};
  const storedPrev=gmsGetExportMeta(base.businessDate)||{};
  const prev=storedPrev.schemaVersion===3?storedPrev:{};
  const prepared=GMS_JSON.prepareSubmission(base,prev,{
    correction:!!opts.correction,
    rebuildUnsubmitted:opts.rebuildUnsubmitted===true,
    generatedAt:gmsIso(base.source.businessEndedAt||Date.now()),
    nonce:Date.now()
  });
  if(prepared.error)return{_gmsError:prepared.error,_gmsMeta:{previous:prev}};
  const payload=prepared.payload;
  payload._gmsMeta=prepared.meta;
  return payload;
}
function gmsCanManageSubmissions(){return typeof window==="undefined"||posIsOp();}
function gmsIsolated(){
  return typeof window!=="undefined"&&(window.posFirebaseEnvironment?.mode==="hosted"||window.posCashierApi?.isolated?.()===true);
}
function gmsDownloadPayload(payload){
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;
  a.download=("club-genesis-pos-closing_"+payload.businessDate+"_"+payload.submissionId.slice(-8)+".json").replace(/[\\/:*?"<>|]/g,"");
  a.click();
  URL.revokeObjectURL(url);
  alert("GMS取込JSONを出力しました。\n営業日: "+payload.businessDate+"\nsubmissionId: "+payload.submissionId+"\ngeneratedAt: "+payload.generatedAt+"\nchecksum: "+payload.checksum);
}
async function redownloadGmsClosingJSON(dayId){
  if(!gmsCanManageSubmissions())return posDenyAccess();
  const day=S.bizDays[dayId];if(!day){alert("出力対象の営業日が見つかりません");return;}
  try{await ensureGmsDayLoaded(day.date||dayId,gmsIsolated());}catch(error){alert("GMS提出履歴を取得できませんでした。接続状態を確認してください。");return;}
  if(!gmsCanManageSubmissions())return posDenyAccess();
  const prev=gmsGetExportMeta(day.date||dayId)||{};
  if(prev.schemaVersion!==3||!prev.payload||!prev.submissionId){return exportGmsClosingJSON(dayId,false);}
  const payload=JSON.parse(JSON.stringify(prev.payload));
  const errors=validateGmsClosingPayload(payload);
  if(errors.length){alert("保存済みJSONを再出力できませんでした。\n\n"+errors.slice(0,12).join("\n"));return;}
  try{
    const refreshed={...prev,payload,updatedAt:gmsIso(Date.now())};
    await gmsSaveExportMeta(payload.businessDate,refreshed);
  }catch(e){
    console.warn("gms export meta resave failed",e);
    alert("保存済みJSONを再出力できませんでした。\n\n提出履歴をPOS Firebaseへ確認保存できませんでした。\n接続状態を確認して、もう一度実行してください。");
    return;
  }
  gmsDownloadPayload(payload);
}
function rebuildUnsubmittedGmsClosingJSON(dayId){
  return exportGmsClosingJSON(dayId,false,{rebuildUnsubmitted:true});
}
async function exportGmsClosingJSON(dayId,correction,options={}){
  if(!gmsCanManageSubmissions())return posDenyAccess();
  const day=S.bizDays[dayId];
  if(!day){alert("出力対象の営業日が見つかりません");return;}
  try{await ensureGmsDayLoaded(day.date||dayId,gmsIsolated());}catch(error){alert("GMS提出履歴を取得できませんでした。接続状態を確認してください。");return;}
  if(!gmsCanManageSubmissions())return posDenyAccess();
  const rebuildUnsubmitted=options.rebuildUnsubmitted===true;
  const payload=gmsClosingPayload(dayId,{correction,rebuildUnsubmitted});
  if(!payload){alert("\u51fa\u529b\u5bfe\u8c61\u306e\u55b6\u696d\u65e5\u304c\u898b\u3064\u304b\u308a\u307e\u305b\u3093");return;}
  if(payload._gmsError){alert(payload._gmsError);return;}
  if(!payload.transactions.length){alert("\u3053\u306e\u55b6\u696d\u65e5\u306e\u4f1a\u8a08\u30c7\u30fc\u30bf\u304c\u3042\u308a\u307e\u305b\u3093");return;}
  const meta=payload._gmsMeta||{};delete payload._gmsMeta;
  const prev=meta.previous||{};
  if(correction&&!prev.submissionId){
    alert("訂正元の提出履歴がありません。\n先に通常版のGMS取込JSONを出力してください。");
    return;
  }
  if(!correction&&!rebuildUnsubmitted&&prev.submissionId&&prev.contentHash&&prev.contentHash!==meta.contentHash){
    const ok=confirm("\u524d\u56de\u51fa\u529b\u6642\u304b\u3089\u55b6\u696d\u7de0\u3081\u30c7\u30fc\u30bf\u304c\u5909\u66f4\u3055\u308c\u3066\u3044\u307e\u3059\u3002\n\u540c\u3058submissionId\u3067\u7570\u306a\u308b\u5185\u5bb9\u306f\u51fa\u529b\u3067\u304d\u307e\u305b\u3093\u3002\n\n\u8a02\u6b63\u7248\u3068\u3057\u3066\u65b0\u3057\u3044submissionId\u3092\u767a\u884c\u3057\u307e\u3059\u304b\uff1f");
    if(!ok)return;
    return exportGmsClosingJSON(dayId,true);
  }
  if(correction&&meta.reused){
    alert("前回出力時から内容が変わっていないため、新しい訂正版は作成しません。\n同じsubmissionId・checksumのJSONを再ダウンロードします。");
  }else if(correction){
    const ok=confirm("訂正版JSONを新しく作成します。\n\n営業日: "+payload.businessDate+"\nGMSに取込済みの訂正元: "+(payload.supersedesSubmissionId||"なし")+"\n新submissionId: "+payload.submissionId+"\n\n表示された訂正元が実際にGMSへ取込済みであることを確認してください。\n正しい場合のみ「OK」を押してください。");
    if(!ok)return;
    const confirmationCode=String(payload.supersedesSubmissionId||"").slice(-8);
    const entered=prompt("誤った訂正チェーンを防ぐため、GMSに取込済みの訂正元submissionIdの末尾8文字を入力してください。\n\n末尾8文字: "+confirmationCode,"");
    if(String(entered||"").trim()!==confirmationCode){
      alert("訂正元submissionIdを確認できなかったため、訂正版の出力を中止しました。");
      return;
    }
  }
  const errors=validateGmsClosingPayload(payload);
  if(errors.length){alert("GMS\u53d6\u8fbcJSON\u3092\u51fa\u529b\u3067\u304d\u307e\u305b\u3093\u3002\n\n"+errors.slice(0,12).join("\n"));return;}
  if(rebuildUnsubmitted){
    const ok=confirm("未送信JSONを作り直します。\n\n営業日: "+payload.businessDate+"\n新submissionId: "+payload.submissionId+"\n訂正元: なし\n\nGMSの「送信済みデータ」に、この営業日のデータがないことを確認してください。\n以前の出力履歴は残ります。作り直した後は新しいJSONを使用してください。\n\n作り直しますか？");
    if(!ok)return;
  }
  const history=Array.isArray(prev.history)?[...prev.history]:[];
  if(prev.submissionId&&!history.some(row=>row.submissionId===prev.submissionId)){
    history.push({submissionId:prev.submissionId,checksum:prev.checksum||"",generatedAt:prev.generatedAt||"",supersedesSubmissionId:prev.supersedesSubmissionId||null});
  }
  if(!history.some(row=>row.submissionId===payload.submissionId)){
    history.push({submissionId:payload.submissionId,checksum:payload.checksum,generatedAt:payload.generatedAt,supersedesSubmissionId:payload.supersedesSubmissionId||null});
  }
  const exportMeta={schemaVersion:3,submissionId:payload.submissionId,generatedAt:payload.generatedAt,contentHash:meta.contentHash,checksum:payload.checksum,supersedesSubmissionId:payload.supersedesSubmissionId||null,payload:JSON.parse(JSON.stringify(payload)),history,updatedAt:gmsIso(Date.now())};
  try{
    await gmsSaveExportMeta(payload.businessDate,exportMeta);
  }catch(e){
    console.warn("gms export meta save failed",e);
    alert("GMS取込JSONを出力できませんでした。\n\n提出履歴をPOS Firebaseへ安全に保存できませんでした。\n接続状態を確認して、もう一度実行してください。\n\n"+(e?.message||"保存エラー"));
    return;
  }
  gmsDownloadPayload(payload);
}

async function loadBizDayForReEdit(dayId){
  if(!requireFirebaseReady())return;
  if(S.activeBizDay){
alert("現在「"+S.activeBizDay+"」の営業が進行中です。\n営業終了後に読み込みできます。");
return;
  }
  const current=S.bizDays[dayId];if(!current)return;
  const day={...cloneData(current),isReEdit:true,endedAt:null};
  const history=cloneData(day.history||[]),shifts=cloneData(day.shifts||{}),assignments=cloneData(day.assignments||{});
  const historyObject={};history.forEach(row=>{historyObject[row.id]=row;});
  const summary=bizDaySummary(day,dayId);
  if(bizDayBusy)return;
  bizDayBusy=true;
  if(window._db){
    sbs(false,"保存中...");
    try{
      const values={
  ["bizDays/"+dayId]:day,
  ["bizDaySummaries/"+dayId]:summary,
  activeBizDay:dayId,
  history:Object.keys(historyObject).length?historyObject:null,
  shifts,assignments,
  sessions:null
      };
      await guardedAtomicBizDayUpdate("reopen",dayId,null,dayId,values,{}, {expectedDay:current});
      day._rev=values["bizDays/"+dayId]._rev;
      S.bizDays={...(S.bizDays||{}),[dayId]:day};
      S.bizDaySummaries={...(S.bizDaySummaries||{}),[dayId]:summary};
      S.activeBizDay=dayId;S.history=history;S.shifts=shifts;S.assignments=assignments;S.sessions={};
      sbs(true,"同期済み ✓");
    }catch(e){sbs(false,"保存エラー");alert(e.userMessage||"営業状態の保存に失敗しました。他端末で変更された可能性があります。最新状態を確認してください。");location.reload();return;}
    finally{bizDayBusy=false;}
  }
  closeM();vw="floor";render();
}
async function startBizDay(dateStr){
  if(!posCanStartBusiness()){posDenyAccess();return;}
  if(!requireFirebaseReady())return;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr||""))){alert("営業日を選択してください。");return;}
  // 他端末が既に営業を開始していた場合はブロック
  if(S.activeBizDay){
alert("既に「"+S.activeBizDay+"」の営業が進行中です。\n営業終了後に新しい営業を開始してください。");
closeM();vw="floor";render();return;
  }
  const id=dateStr;
  let existingDay=null;
  const canOverwrite=posIsOp();
  try{existingDay=await readRemoteRelative("bizDays/"+id+(canOverwrite?"":"/id"));}catch(e){
    sbs(false,"確認エラー");alert("営業日の既存データを確認できませんでした。接続状態を確認して再実行してください。");return;
  }
  if(existingDay&&!canOverwrite){alert("「"+id+"」は記録済みです。別の日付を選ぶか、OPに確認してください。");return;}
  if(existingDay&&!confirm("「"+id+"」は記録済みです。既存の営業日データを上書きして開始しますか？"))return;
  const day={id,date:dateStr,startedAt:Date.now(),endedAt:null,history:[],shifts:{},assignments:{}};
  const summary=bizDaySummary(day,id);
  if(bizDayBusy)return;
  bizDayBusy=true;
  if(window._db){
    sbs(false,"保存中...");
    try{
      const values={
  ["bizDays/"+id]:day,
  ["bizDaySummaries/"+id]:summary,
  activeBizDay:id,
  history:[],shifts:null,assignments:null,sessions:null
      };
      await guardedAtomicBizDayUpdate("start",id,null,id,values,{}, {expectedDay:existingDay});
      day._rev=values["bizDays/"+id]._rev;
      S.bizDays={...(S.bizDays||{}),[id]:day};
      S.bizDaySummaries={...(S.bizDaySummaries||{}),[id]:summary};
      S.activeBizDay=id;S.history=[];S.shifts={};S.assignments={};S.sessions={};
      sbs(true,"同期済み ✓");
    }catch(e){sbs(false,"保存エラー");alert(e.userMessage||"営業開始に失敗しました。他端末で開始された可能性があります。最新状態を確認してください。");location.reload();return;}
    finally{bizDayBusy=false;}
  }
  closeM();vw="floor";render();
}

async function endBizDay(){
  if(!posIsOp()){posDenyAccess();return;}
  const id=S.activeBizDay;if(!id)return;
  if(!requireFirebaseReady())return;
  const currentDay=S.bizDays[id];if(!currentDay)return;
  endBizDayAttendanceIssues=CAST_ORDER_ATTENDANCE.missingOrders(S.history,S.shifts,S.sessions,S.tables,S.casts);
  const onduty=getOnduty();
  if(onduty.length||endBizDayAttendanceIssues.length){
    md="endBizDay";
    sbs(false,endBizDayAttendanceIssues.length?"出勤実績のないオーダーがあります":"未退勤のキャストがいます");
    rModal();
    return;
  }
  const wasReEdit=!!currentDay.isReEdit;
  const day={...cloneData(currentDay),endedAt:Date.now(),history:cloneData(S.history||[]),shifts:cloneData(S.shifts||{}),assignments:cloneData(S.assignments||{})};
  if(!day.rosterSnapshot||!Array.isArray(day.rosterSnapshot.casts)){
    // 新規営業日は営業終了時点の完全名簿を固定する。旧営業日の再編集では完全性を推測しない。
    day.rosterSnapshot=GMS_JSON.createRosterSnapshot(allCasts(),gmsIso(day.endedAt),!wasReEdit);
  }
  delete day.isReEdit;
  let castsChanged=false;
  let nextLifecycle=cloneData(S.castLifecycleLogs||{});
  const nextCasts=normalizeCasts(S.casts).filter(c=>{
    if(c.castType==="trial"&&c.trialBizDay===id&&c.active!==false){
      castsChanged=true;
      nextLifecycle=upsertLifecycleValue(nextLifecycle,id,"trialCasts",{...castSnapshot(c,{trialBizDay:id,trialRegisteredAt:c.trialRegisteredAt||c.registeredAt||null,trialEndedAt:day.endedAt})},"castId");
      return false;
    }
    return true;
  });
  if(bizDayBusy)return;
  bizDayBusy=true;
  if(window._db){
const daySnap={
  ts:Date.now(),
  date:day.date,
  history:JSON.parse(JSON.stringify(S.history||[])),
  shifts:JSON.parse(JSON.stringify(S.shifts||{})),
  assignments:JSON.parse(JSON.stringify(S.assignments||{})),
  castLifecycleLogs:cloneData((nextLifecycle||{})[day.date]||emptyLifecycle()),
  rosterSnapshot:JSON.parse(JSON.stringify(day.rosterSnapshot||null)),
  startedAt:day.startedAt||Date.now(),
  endedAt:day.endedAt
};
const backupKey=wasReEdit?day.date+"_edited":day.date;
if(wasReEdit){
  // 再編集の場合：元バックアップを上書きせず、別キーで保存
  daySnap.edited=true;
  daySnap.editedAt=day.endedAt;
}
try{
  sbs(false,"保存中...");
  const summary=bizDaySummary(day,id);
  const values={
  ["bizDays/"+id]:day,
  ["bizDaySummaries/"+id]:summary,
  activeBizDay:null,
  ...(castsChanged?{casts:nextCasts}:{}),
  ...(castsChanged?{castLifecycleLogs:nextLifecycle}:{}),
  history:null,shifts:null,assignments:null,sessions:null
  };
  await guardedAtomicBizDayUpdate("end",id,id,null,values,
    {[BACKUP_ROOT+"/bizDays/"+backupKey]:daySnap},{backupKey,expectedDay:currentDay});
  day._rev=values["bizDays/"+id]._rev;
  S.bizDays={...(S.bizDays||{}),[id]:day};
  S.bizDaySummaries={...(S.bizDaySummaries||{}),[id]:summary};
  S.activeBizDay=null;
  if(castsChanged){S.casts=nextCasts;S.castLifecycleLogs=nextLifecycle;}
  cacheBackupDay(backupKey,daySnap);
  sbs(true,"同期済み ✓");
}catch(e){
  sbs(false,"保存エラー");
  if(e.castAttendanceIssues){endBizDayAttendanceIssues=e.castAttendanceIssues;md="endBizDay";rModal();return;}
  alert(e.userMessage||"営業終了に失敗しました。最新状態を確認してください。");location.reload();return;
}
finally{bizDayBusy=false;}
  }
  S.history=[];S.shifts={};S.assignments={};S.sessions={};
  closeM();vw="home";render();
}

// ===== FLOOR =====
function rFloor(){
  const layout=floorGridLayout();
  const gridFitStyle=layout.fit
    ?';justify-content:center;max-width:'+layout.maxWidth+';margin:0 auto;--floor-label-size:'+layout.labelFs+'px;--floor-timer-size:'+layout.timerFs+'px;--floor-nom-size:'+layout.nomFs+'px;--floor-nom-both-size:'+layout.nomBothFs+'px;'
    :"";
  const cols=layout.cols;
  let html='<div style="margin-bottom:16px;"><span style="font-size:11px;color:#888;letter-spacing:.1em;">フロア状況</span></div>';
  html+='<div class="floor-grid '+(layout.fit?"floor-grid-fit":"")+'" style="display:grid;grid-template-columns:'+cols+';gap:'+layout.gap+';align-items:start'+gridFitStyle+'">';
  S.tables.forEach(t=>{
const lblFs=layout.fit?layout.labelFs+"px":DEV==="mobile"?"11px":DEV==="tablet"?"13px":"14px";
try{
const s=S.sessions[t.id];const pending=tablePreparationPending(t.id);const rv=rem(s?.setEndTime);
const urg=rv!==null&&rv<600000&&rv>0;const exp=rv!==null&&rv<=0;
const hn=(s?.items||[]).filter(i=>i&&i.isHonShimei).map(itemCastName).filter(Boolean);
const bn=(s?.items||[]).filter(i=>i&&i.isBanaiShimei).map(itemCastName).filter(Boolean);
const hv=(s?.items||[]).some(i=>i&&i.isVipCharge);
const hasDh=(s?.items||[]).some(i=>i&&(i.id==="dh"||i.label==="同伴料"));
const maxSide=Math.max(hn.length,bn.length);
const nomFs=DEV==="mobile"
  ?(maxSide>=8?'6px':maxSide>=7?'7px':maxSide>=6?'8px':maxSide>=5?'9px':'11px')
  :DEV==="tablet"
  ?(maxSide>=8?'7px':maxSide>=7?'8px':maxSide>=6?'9px':maxSide>=5?'10px':'12px')
  :(maxSide>=7?'10px':maxSide>=6?'12px':'14px');
const timeFs=layout.fit?layout.timeFs+"px":DEV==="mobile"?"10px":"11px";
const timerFs=layout.fit?layout.timerFs+"px":DEV==="mobile"?"15px":DEV==="tablet"?"17px":"20px";
let inn=s?
  '<div style="font-size:'+timeFs+';color:#999;margin-bottom:4px;">'
  +new Date(s.startTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"})
  +(s.setEndTime?' → <span style="color:'+(urg?"#ff8c00":exp?"#ff4444":"#b8960c")+'">'+new Date(s.setEndTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"})+'</span>':"")
  +(hasDh?' <span style="background:rgba(255,160,0,.18);border:1px solid #ffa000;color:#ffa000;border-radius:4px;padding:1px 5px;font-size:9px;font-weight:700;vertical-align:middle;">同伴</span>':"")
  +'</div>'
  +'<div'+(s.setEndTime?' data-countdown="'+s.setEndTime+'" data-fmt="p"':'')+' style="text-align:right;font-size:'+timerFs+';font-weight:700;color:'+(exp?"#ff4444":urg?"#ff6b6b":"#d4a017")+';margin-bottom:4px;" class="'+(urg||exp?"urg":"")+'">'+( rv===null?"—":exp?"-"+ts(-rv):ts(rv))+'</div>'
  +(hn.length||bn.length?
    '<div class="floor-nomination-row '+((hn.length&&bn.length)?"has-both":"has-one")+'" style="display:flex;gap:4px;margin-top:2px;">'
    +'<div style="flex:1;min-width:0;">'
    +(hn.length?'<div class="floor-nomination floor-nomination-hon" style="font-size:'+nomFs+';color:#ff4444;line-height:1.6;word-break:break-all;">'+hn.map(n=>'本指名 '+n).join('<br>')+'</div>':'')
    +'</div>'
    +'<div style="flex:1;min-width:0;text-align:right;">'
    +(bn.length?'<div class="floor-nomination floor-nomination-banai" style="font-size:'+nomFs+';color:#4ade80;line-height:1.6;word-break:break-all;text-align:right;">'+bn.map(n=>'場指名 '+n).join('<br>')+'</div>':'')
    +'</div>'
    +'</div>'
    :"")
:pending?tablePreparationStatusHtml(t.id):'<div style="font-size:12px;color:#444;margin-top:10px;">空席</div>';
const loBadgeFs=(parseFloat(lblFs)*2)+"px";
const loSt=S.loMode&&s?(S.loStatus[t.id]==="done"?"done":"pending"):null;
const loBadge=loSt==="pending"?'<span style="font-size:'+loBadgeFs+';font-weight:900;color:#ff4444;line-height:1;">LO未</span>'
  :loSt==="done"?'<span style="font-size:'+loBadgeFs+';font-weight:900;color:#38bdf8;line-height:1;">LO完</span>':"";
html+='<div class="tc floor-table-card '+(s?"ta":"te")+' '+(pending?"table-preparation-pending ":"")+(isV(t.id)?"tv":"")+ '" data-tid="'+t.id+'" onclick="tc2(this.dataset.tid)" style="aspect-ratio:1/1;touch-action:manipulation;position:relative;">'
  +(loBadge?'<div style="position:absolute;top:4px;right:6px;pointer-events:none;">'+loBadge+'</div>':"")
  +'<div class="floor-table-heading" style="display:flex;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap;">'
  +'<span style="font-size:'+lblFs+';font-weight:600;">'+t.label+'</span>'
  +(isV(t.id)?'<span class="tag tv2" style="flex-shrink:0;">VIP</span>':"")
  +(s?'<span style="font-size:'+lblFs+';font-weight:600;color:#e8dcc8;flex-shrink:0;">'+POS_CHARGES.tableGuestCount(s)+'名</span>':"")
  +(s&&s.note?'<span style="font-size:10px;color:#ffa500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:80px;">'+s.note+'</span>':"")
  +'</div>'+inn+'</div>';
}catch(e){
  // データ不整合のテーブルは空席として表示
  html+='<div class="tc floor-table-card te '+(isV(t.id)?"tv":"")+ '" data-tid="'+t.id+'" onclick="tc2(this.dataset.tid)" style="aspect-ratio:1/1;touch-action:manipulation;">'
    +'<div class="floor-table-heading" style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">'
    +'<span style="font-size:'+lblFs+';font-weight:600;">'+t.label+'</span>'
    +(isV(t.id)?'<span class="tag tv2">VIP</span>':"")
    +'</div>'+(tablePreparationPending(t.id)?tablePreparationStatusHtml(t.id):'<div style="font-size:12px;color:#444;margin-top:10px;">空席</div>')+'</div>';
}
  });
  html+='</div>';
  return html;
}

// ===== LIST（付け回し管理）=====
// DnD状態
let _dnd={dragging:false,castId:null,castName:null,fromTable:null,assignId:null,ghost:null};

function rList(){
  const waiting=getWaitingCasts();
  const brk=getBreakCasts();
  const activeSessions=S.tables.filter(t=>S.sessions[t.id]);
  const activeAssignments=Object.values(S.assignments||{}).filter(a=>!a.endTime);
  const assignmentsByTable={};
  activeAssignments.forEach(a=>{
    const key=String(a.tableId||"");
    if(!assignmentsByTable[key])assignmentsByTable[key]=[];
    assignmentsByTable[key].push(a);
  });
  const totalGuests=S.tables.reduce((sum,t)=>sum+(S.sessions[t.id]?POS_CHARGES.tableGuestCount(S.sessions[t.id]):0),0);
  const totalOnduty=getOnduty().length;
  const storeDiff=totalGuests-totalOnduty;
  const storeBalCol=storeDiff>0?"#ff4444":"#4ade80";
  const storeBalTxt=storeDiff>0?"-"+storeDiff+"人":storeDiff<0?"+"+Math.abs(storeDiff)+"人":"";

  let html='<div id="list-root">';

  // ヘッダー
  html+='<div style="display:flex;gap:8px;align-items:center;margin-bottom:14px;flex-wrap:wrap;">';
  html+='<span style="font-size:11px;color:#888;letter-spacing:.1em;flex:1;">付け回し管理</span>';
  html+='<span style="font-size:12px;padding:4px 10px;background:rgba(74,222,128,.1);border:1px solid rgba(74,222,128,.25);color:#4ade80;border-radius:20px;">待機 '+waiting.length+'</span>';
  html+='<span style="font-size:12px;padding:4px 10px;background:rgba(255,165,0,.1);border:1px solid rgba(255,165,0,.25);color:#ffa500;border-radius:20px;">休憩 '+brk.length+'</span>';
  html+='<button class="btn" onclick="sv(\'assignHistory\')" style="padding:7px 12px;font-size:12px;font-weight:700;border-radius:6px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;touch-action:manipulation;">履歴</button>';
  html+='</div>';

  // ===== 2カラムレイアウト: 左=キャストゾーン 右=テーブルゾーン =====
  const isMob=DEV==="mobile";
  html+='<div style="display:grid;grid-template-columns:'+(isMob?"1fr":"minmax(160px,200px) 1fr")+';gap:12px;align-items:start;">';

  // ===== 左: 待機・休憩ゾーン（ドラッグソース & ドロップゾーン）=====
  html+='<div>';
  // 客数・過不足サマリー
  html+='<div class="glass" style="border-radius:10px;padding:10px;margin-bottom:10px;">';
  html+='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">';
  html+='<span style="font-size:11px;color:#888;">現在の客数</span>';
  html+='<span style="font-size:14px;font-weight:700;color:#e8dcc8;">'+totalGuests+'名</span>';
  html+='</div>';
  html+='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">';
  html+='<span style="font-size:11px;color:#888;">出勤人数</span>';
  html+='<span style="font-size:13px;font-weight:700;color:#a78bfa;">'+totalOnduty+'名</span>';
  html+='</div>';
  html+='<div style="display:flex;justify-content:space-between;align-items:center;">';
  html+='<span style="font-size:11px;color:#888;">店全体</span>';
  html+=(storeBalTxt?'<span style="font-size:12px;font-weight:700;color:'+storeBalCol+';">'+storeBalTxt+'</span>':"");
  html+='</div>';
  html+='</div>';
  // 待機ゾーン（テーブルからドロップで戻る）
  html+='<div id="dz-waiting" class="glass" style="border-radius:10px;padding:10px;margin-bottom:10px;min-height:60px;transition:background .2s;" ondragover="dzOver(event,\'waiting\')" ondragleave="dzLeave(\'waiting\')" ondrop="dzDrop(event,\'waiting\')">';
  html+='<div style="font-size:11px;font-weight:700;color:#4ade80;letter-spacing:.08em;margin-bottom:8px;">待機 '+waiting.length+'</div>';
  if(!waiting.length)html+='<div style="font-size:11px;color:#333;text-align:center;padding:6px 0;">なし</div>';
  waiting.forEach(sh=>{
const logs=sh.statusLog||[];
const lastLog=logs.filter(l=>l.status==="waiting"&&!l.endTime).pop();
const el=lastLog?(Date.now()-lastLog.startTime):(Date.now()-sh.clockIn);
      html+=castChip(sh.castId,sh.castName,"waiting",null,el,(lastLog?lastLog.startTime:sh.clockIn),isOptimisticPath("shifts/"+sh.id));
  });
  html+='</div>';
  // 休憩ゾーン
  html+='<div id="dz-break" class="glass" style="border-radius:10px;padding:10px;min-height:60px;transition:background .2s;" ondragover="dzOver(event,\'break\')" ondragleave="dzLeave(\'break\')" ondrop="dzDrop(event,\'break\')">';
  html+='<div style="font-size:11px;font-weight:700;color:#ffa500;letter-spacing:.08em;margin-bottom:8px;">休憩 '+brk.length+'</div>';
  if(!brk.length)html+='<div style="font-size:11px;color:#333;text-align:center;padding:6px 0;">なし</div>';
  brk.forEach(sh=>{
const logs=sh.statusLog||[];
const lastLog=logs.filter(l=>l.status==="break"&&!l.endTime).pop();
const el=lastLog?(Date.now()-lastLog.startTime):(Date.now()-sh.clockIn);
html+=castChip(sh.castId,sh.castName,"break",null,el,(lastLog?lastLog.startTime:sh.clockIn),isOptimisticPath("shifts/"+sh.id));
  });
  html+='</div>';
  html+='</div>';

  // ===== 右: テーブルゾーン =====
  const tblCols="repeat(auto-fit,minmax(min(100%,clamp(130px,20vw,190px)),1fr))";
  html+='<div class="list-table-grid" style="display:grid;grid-template-columns:'+tblCols+';gap:clamp(8px,1.4vw,12px);align-content:start;align-items:start;">';
  S.tables.forEach(t=>{
const s=S.sessions[t.id];
const pending=tablePreparationPending(t.id);
const ac=assignmentsByTable[String(t.id)]||[];
const rv=s?rem(s.setEndTime):null;
const urg=rv!==null&&rv<600000&&rv>0;const exp=rv!==null&&rv<=0;
const tc=exp?"#ff4444":urg?"#ff6b6b":"#d4a017";
const tr=rv===null?"—":exp?"- "+ts(-rv):"残 "+ts(rv);
const hn=s?(s.items||[]).filter(i=>i.isHonShimei).map(itemCastName).filter(Boolean):[];
const bn=s?(s.items||[]).filter(i=>i.isBanaiShimei).map(itemCastName).filter(Boolean):[];
const isActive=!!s;
// マンツーマン過不足
let manBadge="";
if(isActive&&s){
  const diff=s.guests-ac.length;
  if(diff>0)manBadge='<span style="font-size:9px;color:#ff4444;border:1px solid rgba(255,68,68,.35);border-radius:3px;padding:1px 5px;background:rgba(255,68,68,.08);">-'+diff+'人</span>';
  else if(diff<0)manBadge='<span style="font-size:9px;color:#4ade80;border:1px solid rgba(74,222,128,.35);border-radius:3px;padding:1px 5px;background:rgba(74,222,128,.08);">+'+Math.abs(diff)+'人</span>';
  // diff===0: 均衡は表示しない
}
// テーブルカード（ドロップゾーン）
html+='<div id="dz-tbl-'+t.id+'" class="list-table-card '+(isActive?"list-table-active":"list-table-empty")+(pending?" table-preparation-pending":"")+'" '
  +'style="border-radius:10px;padding:10px;min-height:100px;transition:all .2s;cursor:'+(isActive||pending?"pointer":"default")+';'
  +'background:'+(isActive?"rgba(255,255,255,.05)":"rgba(255,255,255,.02)")+';'
  +'border:1px solid '+(isActive?"rgba(212,160,23,.3)":"rgba(255,255,255,.06)")+';'
  +(isV(t.id)?"border-color:rgba(124,77,255,.3);":"")+'" '
  +(isActive?'ondragover="dzOver(event,\'tbl\',\''+t.id+'\')" ondragleave="dzLeave(\'tbl\',\''+t.id+'\')" ondrop="dzDrop(event,\'tbl\',\''+t.id+'\')" ':'' )
  +'onclick="if(!event.defaultPrevented&&\''+t.id+'\')sv(\'tableDetail\',\''+t.id+'\')">';
// テーブル名行：テーブル名＋人数＋バッジ＋マンツーマン
html+='<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:5px;">';
html+='<div style="display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;">';
html+='<div class="list-table-heading" style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">';
html+='<span style="font-size:13px;font-weight:700;color:'+(isActive||pending?"#e8dcc8":"#444")+';">'+t.label+'</span>';
if(isActive&&s){
  const honCount=hn.length;
  const shownGuests=POS_CHARGES.tableGuestCount(s);
  const freeCount=Math.max(0,shownGuests-honCount-bn.length);
  if(!honCount&&!bn.length){
    // 全員フリー：人数 + Fバッジ
    html+='<span style="font-size:11px;color:#aaa;">'+shownGuests+'名</span>';
    html+='<span style="font-size:9px;color:#38bdf8;padding:1px 4px;border:1px solid #38bdf866;border-radius:2px;">F'+shownGuests+'</span>';
  } else {
    html+='<span style="font-size:11px;color:#aaa;">'+shownGuests+'名</span>';
    if(honCount)html+='<span style="font-size:9px;color:#ff4444;padding:1px 4px;border:1px solid #ff444466;border-radius:2px;">本'+honCount+'</span>';
    if(bn.length)html+='<span style="font-size:9px;color:#4ade80;padding:1px 4px;border:1px solid #4ade8066;border-radius:2px;">場'+bn.length+'</span>';
    if(freeCount>0)html+='<span style="font-size:9px;color:#38bdf8;padding:1px 4px;border:1px solid #38bdf866;border-radius:2px;">F'+freeCount+'</span>';
  }
}
html+='</div>';
// 備考
if(isActive&&s&&s.note)html+='<span style="font-size:10px;color:#ffa500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:120px;">'+s.note+'</span>';
html+='</div>';
html+='<div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex-shrink:0;">';
if(isV(t.id))html+='<span class="tag tv2" style="font-size:9px;">VIP</span>';
if(manBadge)html+=manBadge;
html+='</div>';
html+='</div>';
if(isActive&&s){
  // 残り時間
  html+='<div'+(s.setEndTime?' data-countdown="'+s.setEndTime+'" data-fmt="r"':'')+' style="font-size:12px;font-weight:700;color:'+tc+';" class="list-countdown '+(urg||exp?"urg":"")+'">'+tr+'</div>';
  // 本指名・場内指名の名前表示（フロアタブと同じ2列レイアウト）
  if(hn.length||bn.length){
    const maxSide=Math.max(hn.length,bn.length);
    const nomFs=DEV==="mobile"
      ?(maxSide>=8?'6px':maxSide>=7?'7px':maxSide>=6?'8px':maxSide>=5?'9px':'11px')
      :DEV==="tablet"
      ?(maxSide>=8?'7px':maxSide>=7?'8px':maxSide>=6?'9px':maxSide>=5?'10px':'12px')
      :(maxSide>=7?'10px':maxSide>=6?'12px':'14px');
    html+='<div class="list-nomination-row '+((hn.length&&bn.length)?"has-both":"has-one")+'" style="display:flex;gap:4px;margin-top:2px;">'
      +'<div style="flex:1;min-width:0;">'
      +(hn.length?'<div class="list-nomination list-nomination-hon" style="font-size:'+nomFs+';color:#ff4444;line-height:1.6;word-break:break-all;">'+hn.map(n=>'本指名 '+n).join('<br>')+'</div>':'')
      +'</div>'
      +'<div style="flex:1;min-width:0;text-align:right;">'
      +(bn.length?'<div class="list-nomination list-nomination-banai" style="font-size:'+nomFs+';color:#4ade80;line-height:1.6;word-break:break-all;text-align:right;">'+bn.map(n=>'場指名 '+n).join('<br>')+'</div>':'')
      +'</div>'
      +'</div>';
  }
  // ついているキャストチップ
  if(ac.length){
    html+='<div style="margin-top:6px;display:flex;flex-direction:column;gap:4px;">';
    ac.forEach(a=>{
      const el=Date.now()-(a.attachedAt||a.startTime);
      html+=castChip(a.castId,a.castName,"active",a,el,(a.attachedAt||a.startTime),isOptimisticPath("assignments/"+a.id));
    });
    html+='</div>';
  } else {
    html+='<div style="font-size:10px;color:#333;margin-top:6px;text-align:center;padding:4px;border:1px dashed rgba(255,255,255,.08);border-radius:4px;">ドロップ</div>';
  }
} else {
  html+=pending?tablePreparationStatusHtml(t.id):'<div style="font-size:11px;color:#333;margin-top:8px;">空席</div>';
}
html+='</div>';
  });
  html+='</div>';
  html+='</div>';

  // ＋付け回しボタン（フローティング）
  html+='<div style="position:sticky;bottom:16px;text-align:right;margin-top:12px;pointer-events:none;">';
  html+='<button class="btn gbg" onclick="tsukeMd={step:\'cast\',castId:null,type:null,tableId:null,time:\'\',useNow:true};om(\'tsuke\')" style="pointer-events:auto;padding:10px 20px;font-size:14px;font-weight:700;border-radius:24px;box-shadow:0 4px 20px rgba(0,0,0,.4);touch-action:manipulation;">＋ 付け回し</button>';
  html+='</div>';

  html+='</div>';
  return html;
}

// キャストチップ（ドラッグ可能なカード）
function castChip(castId,castName,zone,assign,elapsed,timerBase,pending=false){
  const isActive=zone==="active";
  const isWaiting=zone==="waiting";
  const isBreak=zone==="break";
  const col=isActive?(ASSIGN_TYPES[assign?.type]?.col||"#888"):isWaiting?"#4ade80":"#ffa500";
  const sfx=isActive?(TYPE_SFX[assign?.type]||"?"):"";
  const aid=assign?.id||"";
  const dragAttrs=pending?'draggable="false" ':'draggable="true" ';
  const eventAttrs=pending
    ?'onclick="event.stopPropagation()" '
    :'onclick="event.stopPropagation();chipTap(\''+castId+'\',\''+zone+'\',\''+aid+'\')" '
      +'ondragstart="chipDragStart(event,\''+castId+'\',\''+castName+'\',\''+zone+'\',\''+aid+'\')" '
      +'ondragend="chipDragEnd(event)" '
      +'ontouchstart="chipTouchStart(event,\''+castId+'\',\''+castName+'\',\''+zone+'\',\''+aid+'\')" '
      +'ontouchmove="chipTouchMove(event)" '
      +'ontouchend="chipTouchEnd(event)" ';
  return '<div class="list-cast-chip list-cast-'+zone+(isActive?' list-cast-type-'+(assign?.type||'unknown'):'')+'" '
+'data-cast-id="'+castId+'" data-cast-name="'+castName+'" data-zone="'+zone+'" data-assign-id="'+aid+'" '
+dragAttrs+eventAttrs
+'style="--list-cast-color:'+col+';display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-radius:7px;margin-bottom:4px;cursor:'+(pending?"wait":"grab")+';user-select:none;touch-action:none;'
+'background:'+(isActive?"rgba(0,0,0,.3)":isWaiting?"rgba(74,222,128,.08)":"rgba(255,165,0,.08)")+';'
+'border:1px solid '+col+'44;'+(pending?'opacity:.58;filter:saturate(.7);':'')+'">'
+'<div class="list-cast-main" style="display:flex;align-items:center;gap:6px;min-width:0;">'
+(isActive?'<span class="list-cast-type-badge" style="flex-shrink:0;font-size:9px;padding:1px 5px;border:1px solid '+col+';color:'+col+';border-radius:3px;font-weight:700;">'+sfx+'</span>':'')
+'<span class="list-cast-name" style="font-size:13px;font-weight:700;color:#e8dcc8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+castName+'</span>'
+'</div>'
+'<span class="list-elapsed-time" data-timer="'+timerBase+'" style="font-size:11px;font-family:monospace;color:'+col+';flex-shrink:0;">'+ts(elapsed).slice(3)+'</span>'
+'</div>';
}

// チップタップ（クリック）時の処理
function chipTap(castId,zone,assignId){
  if(isPendingCastMove(castId,assignId)){sbs(false,"保存中...");return;}
  if(zone==="active"&&assignId){openAssignActionModal(assignId);}
  else{openCastStatusModal(castId);}
}

// ===== ドラッグ&ドロップ（マウス）=====
function chipDragStart(e,castId,castName,zone,assignId){
  _dnd={dragging:true,castId,castName,fromZone:zone,assignId,ghost:null};
  e.dataTransfer.effectAllowed="move";
  e.dataTransfer.setData("text/plain",castId);
  e.currentTarget.style.opacity=".4";
}
function chipDragEnd(e){
  e.currentTarget.style.opacity="";
  // ドロップゾーンのハイライトを全解除
  document.querySelectorAll("[id^='dz-']").forEach(el=>{el.style.background="";el.style.boxShadow="";});
  _dnd.dragging=false;
}
function dzOver(e,zone,tableId){
  e.preventDefault();e.stopPropagation();
  e.dataTransfer.dropEffect="move";
  const el=document.getElementById(zone==="tbl"?"dz-tbl-"+tableId:zone==="waiting"?"dz-waiting":"dz-break");
  if(el){el.style.background=zone==="waiting"?"rgba(74,222,128,.15)":zone==="break"?"rgba(255,165,0,.15)":"rgba(167,139,250,.15)";
el.style.boxShadow=zone==="waiting"?"0 0 0 2px #4ade8066":zone==="break"?"0 0 0 2px #ffa50066":"0 0 0 2px #a78bfa66";}
}
function dzLeave(zone,tableId){
  const el=document.getElementById(zone==="tbl"?"dz-tbl-"+tableId:zone==="waiting"?"dz-waiting":"dz-break");
  if(el){el.style.background="";el.style.boxShadow="";}
}
function dzDrop(e,zone,tableId){
  e.preventDefault();e.stopPropagation();
  dzLeave(zone,tableId);
  if(!_dnd.dragging||!_dnd.castId)return;
  const {castId,castName,fromZone,assignId}=_dnd;
  _dnd.dragging=false;
  _dndExecute(castId,castName,fromZone,assignId,zone,tableId);
}

// ===== タッチDnD（iPad対応）=====
let _touch={active:false,castId:null,castName:null,fromZone:null,assignId:null,ghost:null,touchId:null};
function chipTouchStart(e,castId,castName,zone,assignId){
  // 既にドラッグ中は2本目の指を無視（残像バグ防止）
  if(_touch.active)return;
  const t=e.changedTouches[0];
  _touch={active:true,castId,castName,fromZone:zone,assignId,ghost:null,startX:t.clientX,startY:t.clientY,moved:false,touchId:t.identifier};
  // ゴーストを作成
  const src=e.currentTarget.cloneNode(true);
  src.style.cssText="position:fixed;pointer-events:none;z-index:9999;opacity:.85;width:160px;border-radius:8px;padding:8px 12px;background:#1a1a2e;border:1px solid rgba(212,160,23,.5);color:#e8dcc8;font-size:13px;font-weight:700;transform:scale(1.05);transition:none;left:"+(t.clientX-80)+"px;top:"+(t.clientY-20)+"px;";
  document.body.appendChild(src);
  _touch.ghost=src;
}
function chipTouchMove(e){
  if(!_touch.active)return;
  e.preventDefault();
  // ドラッグを開始した指のみ追跡
  const t=Array.from(e.touches).find(x=>x.identifier===_touch.touchId)||e.touches[0];
  if(_touch.ghost){_touch.ghost.style.left=(t.clientX-80)+"px";_touch.ghost.style.top=(t.clientY-20)+"px";}
  _touch.moved=true;
  // ドロップ候補ハイライト
  document.querySelectorAll("[id^='dz-']").forEach(el=>{
const r=el.getBoundingClientRect();
const over=t.clientX>=r.left&&t.clientX<=r.right&&t.clientY>=r.top&&t.clientY<=r.bottom;
el.style.background=over?(el.id.includes("waiting")?"rgba(74,222,128,.15)":el.id.includes("break")?"rgba(255,165,0,.15)":"rgba(167,139,250,.15)"):"";
el.style.boxShadow=over?(el.id.includes("waiting")?"0 0 0 2px #4ade8066":el.id.includes("break")?"0 0 0 2px #ffa50066":"0 0 0 2px #a78bfa66"):"";
  });
}
function chipTouchEnd(e){
  if(!_touch.active)return;
  // ドラッグを開始した指が離れたかチェック（別の指なら無視）
  const changed=Array.from(e.changedTouches).find(x=>x.identifier===_touch.touchId);
  if(!changed)return;
  if(_touch.ghost){_touch.ghost.remove();_touch.ghost=null;}
  document.querySelectorAll("[id^='dz-']").forEach(el=>{el.style.background="";el.style.boxShadow="";});
  if(!_touch.moved){_touch.active=false;return;} // タップは chipTap で処理
  const t=changed;
  let zone=null,tableId=null;
  document.querySelectorAll("[id^='dz-']").forEach(el=>{
const r=el.getBoundingClientRect();
if(t.clientX>=r.left&&t.clientX<=r.right&&t.clientY>=r.top&&t.clientY<=r.bottom){
  if(el.id==="dz-waiting")zone="waiting";
  else if(el.id==="dz-break")zone="break";
  else if(el.id.startsWith("dz-tbl-")){zone="tbl";tableId=el.id.replace("dz-tbl-","");}
}
  });
  const {castId,castName,fromZone,assignId}=_touch;
  _touch.active=false;
  if(zone)_dndExecute(castId,castName,fromZone,assignId,zone,tableId);
}

// ===== DnD実行処理 =====
function _dndExecute(castId,castName,fromZone,assignId,toZone,tableId){
  if(isPendingCastMove(castId,assignId)){sbs(false,"保存中...");return;}
  // 待機→待機、休憩→休憩は無視
  if(fromZone===toZone&&toZone!=="tbl")return;
  // テーブル上のchip(zone="active")→同じテーブルは無視、別テーブルは許可
  if(fromZone==="active"&&toZone==="tbl"&&S.assignments[assignId]?.tableId===tableId)return;
  if(toZone==="waiting"){
// テーブル or 休憩 → 待機
if(assignId)endAssign(assignId);
else if(fromZone==="break")moveToWaiting(castId);
  } else if(toZone==="break"){
// テーブル or 待機 → 休憩（アサイン終了とstatus="break"を1回のFirebase writeにまとめる）
moveToBreak(castId);
  } else if(toZone==="tbl"&&tableId){
// 待機 or 休憩 or テーブル → テーブル
const tblSession=S.sessions[tableId];
if(!tblSession)return; // 空席は不可
const prevAid=(assignId&&(fromZone==="active"||fromZone==="tbl"))?assignId:null;
openTsukeAuto(castId,castName,tableId,prevAid);
  }
}
// ===== 付け回し自動タイプ判定 =====
function getAutoType(castId,tableId){
  const s=S.sessions[tableId];if(!s)return{autoType:null,limitedTypes:null};
  const honIds=(s.items||[]).filter(i=>i.isHonShimei).map(i=>String(i.castId));
  const banaiIds=(s.items||[]).filter(i=>i.isBanaiShimei).map(i=>String(i.castId));
  if(honIds.includes(String(castId)))return{autoType:"hon",limitedTypes:null};
  if(banaiIds.includes(String(castId)))return{autoType:"banai",limitedTypes:null};
  // 付けるキャスト自身の指名情報がない場合はフリー/ヘルプのみ
  return{autoType:null,limitedTypes:["free","help"]};
}
function openTsukeAuto(castId,castName,tableId,prevAssignId){
  const{autoType,limitedTypes}=getAutoType(castId,tableId);
  if(autoType){
tsukeMd={step:"time",castId,castName,type:autoType,tableId,time:"",useNow:true,limitedTypes:null,prevAssignId:prevAssignId||null};
  }else{
tsukeMd={step:"type",castId,castName,type:null,tableId,time:"",useNow:true,limitedTypes,prevAssignId:prevAssignId||null};
  }
  md="tsuke";rModal();
}
function execMoveToTable(tableId){
  openTsukeAuto(window._moveCastId,window._moveCastName,tableId,window._moveFromAid);
}

// ===== 付け回し履歴画面 =====
function rAssignHistory(){
  const allA=Object.values(S.assignments||{}).sort((a,b)=>a.startTime-b.startTime);
  let html='<div style="max-width:780px;margin:0 auto;">';
  html+='<div style="display:flex;align-items:center;gap:10px;margin-bottom:16px;flex-wrap:wrap;">';
  html+='<button class="btn" onclick="sv(\'list\')" style="padding:6px 12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:4px;font-size:13px;touch-action:manipulation;">← リスト</button>';
  html+='<h2 style="font-family:\'Cormorant Garamond\',serif;font-size:22px;color:#d4a017;flex:1;">付け回し履歴</h2>';
  html+='<button class="btn" onclick="exportAssignHistCSV()" style="padding:7px 14px;background:rgba(74,222,128,.08);border:1px solid rgba(74,222,128,.25);color:#4ade80;border-radius:5px;font-size:12px;font-weight:700;touch-action:manipulation;">CSV出力</button>';
  html+='</div>';
  if(!allA.length){html+='<div style="color:#555;font-size:14px;padding:20px 0;">付け回しデータがありません</div></div>';return html;}

  // タイプ別フィルタータブ
  const typeKeys=["all",...Object.keys(ASSIGN_TYPES)];
  const curFilter=window._assignHistFilter||"all";
  html+='<div style="display:flex;gap:6px;margin-bottom:14px;flex-wrap:wrap;">';
  typeKeys.forEach(k=>{
const lbl=k==="all"?"すべて":(ASSIGN_TYPES[k]?.label||k);
const col=k==="all"?"#888":(ASSIGN_TYPES[k]?.col||"#888");
const isAc=curFilter===k;
html+='<button class="btn" data-fk="'+k+'" onclick="window._assignHistFilter=this.dataset.fk;render()" style="padding:5px 12px;border-radius:16px;font-size:12px;font-weight:700;touch-action:manipulation;background:'+(isAc?"rgba(255,255,255,.12)":"rgba(255,255,255,.04)")+';border:1px solid '+(isAc?col+"99":"rgba(255,255,255,.08)")+';color:'+(isAc?col:"#555")+';">'+lbl+'</button>';
  });
  html+='</div>';

  // フィルタリング
  const filtered=curFilter==="all"?allA:allA.filter(a=>a.type===curFilter);

  // テーブル×セッションでグループ化
  const sessionMap={};
  filtered.forEach(a=>{
const sid=a.sessionId||("nosid_"+a.startTime);
const key=a.tableId+"::"+sid;
if(!sessionMap[key])sessionMap[key]={tableId:a.tableId,sid,assigns:[]};
sessionMap[key].assigns.push(a);
  });

  // 会計終了済みセッションのみ・入店時刻の新しい順にソート
  const allSessions=Object.values(sessionMap)
.filter(({tableId,assigns})=>{
  const currentSess=S.sessions[tableId];
  const sessionId=assigns[0].sessionId;
  // 現在進行中のセッションは除外
  if(currentSess&&(sessionId==null||assigns.some(a=>assignmentMatchesSession(a,currentSess))))return false;
  return true;
})
.sort((a,b)=>{
  const ta=a.assigns[0].sessionId||a.assigns[0].startTime;
  const tb=b.assigns[0].sessionId||b.assigns[0].startTime;
  return tb-ta; // 新しい入店時刻が上
});

  if(!allSessions.length){html+='<div style="color:#555;font-size:14px;padding:20px 0;">会計終了済みの付け回しデータがありません</div></div>';return html;}

  allSessions.forEach(({tableId,assigns})=>{
const t=S.tables.find(t=>t.id===tableId);if(!t)return;
const group=assigns.sort((a,b)=>a.startTime-b.startTime);
const sessionTs=group[0].sessionId||group[0].startTime;
const inTime=new Date(sessionTs).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
// 会計履歴からセッション情報を取得
const histRec=(S.history||[]).find(h=>h.tableId===t.id&&assignmentMatchesSession(group[0],h));
const guests=histRec?.receiptGuests??histRec?.guests??"?";
const honNames=histRec?(histRec.items||[]).filter(i=>i.isHonShimei).map(itemCastName).filter(Boolean):[];
const banaiNames=histRec?(histRec.items||[]).filter(i=>i.isBanaiShimei).map(itemCastName).filter(Boolean):[];
const note=histRec?.note||"";

// セッションヘッダー
const _canViewBill=!!histRec&&posCanView("history");
html+='<div class="glass" style="border-radius:10px;margin-bottom:10px;overflow:hidden;">';
html+='<div style="padding:10px 14px;background:rgba(212,160,23,.08);border-bottom:2px solid rgba(212,160,23,.2);display:flex;align-items:center;flex-wrap:wrap;gap:8px;'+(_canViewBill?'cursor:pointer;':'')+'" '
  +(_canViewBill?'data-hrid="'+histRec.id+'" onclick="window._viewHistRec=(S.history||[]).find(h=>h.id===Number(this.dataset.hrid));md=\'viewHistDetail\';rModal()"':'')+' >';
html+='<span style="font-size:15px;font-weight:700;color:#d4a017;">'+t.label+'</span>';
if(note)html+='<span style="font-size:12px;color:#ffa500;">'+note+'</span>';
html+='<span style="font-size:12px;color:#888;">'+inTime+'〜</span>';
html+='<span style="font-size:12px;color:#aaa;">'+guests+'名</span>';
if(honNames.length)html+='<span style="font-size:11px;color:#ff4444;background:rgba(255,68,68,.1);padding:2px 8px;border-radius:10px;">本: '+honNames.join("・")+'</span>';
if(banaiNames.length)html+='<span style="font-size:11px;color:#4ade80;background:rgba(74,222,128,.1);padding:2px 8px;border-radius:10px;">場: '+banaiNames.join("・")+'</span>';
html+='<span style="margin-left:auto;font-size:11px;color:#555;">'+group.length+'件</span>';
if(_canViewBill)html+='<span style="font-size:10px;color:#d4a017;padding:1px 7px;border:1px solid rgba(212,160,23,.35);border-radius:3px;flex-shrink:0;">明細 ▶</span>';
html+='</div>';

// アサイン行をタイプ別エリアに分割
const areaTypes=[
  {key:"hon",   label:"本指名",   col:ASSIGN_TYPES.hon.col,   types:["hon"]},
  {key:"free",  label:"フリー",   col:ASSIGN_TYPES.free.col,  types:["free","harem"]},
  {key:"help",  label:"ヘルプ",   col:ASSIGN_TYPES.help.col,  types:["help"]},
  {key:"banai", label:"場内指名", col:ASSIGN_TYPES.banai.col, types:["banai"]},
];
areaTypes.forEach(area=>{
  const aItems=group.filter(a=>area.types.includes(a.type));
  if(!aItems.length)return;
  html+='<div style="padding:4px 14px 4px 14px;">';
  html+='<div style="font-size:10px;font-weight:700;color:'+area.col+';padding:3px 8px;background:'+area.col+'12;border-left:2px solid '+area.col+';border-radius:0 3px 3px 0;margin-bottom:4px;">'+area.label+' ('+aItems.length+'件)</div>';
  aItems.forEach(a=>{
    const sT=new Date(a.startTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
    const eT=a.endTime?new Date(a.endTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}):"終了";
    const dur=a.endTime?fmtDur(a.endTime-a.startTime):null;
    html+='<div style="display:grid;grid-template-columns:1fr auto auto auto;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.03);">';
    html+='<span style="font-size:13px;font-weight:700;color:#e8dcc8;">'+a.castName+'</span>';
    html+='<span style="font-size:11px;color:#555;white-space:nowrap;text-align:right;">'+sT+'→'+eT+(dur?'<br>('+dur+')':'')+'</span>';
    html+='<span style="font-size:10px;color:#444;"></span>';
    html+='<button class="btn" data-daid="'+a.id+'" onclick="event.stopPropagation();deleteAssign(this.dataset.daid)" style="padding:4px 8px;background:rgba(255,80,80,.08);border:1px solid rgba(255,80,80,.2);color:#ff6b6b;border-radius:4px;font-size:10px;touch-action:manipulation;">削除</button>';
    html+='</div>';
  });
  html+='</div>';
});
html+='</div>'; // end glass
  });
  html+='</div>';
  return html;
}

function rTableDetail(){
  const tid=window._detailTid;
  const t=S.tables.find(t=>t.id===tid);
  if(!t)return '<div style="padding:20px;"><button class="btn" onclick="sv(\'list\')" style="color:#888;background:none;font-size:13px;">← リストへ戻る</button><div style="color:#555;margin-top:16px;">テーブルが見つかりません</div></div>';
  const s=S.sessions[tid];
  const allA=tableSessionAssignments(S.assignments,tid,s).map(([,a])=>a)
.sort((a,b)=>a.startTime-b.startTime);
  const acA=allA.filter(a=>!a.endTime);
  const doneA=allA.filter(a=>a.endTime);
  const relatedCastIds=new Set(allA.map(a=>String(a.castId)));

  let html='<div style="max-width:600px;margin:0 auto;">';
  html+='<div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;">';
  html+='<button class="btn" onclick="sv(\'list\')" style="padding:6px 12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:4px;font-size:13px;touch-action:manipulation;">← リスト</button>';
  html+='<h2 style="font-family:\'Cormorant Garamond\',serif;font-size:22px;color:#d4a017;">'+t.label+'</h2>';
  if(isV(tid))html+='<span class="tag tv2">VIP</span>';
  html+='</div>';

  // テーブル情報カード
  html+='<div class="glass" style="border-radius:8px;padding:14px;margin-bottom:14px;">';
  if(s){
const rv=rem(s.setEndTime);const urg=rv!==null&&rv<600000&&rv>0;const exp=rv!==null&&rv<=0;
const tc=exp?"#ff4444":urg?"#ff6b6b":"#d4a017";const tr=rv===null?"—":exp?"- "+ts(-rv):"残 "+ts(rv);
const hn=(s.items||[]).filter(i=>i.isHonShimei).map(itemCastName).filter(Boolean);
const bn=(s.items||[]).filter(i=>i.isBanaiShimei).map(itemCastName).filter(Boolean);
const shownGuests=POS_CHARGES.tableGuestCount(s),honCount=hn.length;const freeCount=Math.max(0,shownGuests-honCount);
let guestStr=shownGuests+'名'+(honCount>0&&freeCount>0?' (本'+honCount+' F'+freeCount+')':honCount>0?' (本'+honCount+')':' (F'+shownGuests+')');
html+='<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">';
html+='<div><div style="font-size:12px;color:#999;">'+new Date(s.startTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"})+(s.setEndTime?' → '+new Date(s.setEndTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}):"")+" · "+guestStr+'</div>';
if(hn.length||bn.length){html+='<div style="font-size:11px;margin-top:3px;">'+hn.map(n=>'<span style="color:#ff4444;margin-right:5px;">本'+n+'</span>').join("")+bn.map(n=>'<span style="color:#4ade80;margin-right:5px;">場'+n+'</span>').join("")+'</div>';}
html+='</div><div style="font-size:22px;font-weight:700;color:'+tc+';" class="'+(urg||exp?"urg":"")+'">'+tr+'</div></div>';
html+='<button class="btn gbg" onclick="tsukeMd={step:\'cast\',castId:null,type:null,tableId:\''+tid+'\',time:\'\'};om(\'tsuke\')" style="width:100%;padding:10px;font-size:14px;font-weight:700;border-radius:6px;touch-action:manipulation;">＋ 付ける</button>';
  } else {
html+='<div style="font-size:13px;color:#555;">（会計済み・付け回し履歴のみ表示）</div>';
  }
  html+='</div>';

  // ===== 現在（コンパクト・タップで詳細）=====
  html+='<div class="glass" style="border-radius:8px;padding:14px;margin-bottom:14px;">';
  html+='<div class="st" style="margin-bottom:10px;">現在</div>';
  if(!acA.length){html+='<div style="font-size:13px;color:#555;">付け回しなし</div>';}
  acA.forEach(a=>{
const col=ASSIGN_TYPES[a.type]?.col||"#888";const lbl=ASSIGN_TYPES[a.type]?.label||a.type;
const elapsed=Date.now()-(a.attachedAt||a.startTime);
html+='<div data-atd="'+a.id+'" onclick="openAssignActionModal(this.dataset.atd)" style="padding:12px 16px;background:rgba(0,0,0,.2);border:1px solid '+col+'55;border-radius:8px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;cursor:pointer;touch-action:manipulation;">';
// 左：タイプバッジ＋キャスト名
html+='<div style="display:flex;align-items:center;gap:10px;">';
html+='<span style="font-size:11px;padding:2px 8px;border:1px solid '+col+';color:'+col+';border-radius:4px;font-weight:700;white-space:nowrap;">'+lbl+'</span>';
html+='<span style="font-size:16px;font-weight:700;color:#e8dcc8;">'+a.castName+'</span>';
html+='</div>';
// 右：経過時間（data-timerでtickList更新）
html+='<span data-timer="'+(a.attachedAt||a.startTime)+'" style="font-size:22px;font-weight:700;font-family:monospace;color:'+col+';">'+ts(elapsed).slice(3)+'</span>';
html+='</div>';
  });
  html+='</div>';

  // ===== 付け回し履歴 =====
  if(doneA.length){
html+='<div class="glass" style="border-radius:8px;padding:14px;margin-bottom:14px;">';
html+='<div class="st" style="margin-bottom:12px;">付け回し履歴 ('+doneA.length+'件)</div>';
// タイプ別エリア定義
const areaTypes=[
  {key:"hon", label:"本指名", col:"#d4a017", types:["hon"]},
  {key:"free",   label:"フリー", col:"#38bdf8", types:["free","harem"]},
  {key:"help",   label:"ヘルプ", col:"#4ade80", types:["help"]},
  {key:"banai",  label:"場内指名", col:"#a78bfa", types:["banai"]},
];
areaTypes.forEach(area=>{
  const aItems=doneA.filter(a=>area.types.includes(a.type));
  if(!aItems.length)return;
  html+='<div style="margin-bottom:12px;">';
  html+='<div style="font-size:11px;font-weight:700;color:'+area.col+';padding:4px 10px;background:'+area.col+'12;border-left:3px solid '+area.col+';border-radius:0 4px 4px 0;margin-bottom:6px;">'+area.label+' ('+aItems.length+'件)</div>';
  [...aItems].reverse().forEach(a=>{
    const col=ASSIGN_TYPES[a.type]?.col||"#555";
    const lbl=ASSIGN_TYPES[a.type]?.label||a.type;
    const worked=a.endTime-a.startTime;
    const sT=new Date(a.startTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
    const eT=new Date(a.endTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
    html+='<div style="display:grid;grid-template-columns:auto 1fr auto auto;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.04);">';
    html+='<span style="font-size:11px;font-weight:700;padding:2px 8px;border:1px solid '+col+'88;color:'+col+';border-radius:10px;background:'+col+'12;">'+lbl+'</span>';
    html+='<span style="font-size:13px;color:#e8dcc8;font-weight:600;">'+a.castName+'</span>';
    html+='<span style="font-size:11px;color:#555;white-space:nowrap;text-align:right;">'+sT+'→'+eT+'<br><span style="color:#444;">('+fmtDur(worked)+')</span></span>';
    html+='<div style="display:flex;gap:3px;">';
    html+='<button class="btn" data-aidct2="'+a.id+'" onclick="event.stopPropagation();openChangeType(this.dataset.aidct2)" style="padding:3px 6px;background:rgba(167,139,250,.08);border:1px solid rgba(167,139,250,.2);color:#a78bfa;border-radius:3px;font-size:10px;touch-action:manipulation;">タイプ</button>';
    html+='<button class="btn" data-eid2="'+a.id+'" onclick="event.stopPropagation();openEditAssignTime(this.dataset.eid2)" style="padding:3px 6px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:3px;font-size:10px;touch-action:manipulation;">時刻</button>';
    html+='<button class="btn" data-aid5="'+a.id+'" onclick="event.stopPropagation();deleteAssign(this.dataset.aid5)" style="padding:3px 6px;background:rgba(255,80,80,.06);border:1px solid rgba(255,80,80,.15);color:#ff6b6b;border-radius:3px;font-size:10px;touch-action:manipulation;">削除</button>';
    html+='</div>';
    html+='</div>';
  });
  html+='</div>';
});
html+='</div>';
  }

  html+='</div>';
  return html;
}

function openAssignActionModal(aid){if(isPendingAssignment(aid)){sbs(false,"保存中...");return;}window._editAid=aid;md="assignAction";rModal();}

function openEditAssignTime(aid){
  if(isPendingAssignment(aid)){sbs(false,"保存中...");return;}
  window._editAid=aid;md="editAssignTime";rModal();
}
async function saveAssignTimeEdit(){
  const aid=window._editAid;
  if(isPendingAssignment(aid)){sbs(false,"保存中...");return;}
  const current=S.assignments[aid];if(!current)return;
  const expected=cloneData(current);
  const desired=cloneData(current);
  const sEl=document.getElementById("eat-start");
  const eEl=document.getElementById("eat-end");
  if(sEl&&sEl.value){
desired.startTime=hhmm2ts(sEl.value);
desired.attachedAt=desired.startTime; // カウントアップ基準も同期
  }
  if(eEl&&eEl.value){desired.endTime=hhmm2ts(eEl.value);if(desired.startTime&&desired.endTime<=desired.startTime)desired.endTime+=86400000;}
  else if(eEl&&eEl.value==="")desired.endTime=null;
  if(desired.endTime&&desired.endTime-desired.startTime>86400000){alert("付け回し時間は24時間以内にしてください。");return;}
  const updates={[FB_ROOT+"/assignments/"+aid]:desired};
  const expectedRecords={["assignments/"+aid]:expected};
  if(!!current.endTime!==!!desired.endTime){
    const shift=getShiftByCastId(current.castId);
    if(!desired.endTime&&!shift){alert("終了を取り消すにはキャストの出勤が必要です。");return;}
    if(shift){updates[FB_ROOT+"/shifts/"+shift.id]=shiftWithStatus(shift,desired.endTime?"waiting":"active",Date.now());expectedRecords["shifts/"+shift.id]=cloneData(shift);}
  }
  await withDataOperation("assignment:"+aid,async()=>{
    try{
      await guardedCheckedNodeUpdate(
        updates,
        root=>{
          if(!desired.endTime&&remoteActiveAssign(root,desired.castId,[aid]))return{ok:false,message:"このキャストは他端末ですでに別のテーブルへ付け回されています。"};
          if(current.endTime&&!desired.endTime){
            const session=root.sessions?.[current.tableId];
            if(!session||session.startTime!==current.sessionId)return{ok:false,message:"元のテーブルは会計または変更済みです。終了は取り消せません。"};
          }
          return{ok:true};
        },
        {expectedRecords,readActiveAssignCasts:[current.castId],readPaths:current.endTime&&!desired.endTime?["sessions/"+current.tableId]:[]}
      );
      sbs(true,"同期済み ✓");closeM();render();
    }catch(e){
      sbs(false,"保存エラー");
      alert(e.userMessage||"付け回し時刻の保存に失敗しました。最新状態を確認してください。");
    }
  });
}

// ===== CHECKIN =====
function resetCheckinState(){ci={guests:1,setMenu:null,setType:null,honShimeis:[],douhan:false,douhanCastIds:[],freedrink:false,single:false,note:""};etv=roundHHMM(5);}
function openCheckinWizard(tableId){
  if(!posRequireView("floor"))return;
  if(checkoutBusy||tableChangeBusy||entryTimeBusy||chargeSaveBusy||tablePreparationBusy||checkinBusy)return;
  if(tablePreparationPending(tableId)){openTablePreparation(tableId);return;}
  at=tableId;resetCheckinState();md="ci-guests";rModal();
}
function cancelCheckin(){if(checkinBusy)return;resetCheckinState();at=null;closeM();render();}
function ciGo(step){md=step;rModal();}
function ciSetGuests(n){const v=parseInt(n,10);if(v>0){ci.guests=v;ciGo("ci-set-type");}}
function ciSelectSetType(type){ci.setType=type;ci.setMenu=null;ciGo("ci-set");}
function ciSelectSet(id){ci.setMenu=id;ciGo("ci-time");}
function ciToggleHon(id){
  id=parseInt(id,10);
  ci.honShimeis=ci.honShimeis.includes(id)?ci.honShimeis.filter(x=>x!==id):[...ci.honShimeis,id];
  ci.douhanCastIds=(ci.douhanCastIds||[]).filter(cid=>ci.honShimeis.some(hid=>String(hid)===String(cid)));
  ci.douhan=ci.douhanCastIds.length>0;
  rModal();
}
function ciAfterHon(){if(ci.honShimeis.length>0)ciGo("ci-douhan");else if(ci.guests===1)ciGo("ci-single");else ciGo("ci-note");}
function ciSetDouhanCast(id){
  const value=String(id||"");
  const cast=ci.honShimeis.find(cid=>String(cid)===value);
  if(cast==null)ci.douhanCastIds=[];
  else{
    const selected=gmsUniqueStrings(ci.douhanCastIds||[]);
    ci.douhanCastIds=selected.includes(value)?selected.filter(cid=>cid!==value):[...selected,value];
  }
  ci.douhan=ci.douhanCastIds.length>0;
  rModal();
}
function ciAfterDouhan(){if(ci.guests===1)ciGo("ci-single");else ciGo("ci-note");}
function ciSetSingle(v){ci.single=!!v;rModal();}
function ciAfterSingle(){ciGo("ci-note");}
function saveNoteInline(val){const s=S.sessions[at];if(!s)return;s.note=val;save("sessions/"+at,S.sessions[at]);}

// ===== ORDER =====
// order画面は一度だけHTML構造を組み立てる
// タイマーや注文リストは差分更新（renderOrderPartial）で更新
// アイテム分類ヘルパー
function isSetCatItem(i){
  if(!i||i.isDiscount)return false;
  if(i.isSet||i.isHonShimei||i.isBanaiShimei||i.isExtension||i.isRoomCharge||i.isVipCharge||i.isKaraokeCharge)return true;
  if(["set","honShimei","banaiShimei","extension","banaiExtension","vipRoom","karaokeRoom","dohan","singleCharge"].includes(i.category)||i.backType==="dohan"||["single","extension","room"].includes(i.chargeRole))return true;
  // Explicit order metadata takes priority over a product name that resembles a charge.
  if(["guest","cast"].includes(i.orderSection)||["guestDrink","freeDrink","castDrink","champagneWine","keepBottle"].includes(i.category)||["castDrink","champagneWine","keepBottle"].includes(i.backType))return false;
  return i.label==="同伴料"||String(i.label||"").includes("シングルチャージ");
}
function isGuestCatItem(i){return orderItemSection(i)==="guest";}
function isCastCatItem(i){return orderItemSection(i)==="cast";}
function orderItemSection(i){
  if(!i||i.isDiscount)return"";
  if(isSetCatItem(i))return"set";
  if(["castDrink","champagneWine","keepBottle"].includes(i.category)||["castDrink","champagneWine","keepBottle"].includes(i.backType))return"cast";
  if(["guestDrink","freeDrink"].includes(i.category))return"guest";
  if(i.orderSection==="guest"||i.orderSection==="cast")return i.orderSection;
  const id=String(i.id||"");
  if(id.startsWith("gcu_")||isFreeDrinkItem(i))return"guest";
  if(/^(?:cd|cu|cci|castDrinks|castCustomItems|champagne|keepBottles|wine|whisky|shochu|brandy)_/.test(id))return"cast";
  const inMenu=key=>(S.menus?.[key]||[]).some(menu=>id===String(menu.id)||id.startsWith(String(menu.id)+"_"));
  if(inMenu("champagne")||inMenu("keepBottles"))return"cast";
  if(inMenu("drinks"))return"guest";
  if(i.castId!=null&&String(i.castId)!==""||Array.isArray(i.backTargetCastIds)&&i.backTargetCastIds.length)return"cast";
  // Legacy rows without surviving category metadata remain visible in GUEST.
  return"guest";
}
function remItemDetail(id){const s=S.sessions[at];const item=(s?.items||[]).find(i=>i.id===id);chargeSessionIdentity=cloneData(s);window._delItemId=id;window._delItemLabel=item?item.label:'このアイテム';window._delPrevMd=md;om('confirm-del');}
function isBanaiExtensionBackItem(i){
  if(!i||isSetCatItem(i)||i.isDiscount)return false;
  const id=String(i.id||"");
  if(i.category==="champagneWine"||i.category==="keepBottle")return true;
  const inMenu=(key)=>(S.menus?.[key]||[]).some(d=>id===String(d.id)||id.startsWith(String(d.id)+"_"));
  return inMenu("champagne")||inMenu("keepBottles");
}
async function execDelItem(){if(chargeSaveBusy)return;const id=window._delItemId,prev=window._delPrevMd;if(!id)return;const saved=await remItem(id);if(!saved)return;window._delItemId=null;window._delItemLabel=null;window._delPrevMd=null;if(prev){md=prev;rModal();}else closeM();}
async function execDeleteSession(){
  if(!posIsOp())return posDenyAccess();
  if(!at||!S.sessions[at])return;
  const tableId=at,identity=cloneData(S.sessions[tableId]);
  return withDataOperation("table:"+tableId,async()=>{
    try{
      await waitForSessionSaveQueue(tableId);
      if(sessionSaveStates[tableId]?.status==="error")throw Object.assign(new Error("unsaved orders"),{userMessage:"未保存のオーダーがあります。保存エラーを解消してから削除してください。"});
      const session=cloneData(S.sessions[tableId]);
      if(!sameSessionIdOnly(session,identity))throw new Error("session changed");
      await guardedCloseSession(tableId,session);
      sbs(true,"同期済み ✓");
    }catch(e){
      sbs(false,"保存エラー");
      alert(e.userMessage||"テーブル削除に失敗しました。最新状態を確認してください。");
      return;
    }
    const fom=document.getElementById("floor-order-modal");if(fom)fom.style.display="none";
    at=null;md=null;vw="floor";render();
  });
}

// ===== ラストオーダー機能 =====
function toggleLO(){
  if(!S.loMode){om("loModeOn");}
  else{md="loList";rModal();}
}
function execLOStart(){
  S.loMode=true;S.loStatus={};
  if(window._db)guardedRootUpdate({loMode:true,loStatus:null}).then(()=>sbs(true,"同期済み ✓"));
  closeM();render();
}
function execLOComplete(){
  const tid=window._loTableId;if(!tid)return;
  S.loStatus[tid]="done";
  if(window._db)guardedSet("loStatus/"+tid,"done").then(()=>sbs(true,"同期済み ✓"));
  window._loTableId=null;md="loList";rModal();
}
function execLOUndone(tid){
  delete S.loStatus[tid];
  if(window._db)guardedRemove("loStatus/"+tid).then(()=>sbs(true,"同期済み ✓"));
  md="loFix";rModal();
}
function execLOEnd(){
  S.loMode=false;S.loStatus={};
  if(window._db)guardedRootUpdate({loMode:false,loStatus:null}).then(()=>sbs(true,"同期済み ✓"));
  closeM();render();
}


function odq(id){
  qv=1;
  const menuSources=[
    {items:S.menus.drinks||[],category:""},
    {items:S.menus.champagne||[],category:"champagneWine"},
    {items:S.menus.keepBottles||[],category:"keepBottle"}
  ];
  const source=menuSources.find(entry=>entry.items.some(item=>item.id===id));
  const d=source?.items.find(item=>item.id===id);
  if(d){
    qm={id:d.id,label:d.label,price:d.price,category:source.category,...(source.category===""?{itemData:{orderSection:"guest"}}:{})};
    const paidBottle=(source.category==="champagneWine"||source.category==="keepBottle")&&Number(d.price)>0;
    const eligibleIds=paidBottle?gmsBottleBackEligibleCastIds(S.sessions[at]?.items||[]):[];
    const eligibleCasts=paidBottle?gmsBottleBackTargetCasts(S.sessions[at]?.items||[]):[];
    if(eligibleIds.length){
      if(eligibleCasts.length!==eligibleIds.length){alert("本指名・場内延長の売上対象キャスト情報を確認できません。指名情報を確認してください。");qm=null;return;}
      qm.itemData=gmsBottleBackItemData(eligibleCasts,source.category);
      md="liquor-target";rModal();
    }else om("qty");
  }
}
function ofdq(){om("fd");}
function selectFreeDrink(minutes,price){qv=S.sessions[at]?.guests||1;qm={id:"fd_add",label:price===0?freeDrinkLabel(0):freeDrinkLabel(minutes),price,category:"",isFreeDrink:true,freeDrinkMinutes:minutes};om("qty");}
function oet(){
  const s=S.sessions[at];const t=new Date(s.startTime);
  etv=roundHHMM(5);
  om("et");
}
function historySetEndTime(h){
  const start=Number(h?.startTime)||0;
  const baseSet=(h?.items||[]).find(i=>i?.isSet&&!(Number(i.addedGuests)>0));
  const minutes=Number(baseSet?.minutes)||0;
  // Quantities and added-guest sets are charges, not additional elapsed time.
  if(start>0&&minutes>0){
    const end=start+(minutes+extensionMinutesTotal(h))*60000;
    if(Number.isFinite(new Date(end).getTime()))return end;
  }
  const savedEnd=Number(h?.setEndTime)||0;
  return savedEnd>start&&Number.isFinite(new Date(savedEnd).getTime())?savedEnd:null;
}
function historyTimeLabel(h,withDate=false){
  const start=Number(h?.startTime)||0;
  const setEnd=historySetEndTime(h);
  const startText=start
    ?new Date(start).toLocaleString("ja-JP",withDate?{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"}:{hour:"2-digit",minute:"2-digit"})
    :"--:--";
  const endText=setEnd?new Date(setEnd).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}):"";
  return "入店 "+startText+(endText?" → セット終了 "+endText:"");
}
function includedConsumptionTax(total){
  return Math.floor(Math.max(0,Number(total)||0)/11);
}

// ===== HISTORY / SETTINGS は省略なし =====
function rHist(){
  if(!posIsOp()&&!posCanView("history"))return "";
  let html='<div style="max-width:720px;margin:0 auto;">';
  html+='<h2 style="font-family:Cormorant Garamond,serif;font-size:22px;color:#d4a017;margin-bottom:16px;">会計履歴</h2>';
  // 現状サマリー（現在の営業日のデータ）
  if(posIsOp()){
  const todaySales=(S.history||[]).reduce((a,h)=>a+h.total,0);
  const pendingSales=Object.values(S.sessions||{}).reduce((a,s)=>a+ct(s).total,0);
  const grandTotal=todaySales+pendingSales;
  // 組数・客数
  const doneGroups=(S.history||[]).length;
  const doneGuests=(S.history||[]).reduce((a,h)=>a+gmsGuestCount(h),0);
  const activeGroups=Object.values(S.sessions||{}).length;
  const activeGuests=Object.values(S.sessions||{}).reduce((a,s)=>a+gmsGuestCount(s),0);
  const totalGroups=doneGroups+activeGroups;
  const totalGuests=doneGuests+activeGuests;
  // 客単価（100円単位切り上げ）
  const unitPrice=totalGuests>0?Math.ceil(grandTotal/totalGuests/100)*100:0;
  // キャスト合計稼働時間（30分単位切り上げ）
  const workMs=Object.values(S.shifts||{}).reduce((a,sh)=>a+safeShiftDurationMs(sh),0);
  const workMin=workMs/60000;
  const workRounded=Math.ceil(workMin/30)*30;
  const workH=workRounded/60;
  const workHStr=(workH%1===0)?workH.toString():(Math.round(workH*10)/10).toFixed(1);
  html+='<div class="glass data-current-summary" style="border-radius:8px;padding:14px;margin-bottom:16px;">';
  html+='<div class="st" style="margin-bottom:10px;">現状</div>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:8px;">';
  html+='<div style="text-align:center;padding:10px;background:rgba(74,222,128,.06);border:1px solid rgba(74,222,128,.15);border-radius:6px;"><div style="font-size:10px;color:#888;margin-bottom:4px;">会計済み</div><div style="font-size:16px;font-weight:700;color:#4ade80;">'+pAmt(todaySales)+'</div></div>';
  html+='<div style="text-align:center;padding:10px;background:rgba(255,165,0,.06);border:1px solid rgba(255,165,0,.15);border-radius:6px;"><div style="font-size:10px;color:#888;margin-bottom:4px;">未収（進行中）</div><div style="font-size:16px;font-weight:700;color:#ffa500;">'+pAmt(pendingSales)+'</div></div>';
  html+='<div style="text-align:center;padding:10px;background:rgba(212,160,23,.06);border:1px solid rgba(212,160,23,.15);border-radius:6px;"><div style="font-size:10px;color:#888;margin-bottom:4px;">合計見込み</div><div style="font-size:16px;font-weight:700;color:#d4a017;">'+pAmt(grandTotal)+'</div></div>';
  html+='</div>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">';
  html+='<div style="padding:8px 10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;"><div style="font-size:10px;color:#888;margin-bottom:3px;">組数</div><div style="font-size:15px;font-weight:700;color:#e8dcc8;">'+totalGroups+'<span style="font-size:11px;font-weight:400;color:#888;">組</span></div></div>';
  html+='<div style="padding:8px 10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;"><div style="font-size:10px;color:#888;margin-bottom:3px;">総客数</div><div style="font-size:15px;font-weight:700;color:#e8dcc8;">'+totalGuests+'<span style="font-size:11px;font-weight:400;color:#888;">人</span></div></div>';
  html+='<div style="padding:8px 10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;"><div style="font-size:10px;color:#888;margin-bottom:3px;">客単価</div><div style="font-size:15px;font-weight:700;color:#a78bfa;">'+(totalGuests>0?'¥'+fmt(unitPrice):'-')+'</div></div>';
  html+='</div>';
  html+='<div style="margin-top:8px;padding:8px 10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;display:flex;justify-content:space-between;align-items:center;">';
  html+='<span style="font-size:10px;color:#888;">稼働時間</span>';
  html+='<span style="font-size:15px;font-weight:700;color:#38bdf8;">'+workHStr+'<span style="font-size:11px;font-weight:400;color:#888;">時間</span></span>';
  html+='</div>';
  const paySummary=_paymentBreakdownFromHist(S.history||[]);
  const salesSummary=_salesDataTotalsFromHist(S.history||[]);
  html+='<div style="margin-top:12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;">';
  html+='<div style="padding:10px;background:rgba(184,150,12,.06);border:1px solid rgba(184,150,12,.18);border-radius:6px;"><div style="font-size:11px;color:#d4a017;font-weight:700;margin-bottom:6px;">会計データ</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;"><div><div style="font-size:10px;color:#888;">現金会計</div><div style="font-size:14px;font-weight:700;color:#d4a017;">'+pAmt(paySummary.cashTotal)+'</div></div><div><div style="font-size:10px;color:#888;">カード会計</div><div style="font-size:14px;font-weight:700;color:#38bdf8;">'+pAmt(paySummary.cardTotal)+'</div></div></div><button class="btn" onclick="exportAccountingDataXLSX()" style="width:100%;padding:8px;background:rgba(212,160,23,.08);border:1px solid rgba(212,160,23,.25);color:#d4a017;border-radius:6px;font-size:12px;font-weight:700;">会計データ出力</button></div>';
  html+='<div style="padding:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;"><div style="font-size:11px;color:#4ade80;font-weight:700;margin-bottom:6px;">売上データ</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;"><div><div style="font-size:10px;color:#888;">本指名売上</div><div style="font-size:14px;font-weight:700;color:#d4a017;">'+pAmt(salesSummary.honShimeiSales)+'</div></div><div><div style="font-size:10px;color:#888;">場内延長売上</div><div style="font-size:14px;font-weight:700;color:#ffa500;">'+pAmt(salesSummary.banaiExtensionSales)+'</div></div><div><div style="font-size:10px;color:#888;">指名本数</div><div style="font-size:13px;font-weight:700;color:#ff4444;">'+salesSummary.honCount+'本</div></div><div><div style="font-size:10px;color:#888;">場内指名本数</div><div style="font-size:13px;font-weight:700;color:#4ade80;">'+salesSummary.banaiCount+'本</div></div><div><div style="font-size:10px;color:#888;">同伴本数</div><div style="font-size:13px;font-weight:700;color:#e8dcc8;">'+salesSummary.dohanCount+'本</div></div></div><button class="btn" onclick="exportSalesDataXLSX()" style="width:100%;padding:8px;background:rgba(74,222,128,.08);border:1px solid rgba(74,222,128,.25);color:#4ade80;border-radius:6px;font-size:12px;font-weight:700;">売上データ出力</button></div>';
  html+='<div style="padding:10px;background:rgba(56,189,248,.05);border:1px solid rgba(56,189,248,.16);border-radius:6px;"><div style="font-size:11px;color:#38bdf8;font-weight:700;margin-bottom:6px;">ドリンクデータ</div><div style="font-size:10px;color:#888;margin-bottom:8px;">キャスト別ドリンク本数</div><button class="btn" onclick="exportDrinkDataXLSX()" style="width:100%;padding:8px;background:rgba(56,189,248,.08);border:1px solid rgba(56,189,248,.25);color:#38bdf8;border-radius:6px;font-size:12px;font-weight:700;">ドリンクデータ出力</button></div>';
  html+='</div>';
  html+='</div>';

  }else html+=cashierSalesHtml();
  // ===== 会計履歴（開いている営業日のみ）=====
  const todayHist=[...(S.history||[])].sort((a,b)=>b.startTime-a.startTime);
  if(posIsOp()&&todayHist.length>0){
const totalAmt=todayHist.reduce((a,h)=>a+h.total,0);
const subtotalAmt=todayHist.reduce((a,h)=>a+(h.subtotal||h.total),0);
html+='<div class="glass history-totals" style="border-radius:8px;padding:12px 16px;margin-bottom:16px;">';
html+='<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">';
html+='<span style="font-size:12px;color:#888;">'+todayHist.length+'件</span>';
html+='<span style="font-size:12px;color:#666;">小計 '+pAmt(subtotalAmt)+'</span>';
html+='<span style="font-size:16px;font-weight:700;color:#d4a017;">合計 '+pAmt(totalAmt)+'</span>';
html+='</div>';
html+='</div>';
  }
  if(todayHist.length===0){html+='<div style="color:#555;font-size:14px;">会計履歴がありません</div>';}
  else todayHist.forEach(h=>{
const exp=expandedHist[h.id];
const hHon=(h.items||[]).filter(i=>i.isHonShimei).map(itemCastName).filter(Boolean);
const hBan=(h.items||[]).filter(i=>i.isBanaiShimei).map(itemCastName).filter(Boolean);
html+='<div class="hist-card">';
html+='<div class="hist-header" data-hid="'+h.id+'" onclick="toggleHist(parseInt(this.dataset.hid))">';
html+='<div style="flex:1;"><div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;flex-wrap:wrap;">';
html+='<span style="font-weight:600;font-size:15px;">'+h.tableLabel+'</span>';
if(h.note)html+='<span style="font-size:11px;color:#ffa500;background:rgba(255,165,0,.1);padding:1px 7px;border-radius:8px;">'+h.note+'</span>';
html+='<span style="font-size:12px;color:#888;">'+gmsGuestCount(h)+'名</span>';
if(hHon.length)html+='<span style="font-size:11px;color:#ff4444;">本:'+hHon.join("・")+'</span>';
if(hBan.length)html+='<span style="font-size:11px;color:#4ade80;">場:'+hBan.join("・")+'</span>';
html+='</div>';
html+='<div style="font-size:11px;color:#666;">'+historyTimeLabel(h,true)+'</div></div>';
html+='<div style="display:flex;align-items:center;gap:8px;"><span style="color:#d4a017;font-weight:700;font-size:16px;">'+pAmt(h.total)+'</span>'
  +(h.splits&&h.splits.length>0
    ?h.splits.map(sp=>'<span style="font-size:10px;padding:2px 5px;background:'+(sp.method==="card"?"rgba(56,189,248,.15)":"rgba(184,150,12,.12)")+';border:1px solid '+(sp.method==="card"?"rgba(56,189,248,.3)":"rgba(184,150,12,.3)")+';color:'+(sp.method==="card"?"#38bdf8":"#d4a017")+';border-radius:3px;font-weight:700;">'+(sp.method==="card"?"カード":"現金")+'¥'+fmt(sp.amount)+'</span>').join("")
    :(h.payMethod==="card"
      ?'<span style="font-size:10px;padding:2px 6px;background:rgba(56,189,248,.15);border:1px solid rgba(56,189,248,.3);color:#38bdf8;border-radius:3px;font-weight:700;">カード</span>'
      :'<span style="font-size:10px;padding:2px 6px;background:rgba(184,150,12,.12);border:1px solid rgba(184,150,12,.3);color:#d4a017;border-radius:3px;font-weight:700;">現金</span>')
    )
  +'<span style="color:#555;font-size:18px;">'+(exp?"▲":"▼")+'</span></div></div>';
if(exp){
  html+='<div class="hist-body"><div style="margin:12px 0;">';
  [...(h.items||[])].forEach(i=>{const isDisc=i.isDiscount;html+='<div class="ir" style="font-size:13px;"><span style="color:'+(isDisc?"#ff6b6b":"#bbb")+'">'+(i.qty>1?i.label+" × "+i.qty:i.label)+'</span><span style="color:'+(isDisc?"#ff6b6b":"#d4a017")+'">'+(isDisc?"-":"")+pAmt(Math.abs(i.price*(i.qty||1)))+'</span></div>';});
  html+='</div><div style="border-top:1px solid rgba(255,255,255,.08);padding-top:10px;">';
  if(h.discountMode==="finalTotal"){
    html+='<div class="ir" style="font-size:12px;"><span style="color:#888;">通常小計</span><span>'+pAmt(h.grossSubtotal)+'</span></div>';
    html+='<div class="ir" style="font-size:12px;"><span style="color:#ff6b6b;">割引</span><span style="color:#ff6b6b;">-'+pAmt(h.discount)+'</span></div>';
    html+='<div class="ir" style="font-size:12px;"><span style="color:#0f4ab8;font-weight:700;">割引後小計</span><span style="color:#0f4ab8;font-weight:700;">'+pAmt(h.subtotal)+'</span></div>';
  }else{
    html+='<div class="ir" style="font-size:12px;"><span style="color:#888;">小計</span><span>'+pAmt(h.subtotal||h.total)+'</span></div>';
    if(h.discount>0)html+='<div class="ir" style="font-size:12px;"><span style="color:#ff6b6b;">割引</span><span style="color:#ff6b6b;">-'+pAmt(h.discount)+'</span></div>';
  }
  html+='<div class="ir" style="font-size:12px;"><span style="color:#888;">tax+SC ('+Math.round((h.rate||TAX_RATE)*100)+'%)</span><span>'+pAmt(h.tax)+'</span></div>';
  html+='<div class="ir" style="font-size:15px;font-weight:700;"><span>合計</span><span style="color:#d4a017;">'+pAmt(h.total)+'</span></div></div>';
  html+=setChangesHtml(h);
  html+='<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">';
  html+='<button class="btn" data-phidg="'+h.id+'" onclick="printHistReceiptGuest(Number(this.dataset.phidg))" style="padding:6px 12px;background:rgba(56,189,248,.08);border:1px solid rgba(56,189,248,.25);color:#38bdf8;border-radius:4px;font-size:12px;font-weight:600;">🖨 ゲスト</button>';
  html+='<button class="btn" data-phids="'+h.id+'" onclick="printHistReceipt(Number(this.dataset.phids))" style="padding:6px 12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.15);color:#ddd;border-radius:4px;font-size:12px;">🖨 店舗</button>';
  html+='<button class="btn" data-ehid="'+h.id+'" onclick="editHistPay(parseInt(this.dataset.ehid))" style="padding:6px 12px;background:rgba(56,189,248,.08);border:1px solid rgba(56,189,248,.2);color:#38bdf8;border-radius:4px;font-size:12px;">支払変更</button>';
  if(posIsOp()&&S.activeBizDay&&(S.history||[]).some(sh=>String(sh.id)===String(h.id))){
    html+='<button class="btn" data-rhid="'+h.id+'" onclick="restoreHistoryToFloor(this.dataset.rhid)" style="padding:6px 12px;background:rgba(74,222,128,.08);border:1px solid rgba(74,222,128,.25);color:#4ade80;border-radius:4px;font-size:12px;font-weight:700;">フロア復活して再編集</button>';
  }
  if(posIsOp()&&(S.history||[]).some(sh=>sh.id===h.id)){
    html+='<button class="btn" data-dhid="'+h.id+'" onclick="cdh(parseInt(this.dataset.dhid))" style="padding:6px 12px;background:rgba(255,80,80,.1);border:1px solid rgba(255,80,80,.2);color:#ff6b6b;border-radius:4px;font-size:12px;">削除</button>';
  }
  html+='</div></div>';
}
html+='</div>';
  });
  html+='</div>';
  return html;
}
function toggleHist(id){expandedHist[id]=!expandedHist[id];render();}
function rAnalysis(){
  let html='<div style="max-width:720px;margin:0 auto;">';
  html+='<h2 style="font-family:Cormorant Garamond,serif;font-size:22px;color:#d4a017;margin-bottom:16px;">分析</h2>';
  html+='<div class="glass" style="border-radius:8px;padding:14px;margin-bottom:16px;">';
  html+='<div class="st" style="margin-bottom:12px;">売上情報</div>';
  html+='<div style="display:flex;gap:8px;flex-wrap:wrap;">';
  html+='<button class="btn" onclick="openSalesAnalysis()" style="padding:9px 18px;border-radius:6px;font-size:13px;font-weight:700;background:rgba(212,160,23,.08);border:1px solid rgba(212,160,23,.25);color:#d4a017;touch-action:manipulation;">売上情報</button>';
  html+='</div>';
  html+='</div>';
  html+='<div class="glass" style="border-radius:8px;padding:14px;margin-bottom:16px;"><div class="st" style="margin-bottom:12px;">リスト情報</div><p class="la-description">キャストごとの接客回数・平均時間、場内率、場内延長を確認できます。</p><button class="btn la-button la-primary" onclick="openListAnalysis()">リスト情報</button></div>';
  html+='</div>';
  return html;
}
function openSalesAnalysis(){
  analysisSt.requestId++;
  Object.assign(analysisSt,{mode:"uriage",castId:null,castName:null,days:null,loading:false,error:""});
  md="anaDateSel";rModal();
}
function salesAnalysisRange(){
  const from=histFilter.from?new Date(histFilter.from+"T"+(histFilter.fromTime||"19:00")).getTime():null;
  const to=histFilter.to?new Date(histFilter.to+"T"+(histFilter.toTime||"18:59")+":59").getTime()+1:null;
  return{from,to};
}
async function anaNext(){
  if(analysisSt.loading)return;
  const range=salesAnalysisRange();
  if((range.from!=null&&!Number.isFinite(range.from))||(range.to!=null&&!Number.isFinite(range.to))||
    (range.from!=null&&range.to!=null&&range.to<=range.from)){
    analysisSt.error="終了日時は開始日時以降を選択してください。";rModal();return false;
  }
  const requestId=++analysisSt.requestId,filterKey=JSON.stringify(histFilter);
  const current=()=>requestId===analysisSt.requestId&&md==="anaDateSel"&&vw==="analysis"&&filterKey===JSON.stringify(histFilter);
  analysisSt.loading=true;analysisSt.error="";analysisSt.days=null;rModal();
  try{
    const days=await ANALYSIS_DATA.loadDays({db:window._db,root:FB_ROOT,...range});
    if(!current())return false;
    analysisSt.days=days;analysisSt.loading=false;md="anaCastSel";rModal();return true;
  }catch(error){
    if(!current())return false;
    analysisSt.error="データを取得できませんでした。接続を確認し、もう一度「次へ」を押してください。";
    analysisSt.loading=false;rModal();return false;
  }finally{
    if(requestId===analysisSt.requestId)analysisSt.loading=false;
  }
}
function anaSetMonth(){
  const biz=S.activeBizDay||getBizDate();
  histFilter.from=biz.substring(0,7)+"-01";histFilter.fromTime="19:00";
  const nd=new Date(biz+"T19:00:00");nd.setDate(nd.getDate()+1);
  histFilter.to=nd.toLocaleDateString("sv-SE");histFilter.toTime="18:59";
  rModal();
}
function anaClrFilter(){histFilter={from:"",to:"",fromTime:"19:00",toTime:"18:59"};rModal();}
function setHistToday(){
  if(S.activeBizDay){
histFilter.from=S.activeBizDay;
histFilter.fromTime="19:00";
const nd=new Date(S.activeBizDay+"T19:00:00");nd.setDate(nd.getDate()+1);
histFilter.to=nd.toLocaleDateString("sv-SE");
histFilter.toTime="18:59";
  }else{
// 営業外: S.bizDaysから最新の営業日を取得
const lastDay=Object.values(S.bizDays||{}).filter(d=>d.endedAt).sort((a,b)=>b.endedAt-a.endedAt)[0];
const dateStr=lastDay?lastDay.date:getBizDate();
histFilter.from=dateStr;
histFilter.fromTime="19:00";
const nd=new Date(dateStr+"T19:00:00");nd.setDate(nd.getDate()+1);
histFilter.to=nd.toLocaleDateString("sv-SE");
histFilter.toTime="18:59";
  }
  render();
}
function clearHistFilter(){histFilter={from:"",to:"",fromTime:"19:00",toTime:"18:59"};render();}
function getFilteredHist(){
  // 分析は営業終了済みの営業日だけを対象にする
  let allHist=[];
  Object.values(getAnalysisBizDays()).filter(day=>day&&day.endedAt).forEach(day=>{
if(Array.isArray(day.history))allHist=allHist.concat(day.history);
  });
  // 重複除去（id基準）
  const seen=new Set();
  allHist=allHist.filter(h=>{if(seen.has(h.id))return false;seen.add(h.id);return true;});
  // フィルター適用
  return allHist.filter(h=>{
if(histFilter.from){const from=new Date(histFilter.from+"T"+(histFilter.fromTime||"19:00")).getTime();if(h.startTime<from)return false;}
if(histFilter.to){const to=new Date(histFilter.to+"T"+(histFilter.toTime||"18:59")+":59").getTime();if(h.startTime>to)return false;}
return true;
  }).sort((a,b)=>b.startTime-a.startTime);
}
function getAnalysisBizDays(){
  return typeof analysisSt!=="undefined"&&analysisSt.days!=null?analysisSt.days:(S.bizDays||{});
}
function exportCSV(){
  if(!posIsOp())return posDenyAccess();
  const data=getFilteredHist();
  if(data.length===0){alert("エクスポートするデータがありません");return;}
  const csv=historySalesCSV(data,true);
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download="genesis_"+(histFilter.from||S.activeBizDay||getBizDate())+".csv";a.click();URL.revokeObjectURL(url);
}
function cdh(id){if(!posIsOp())return posDenyAccess();if(!posRequireView("history"))return;dhi=id;om("dh");}

// ===== 分割払い操作 =====
function spSetMethod(idx,method){
  coState.splits[idx].method=method;rModal();
}
function spUpdateAmt(idx,val){
  coState.splits[idx].amount=val.trim()===""?NaN:Number(val);
  const s=S.sessions[at];if(!s)return;
  const total=ct(s).total;
  const used=coState.splits.reduce((a,sp)=>a+(sp.amount||0),0);
  const rem=total-used;
  const paymentError=checkoutPaymentError(total,coState.splits);
  // 残額表示を更新
  const remEl=document.getElementById("sp-remain");
  if(remEl){
if(paymentError&&(rem===0||!Number.isFinite(rem)||coState.splits.some(sp=>!Number.isSafeInteger(sp.amount)||sp.amount<0))){
  remEl.textContent=paymentError;
  remEl.style.color="#ff6b6b";remEl.style.background="rgba(255,80,80,.08)";remEl.style.border="1px solid rgba(255,80,80,.2)";
}else if(rem>0){
  remEl.textContent="残り ¥"+fmt(rem);
  remEl.style.color="#ff6b6b";remEl.style.background="rgba(255,80,80,.08)";remEl.style.border="1px solid rgba(255,80,80,.2)";
}else if(rem<0){
  remEl.textContent="超過 ¥"+fmt(-rem);
  remEl.style.color="#ff6b6b";remEl.style.background="rgba(255,80,80,.08)";remEl.style.border="1px solid rgba(255,80,80,.2)";
}else{
  remEl.textContent="✓ 過不足なし";
  remEl.style.color="#4ade80";remEl.style.background="rgba(74,222,128,.08)";remEl.style.border="1px solid rgba(74,222,128,.2)";
}
  }
  // 確定ボタンの活性/非活性を更新
  const confirmBtn=document.getElementById("sp-confirm-btn");
  if(confirmBtn){
if(!paymentError){
  confirmBtn.disabled=false;
  confirmBtn.textContent="✓ 会計終了を確定する";
  confirmBtn.className="btn gbg";
  confirmBtn.style.cssText="width:100%;padding:14px;font-size:16px;font-weight:700;border-radius:8px;touch-action:manipulation;";
}else{
  confirmBtn.disabled=true;
  confirmBtn.textContent="金額を合わせてください";
  confirmBtn.className="btn";
  confirmBtn.style.cssText="width:100%;padding:14px;font-size:16px;font-weight:700;border-radius:8px;opacity:.4;cursor:not-allowed;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.1);color:#666;";
}
  }
}
function spAdd(total){
  document.querySelectorAll(".sp-amt").forEach((el,i)=>{if(coState.splits[i])coState.splits[i].amount=el.value.trim()===""?NaN:Number(el.value);});
  const used=coState.splits.reduce((a,sp)=>a+(sp.amount||0),0);
  coState.splits.push({method:"cash",amount:Math.max(0,total-used)});
  md="co2";rModal();
}
function spRemove(idx){
  coState.splits.splice(idx,1);
  md="co2";rModal();
}

// ===== 履歴支払変更 =====
function editHistPay(id){
  if(!posRequireView("history"))return;
  cashierPaymentContext=null;
  if(requiresCashierPaymentCheck()){
    const invoice=S.history.find(h=>h.id===id);
    if(!invoice||!cashierFeatureAvailable())return posDenyAccess();
    cashierPaymentContext={...cashierContext(),invoice:cloneData(invoice)};
  }
  editPayHid=id;md="editpay";rModal();
}
function epToggleMethod(btn,method){
  const row=btn.closest(".editpay-row");row.dataset.method=method;
  row.querySelectorAll(".ep-method-btn").forEach(b=>{
const isCash=b.dataset.m==="cash";
b.style.background=method===(isCash?"cash":"card")
  ?(isCash?"linear-gradient(135deg,#b8960c,#e8c84a)":"rgba(56,189,248,.2)")
  :"rgba(255,255,255,.06)";
b.style.borderColor=method===(isCash?"cash":"card")
  ?(isCash?"#b8960c":"#38bdf8"):"rgba(255,255,255,.1)";
b.style.color=method===(isCash?"cash":"card")
  ?(isCash?"#1a1200":"#38bdf8"):"#666";
  });
}
function epAddRow(){
  const rows=document.getElementById("editpay-rows");if(!rows)return;
  const div=document.createElement("div");
  div.className="editpay-row";div.dataset.method="cash";
  div.style.cssText="display:flex;gap:6px;align-items:center;margin-bottom:8px;flex-wrap:wrap;";
  div.innerHTML='<button class="btn ep-method-btn" data-m="cash" onclick="epToggleMethod(this,\'cash\')" style="width:52px;padding:8px 4px;border-radius:6px;font-size:11px;font-weight:700;background:linear-gradient(135deg,#b8960c,#e8c84a);border:2px solid #b8960c;color:#1a1200;touch-action:manipulation;">現金</button>'
+'<button class="btn ep-method-btn" data-m="card" onclick="epToggleMethod(this,\'card\')" style="width:52px;padding:8px 4px;border-radius:6px;font-size:11px;font-weight:700;background:rgba(255,255,255,.06);border:2px solid rgba(255,255,255,.1);color:#666;touch-action:manipulation;">カード</button>'
+'<input type="number" inputmode="numeric" class="ip editpay-amt" value="0" style="width:110px;font-size:16px;font-weight:700;"/>'
+'<button class="btn" onclick="this.closest(\'.editpay-row\').remove()" style="width:28px;height:28px;border-radius:50%;background:rgba(255,80,80,.15);color:#ff6b6b;font-size:14px;touch-action:manipulation;">×</button>';
  rows.appendChild(div);
}
async function guardedHistoryRecordUpdate(expected,desired,expectedActiveBizDay=S.activeBizDay){
  if(!posCanView("history")||!expectedActiveBizDay||S.activeBizDay!==expectedActiveBizDay)throw Object.assign(new Error("HISTORY_BUSINESS_ACCESS_DENIED"),{userMessage:"営業状態が変更されています。データ画面を開き直してください。"});
  if(desired==null&&!posIsOp())throw Object.assign(new Error("HISTORY_OPERATION_ACCESS_DENIED"),{code:"HISTORY_OPERATION_ACCESS_DENIED",userMessage:"会計履歴の削除はOPアカウントで操作してください。"});
  const paymentActor=requiresCashierPaymentCheck()?cashierContext():null;
  if(paymentActor&&(!cashierFeatureAvailable()||desired.total!==expected.total||cashierPaymentError(desired))){
    throw Object.assign(new Error("INVALID_PAYMENT"),{userMessage:"支払内訳と会計金額を確認してください。"});
  }
  requireScopedAtomic();
  if(paymentActor&&window.posCashierApi?.isolated?.()){
    return window.posCashierApi.payment(expected,desired.splits);
  }
  const matches={};
  await Promise.all(castIdQueryValues(expected.id).map(async value=>{
    const snap=await window._db.ref(FB_ROOT+"/history").orderByChild("id").equalTo(value).get();
    Object.assign(matches,snap.val()||{});
  }));
  const entries=Object.entries(matches);
  if(entries.length!==1)throw Object.assign(new Error("history changed"),{userMessage:"会計履歴が変更されています。最新状態を読み込み直してください。"});
  const [key]=entries[0],path="history/"+key;
  const recheck=paymentActor?()=>({ok:cashierContextMatches(paymentActor),message:"営業状態かログイン状態が変更されました。"}):null;
  const result=await guardedCheckedNodeUpdate({[FB_ROOT+"/"+path]:desired},recheck,{expectedActiveBizDay,expectedRecords:{[path]:expected}});
  const saved=result.history?.[key];
  if(S.activeBizDay===expectedActiveBizDay&&(!paymentActor||cashierContextMatches(paymentActor))){
    S.history=S.history.filter(h=>String(h.id)!==String(expected.id));
    if(saved)S.history=[saved,...S.history].sort((a,b)=>b.startTime-a.startTime);
  }
  return saved;
}
function isCheckoutEndedAssignment(a,h){
  if(!a||!h||String(a.tableId||"")!==String(h.tableId||""))return false;
  // Assignment links use the entry timestamp; checkout records keep the stable session ID.
  const sessionMatched=assignmentMatchesSession(a,h);
  if(!sessionMatched||!a.endTime||!h.endTime)return false;
  return Math.abs(Number(a.endTime)-Number(h.endTime))<=1000;
}
function buildRestoredSessionFromHistory(h){
  const items=cloneData(h.items||[]);
  const honShimeis=gmsUniqueStrings(items.filter(i=>i&&i.isHonShimei&&i.castId!=null).map(i=>i.castId));
  const banaiShimeis=gmsUniqueStrings(items.filter(i=>i&&i.isBanaiShimei&&i.castId!=null).map(i=>i.castId));
  return markSessionGuard({
    sessionId:h.sessionId||"ses_"+String(h.startTime||Date.now())+"_restore",
    tableId:h.tableId,
    startTime:h.startTime,
    guests:Math.max(1,Number(h.guests)||1),
    ...(h.totalGuests!=null?{totalGuests:h.totalGuests}:{}),
    ...(h.setChanges?{setChanges:cloneData(h.setChanges)}:{}),
    items,
    setEndTime:historySetEndTime(h),
    honShimeis,
    banaiShimeis,
    note:h.note||""
  });
}
async function guardedRestoreHistoryToFloor(expected,expectedActiveBizDay=S.activeBizDay){
  if(!posCanView("history")||!expectedActiveBizDay||S.activeBizDay!==expectedActiveBizDay)throw Object.assign(new Error("HISTORY_BUSINESS_ACCESS_DENIED"),{userMessage:"営業状態が変更されています。データ画面を開き直してください。"});
  if(!posIsOp())throw Object.assign(new Error("HISTORY_OPERATION_ACCESS_DENIED"),{code:"HISTORY_OPERATION_ACCESS_DENIED",userMessage:"フロア復活はOPアカウントで操作してください。"});
  requireScopedAtomic();
  const tableId=String(expected?.tableId||"");
  if(!tableId)throw Object.assign(new Error("missing table"),{userMessage:"復活するテーブルを確認できません。"});
  if(!S.tables.some(t=>String(t.id)===tableId))throw Object.assign(new Error("missing table setting"),{userMessage:"この会計のテーブルが現在のテーブル設定に存在しないため、フロア復活できません。"});
  const matches={};
  await Promise.all(castIdQueryValues(expected.id).map(async value=>{
    const snap=await window._db.ref(FB_ROOT+"/history").orderByChild("id").equalTo(value).get();
    Object.assign(matches,snap.val()||{});
  }));
  const entries=Object.entries(matches);
  if(entries.length!==1)throw Object.assign(new Error("history changed"),{userMessage:"会計履歴が変更されています。最新状態を読み込み直してください。"});
  const [historyKey,remoteHistory]=entries[0];
  if(!sameFirebaseValue(remoteHistory,expected))throw Object.assign(new Error("history changed"),{userMessage:"会計履歴が他端末で変更されています。最新状態を確認してください。"});

  const root=await readScopedPaths(["activeBizDay","sessions/"+tableId,"tablePreparations/"+tableId,"history/"+historyKey,"_tableAssignmentRevisions/"+tableId]);
  if((root.activeBizDay||null)!==expectedActiveBizDay)throw Object.assign(new Error("business day changed"),{userMessage:"営業状態が他端末で変更されています。最新状態を確認してください。"});
  if(getPathValue(root,"sessions/"+tableId))throw Object.assign(new Error("table occupied"),{userMessage:"復活先のテーブルは現在使用中です。空席にしてから再実行してください。"});
  if(root.tablePreparations?.[tableId])throw tablePreparationRequiredError();
  if(!sameFirebaseValue(getPathValue(root,"history/"+historyKey),expected))throw Object.assign(new Error("history changed"),{userMessage:"会計履歴が他端末で変更されています。最新状態を確認してください。"});

  const assignSnap=await window._db.ref(FB_ROOT+"/assignments").orderByChild("tableId").equalTo(tableId).get();
  root.assignments=assignSnap.val()||{};
  if(Object.values(root.assignments).some(a=>a&&String(a.tableId||"")===tableId&&!a.endTime)){
    throw Object.assign(new Error("active assignment exists"),{userMessage:"復活先テーブルに付け回し中のデータがあります。最新状態を確認してください。"});
  }
  const restoreAssignments=Object.entries(root.assignments).filter(([,a])=>isCheckoutEndedAssignment(a,expected));
  const restoreCastIds=gmsUniqueStrings(restoreAssignments.map(([,a])=>a.castId));
  const counterPaths=["_tableAssignmentRevisions/"+tableId,...restoreCastIds.flatMap(id=>["_castAssignmentRevisions/"+id,"_castShiftRevisions/"+id])];
  await readScopedPaths(counterPaths.filter(path=>path!=="_tableAssignmentRevisions/"+tableId),root);
  await Promise.all([
    ...restoreCastIds.map(async id=>{Object.assign(root.assignments,await readRemoteActiveAssignmentsForCast(id));}),
    ...restoreCastIds.map(async id=>{Object.assign(root.shifts||(root.shifts={}),await readRemoteActiveShiftsForCast(id));})
  ]);
  const restoreIds=restoreAssignments.map(([id])=>id);
  const eligibleAssignments=restoreAssignments.filter(([id,a])=>remoteActiveShift(root,a.castId)&&!remoteActiveAssign(root,a.castId,restoreIds));
  const eligibleCastIds=gmsUniqueStrings(eligibleAssignments.map(([,a])=>a.castId));

  const restoredSession=buildRestoredSessionFromHistory(expected);
  const updates={
    [FB_ROOT+"/sessions/"+tableId]:restoredSession,
    [FB_ROOT+"/history/"+historyKey]:null
  };
  const expectedRecords={["sessions/"+tableId]:null,["history/"+historyKey]:expected};
  eligibleAssignments.forEach(([id,a])=>{
    updates[FB_ROOT+"/assignments/"+id]={...cloneData(a),endTime:null};
    expectedRecords["assignments/"+id]=cloneData(a);
  });
  eligibleCastIds.forEach(castId=>{
    const shift=remoteActiveShift(root,castId);
    updates[FB_ROOT+"/shifts/"+shift.id]=shiftWithStatus(shift,"active",Date.now());
    expectedRecords["shifts/"+shift.id]=cloneData(shift);
  });
  await guardedScopedCommit(root,updates,{expectedRecords,expectedActiveBizDay,counterPaths,recordPaths:["history/"+historyKey,"sessions/"+tableId,...eligibleAssignments.map(([id])=>"assignments/"+id),...eligibleCastIds.map(id=>"shifts/"+remoteActiveShift(root,id).id)]});
  if(S.activeBizDay===expectedActiveBizDay)S.history=S.history.filter(h=>String(h.id)!==String(expected.id));
  return{session:restoredSession,restoredAssignments:eligibleAssignments.length,skippedAssignments:restoreAssignments.length-eligibleAssignments.length};
}
async function restoreHistoryToFloor(id){
  if(!posIsOp())return posDenyAccess();
  if(!posRequireView("history"))return;
  const expectedActiveBizDay=S.activeBizDay;
  if(!S.activeBizDay){alert("営業中のみフロア復活できます。過去営業日は営業日データを読み込んでから操作してください。");return;}
  const record=(S.history||[]).find(h=>String(h.id)===String(id));
  if(!record){alert("復活対象の会計履歴が現在の営業データにありません。最新状態を確認してください。");return;}
  if(S.sessions&&S.sessions[record.tableId]){alert("復活先のテーブルは現在使用中です。空席にしてから再実行してください。");return;}
  if(tablePreparationPending(record.tableId)){alert(tablePreparationRequiredError().userMessage);return;}
  if(!confirm("この会計履歴を削除して、テーブル「"+(record.tableLabel||record.tableId)+"」をフロアへ復活します。\n復活後に内容を修正して、もう一度会計してください。"))return;
  return withDataOperation("history:"+record.id,async()=>{
    try{
      const restored=await guardedRestoreHistoryToFloor(cloneData(record),expectedActiveBizDay);
      if(S.activeBizDay!==expectedActiveBizDay)return;
      sbs(true,"同期済み ✓");
      window._viewHistRec=null;window._histDetailBack=null;
      at=restored.session.tableId;vw="floor";closeM();render();
      if(restored.skippedAssignments>0)alert("会計をフロアへ復活しました。\n退勤済み、または別テーブル対応中の付け回しは復活せず、履歴のまま残しています。");
      setTimeout(()=>{if(S.activeBizDay===expectedActiveBizDay)openFloorDetail(restored.session.tableId);},0);
    }catch(error){
      console.error("会計履歴のフロア復活に失敗しました",error);
      sbs(false,"保存エラー");
      alert(error.userMessage||"フロア復活に失敗しました。最新状態を確認してから再実行してください。");
    }
  });
}
async function saveHistPay(){
  if(!posRequireView("history"))return;
  const expectedActiveBizDay=S.activeBizDay;
  const h=S.history.find(x=>x.id===editPayHid);if(!h)return;
  const validate=requiresCashierPaymentCheck(),context=cashierPaymentContext;
  if((validate||context)&&(md!=="editpay"||!cashierContextMatches(context)||!sameFirebaseValue(context.invoice,h))){
    alert("会計履歴かログイン状態が変更されました。支払変更を開き直してください。");
    return;
  }
  const entries=Array.from(document.querySelectorAll(".editpay-row"),row=>{
    const value=row.querySelector(".editpay-amt")?.value;
    if(validate)return {method:row.dataset.method,amount:value?.trim()?Number(value):NaN};
    return {method:row.dataset.method||"cash",amount:parseInt(value||"0")||0};
  });
  if(validate){
    const error=checkoutPaymentError(h.total,entries);
    if(error){alert(error);return;}
  }
  const splits=entries.filter(sp=>sp.amount>0);
  if(validate&&h.total===0)splits.push(entries[0]);
  if(splits.length===0)return;
  const desired={...cloneData(h),splits,payMethod:splits[0].method};delete desired.receiptIssued;
  return withDataOperation("history:"+h.id,async()=>{
    try{
      await guardedHistoryRecordUpdate(cloneData(h),desired,expectedActiveBizDay);
      if(S.activeBizDay!==expectedActiveBizDay||(validate&&(context!==cashierPaymentContext||!cashierContextMatches(context)||md!=="editpay")))return;
      sbs(true,"同期済み ✓");editPayHid=null;closeM();render();
    }
    catch(error){
      if(validate&&(context!==cashierPaymentContext||!cashierContextMatches(context)||md!=="editpay"))return;
      sbs(false,"保存エラー");alert(error.userMessage||"支払方法を保存できませんでした。入力内容を確認して再実行してください。");
    }
  });
}

// ===== 営業日（19:00〜翌18:59）=====
function getBizDayStart(t){
  const d=new Date(t||Date.now());
  if(d.getHours()<19)d.setDate(d.getDate()-1);
  d.setHours(19,0,0,0);return d.getTime();
}
function getBizDayEnd(t){
  const s=new Date(getBizDayStart(t));
  s.setDate(s.getDate()+1);s.setHours(18,59,59,999);return s.getTime();
}


function rSettings(){return getSettingsEditor().renderList(stab);}

// ===== 管理タブ =====
function printerSettingsHtml(){
  if(posHostedDev())return '<p class="glass" style="padding:16px;margin-bottom:16px;">開発環境ではレシートと概算をプレビューできます。店舗のプリンターへの送信と接続設定は無効です。</p>';
  let html='<div class="glass" style="border-radius:8px;padding:16px;margin-bottom:16px;border:1px solid rgba(74,222,128,.2);">';
  html+='<div class="st" style="color:#4ade80;margin-bottom:12px;">プリンター設定（Epson TM-T88VII）</div>';
  html+='<div style="font-size:11px;color:#666;margin-bottom:12px;">Epson ePOS SDK経由でWi-Fi印刷。プリンターと同じWi-Fiに接続してください。</div>';
  html+='<div style="display:flex;gap:8px;margin-bottom:10px;">';
  html+='<div style="flex:2;">';
  html+='<div style="font-size:11px;color:#888;margin-bottom:4px;">プリンターIPアドレス</div>';
  html+='<input type="text" id="printer-ip" class="ip" value="'+(S.config.printerIP||"192.168.150.76")+'" placeholder="例: 192.168.150.76" style="font-size:15px;letter-spacing:.05em;"/>';
  html+='</div>';
  html+='<div style="flex:1;">';
  html+='<div style="font-size:11px;color:#888;margin-bottom:4px;">ポート</div>';
  html+='<input type="number" id="printer-port" class="ip" value="'+(S.config.printerPort||8008)+'" style="font-size:15px;"/>';
  html+='</div>';
  html+='</div>';
  html+='<div style="display:flex;gap:8px;">';
  html+='<button class="btn gbg" onclick="savePrinterConfig()" style="flex:1;padding:10px;font-size:13px;font-weight:700;border-radius:6px;touch-action:manipulation;">保存</button>';
  html+='<button class="btn" onclick="testPrint()" style="flex:1;padding:10px;font-size:13px;font-weight:600;border-radius:6px;background:rgba(74,222,128,.1);border:1px solid rgba(74,222,128,.25);color:#4ade80;touch-action:manipulation;">テスト印刷</button>';
  html+='</div>';
  html+='</div>';
  return html;
}
function rAdmin(){
  if(!posIsOp())return '<div style="padding:20px;color:#666;">この機能の利用権限がありません</div>';
  let html='<div style="max-width:680px;margin:0 auto;">';
  html+='<h2 style="font-family:\'Cormorant Garamond\',serif;font-size:22px;color:#d4a017;margin-bottom:16px;">管理</h2>';
  html+=printerSettingsHtml();
  html+='<div class="glass" style="border-radius:8px;padding:16px;margin-bottom:16px;border:1px solid rgba(56,189,248,.2);">';
  html+='<div class="st" style="color:#38bdf8;margin-bottom:4px;">Backup</div>';
  html+='<div style="font-size:11px;color:#666;margin-bottom:10px;">営業終了ごとに当営業日データを個別保存（蓄積）。削除操作の影響を受けません。</div>';
  const bkEntries2=Object.entries((S.backups||{}).bizDays||{}).sort((a,b)=>(b[1].ts||0)-(a[1].ts||0));
  const bkDays2=bkEntries2.map(([,v])=>v);
  const backupState=lazyDataState.backups;
  if(backupState.status==="loading"||backupState.status==="idle"){
html+='<div style="font-size:12px;color:#666;margin-bottom:10px;">バックアップを読み込み中...</div>';
  }else if(backupState.status==="error"){
html+='<div style="font-size:12px;color:#ff6b6b;margin-bottom:10px;">バックアップを取得できませんでした</div>';
html+='<button class="btn" onclick="retryLazyViewData(\'admin\')" style="padding:7px 12px;margin-bottom:10px;font-size:12px;">再読み込み</button>';
  }else if(bkDays2.length){
html+='<div style="font-size:12px;color:#e8dcc8;margin-bottom:8px;">保存済み: '+bkDays2.length+'件</div>';
html+='<div style="margin-bottom:10px;max-height:140px;overflow-y:auto;">';
bkDays2.slice(0,6).forEach(d=>{
  const dt=new Date(d.ts).toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
  html+='<div style="font-size:11px;color:#666;padding:3px 0;border-bottom:1px solid rgba(255,255,255,.04);">'+d.date+'&nbsp;–&nbsp;会計'+(d.history||[]).length+'件&nbsp;（'+dt+'）'+(d.edited?'&nbsp;<span style="color:#38bdf8;font-size:9px;">編集済</span>':"")+'</div>';
});
if(bkDays2.length>6)html+='<div style="font-size:10px;color:#444;padding-top:4px;">… 他'+(bkDays2.length-6)+'件</div>';
html+='</div>';
  }else{
html+='<div style="font-size:12px;color:#444;margin-bottom:10px;">バックアップなし（営業終了時に自動保存）</div>';
  }
  html+='<button class="btn" onclick="sv(\'backupDetail\')" style="padding:8px 14px;background:rgba(56,189,248,.1);border:1px solid rgba(56,189,248,.25);color:#38bdf8;border-radius:4px;font-size:13px;font-weight:600;touch-action:manipulation;">詳細・復旧</button>';
  html+='</div>';
  // 緊急リセット
  html+='<div class="glass" style="border-radius:8px;padding:16px;margin-bottom:12px;border:1px solid rgba(255,80,80,.2);">';
  html+='<div class="st" style="color:#ff6b6b;margin-bottom:8px;">緊急リセット</div>';
  html+='<div style="font-size:12px;color:#666;margin-bottom:12px;">フロアが開かない等の不具合時に使用。進行中のセッションが全て消えます。</div>';
  html+='<button class="btn" onclick="clearAllSessions()" style="padding:8px 16px;background:rgba(255,80,80,.15);border:1px solid rgba(255,80,80,.3);color:#ff6b6b;border-radius:4px;font-size:13px;font-weight:600;">セッションデータをクリア</button>';
  html+='</div>';
  html+='<div class="glass" style="border-radius:8px;padding:16px;border:1px solid rgba(255,165,0,.2);">';
  html+='<div class="st" style="color:#ffa500;margin-bottom:8px;">リストタブ緊急リセット</div>';
  html+='<div style="font-size:12px;color:#666;margin-bottom:12px;">付け回しが正常に動かない等の不具合時に使用。</div>';
  html+='<button class="btn" onclick="clearAllAssignments()" style="padding:8px 16px;background:rgba(255,165,0,.12);border:1px solid rgba(255,165,0,.3);color:#ffa500;border-radius:4px;font-size:13px;font-weight:600;">付け回しデータをクリア</button>';
  html+='</div>';
  html+='</div>';
  return html;
}
// Firebaseバックアップから復旧（POSデータに上書き）
// ↑古いlatest方式は廃止。restoreFromBackupDay()を使用。

function exportBackupJSON(){
  const data={
exportedAt:Date.now(),
exportedAtStr:new Date().toLocaleString("ja-JP"),
backupBizDays:(S.backups||{}).bizDays||{},
posBizDays:S.bizDays||{},
casts:S.casts||[],
castLifecycleLogs:S.castLifecycleLogs||{},
  };
  const json=JSON.stringify(data,null,2);
  const blob=new Blob([json],{type:"application/json;charset=utf-8;"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;
  a.download="genesis_backup_"+new Date().toLocaleDateString("sv-SE")+".json";
  a.click();
  URL.revokeObjectURL(url);
}

function rBackupDetail(){
  const bkEntries=Object.entries((S.backups||{}).bizDays||{}).sort((a,b)=>(b[1].ts||0)-(a[1].ts||0));
  const bkDays=bkEntries.map(([,v])=>v);
  let html='<div style="max-width:680px;margin:0 auto;">';
  html+='<div style="display:flex;align-items:center;gap:10px;margin-bottom:16px;">';
  html+='<button class="btn" onclick="sv(\'admin\')" style="padding:6px 12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:4px;font-size:13px;touch-action:manipulation;">← 管理</button>';
  html+='<h2 style="font-family:\'Cormorant Garamond\',serif;font-size:22px;color:#38bdf8;">バックアップ詳細</h2>';
  html+='</div>';
  if(!bkDays.length){
html+='<div style="color:#555;font-size:14px;padding:20px 0;">バックアップデータがありません</div></div>';
return html;
  }
  html+='<div style="font-size:12px;color:#666;margin-bottom:12px;">各営業日データは独立して保存されています。削除してもPOSデータには影響しません。</div>';
  html+='<div style="display:flex;gap:8px;margin-bottom:14px;">';
  html+='<button class="btn gbg" onclick="restoreAllBackup()" style="flex:1;padding:10px;font-size:14px;font-weight:700;border-radius:6px;touch-action:manipulation;">全件まとめて復旧</button>';
  html+='</div>';
  // まとめて復旧ボタン
  html+='<button class="btn" onclick="restoreAllBackups()" style="width:100%;padding:12px;background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.3);color:#38bdf8;border-radius:6px;font-size:14px;font-weight:700;touch-action:manipulation;margin-bottom:12px;">⟳ 全件まとめてPOSに復旧（'+bkDays.length+'営業日）</button>';
  // 同一営業日でグループ化
  const _bkByDate={};
  bkEntries.forEach(([bkKey,day])=>{
if(!_bkByDate[day.date])_bkByDate[day.date]=[];
_bkByDate[day.date].push([bkKey,day]);
  });
  const _bkDates=Object.keys(_bkByDate).sort((a,b)=>b.localeCompare(a));
  const _conflictDates=_bkDates.filter(d=>_bkByDate[d].length>1);
  if(_conflictDates.length>0){
html+='<div style="padding:8px 12px;background:rgba(250,200,0,.06);border:1px solid rgba(250,200,0,.2);border-radius:6px;margin-bottom:12px;font-size:12px;color:#f0c040;">'
  +'⚠ 同一営業日のバックアップが複数あります（'+_conflictDates.join("、")+'）。<br>各日付で使用するデータを選択して復旧してください。'
  +'</div>';
  }
  html+='<div class="glass" style="border-radius:8px;overflow:hidden;margin-bottom:14px;">';
  html+='<div style="padding:10px 14px;background:rgba(255,255,255,.03);border-bottom:1px solid rgba(255,255,255,.07);">';
  html+='<span style="font-size:13px;font-weight:700;color:#e8dcc8;">保存済み営業日（'+_bkDates.length+'日付 / '+bkDays.length+'件）</span>';
  html+='</div>';
  html+='<div style="padding:8px 12px;">';
  _bkDates.forEach(date=>{
const entries=_bkByDate[date];
const hasConflict=entries.length>1;
if(hasConflict){
  html+='<div style="margin-bottom:10px;padding:10px;background:rgba(56,189,248,.04);border:1px solid rgba(56,189,248,.18);border-radius:6px;">';
  html+='<div style="font-size:12px;font-weight:700;color:#38bdf8;margin-bottom:8px;">'+date+' &nbsp;<span style="font-weight:400;font-size:11px;opacity:.8;">— 複数バックアップあり（個別に復旧可）</span></div>';
  entries.forEach(([bkKey,day])=>{
    const sales=(day.history||[]).reduce((a,h)=>a+(h.total||0),0);
    const histCount=(day.history||[]).length;
    const saved=new Date(day.ts).toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
    const isEdited=!!day.edited;
    html+='<div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;margin-bottom:5px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:5px;">';
    html+='<div>';
    html+='<div style="font-size:13px;font-weight:700;color:#e8dcc8;">'+(isEdited?'<span style="font-size:10px;font-weight:700;color:#38bdf8;background:rgba(56,189,248,.12);padding:1px 7px;border:1px solid rgba(56,189,248,.25);border-radius:3px;margin-right:6px;">編集済</span>':'<span style="font-size:10px;color:#888;background:rgba(255,255,255,.06);padding:1px 7px;border:1px solid rgba(255,255,255,.1);border-radius:3px;margin-right:6px;">元データ</span>')+'会計 '+histCount+'件 | 売上 ¥'+Number(sales).toLocaleString("ja-JP")+'</div>';
    html+='<div style="font-size:10px;color:#444;margin-top:2px;">保存: '+saved+'</div>';
    html+='</div>';
    html+='<div style="display:flex;gap:5px;flex-shrink:0;">';
    html+='<button class="btn" data-bkkey="'+bkKey+'" onclick="restoreFromBackupDay(this.dataset.bkkey)" style="padding:5px 10px;background:rgba(56,189,248,.15);border:1px solid rgba(56,189,248,.35);color:#38bdf8;border-radius:4px;font-size:11px;font-weight:700;touch-action:manipulation;">このデータで復旧</button>';
    html+='<button class="btn" data-bkkey="'+bkKey+'" onclick="deleteBackupBizDay(this.dataset.bkkey)" style="padding:5px 8px;background:rgba(255,80,80,.08);border:1px solid rgba(255,80,80,.2);color:#ff6b6b;border-radius:4px;font-size:11px;touch-action:manipulation;">削除</button>';
    html+='</div>';
    html+='</div>';
  });
  html+='</div>';
} else {
  const [bkKey,day]=entries[0];
  const sales=(day.history||[]).reduce((a,h)=>a+(h.total||0),0);
  const histCount=(day.history||[]).length;
  const saved=new Date(day.ts).toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
  const isEdited=!!day.edited;
  html+='<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.05);">';
  html+='<div>';
  html+='<div style="font-size:14px;font-weight:700;color:#e8dcc8;">'+day.date+(isEdited?'&nbsp;<span style="font-size:10px;font-weight:700;color:#38bdf8;background:rgba(56,189,248,.12);padding:1px 7px;border:1px solid rgba(56,189,248,.25);border-radius:3px;">編集済データ</span>':"")+'</div>';
  html+='<div style="font-size:11px;color:#666;margin-top:1px;">会計 '+histCount+'件 &nbsp;|&nbsp; 売上 ¥'+Number(sales).toLocaleString("ja-JP")+'</div>';
  html+='<div style="font-size:10px;color:#444;margin-top:1px;">保存: '+saved+'</div>';
  html+='</div>';
  html+='<div style="display:flex;gap:6px;flex-shrink:0;">';
  html+='<button class="btn" data-bkkey="'+bkKey+'" onclick="restoreFromBackupDay(this.dataset.bkkey)" style="padding:5px 10px;background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.3);color:#38bdf8;border-radius:4px;font-size:11px;font-weight:700;touch-action:manipulation;">復旧</button>';
  html+='<button class="btn" data-bkkey="'+bkKey+'" onclick="deleteBackupBizDay(this.dataset.bkkey)" style="padding:5px 10px;background:rgba(255,80,80,.08);border:1px solid rgba(255,80,80,.2);color:#ff6b6b;border-radius:4px;font-size:11px;touch-action:manipulation;">削除</button>';
  html+='</div>';
  html+='</div>';
}
  });
  html+='</div></div>';
  html+='</div>';
  return html;
}

// バックアップ内の特定営業日を削除
async function deleteBackupBizDay(date){
  if(!requireFirebaseReady())return;
  if(!(S.backups?.bizDays?.[date])){alert("データが見つかりません");return;}
  if(!confirm("バックアップから「"+date+"」を削除します。\nこの操作は取り消せません。よろしいですか？"))return;
  if(window._db){
try{
  await window._db.ref(BACKUP_ROOT+"/bizDays/"+date).remove();
  removeCachedBackupDay(date);
  sbs(true,"削除完了 ✓");render();
}catch(e){sbs(false,"削除エラー");alert("削除に失敗："+e.message);}
  }
}

// バックアップを全件一括復旧（bizDaysにマージ）
async function restoreAllBackup(){
  await restoreAllBackups();
}

// バックアップの特定営業日データをPOSに復旧（bizDaysにマージ）
async function guardedRestoreBackupDays(backups){
  requireScopedAtomic();
  const ids=Object.keys(backups);
  const counters=ids.map(id=>"_bizDayRevisions/"+id);
  const hasLifecycle=ids.some(id=>backups[id].castLifecycleLogs);
  const rosterCounter="_settingsRevisions/castRoster";
  if(hasLifecycle)counters.push(rosterCounter);
  const root=await readScopedPaths(["activeBizDay",...ids.map(id=>"bizDays/"+id),...counters]);
  if(root.activeBizDay)throw Object.assign(new Error("business day active"),{userMessage:"営業中はバックアップを復旧できません。"});
  const updates={},expectedRecords={};
  ids.forEach(id=>{
    const bk=backups[id],remote=root.bizDays?.[id]||null;
    const next={...(remote||{id,date:id,startedAt:bk.startedAt,endedAt:bk.endedAt}),history:cloneData(bk.history||[]),shifts:cloneData(bk.shifts||{}),assignments:cloneData(bk.assignments||{})};
    if(bk.rosterSnapshot)next.rosterSnapshot=cloneData(bk.rosterSnapshot);
    updates[FB_ROOT+"/bizDays/"+id]=next;
    updates[FB_ROOT+"/bizDaySummaries/"+id]=bizDaySummary(next,id);
    expectedRecords["bizDays/"+id]=remote;
    if(bk.castLifecycleLogs)updates[FB_ROOT+"/castLifecycleLogs/"+id]=cloneData(bk.castLifecycleLogs);
  });
  if(hasLifecycle){
    const revision=(Number(getPathValue(root,rosterCounter))||0)+1;
    updates[FB_ROOT+"/_settingsWriteMeta/castRoster"]={revision,version:_verNum(APP_VERSION),nonce:Date.now()+"_"+Math.random().toString(36).slice(2),updatedAt:Date.now()};
  }
  const result=await guardedScopedCommit(root,updates,{expectedRecords,expectedActiveBizDay:null,counterPaths:counters,counterWrites:hasLifecycle?[rosterCounter]:[]});
  syncScopedBizDays(result,ids);
  ids.forEach(id=>{
    S.bizDaySummaries={...(S.bizDaySummaries||{}),[id]:result.bizDaySummaries[id]};
    if(backups[id].castLifecycleLogs)S.castLifecycleLogs={...(S.castLifecycleLogs||{}),[id]:cloneData(backups[id].castLifecycleLogs)};
  });
}
async function restoreFromBackupDay(bkKey){
  const bk=S.backups?.bizDays?.[bkKey];if(!bk)return;
  const date=bk.date,label=bk.edited?date+" (編集済データ)":date;
  if(!confirm("「"+label+"」のバックアップを復旧します。既存の同日データは上書きされます。よろしいですか？"))return;
  return withDataOperation("restore",async()=>{
    try{
      await guardedRestoreBackupDays({[date]:cloneData(bk)});
      sbs(true,"復旧完了 ✓");alert("「"+label+"」の復旧が完了しました。");render();
    }catch(error){sbs(false,"復旧エラー");alert(error.userMessage||"復旧に失敗しました。入力内容と最新状態を確認してください。");}
  });
}

// バックアップ全件をまとめてPOSに復旧（コンフリクト検出付き）
async function restoreAllBackups(){
  const bkEntries=Object.entries((S.backups||{}).bizDays||{});
  if(!bkEntries.length){alert("バックアップデータがありません");return;}
  // 日付ごとにグループ化
  const byDate={};
  bkEntries.forEach(([bkKey,bk])=>{
if(!byDate[bk.date])byDate[bk.date]=[];
byDate[bk.date].push([bkKey,bk]);
  });
  const conflicts=Object.entries(byDate).filter(([,e])=>e.length>1);
  if(conflicts.length>0){
// コンフリクトあり → 選択モーダルへ
_rcChoices={};
conflicts.forEach(([date,entries])=>{
  // デフォルト: 編集済があればそちら、なければ最初のエントリ
  const edited=entries.find(([k])=>k.endsWith("_edited"));
  _rcChoices[date]=edited?edited[0]:entries[0][0];
});
window._pendingRestoreByDate=byDate;
om("restore-conflicts");
return;
  }
  // コンフリクトなし → そのまま実行
  await _execRestoreAll(byDate,{});
}

// 全件復旧の実行（コンフリクト選択後に呼ばれる）
async function execRestoreAllWithChoices(){
  const byDate=window._pendingRestoreByDate;
  if(!byDate){closeM();return;}
  if(!confirm("選択したデータで全件復旧します。既存の各日データは上書きされます。\nよろしいですか？"))return;
  await _execRestoreAll(byDate,_rcChoices);
}

// 全件復旧共通処理
async function _execRestoreAll(byDate,choices){
  const backups={};
  Object.entries(byDate).forEach(([date,entries])=>{
    const selected=entries.find(([key])=>key===choices[date])||entries[0];
    backups[date]=cloneData(selected[1]);
  });
  return withDataOperation("restore",async()=>{
    try{
      await guardedRestoreBackupDays(backups);
      sbs(true,"全件復旧完了 ✓");alert("全"+Object.keys(backups).length+"営業日の復旧が完了しました。");
      closeM();render();
    }catch(error){sbs(false,"復旧エラー");alert(error.userMessage||"復旧に失敗しました。最新状態を確認してください。");}
  });
}

// 手動バックアップ（現在の営業日データを即時保存）
async function manualFirebaseBackup(){
  if(!requireFirebaseReady())return;
  if(!S.activeBizDay){alert("営業中のみ手動バックアップできます");return;}
  const date=S.activeBizDay;
  const snap={
ts:Date.now(),
date,
history:JSON.parse(JSON.stringify(S.history||[])),
shifts:JSON.parse(JSON.stringify(S.shifts||{})),
assignments:JSON.parse(JSON.stringify(S.assignments||{})),
castLifecycleLogs:JSON.parse(JSON.stringify((S.castLifecycleLogs||{})[date]||emptyLifecycle())),
rosterSnapshot:JSON.parse(JSON.stringify(S.bizDays[date]?.rosterSnapshot||null)),
startedAt:S.bizDays[date]?.startedAt||Date.now(),
endedAt:null
  };
  try{
await window._db.ref(BACKUP_ROOT+"/bizDays/"+date).set(snap);
cacheBackupDay(date,snap);
sbs(true,"バックアップ完了 ✓");
alert("「"+date+"」のバックアップを更新しました");
render();
  }catch(e){
sbs(false,"保存エラー");
alert("保存に失敗："+e.message);
  }
}
async function clearAllSessions(){
  if(!posIsOp())return posDenyAccess();
  if(!confirm("進行中のセッションを全て削除します。よろしいですか？"))return;
  return withDataOperation("reset:sessions",async()=>{
    const updates={},expectedRecords={};
    Object.entries(S.sessions||{}).forEach(([id,session])=>{updates[FB_ROOT+"/sessions/"+id]=null;expectedRecords["sessions/"+id]=cloneData(session);});
    try{
      if(Object.keys(updates).length)await guardedCheckedNodeUpdate(updates,null,{expectedRecords});
      sbs(true,"セッションクリア済み ✓");at=null;vw="floor";render();
    }catch(error){sbs(false,"クリアエラー");alert(error.userMessage||"セッションを削除できませんでした。");}
  });
}
async function clearAllAssignments(){
  if(!confirm("全ての付け回しデータをクリアし、全キャストを待機状態に戻します。\n出勤データは変更されません。\n\nよろしいですか？"))return;
  return withDataOperation("reset:assignments",async()=>{
    const updates={},expectedRecords={},casts=new Set(),now=Date.now();
    Object.entries(S.assignments||{}).forEach(([id,a])=>{updates[FB_ROOT+"/assignments/"+id]=null;expectedRecords["assignments/"+id]=cloneData(a);casts.add(String(a.castId));});
    Object.entries(S.shifts||{}).filter(([,sh])=>!sh.clockOut).forEach(([id,sh])=>{
      updates[FB_ROOT+"/shifts/"+id]=shiftWithStatus(sh,"waiting",now);expectedRecords["shifts/"+id]=cloneData(sh);casts.add(String(sh.castId));
    });
    try{
      if(Object.keys(updates).length)await guardedCheckedNodeUpdate(updates,root=>{
        if(Object.keys(root.assignments||{}).some(id=>!("assignments/"+id in expectedRecords)))return{ok:false,message:"付け回しが追加されています。最新状態を確認してから再実行してください。"};
        return{ok:true};
      },{expectedRecords,readActiveAssignCasts:[...casts]});
      sbs(true,"リセット済み ✓");vw="list";render();
    }catch(error){sbs(false,"リセットエラー");alert(error.userMessage||"付け回しをリセットできませんでした。");}
  });
}
function sst(t){if(typeof settingsSaving==="function"&&settingsSaving())return;stab=t;render();}
function castNameItemValue(item,castId,name){
  const next=cloneData(item),id=String(castId),targetIds=Array.isArray(next?.backTargetCastIds)?next.backTargetCastIds.map(String):[];
  let changed=false;
  if(String(next?.castId??"")===id&&String(next.castName||"")!==name){next.castName=name;changed=true;}
  if(targetIds.includes(id)){
    const currentNames=Array.isArray(next.backTargetCastNames)?next.backTargetCastNames.map(value=>String(value||"")):[];
    const names=targetIds.map((target,index)=>target===id?name:(currentNames[index]||""));
    if(stableJson(names)!==stableJson(currentNames)){next.backTargetCastNames=names;changed=true;}
  }
  return{value:changed?next:item,changed};
}
function castNameRecordValue(record,castId,name){
  let changed=false;
  const items=(record?.items||[]).map(item=>{
    const result=castNameItemValue(item,castId,name);changed=changed||result.changed;return result.value;
  });
  return{value:changed?{...cloneData(record),items}:record,changed};
}
function castNameRowValue(row,castId,name){
  const matches=String(row?.castId??row?.id??"")===String(castId);
  const alreadyNamed=String(row?.castName||"")===name&&(row?.name==null||String(row.name)===name);
  if(!matches||alreadyNamed)return{value:row,changed:false};
  return{value:{...cloneData(row),castName:name,...(row?.name!=null?{name}: {})},changed:true};
}
function castNameChangePlan(state,castId,name,businessDate){
  const id=String(castId),casts=normalizeCasts(state.casts||[]).map(c=>String(c.id)===id?{...c,name}:c);
  const lifecycle=cloneData(state.castLifecycleLogs||{});
  if(businessDate&&lifecycle[businessDate]){
    ["enteredCasts","exitedCasts","trialCasts"].forEach(key=>{
      lifecycle[businessDate][key]=(lifecycle[businessDate][key]||[]).map(row=>castNameRowValue(row,id,name).value);
    });
  }
  const plan={casts,lifecycle,sessions:{},shifts:{},assignments:{},history:[],changed:{sessions:[],shifts:[],assignments:[],history:[]}};
  if(!businessDate)return plan;
  Object.entries(state.sessions||{}).forEach(([key,record])=>{
    const result=castNameRecordValue(record,id,name);plan.sessions[key]=result.value;if(result.changed)plan.changed.sessions.push(key);
  });
  Object.entries(state.shifts||{}).forEach(([key,row])=>{
    const result=castNameRowValue(row,id,name);plan.shifts[key]=result.value;if(result.changed)plan.changed.shifts.push(key);
  });
  Object.entries(state.assignments||{}).forEach(([key,row])=>{
    const result=castNameRowValue(row,id,name);plan.assignments[key]=result.value;if(result.changed)plan.changed.assignments.push(key);
  });
  (state.history||[]).forEach((record,index)=>{
    const result=castNameRecordValue(record,id,name);plan.history.push(result.value);if(result.changed)plan.changed.history.push(index);
  });
  return plan;
}
async function remoteHistoryEntry(record){
  const matches={};
  await Promise.all(castIdQueryValues(record.id).map(async value=>{
    const snap=await window._db.ref(FB_ROOT+"/history").orderByChild("id").equalTo(value).get();
    Object.assign(matches,snap.val()||{});
  }));
  const entries=Object.entries(matches);
  if(entries.length!==1)throw Object.assign(new Error("history changed"),{userMessage:"会計履歴が変更されています。最新状態を読み込み直してください。"});
  return{key:entries[0][0],record:entries[0][1]};
}
async function guardedCastNameChange(castId,name,options={}){
  if(!requireFirebaseReady())throw new Error("Firebase is not ready for cast rename");
  await waitForSettingSaveQueue("casts");
  const businessDate=options.expectedActiveBizDay===undefined?S.activeBizDay||null:options.expectedActiveBizDay;
  const id=String(castId);
  const affectedTables=businessDate?Object.entries(S.sessions||{}).filter(([,session])=>castNameRecordValue(session,id,name).changed).map(([key])=>key):[];
  await Promise.all(affectedTables.map(async tableId=>{
    await waitForSessionSaveQueue(tableId);
    if(sessionSaveStates[tableId]?.status==="error")throw Object.assign(new Error("unsaved orders"),{userMessage:"未保存のオーダーがあります。保存エラーを解消してからキャスト名を変更してください。"});
  }));
  // Desired values and concurrency expectations must come from the same immutable snapshot.
  const snapshot=cloneData({activeBizDay:S.activeBizDay||null,casts:S.casts||[],castLifecycleLogs:S.castLifecycleLogs||{},sessions:S.sessions||{},shifts:S.shifts||{},assignments:S.assignments||{},history:S.history||[]});
  if(snapshot.activeBizDay!==businessDate)throw Object.assign(new Error("business day changed"),{code:"SETTINGS_VALIDATION",userMessage:"営業日が変わりました。現在の営業日を確認してから操作し直してください。"});
  const casts=normalizeCasts(snapshot.casts),target=casts.find(cast=>String(cast.id)===id)||null;
  if(!target||(options.expectedCast!==undefined&&!sameFirebaseValue(target,options.expectedCast)))throw settingConflictError();
  name=String(name||"").trim();
  if(!name)throw Object.assign(new Error("invalid cast name"),{code:"SETTINGS_VALIDATION",field:"name",userMessage:"キャスト名を入力してください。"});
  const castBusinessDate=businessDate||currentCastBizDate();
  if(casts.some(cast=>String(cast.id)!==id&&cast.active!==false&&(cast.castType!=="trial"||cast.trialBizDay===castBusinessDate)&&String(cast.name||"").trim()===name)){
    throw Object.assign(new Error("duplicate cast name"),{code:"SETTINGS_VALIDATION",field:"name",userMessage:"在籍中または当日体入に同じ名前のキャストがいます。"});
  }
  const plan=castNameChangePlan(snapshot,id,name,businessDate);
  const state=settingSaveState("casts");
  const version=++state.requestedVersion;
  state.latest=cloneData(plan.casts);
  state.running=true;setSettingSaveStatus("casts","saving","");
  try{
    // Read the revision before values so an intervening roster change cannot be overwritten.
    const revisionSnap=await window._db.ref(FB_ROOT+"/_settingsRevisions/castRoster").get();
    const [castsSnap,lifecycleSnap]=await Promise.all([
      window._db.ref(FB_ROOT+"/casts").get(),window._db.ref(FB_ROOT+"/castLifecycleLogs").get()
    ]);
    if(!sameFirebaseValue(castsSnap.val(),snapshot.casts)||!sameFirebaseValue(lifecycleSnap.val()||{},snapshot.castLifecycleLogs))throw settingConflictError();
    const updates={},expectedRecords={};
    ["sessions","shifts","assignments"].forEach(collection=>plan.changed[collection].forEach(key=>{
      const path=collection+"/"+key;
      updates[FB_ROOT+"/"+path]=plan[collection][key];
      expectedRecords[path]=cloneData(snapshot[collection][key]);
    }));
    const historyEntries=await Promise.all(plan.changed.history.map(async index=>{
      const local=snapshot.history[index],entry=await remoteHistoryEntry(local);
      if(!sameFirebaseValue(entry.record,local))throw Object.assign(new Error("history changed"),{userMessage:"会計履歴が他端末で更新されています。最新状態を確認してください。"});
      const path="history/"+entry.key;
      return{id:String(local.id),path,desired:plan.history[index],expected:local};
    }));
    historyEntries.forEach(entry=>{updates[FB_ROOT+"/"+entry.path]=entry.desired;expectedRecords[entry.path]=entry.expected;});
    const revision=(Number(revisionSnap.val())||0)+1,nonce=Date.now()+"_"+Math.random().toString(36).slice(2);
    updates[FB_ROOT+"/casts"]=plan.casts;
    updates[FB_ROOT+"/castLifecycleLogs"]=plan.lifecycle;
    updates[FB_ROOT+"/_settingsRevisions/castRoster"]=revision;
    updates[FB_ROOT+"/_settingsWriteMeta/castRoster"]={revision,version:_verNum(APP_VERSION),nonce,updatedAt:Date.now()};
    // Even a roster-only rename must keep the business-day proof until the server commits.
    const checkRecords=root=>{
      if(Object.entries(expectedRecords).some(([path,expected])=>!sameFirebaseValue(getPathValue(root,path),expected))){
        throw Object.assign(new Error("record changed"),{_txConflict:true,userMessage:"対象の注文や出退勤データが未保存、または他端末で更新されています。最新状態を確認してから再実行してください。"});
      }
      return{ok:true};
    };
    const result=await guardedCheckedNodeUpdate(updates,checkRecords,{expectedRecords,expectedActiveBizDay:businessDate,deferLocalApply:true});
    S.casts=plan.casts;S.castLifecycleLogs=plan.lifecycle;
    if(businessDate&&(S.activeBizDay||null)===businessDate){
      ["sessions","shifts","assignments"].forEach(collection=>plan.changed[collection].forEach(key=>{
        const saved=getPathValue(result,collection+"/"+key),current=S[collection]?.[key];
        // A later onvalue or local order edit owns the current row; never replace it with our older ACK.
        if(saved&&(sameFirebaseValue(current,snapshot[collection][key])||sameFirebaseValue(current,saved))){
          if(collection==="sessions")syncRemoteSession(key,saved);
          else S[collection][key]=cloneData(saved);
        }
      }));
      historyEntries.forEach(entry=>{
        const saved=getPathValue(result,entry.path);
        if(saved)S.history=(S.history||[]).map(row=>String(row.id)===entry.id&&sameFirebaseValue(row,entry.expected)?cloneData(saved):row);
      });
    }
    state.confirmedHash=settingValueHash(plan.casts);state.confirmedLifecycleHash=settingValueHash(plan.lifecycle);state.savedVersion=version;state.running=false;
    updateRemoteHash("casts",plan.casts);updateRemoteHash("castLifecycleLogs",plan.lifecycle);
    settleSettingWaiters(state,version,null);
    setSettingSaveStatus("casts","saved","");
    if(state.savedVersion<state.requestedVersion)drainSettingSaveQueue("casts");
    return true;
  }catch(error){
    error=settingSaveError(error);
    state.running=false;
    settleSettingWaiters(state,state.requestedVersion,error);
    setSettingSaveStatus("casts","error",error.userMessage);throw error;
  }
}
async function ucn(id,name){
  const n=String(name||"").trim();
  if(!n)return render();
  const cast=S.casts.find(c=>String(c.id)===String(id));if(!cast)return render();
  if(String(cast.name||"")===n)return render();
  return withDataOperation("castName:"+String(id),async()=>{
    try{await guardedCastNameChange(id,n);sbs(true,"同期済み ✓");render();}
    catch(error){sbs(false,"保存エラー");render();alert(error.userMessage||"キャスト名を保存できませんでした。最新状態を確認してから再実行してください。");}
  });
}
function hasVisibleCastName(name){
  const n=String(name||"").trim();
  return !!n&&allCasts().some(c=>isVisibleCast(c)&&String(c.name||"").trim()===n);
}
function ac2(){
  const name=String(ncn||"").trim();if(!name)return;
  if(hasVisibleCastName(name)){alert("在籍中または当日体入に同じ名前のキャストがいます。");return;}
  const ts=Date.now(),biz=S.activeBizDay||getBizDate();
  const cast={id:ts,name,castType:"regular",active:true,registeredAt:ts,sortIndex:nextCastSortIndex(),enteredAt:ts,enteredBizDay:biz};
  S.casts=[...normalizeCasts(S.casts),cast];
  upsertLifecycle(biz,"enteredCasts",castSnapshot(cast,{enteredAt:ts}),"castId");
  saveCastsAndLifecycle().then(()=>sbs(true,"同期済み ✓")).catch(()=>sbs(false,"保存エラー"));
  ncn="";render();
}
function actrial(){
  const name=String(ntn||"").trim();if(!name)return;
  if(hasVisibleCastName(name)){alert("在籍中または当日体入に同じ名前のキャストがいます。");return;}
  const ts=Date.now(),biz=S.activeBizDay||getBizDate();
  const cast={id:ts,name,castType:"trial",active:true,registeredAt:ts,sortIndex:nextCastSortIndex(),trialRegisteredAt:ts,trialBizDay:biz};
  S.casts=[...normalizeCasts(S.casts),cast];
  upsertLifecycle(biz,"trialCasts",castSnapshot(cast,{trialBizDay:biz,trialRegisteredAt:ts,trialEndedAt:null}),"castId");
  saveCastsAndLifecycle().then(()=>sbs(true,"同期済み ✓")).catch(()=>sbs(false,"保存エラー"));
  ntn="";render();
}
function dc2(id){
  const cast=S.casts.find(c=>c.id===id);if(!cast)return;
  const shift=getShiftByCastId(id);
  const activeAssignments=Object.values(S.assignments||{}).filter(a=>String(a.castId)===String(id)&&!a.endTime);
  if(shift||activeAssignments.length){
    const details=[];
    if(shift)details.push("出勤中: "+new Date(shift.clockIn).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}));
    activeAssignments.forEach(a=>details.push("付け回し中: "+(S.tables.find(t=>t.id===a.tableId)?.label||a.tableId||"テーブル不明")));
    alert(cast.name+" は退店できません。\n退店前に退勤と付け回し終了を完了してください。\n\n"+details.join("\n"));
    return;
  }
  if(!confirm(cast.name+" を退店しますか？\nPOS名簿からは削除され、退店履歴は営業履歴/GMS側で管理します。"))return;
  const ts=Date.now(),biz=S.activeBizDay||getBizDate();
  recordCastDeparture(cast,ts,biz);
  S.casts=normalizeCasts(S.casts).filter(c=>String(c.id)!==String(id));
  saveCastsAndLifecycle().then(()=>sbs(true,"同期済み ✓")).catch(()=>sbs(false,"保存エラー"));
  render();
}
function savePrinterConfig(){
  if(posHostedDev())return alert("開発環境ではプリンター設定を保存できません。");
  const ip=(document.getElementById("printer-ip")?.value||"").trim();
  const port=parseInt(document.getElementById("printer-port")?.value)||8008;
  if(!ip){alert("IPアドレスを入力してください");return;}
  S.config.printerIP=ip;
  S.config.printerPort=port;
  // localStorageにも保存（SDK読み込み用・次回起動時に使用）
  localStorage.setItem("genesis_printer_ip",ip);
  const newConfig={...S.config,printerIP:ip,printerPort:port};
  if(window._db){
if(!requireFirebaseReady()){
  const state=settingSaveState("config");
  state.latest=cloneData(newConfig);
  state.requestedVersion++;
  setSettingSaveStatus("config","error","Firebaseへ接続できないため設定を保存していません。入力内容は保持されています。");
  return;
}
queueSettingSave("config",newConfig)
  .then(()=>{sbs(true,"プリンター設定保存 ✓");alert("プリンター設定を保存しました\nIP: "+ip+"\nポート: "+port+"\n\nページを再読み込みするとSDKが再ロードされます。");})
  .catch(()=>sbs(false,"保存エラー"));
  }
  render();
}

function testPrint(){
  if(posHostedDev())return alert("開発環境ではテスト印刷できません。");
  const ip=(document.getElementById("printer-ip")?.value||S.config.printerIP||"").trim();
  const port=parseInt(document.getElementById("printer-port")?.value||S.config.printerPort)||8008;
  if(!ip){alert("IPアドレスを入力してください");return;}

  // XML方式でテスト印刷（SDK不要）
  testPrintXML(ip,port);
}

function eposServiceUrls(ip,port){
  const p=parseInt(port,10)||8008;
  const path="/cgi-bin/epos/service.cgi?devid=local_printer&timeout=10000";
  const urls=[];
  const add=(proto,pt)=>{
    const u=proto+"://"+ip+(pt?":"+pt:"")+path;
    if(!urls.includes(u))urls.push(u);
  };
  add("https",p);
  add("https",443);
  add("https",8043);
  if(location.protocol!=="https:"){
    add("http",p);
    add("http",80);
    add("http",8008);
  }
  return urls;
}
async function postEposSoap(url,soap){
  if(posHostedDev())throw new Error("開発環境ではプリンターへの送信は無効です。");
  const res=await fetch(url,{method:"POST",headers:{"Content-Type":"text/xml; charset=utf-8","SOAPAction":""},body:soap});
  if(!res.ok)throw new Error("HTTP "+res.status);
  const body=await res.text();
  const failed=body.match(/<response\b[^>]*\bsuccess=["']false["'][^>]*>/i);
  if(failed){
    const code=failed[0].match(/\bcode=["']([^"']*)["']/i);
    throw new Error("Epson印刷エラー"+(code?.[1]?": "+code[1]:""));
  }
  return body;
}

async function testPrintXML(ip,port){
  if(posHostedDev())return alert("開発環境ではテスト印刷できません。");
  const now2=new Date();
  const xml='<text lang="ja" smooth="true"/>'
+'<text dh="true" dw="true" align="center"/>'+`<text>CLUB GENESIS\n</text>`
+'<text dh="false" dw="false"/>'+`<text align="center">テスト印刷\n</text>`
+`<feed line="1"/>`
+`<text align="left">IP: ${ip}\n</text>`
+`<text>日時: ${now2.toLocaleString("ja-JP")}\n</text>`
+`<text>接続: 正常\n</text>`
+`<feed line="3"/>`
+`<cut type="feed"/>`;
  const soap='<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">'+xml+'</epos-print></s:Body></s:Envelope>';
  let lastError=null;
  try{
for(const url of eposServiceUrls(ip,port)){
  try{await postEposSoap(url,soap);lastError=null;break;}
  catch(err){lastError=err;}
}
if(lastError)throw lastError;
sbs(true,"テスト印刷成功 ✓");
alert("テスト印刷成功！プリンターから出力されました。");
  }catch(e){
alert("接続失敗: "+e.message+"\n\nIP: "+ip+"\nポート: "+port+"\n\n確認事項:\n・プリンターの電源ON\n・同じWi-Fiに接続\n・Safariで https://"+ip+":"+port+" を一度開いて信頼済みにする");
  }
}

function uml(k,id,v){if(v.trim()){S.menus[k]=S.menus[k].map(x=>x.id===id?{...x,label:v.trim()}:x);save("menus",S.menus);}}
function ump(k,id,v){const p=parseInt(v,10);if(p>0){S.menus[k]=S.menus[k].map(x=>x.id===id?x.type==="percent"?{...x,value:p}:{...x,price:p}:x);S.menus=applyFixedShimeiPrices(S.menus);save("menus",S.menus);}}
function umm(k,id,v){const m=parseInt(v,10);if(m>0){S.menus[k]=S.menus[k].map(x=>x.id===id?{...x,minutes:m}:x);save("menus",S.menus);}}
function dmi(k,id){S.menus[k]=S.menus[k].filter(x=>x.id!==id);save("menus",S.menus);render();}
function snmi(k,f,v){if(!nmi[k])nmi[k]={label:"",price:"",minutes:""};nmi[k][f]=v;}
function ami(k,hm){
  const ni=nmi[k]||{};
  if(!ni.label||ni.label.trim()==="")return;
  if(ni.price===""||ni.price===undefined)return;
  const p=parseInt(ni.price,10);if(isNaN(p)||p<0)return;
  const minutes=parseInt(ni.minutes,10);
  if((k==="vip"||k==="karaoke")&&(!minutes||minutes<=0)){alert("室料の分数を入力してください。");return;}
  const item={id:k+"_"+Date.now(),label:ni.label.trim(),price:p};
  if(hm&&minutes>0)item.minutes=minutes;
  if(!S.menus[k])S.menus[k]=[];
  S.menus[k]=[...S.menus[k],item];
  save("menus",S.menus);nmi[k]={label:"",price:"",minutes:""};render();
}
function utl(id,v){if(tableDeleteBusy)return;if(v.trim()){S.tables=S.tables.map(t=>t.id===id?{...t,label:v.trim()}:t);save("tables",S.tables);}}
function ttv(id){if(tableDeleteBusy)return;S.tables=S.tables.map(t=>t.id===id?{...t,vip:!t.vip}:t);save("tables",S.tables);render();}
async function dta(id){
  if(tableDeleteBusy||!requireFirebaseReady())return;
  if(S.sessions[id]||tablePreparationPending(id)){alert(tableRemovalBlockedError().userMessage);return;}
  tableDeleteBusy=true;render();
  let submitted=false;
  try{
    await waitForSettingSaveQueue("tables");
    if(S.sessions[id]||tablePreparationPending(id))throw tableRemovalBlockedError();
    if(!S.tables.some(t=>t.id===id))return;
    const next=S.tables.filter(t=>t.id!==id);
    submitted=true;
    await queueSettingSave("tables",next);
    S.tables=next;
    sbs(true,"同期済み ✓");
  }catch(error){
    if(submitted){
      const state=settingSaveState("tables");
      // Failed deletion is discarded so a later rename cannot silently retry it.
      state.requestedVersion=state.savedVersion;
      try{
        const remote=await readRemoteRelative("tables");
        S.tables=remote||[];state.confirmedHash=stableJson(remote);updateRemoteHash("tables",remote);
      }catch(readError){}
      state.latest=cloneData(S.tables);state.status="saved";state.message="";
    }
    sbs(false,"削除エラー");alert(error.userMessage||"テーブルを削除できませんでした。他端末の状態と接続状態を確認してください。");
  }finally{tableDeleteBusy=false;render();}
}
function ata(){if(tableDeleteBusy||!ntl.trim())return;if(S.tables.length>=MAX_TABLE_COUNT){alert("テーブル数は最大 "+MAX_TABLE_COUNT+" 卓です");return;}S.tables=[...S.tables,{id:"t_"+Date.now(),label:ntl.trim(),vip:ntv}];save("tables",S.tables);ntl="";ntv=false;render();}

// ===== MODAL =====
function om(name){if(!posCanOpenModal(name)){posDenyAccess();return;}if(typeof settingsSaving==="function"&&settingsSaving())return;if(tableChangeBusy||entryTimeBusy||chargeSaveBusy)return;if(name==="add-set"){chargeSessionIdentity=cloneData(S.sessions[at]);window._addSetN=1;}if(name==="cd"||name==="banai"){offDutyCastSelection=false;if(name==="cd"){cds=0;cdc=null;}}if(name==="endBizDay")endBizDayAttendanceIssues=null;md=name;rModal();}
function closeM(){if(checkoutBusy&&md==="co2")return;
  if(md==="settingsEditor"){settingsClose();return;}
  if(typeof settingsSaving==="function"&&settingsSaving())return;
  if(tableChangeBusy||entryTimeBusy||chargeSaveBusy||tablePreparationBusy)return;
  if(md==="cashierClose")cashierCloseContext=null;
  if(md==="editpay")cashierPaymentContext=null;
  md=null;splitPrintState=null;castDrinkChangeState=null;setPriceState=null;extensionGuests=null;chargeSessionIdentity=null;document.getElementById("md").innerHTML="";
}

// ===== SPLIT BILL PRINT =====
function splitBillPlan(total,people){
  if(!Number.isSafeInteger(total)||total<0||total%100!==0)return null;
  if(!Number.isSafeInteger(people)||people<1)return null;
  const units=total/100,base=Math.floor(units/people)*100,higher=units%people;
  const groups=[];
  if(people-higher>0)groups.push({amount:base,people:people-higher});
  if(higher>0)groups.push({amount:base+100,people:higher});
  return{total,people,groups};
}
function openSplitPrint(){
  if(!posRequireView("floor")||md!=="co"||checkoutBusy)return;
  const s=S.sessions[at];if(!s)return;
  splitPrintState={tableId:at,bizDay:S.activeBizDay,identity:{sessionId:s.sessionId,startTime:s.startTime},people:String(s.guests??""),shownTotal:null};
  om("coSplit");
}
function splitPrintPreview(){
  const state=splitPrintState,s=state&&S.sessions[state.tableId];
  if(!state||at!==state.tableId||state.bizDay!==S.activeBizDay||!sameSessionIdOnly(s,state.identity))return{error:"対象の会計が変更されています。会計画面を開き直してください。"};
  const total=ct(s).total;
  if(!Number.isSafeInteger(total)||total<0||total%100!==0)return{error:"合計金額を確認してください。"};
  const plan=splitBillPlan(total,Number(state.people));
  if(!plan)return{total,error:"割勘人数は1以上の整数で入力してください。"};
  return{...plan,tableLabel:S.tables.find(t=>t.id===state.tableId)?.label||""};
}
function splitPrintPreviewHtml(preview){
  return(preview.total!=null?'<div class="split-print-total"><span>合計金額</span><strong>¥'+fmt(preview.total)+'</strong></div>':'')
    +(preview.error?'<p class="split-print-error" role="alert">'+preview.error+'</p>':preview.groups.map(group=>'<div class="split-print-share"><strong>¥'+fmt(group.amount)+'</strong><span>× '+fmt(group.people)+'名</span></div>').join(''));
}
function updateSplitPrintPeople(value){
  if(!splitPrintState||md!=="coSplit")return;
  splitPrintState.people=value;
  const preview=splitPrintPreview();
  splitPrintState.shownTotal=preview.total;
  const area=document.getElementById("split-print-preview"),button=document.getElementById("split-print-submit");
  if(area)area.innerHTML=splitPrintPreviewHtml(preview);
  if(button)button.disabled=!!preview.error;
}
function splitPrintModalHtml(){
  const preview=splitPrintPreview();
  if(splitPrintState)splitPrintState.shownTotal=preview.total;
  return '<div class="mo" onclick="closeM()"><div class="mb split-print-modal" onclick="event.stopPropagation()">'
    +'<h3>割勘印刷</h3><label for="split-print-people">割勘人数</label>'
    +'<div class="split-print-people"><input class="ip" id="split-print-people" type="number" min="1" step="1" inputmode="numeric" value="'+splitPrintEscape(splitPrintState?.people||"")+'" oninput="updateSplitPrintPeople(this.value)"/><span>名</span></div>'
    +'<div id="split-print-preview" aria-live="polite">'+splitPrintPreviewHtml(preview)+'</div>'
    +'<button id="split-print-submit" class="btn gbg" onclick="printCheckoutSplit()" '+(preview.error?'disabled':'')+'>印刷する</button>'
    +'<button class="btn" onclick="splitPrintState=null;om(\'co\')">戻る</button></div></div>';
}
function printCheckoutSplit(){
  if(!posRequireView("floor")||md!=="coSplit"||checkoutBusy||!splitPrintState)return;
  const input=document.getElementById("split-print-people");
  if(input)splitPrintState.people=input.value;
  const preview=splitPrintPreview();
  if(preview.error){rModal();return;}
  // A live update must be shown before printing a different bill total.
  if(preview.total!==splitPrintState.shownTotal){rModal();alert("合計金額が変更されました。内容を確認してから印刷してください。");return;}
  printReceipt({isSplitBill:true,tableLabel:preview.tableLabel,total:preview.total,splitPeople:preview.people},false);
}
function splitPrintEscape(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function buildSplitBillHTML(data){
  const plan=splitBillPlan(data.total,data.splitPeople);
  if(!plan)throw new Error("割勘の金額または人数が不正です");
  return '<div class="rcp-logo">CLUB GENESIS</div><hr class="rcp-divider">'
    +'<div class="rcp-meta">テーブル: '+splitPrintEscape(data.tableLabel)+'</div>'
    +'<div class="rcp-meta">人数: '+fmt(plan.people)+'名</div><hr class="rcp-divider">'
    +'<div class="rcp-total-row"><span class="rcp-total-label">合 計</span><span class="rcp-total-amt">¥'+fmt(plan.total)+'</span></div>'
    +'<hr class="rcp-divider-solid"><div class="rcp-split-heading">お一人様あたりの金額</div>'
    +plan.groups.map(group=>'<div class="rcp-split-share"><span>¥'+fmt(group.amount)+'</span><span>× '+fmt(group.people)+'名</span></div>').join('')
    +'<hr class="rcp-divider">';
}
function buildSplitBillXML(data){
  const plan=splitBillPlan(data.total,data.splitPeople);
  if(!plan)throw new Error("割勘の金額または人数が不正です");
  const line=text=>'<text>'+splitPrintEscape(text)+'\n</text>';
  return '<text lang="ja" smooth="true"/><feed line="1"/><text align="center" dh="true" dw="true"/>'+line('CLUB GENESIS')
    +'<text dh="false" dw="false"/><text align="left"/>'+line('-'.repeat(42))
    +line('テーブル: '+(data.tableLabel||''))+line('人数: '+fmt(plan.people)+'名')+line('合計金額: ¥'+fmt(plan.total))
    +line('-'.repeat(42))+'<text align="center" dh="false" dw="false" em="true"/>'+line('お一人様あたりの金額')
    +'<text em="false"/><feed line="1"/><text align="left" dh="true" dw="true"/>'
    +plan.groups.map(group=>line('¥'+fmt(group.amount)+' × '+fmt(group.people)+'名')).join('')
    +'<text dh="false" dw="false"/>'+line('-'.repeat(42))+'<feed line="4"/><cut type="feed"/>';
}

// ===== RECEIPT PRINT =====
function buildReceiptHTML(sessionOrEst, isEstimate){
  if(sessionOrEst.isSplitBill)return buildSplitBillHTML(sessionOrEst);
  // sessionOrEst: {tableLabel, startTime, endTime?, guests, items, subtotal, discount, tax, total, rate, extraItems?}
  const now2=new Date();
  const tl=sessionOrEst.tableLabel||"";
  const st=new Date(sessionOrEst.startTime);
  const et=sessionOrEst.endTime?new Date(sessionOrEst.endTime):now2;
  const dur=Math.round((et-st)/60000);
  const{grossSubtotal,subtotal,discount,tax,total,rate,discountMode}=sessionOrEst;
  const receiptGuests=sessionOrEst.receiptGuests??sessionOrEst.guests;

  const isGuest=!!sessionOrEst.isGuest;
  const noteText=sessionOrEst.note||"";
  // ゲスト用: 割引ラベルを一律「割引」に、店舗用: 割引アイテムをオーダー行に表示しない
  const rowHtml=(i)=>{
const lb=isGuest?'割引':(i.qty>1?i.label+" ×"+i.qty:i.label);
if(!isGuest&&i.isDiscount)return''; // 店舗用はオーダー行に割引を表示しない
return i.isDiscount
  ?'<div class="rcp-row rcp-disc"><span class="rcp-row-label">'+lb+'</span><span class="rcp-row-amt">-¥'+fmt(Math.abs(i.price*(i.qty||1)))+'</span></div>'
  :'<div class="rcp-row"><span class="rcp-row-label">'+(i.qty>1?i.label+" ×"+i.qty:i.label)+'</span><span class="rcp-row-amt">¥'+fmt(Math.abs(i.price*(i.qty||1)))+'</span></div>';
  };
  let rows="";
  const items=[...(sessionOrEst.items||[])];
  if(isGuest){
// ゲスト用: SET/GUEST/CASTセクション分け、セクション間に余白
const sItems=items.filter(isSetCatItem);
const gItems=items.filter(isGuestCatItem);
const cItems=items.filter(isCastCatItem);
const discItems=items.filter(i=>i.isDiscount);
const secHdr=(lbl)=>'<div style="font-size:8pt;font-weight:700;padding:1.5mm 0;margin-top:3mm;border-top:1px solid #999;">'+lbl+'</div>';
rows+=secHdr('＜ SET ＞')+sItems.map(rowHtml).join('')+(sItems.length?'':'<div class="rcp-row"><span class="rcp-row-label">—</span><span></span></div>');
rows+=secHdr('＜ GUEST ＞')+gItems.map(rowHtml).join('')+(gItems.length?'':'<div class="rcp-row"><span class="rcp-row-label">—</span><span></span></div>');
rows+=secHdr('＜ CAST ＞')+cItems.map(rowHtml).join('')+(cItems.length?'':'<div class="rcp-row"><span class="rcp-row-label">—</span><span></span></div>');
// 割引があれば末尾に表示
if(discItems.length)rows+=secHdr('＜ 割引 ＞')+discItems.map(rowHtml).join('');
  }else{
// 店舗用: 割引アイテムはオーダー行に表示しない
items.forEach(i=>rows+=rowHtml(i));
// 概算の追加分
if(isEstimate&&sessionOrEst.extraItems&&sessionOrEst.extraItems.length>0){
  rows+='<div style="font-size:8pt;color:#555;padding:0.5mm 0;border-top:1px dotted #ccc;margin-top:1mm;">【概算追加分】</div>';
  sessionOrEst.extraItems.forEach(i=>{const lb=i.qty>1?i.label+" ×"+i.qty:i.label;rows+='<div class="rcp-row rcp-disc"><span class="rcp-row-label">'+lb+'</span><span class="rcp-row-amt">¥'+fmt(i.price*(i.qty||1))+'</span></div>';});
}
  }

  return `
<div class="rcp-logo">CLUB GENESIS</div>
${isGuest?"":'<div class="rcp-sub">店舗控え</div>'}
<hr class="rcp-divider">
<div class="rcp-meta">テーブル: <strong>${tl}</strong> &nbsp; ${receiptGuests}名様</div>
<div class="rcp-meta">発行: ${now2.toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"})}</div>
${!isEstimate&&sessionOrEst.payMethod?`<div class="rcp-meta">お支払い: <strong>${sessionOrEst.payMethod==="card"?"カード":"現金"}</strong></div>`:""}
${(()=>{if(isGuest)return"";const _bn=[...new Set((sessionOrEst.items||[]).filter(i=>i.isBanaiExtension).flatMap(i=>i.banaiExtCastNames||[i.banaiExtCastName].filter(Boolean)))];return _bn.length?`<div class="rcp-meta">場内延長 ${_bn.map(n=>"（"+n+"）").join("")}</div>`:"";})()}
<hr class="rcp-divider">
${rows}
<hr class="rcp-divider">
${discountMode==="finalTotal"
  ?`<div class="rcp-subtotal-row"><span>通常小計</span><span>¥${fmt(grossSubtotal)}</span></div>
<div class="rcp-subtotal-row"><span>割引</span><span>-¥${fmt(discount)}</span></div>
<div class="rcp-subtotal-row"><span>割引後小計</span><span>¥${fmt(subtotal)}</span></div>`
  :`<div class="rcp-subtotal-row"><span>小計</span><span>¥${fmt(subtotal)}</span></div>
${discount>0?`<div class="rcp-subtotal-row"><span>割引</span><span>-¥${fmt(discount)}</span></div>`:""}`}
<div class="rcp-subtotal-row"><span>税・SC (${Math.round((rate||TAX_RATE)*100)}%)</span><span>¥${fmt(tax)}</span></div>
<hr class="rcp-divider-solid">
<div class="rcp-total-row">
  <span class="rcp-total-label">合 計</span>
  <span class="rcp-total-amt">¥${fmt(total)}</span>
</div>
${!isGuest&&noteText?`<hr class="rcp-divider"><div class="rcp-meta" style="word-break:break-all;">備考: ${noteText}</div>`:""}
<hr class="rcp-divider">
<div class="rcp-thanks">
  ご来店ありがとうございました<br>
  またのご来店をお待ちしております<br>
  CLUB GENESIS
</div>`;
}

// ===== ePOS PRINT =====
function confirmPrint(message){
  return confirm(posHostedDev()?"開発環境でプレビューしますか？ プリンターには送信しません。":message);
}
function previewDevPrint(xml){
  // Extract only plain text from the same XML the store printer would receive.
  const receipt=new DOMParser().parseFromString("<receipt>"+xml+"</receipt>","application/xml");
  if(receipt.querySelector("parsererror"))return alert("印刷内容をプレビューできませんでした。");
  document.getElementById("dev-print-preview")?.remove();
  const dialog=document.createElement("dialog");
  dialog.id="dev-print-preview";
  dialog.setAttribute("aria-label","開発環境 印刷プレビュー");
  const title=document.createElement("strong"),body=document.createElement("pre"),close=document.createElement("button");
  title.textContent="開発環境のプレビューです。プリンターには送信しません。";
  body.textContent=Array.from(receipt.querySelectorAll("text,feed"),node=>
    node.nodeName==="feed"?"\n".repeat(Math.min(4,Number(node.getAttribute("line"))||1)):node.textContent
  ).join("").trim();
  close.type="button";close.className="btn gbg";close.textContent="閉じる";
  close.addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>dialog.remove(),{once:true});
  dialog.append(title,body,close);
  document.body.append(dialog);
  dialog.showModal();
}
// ePOS-Print XML APIで印刷し、失敗時は通常印刷を選択できる。
function eposPrint(data, isEstimate){
  const ip=S.config.printerIP||'192.168.150.76';
  const port=S.config.printerPort||8008;
  if(!ip){showEposPrintError("未設定",port,new Error("プリンターIPアドレスが設定されていません"),data,isEstimate);return;}
  eposPrintXML(ip,data,isEstimate);
}

// ePOS-Print XML API方式（SDK不要・直接HTTPS POST）
async function eposPrintXML(ip,data,isEstimate){
  const port=S.config.printerPort||8008;
  const xml=buildEposXML(data,isEstimate);
  if(posHostedDev())return previewDevPrint(xml);
  const soap='<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">'+xml+'</epos-print></s:Body></s:Envelope>';
  let lastError=null;
  try{
for(const url of eposServiceUrls(ip,port)){
  try{await postEposSoap(url,soap);lastError=null;break;}
  catch(err){lastError=err;}
}
if(lastError)throw lastError;
sbs(true,"印刷しました ✓");
  }catch(e){
console.warn("ePOS-Print XML送信失敗:",e.message);
showEposPrintError(ip,port,e,data,isEstimate);
  }
}

// ePOS-Print XML形式でレシートデータを構築（80mm = 約42半角文字幅）
function buildEposXML(data,isEstimate){
  if(data.isSplitBill)return buildSplitBillXML(data);
  const{tableLabel,guests,receiptGuests,items,grossSubtotal,subtotal,subDiscAmt,totalDiscAmt,discount,tax,total,rate,discountMode,payMethod,splits,startTime,note,isGuest}=data;
  const printedGuests=receiptGuests??guests;
  const now2=new Date();
  const W=42;
  const DIV="-".repeat(W);
  const DBL="=".repeat(W);
  let x="";
  const esc=(s)=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const sw=(s)=>[...String(s)].reduce((n,c)=>n+(c.charCodeAt(0)>127?2:1),0);
  const row=(label,amt,w=W)=>{const sp=Math.max(1,w-sw(label)-sw(amt));return esc(label+" ".repeat(sp)+amt)+"\n";};
  const ln=(t,al="left")=>{x+=`<text align="${al}">${esc(t)}\n</text>`;};
  const cleanLbl=(lbl)=>String(lbl).replace(/\s*[\d,]+円$/, "");
  const printItem=(i,forceLabel)=>{
if(!isGuest&&i.isDiscount)return; // 店舗用はオーダー行に割引を表示しない
const lb=i.isDiscount?(isGuest?"割引":cleanLbl(i.label)):(i.qty>1?cleanLbl(i.label)+" ×"+i.qty:cleanLbl(i.label));
const amt=(i.isDiscount?"-":"")+"¥"+fmt(Math.abs(i.price*(i.qty||1)));
x+=`<text>${row(lb,amt)}</text>`;
  };

  x+='<text lang="ja" smooth="true"/>';
  x+='<feed line="1"/>';
  x+='<text dh="true" dw="true"/>'; ln("CLUB  GENESIS","center");
  x+='<text dh="false" dw="false"/>';
  if(!isGuest)ln("店 舗 控 え","center");
  x+='<feed line="1"/>';
  x+='<text align="left"/>';
  ln(DIV);
  ln("テーブル: "+tableLabel+"　"+printedGuests+"名様");
  if(startTime){const st=new Date(startTime);ln("入店: "+st.toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"}));}
  const honNames=(items||[]).filter(i=>i.isHonShimei).map(i=>i.label.replace("本指名料 (","").replace(")","").replace("本指名料","").trim()).filter(Boolean);
  if(honNames.length)ln("本指名 "+honNames.map(n=>"（"+n+"）").join(""));
  if(!isGuest){const _bn=[...new Set((items||[]).filter(i=>i.isBanaiExtension).flatMap(i=>i.banaiExtCastNames||[i.banaiExtCastName].filter(Boolean)))];if(_bn.length)ln("場内延長 "+_bn.map(n=>"（"+n+"）").join(""));}
  if(payMethod){const pm=payMethod==="card"?"カード":"現金";ln("お支払い: "+pm);}
  if(splits&&splits.length>1)splits.forEach(sp=>{const m=sp.method==="card"?"カード":"現金";x+=`<text>${esc("  "+m+": ¥"+fmt(sp.amount))}\n</text>`;});
  ln(DIV);
  if(isGuest){
const sItems=(items||[]).filter(isSetCatItem);
const gItems=(items||[]).filter(isGuestCatItem);
const cItems=(items||[]).filter(isCastCatItem);
const dItems=(items||[]).filter(i=>i.isDiscount);
ln("--- SET ---"); sItems.forEach(printItem); if(!sItems.length)ln("  なし");
x+='<feed line="1"/>'; ln("--- GUEST ---"); gItems.forEach(printItem); if(!gItems.length)ln("  なし");
x+='<feed line="1"/>'; ln("--- CAST ---"); cItems.forEach(printItem); if(!cItems.length)ln("  なし");
if(dItems.length){x+='<feed line="1"/>'; ln("--- 割引 ---"); dItems.forEach(printItem);}
  }else{
(items||[]).forEach(printItem);
  }
  ln(DIV);
  if(discountMode==="finalTotal"){
    x+=`<text>${row("通常小計","¥"+fmt(grossSubtotal))}</text>`;
    if((discount||0)>0)x+=`<text>${row("割引","-¥"+fmt(discount))}</text>`;
    x+=`<text>${row("割引後小計","¥"+fmt(subtotal))}</text>`;
  }else{
    x+=`<text>${row("小計","¥"+fmt(subtotal))}</text>`;
    if((subDiscAmt||0)>0)x+=`<text>${row(isGuest?"割引":"割引（小計）","-¥"+fmt(subDiscAmt))}</text>`;
  }
  x+=`<text>${row("税・SC ("+Math.round((rate||TAX_RATE)*100)+"%)", "¥"+fmt(tax))}</text>`;
  if(discountMode!=="finalTotal"&&(totalDiscAmt||0)>0)x+=`<text>${row(isGuest?"割引":"割引（合計）","-¥"+fmt(totalDiscAmt))}</text>`;
  ln(DBL);
  x+='<feed line="1"/>';
  x+='<text dh="true" dw="true"/>'; x+=`<text>${row("合 計","¥"+fmt(total),Math.floor(W/2))}</text>`;
  x+='<text dh="false" dw="false"/>';
  x+='<feed line="1"/>';
  ln(DBL);
  if(!isGuest&&note){ln(DIV);ln("備考: "+note);}
  x+='<feed line="2"/>';
  ln("ご来店ありがとうございました","center");
  ln("またのご来店をお待ちしております","center");
  x+='<feed line="1"/>';
  ln("CLUB GENESIS","center");
  x+='<feed line="4"/>';
  x+='<cut type="feed"/>';
  return x;
}

function printReceiptFallback(data,isEstimate){
  if(posHostedDev())return previewDevPrint(buildEposXML(data,isEstimate));
  const el=document.getElementById("receipt-print-area");
  if(!el)return;
  el.innerHTML=buildReceiptHTML(data,isEstimate);
  el.style.display="block";
  setTimeout(()=>{window.print();setTimeout(()=>{el.style.display="none";},500);},150);
}

function showEposPrintError(ip,port,e,data,isEstimate){
  sbs(false,"Epson接続エラー");
  const useNormalPrint=confirm("Epsonレシートプリンターに接続できませんでした。\n通常印刷に切り替えますか？\n\n設定IP: "+ip+"\n設定ポート: "+port+"\nエラー: "+(e?.message||e||"接続失敗"));
  if(useNormalPrint)printReceiptFallback(data,isEstimate);
}

function printReceipt(data, isEstimate){
  if(!confirmPrint("レシートを印刷しますか？"))return;
  eposPrint(data,isEstimate);
}

function printCheckout(){
  const s=S.sessions[at];if(!s)return;
  const tl=S.tables.find(t=>t.id===at)?.label||"";
  const totals=ct(s);
  printReceipt({...s,...totals,tableLabel:tl,receiptGuests:POS_CHARGES.tableGuestCount(s),endTime:Date.now(),note:s.note||""},false);
}
function printCheckoutGuest(){
  const s=S.sessions[at];if(!s)return;
  const tl=S.tables.find(t=>t.id===at)?.label||"";
  const totals=ct(s);
  // ゲスト用: SET→GUEST→CAST順に並び替え、isGuest:trueフラグで識別
  const setItems=(s.items||[]).filter(isSetCatItem);
  const guestItems=(s.items||[]).filter(isGuestCatItem);
  const castItems=(s.items||[]).filter(isCastCatItem);
  const sortedItems=[...setItems,...guestItems,...castItems];
  printReceipt({...s,...totals,tableLabel:tl,receiptGuests:POS_CHARGES.tableGuestCount(s),endTime:Date.now(),items:sortedItems,isGuest:true},false);
}

function printEstimate(){
  if(!confirmPrint("概算を印刷しますか？"))return;
  const s=S.sessions[at];if(!s)return;
  const tl=S.tables.find(t=>t.id===at)?.label||"";
  const estimateRoomType=sessionRoomType(s);
  const roomSuffix=estIncludeRoom&&estimateRoomType?" +"+roomTypeLabel(estimateRoomType)+"室料":"";
  const cur=ct(s);
  const r30=calcEstForMinutes(s,30,estIncludeRoom,estIncludeSingle);
  const r60=calcEstForMinutes(s,60,estIncludeRoom,estIncludeSingle);
  const rCustom=estCustomMin>0&&estCustomMin!==30&&estCustomMin!==60?calcEstForMinutes(s,estCustomMin,estIncludeRoom,estIncludeSingle):null;
  if([r30,r60,rCustom].filter(Boolean).some(r=>r.singleChargeUnresolved||r.singleChargeConflict||r.extensionMenuMissing)){alert("延長メニューとSCの対象を確認してから概算を印刷してください。");return;}
  const missingRoom=[r30,r60,rCustom].filter(Boolean).find(result=>result.roomChargeMissing);
  if(missingRoom){alert(roomTypeLabel(missingRoom.roomType)+"室料が未設定のため概算を印刷できません。設定タブで室料を登録してください。");return;}
  const now2=new Date();

  // ePOS XML方式で概算印刷
  const ip=S.config.printerIP||'192.168.150.200';
  const port=S.config.printerPort||443;
  let x='<text lang="ja" smooth="true"/>';
  const e=(str)=>String(str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const ln=(t,al="left")=>{x+=`<text align="${al}">${e(t)}\n</text>`;};

  x+='<feed line="1"/>';
  x+='<text dh="true" dw="true"/>'; ln("CLUB  GENESIS","center");
  x+='<text dh="false" dw="false"/>'; ln("概算","center");
  x+='<feed line="1"/>';
  x+='<text align="left"/>';
  ln("テーブル: "+tl+"  "+s.guests+"名様");
  ln("--------------------------------");

  const estLine=(label,result)=>{
ln(label);
x+='<text dh="true" dw="true"/>'; ln("¥"+fmt(result.total),"right"); x+='<text dh="false" dw="false"/>';
x+='<feed line="1"/>';
ln("--------------------------------");
  };
  estLine("【現在の料金】",cur);
  estLine("【+30分延長"+roomSuffix+"】",r30);
  estLine("【+60分延長"+roomSuffix+"】",r60);
  if(rCustom)estLine("【+"+estCustomMin+"分延長"+roomSuffix+"】",rCustom);

  x+='<feed line="3"/><cut type="feed"/>';
  if(posHostedDev())return previewDevPrint(x);
  const url="https://"+ip+":"+port+"/cgi-bin/epos/service.cgi?devid=local_printer&timeout=10000";
  const soap='<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">'+x+'</epos-print></s:Body></s:Envelope>';
  fetch(url,{method:"POST",headers:{"Content-Type":"text/xml; charset=utf-8","SOAPAction":""},body:soap})
.then(res=>{
  if(!res.ok)throw new Error("HTTP "+res.status);
  sbs(true,"印刷しました ✓");
})
.catch(err=>{
  console.warn("概算印刷失敗:",err);
  // フォールバック：ブラウザ印刷
  const el=document.getElementById("receipt-print-area");
  if(!el)return;
  function estBlock(label,result){
    return '<div style="margin-bottom:4mm;">'
      +'<div style="font-size:9pt;font-weight:700;padding-bottom:2mm;margin-bottom:2mm;">'+label+'</div>'
      +'<hr class="rcp-divider">'
      +'<div style="font-size:36pt;font-weight:700;text-align:right;padding:2mm 0;">¥'+fmt(result.total)+'</div>'
      +'</div>';
  }
  let blocks=estBlock("【現在の料金】",cur);
  blocks+='<hr class="rcp-divider-solid" style="margin:3mm 0;">';
  blocks+=estBlock("【+30分延長"+roomSuffix+"】",r30);
  blocks+='<hr class="rcp-divider-solid" style="margin:3mm 0;">';
  blocks+=estBlock("【+60分延長"+roomSuffix+"】",r60);
  if(rCustom){blocks+='<hr class="rcp-divider-solid" style="margin:3mm 0;">';blocks+=estBlock("【+"+estCustomMin+"分延長"+roomSuffix+"】",rCustom);}
  el.innerHTML='<div class="rcp-logo">CLUB GENESIS</div><div class="rcp-sub">概算</div><hr class="rcp-divider">'
    +'<div class="rcp-meta">テーブル: <strong>'+tl+'</strong> &nbsp; '+s.guests+'名様</div>'
    +'<hr class="rcp-divider">'+blocks;
  el.style.display="block";
  setTimeout(()=>{window.print();setTimeout(()=>{el.style.display="none";},500);},150);
});
}

function _findHistRec(hid){
  if(vw==="analysis"&&analysisSt.days){
    for(const day of Object.values(analysisSt.days)){
      const record=(day.history||[]).find(row=>row.id===hid);
      if(record)return record;
    }
  }
  let h=(S.history||[]).find(x=>x.id===hid);
  if(!h){for(const day of Object.values(S.bizDays||{})){h=(day.history||[]).find(x=>x.id===hid);if(h)break;}}
  return h||null;
}
function printHistReceipt(hid){
  if(!confirmPrint("レシートを印刷しますか？"))return;
  const h=_findHistRec(hid);
  if(!h){alert("履歴が見つかりません");return;}
  eposPrint({...h,tableLabel:h.tableLabel||"",receiptGuests:h.receiptGuests??POS_CHARGES.tableGuestCount(h)},false);
}
function printHistReceiptGuest(hid){
  if(!confirmPrint("ゲスト用レシートを印刷しますか？"))return;
  const h=_findHistRec(hid);
  if(!h){alert("履歴が見つかりません");return;}
  const setItems=(h.items||[]).filter(isSetCatItem);
  const guestItems=(h.items||[]).filter(isGuestCatItem);
  const castItems=(h.items||[]).filter(isCastCatItem);
  const sortedItems=[...setItems,...guestItems,...castItems];
  eposPrint({...h,tableLabel:h.tableLabel||"",receiptGuests:h.receiptGuests??POS_CHARGES.tableGuestCount(h),items:sortedItems,isGuest:true},false);
}

// ===== データ分析 =====
function _analysisRangeFromFilter(filtered){
  let from=histFilter.from?new Date(histFilter.from+"T"+(histFilter.fromTime||"19:00")).getTime():null;
  let to=histFilter.to?new Date(histFilter.to+"T"+(histFilter.toTime||"18:59")+":59").getTime():null;
  if((!from||!to)&&(filtered||[]).length){
    const starts=filtered.map(h=>Number(h.startTime)||0).filter(Boolean);
    if(!from&&starts.length)from=Math.min(...starts);
    if(!to&&starts.length)to=Math.max(...starts)+24*60*60*1000;
  }
  return{from,to};
}
function safeShiftDurationMsInRange(sh,range){
  if(!sh)return 0;
  const start=Number(sh.clockIn)||0;
  let end=Number(sh.clockOut)||Date.now();
  if(!start||!end||!isFinite(start)||!isFinite(end)||end<=start)return 0;
  end=Math.min(end,start+MAX_SHIFT_MS);
  const from=range&&range.from?range.from:null;
  const to=range&&range.to?range.to:null;
  const overlapStart=from?Math.max(start,from):start;
  const overlapEnd=to?Math.min(end,to):end;
  return safeDurationMs(overlapEnd-overlapStart);
}
function _getShiftMsForCast(castId,filtered){
  let ms=0;
  const range=_analysisRangeFromFilter(filtered);
  const allShifts=Object.values(getAnalysisBizDays()).filter(day=>day&&day.endedAt).flatMap(d=>Object.values(d.shifts||{}));
  const seen=new Set();
  allShifts.forEach(sh=>{
    if(String(sh.castId)!==String(castId))return;
    const key=sh.id||[sh.castId,sh.clockIn,sh.clockOut].join("_");
    if(seen.has(key))return;
    seen.add(key);
    ms+=safeShiftDurationMsInRange(sh,range);
  });
  return Math.max(0,ms);
}
function _fmtWorkH(ms){
  if(ms<=0)return"0";
  const roundedMin=Math.ceil(ms/60000/30)*30;
  const h=roundedMin/60;
  return(h%1===0)?String(h):(Math.round(h*10)/10).toFixed(1);
}
function buildAnalysisResult(filtered,st){
  let html="";
  const {mode,castId,castName}=st;
  if(mode==="shimei"){
html+='<div style="border-top:1px solid rgba(255,255,255,.08);padding-top:12px;">';
if(castId==="all"){
  // 全キャスト
  html+='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">';
  html+='<span style="font-size:13px;font-weight:700;color:#e8dcc8;">指名情報（全キャスト）</span>';
  html+='<button class="btn" onclick="exportAllShimeiCSV(getFilteredHist())" style="padding:4px 12px;background:rgba(74,222,128,.08);border:1px solid rgba(74,222,128,.25);color:#4ade80;border-radius:4px;font-size:11px;">CSV</button>';
  html+='</div>';
  html+='<div style="display:grid;grid-template-columns:1fr auto auto;gap:4px;font-size:11px;color:#555;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06);">';
  html+='<span>キャスト</span><span style="text-align:right;">本指名</span><span style="text-align:right;">場内指名</span></div>';
  activeRegularCasts().forEach(c=>{
    const hon=filtered.filter(h=>(h.items||[]).some(i=>i.isHonShimei&&String(i.castId)===String(c.id))).length;
    const ban=filtered.filter(h=>(h.items||[]).some(i=>i.isBanaiShimei&&String(i.castId)===String(c.id))).length;
    if(!hon&&!ban)return;
    html+='<div style="display:grid;grid-template-columns:1fr auto auto;gap:4px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.04);">';
    html+='<span style="font-size:13px;color:#e8dcc8;">'+c.name+'</span>';
    html+='<span style="font-size:13px;color:#ff4444;text-align:right;min-width:40px;">'+hon+'件</span>';
    html+='<span style="font-size:13px;color:#4ade80;text-align:right;min-width:50px;">'+ban+'件</span>';
    html+='</div>';
  });
} else {
  // 単一キャスト
  const hon=filtered.filter(h=>(h.items||[]).some(i=>i.isHonShimei&&String(i.castId)===String(castId))).length;
  const ban=filtered.filter(h=>(h.items||[]).some(i=>i.isBanaiShimei&&String(i.castId)===String(castId))).length;
  html+='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">';
  html+='<span style="font-size:13px;font-weight:700;color:#e8dcc8;">'+castName+'</span>';
  html+='<button class="btn" onclick="exportShimeiCastCSV(getFilteredHist(),\''+castId+'\',\''+castName+'\')" style="padding:4px 12px;background:rgba(74,222,128,.08);border:1px solid rgba(74,222,128,.25);color:#4ade80;border-radius:4px;font-size:11px;">CSV</button>';
  html+='</div>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">';
  html+='<div style="padding:8px;background:rgba(255,68,68,.06);border:1px solid rgba(255,68,68,.15);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">本指名</div><div style="font-size:18px;font-weight:700;color:#ff4444;">'+hon+'<span style="font-size:11px;">件</span></div></div>';
  html+='<div style="padding:8px;background:rgba(74,222,128,.06);border:1px solid rgba(74,222,128,.15);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">場内指名</div><div style="font-size:18px;font-weight:700;color:#4ade80;">'+ban+'<span style="font-size:11px;">件</span></div></div>';
  html+='</div>';
}
html+='</div>';
  } else if(mode==="uriage"){
const cid=String(castId);
const records=filtered.filter(h=>(h.items||[]).some(i=>(i.isHonShimei||i.isBanaiShimei)&&String(i.castId)===cid));
const kumi=records.length;
const guests=records.reduce((a,h)=>a+gmsGuestCount(h),0);
const sub=records.reduce((a,h)=>a+(h.subtotal||h.total),0);
const hon=records.filter(h=>(h.items||[]).some(i=>i.isHonShimei&&String(i.castId)===cid)).length;
const ban=records.filter(h=>(h.items||[]).some(i=>i.isBanaiShimei&&String(i.castId)===cid)).length;
const dohan=filtered.reduce((sum,h)=>sum+castDohanCount(h.items,cid),0);
const workHStr=_fmtWorkH(_getShiftMsForCast(castId,filtered));
html+='<div style="border-top:1px solid rgba(255,255,255,.08);padding-top:12px;">';
html+='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">';
html+='<span style="font-size:13px;font-weight:700;color:#e8dcc8;">'+castName+'</span>';
html+='<button class="btn" onclick="exportUriageCSV(getFilteredHist(),\''+castId+'\',\''+castName+'\')" style="padding:4px 12px;background:rgba(74,222,128,.08);border:1px solid rgba(74,222,128,.25);color:#4ade80;border-radius:4px;font-size:11px;">CSV</button>';
html+='</div>';
html+='<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:6px;">';
html+='<div style="padding:8px;background:rgba(212,160,23,.06);border:1px solid rgba(212,160,23,.15);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">合計小計</div><div style="font-size:14px;font-weight:700;color:#d4a017;">'+pAmt(sub)+'</div></div>';
html+='<div style="padding:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">組数</div><div style="font-size:15px;font-weight:700;color:#e8dcc8;">'+kumi+'<span style="font-size:11px;color:#888;">組</span></div></div>';
html+='<div style="padding:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">総客数</div><div style="font-size:15px;font-weight:700;color:#e8dcc8;">'+guests+'<span style="font-size:11px;color:#888;">名</span></div></div>';
html+='</div>';
html+='<div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:6px;">';
html+='<div style="padding:8px;background:rgba(255,68,68,.06);border:1px solid rgba(255,68,68,.15);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">本指名</div><div style="font-size:14px;font-weight:700;color:#ff4444;">'+hon+'件</div></div>';
html+='<div style="padding:8px;background:rgba(74,222,128,.06);border:1px solid rgba(74,222,128,.15);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">場内指名</div><div style="font-size:14px;font-weight:700;color:#4ade80;">'+ban+'件</div></div>';
html+='<div style="padding:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">同伴</div><div style="font-size:14px;font-weight:700;color:#e8dcc8;">'+dohan+'件</div></div>';
html+='<div style="padding:8px;background:rgba(56,189,248,.06);border:1px solid rgba(56,189,248,.15);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">稼働時間</div><div style="font-size:14px;font-weight:700;color:#38bdf8;">'+workHStr+'h</div></div>';
html+='</div>';
html+='</div>';
  }
  return html;
}
function exportAllShimeiCSV(filtered){
  const bom="\uFEFF";
  const rows=[["キャスト","本指名件数","場内指名件数"]];
  activeRegularCasts().forEach(c=>{
const hon=filtered.filter(h=>(h.items||[]).some(i=>i.isHonShimei&&String(i.castId)===String(c.id))).length;
const ban=filtered.filter(h=>(h.items||[]).some(i=>i.isBanaiShimei&&String(i.castId)===String(c.id))).length;
rows.push([c.name,hon,ban]);
  });
  _dlCSV(bom+rows.map(r=>r.join(",")).join("\n"),"shimei_all.csv");
}
function exportShimeiCastCSV(filtered,castId,castName){
  const hon=filtered.filter(h=>(h.items||[]).some(i=>i.isHonShimei&&String(i.castId)===String(castId))).length;
  const ban=filtered.filter(h=>(h.items||[]).some(i=>i.isBanaiShimei&&String(i.castId)===String(castId))).length;
  const bom="\uFEFF";
  const rows=[["キャスト","本指名件数","場内指名件数"],[castName,hon,ban]];
  _dlCSV(bom+rows.map(r=>r.join(",")).join("\n"),"shimei_"+castName+".csv");
}
function banaiExtensionSalesPhases(items){
  const phases=new Map();
  let currentIds=[];
  (items||[]).forEach(i=>{
    if(i.isBanaiExtension){
      currentIds=[...new Set([...(i.banaiExtCastIds||[]),i.banaiExtCastId,i.castId].filter(x=>x!=null&&x!=="").map(String))];
    }
    if(!currentIds.length||i.isDiscount)return;
    const ids=[...currentIds].sort();
    const key=ids.join("|");
    if(!phases.has(key))phases.set(key,{ids,total:0,backTotal:0});
    const amount=Math.max(0,Number(i.price)||0)*Math.max(1,Number(i.qty)||1);
    if(isBanaiExtensionBackItem(i))phases.get(key).backTotal+=amount;
    else phases.get(key).total+=amount;
  });
  return[...phases.values()];
}
function banaiExtensionSalesForCast(items,castId,salesSubtotal){
  const cid=String(castId);
  const salesScale=recordSalesScale(items,salesSubtotal);
  return banaiExtensionSalesPhases(items).reduce((total,phase)=>{
    if(!phase.ids.includes(cid))return total;
    return total+Math.floor(((phase.total||0)+(phase.backTotal||0))*salesScale/Math.max(1,phase.ids.length));
  },0);
}
function banaiExtensionBackSalesForCast(items,castId,salesSubtotal){
  const cid=String(castId);
  const salesScale=recordSalesScale(items,salesSubtotal);
  return banaiExtensionSalesPhases(items).reduce((total,phase)=>{
    if(!phase.ids.includes(cid))return total;
    return total+Math.floor((phase.backTotal||0)*salesScale/phase.ids.length);
  },0);
}
function anaBizDateFromMs(ms){
  const d=new Date(Number(ms)||Date.now());
  if(d.getHours()<19)d.setDate(d.getDate()-1);
  return d.toLocaleDateString("sv-SE");
}
function anaTime(ms){
  return ms?new Date(ms).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit",hour12:false}):"";
}
function anaLiquorLabel(item){
  const qty=Math.max(1,Number(item.qty||item.quantity)||1);
  return String(item.label||"")+(qty>1?" x"+qty:"");
}
function anaHasHonCast(rec,cid){
  return(rec.items||[]).some(i=>i.isHonShimei&&String(i.castId)===String(cid));
}
function anaHonShare(rec,cid){
  if(!anaHasHonCast(rec,cid))return 0;
  const honCount=Math.max(1,new Set((rec.items||[]).filter(i=>i.isHonShimei).map(i=>String(i.castId||itemCastName(i)))).size);
  return Math.floor(recordSalesSubtotal(rec)/honCount);
}
function dohanTargetCastId(item){
  if(!item||gmsItemCategory(item)!=="dohan"||item.isDiscount)return "";
  const ids=[...new Set((item.backTargetCastIds||[]).filter(id=>id!=null&&id!=="").map(String))];
  // Legacy records without a single recorded target must not be attributed by guesswork.
  if(ids.length)return ids.length===1?ids[0]:"";
  return item.castId==null?"":String(item.castId);
}
function castDohanCount(items,cid){
  if(cid==null||cid==="")return 0;
  return(items||[]).reduce((sum,item)=>sum+(dohanTargetCastId(item)===String(cid)?Math.max(1,Number(item.qty)||1):0),0);
}
function anaBanaiExtMatch(item,cid){
  return item&&item.isBanaiExtension&&[...(item.banaiExtCastIds||[]),item.banaiExtCastId,item.castId].filter(id=>id!=null&&id!=="").map(String).includes(String(cid));
}
function anaBanaiExtensionDetails(items,cid,salesSubtotal){
  let currentIds=[];
  const sales=banaiExtensionSalesForCast(items,cid,salesSubtotal);
  const liquors=[];
  (items||[]).forEach(item=>{
    if(item.isBanaiExtension){
      currentIds=[...new Set([...(item.banaiExtCastIds||[]),item.banaiExtCastId,item.castId].filter(x=>x!=null&&x!=="").map(String))];
    }
    if(!currentIds.length||!currentIds.includes(String(cid))||item.isDiscount)return;
    if(isBanaiExtensionBackItem(item))liquors.push(anaLiquorLabel(item));
  });
  return{sales,liquors};
}
function anaCastDrinkCounts(items,cid){
  const counts={p2000:0,p3000:0,other:{}};
  (items||[]).forEach(item=>{
    const cat=item.category==="castDrink"||(item.id&&String(item.id).startsWith("cd_"));
    if(!cat||String(item.castId)!==String(cid))return;
    const qty=Math.max(1,Number(item.qty||item.quantity)||1);
    const price=Math.max(0,Number(item.price)||0);
    if(price===2000)counts.p2000+=qty;
    else if(price===3000)counts.p3000+=qty;
    else counts.other[price]=(counts.other[price]||0)+qty;
  });
  return counts;
}
function anaMergeDrinkCounts(target,src){
  target.p2000+=src.p2000;
  target.p3000+=src.p3000;
  Object.entries(src.other).forEach(([price,count])=>{target.other[price]=(target.other[price]||0)+count;});
}
function anaDrinkCountText(counts){
  const parts=["2000円 "+counts.p2000+"杯","3000円 "+counts.p3000+"杯"];
  Object.keys(counts.other).sort((a,b)=>Number(a)-Number(b)).forEach(price=>parts.push((Number(price)?price+"円":"その他")+" "+counts.other[price]+"杯"));
  return parts.join(" / ");
}
function anaFmtWorkMs(ms){
  const totalMin=Math.max(0,Math.round((Number(ms)||0)/60000));
  const h=Math.floor(totalMin/60);
  const m=totalMin%60;
  return h>0?h+"h"+m+"m":m+"m";
}
function anaDetailRange(){
  const from=histFilter.from?new Date(histFilter.from+"T"+(histFilter.fromTime||"19:00")).getTime():null;
  const to=histFilter.to?new Date(histFilter.to+"T"+(histFilter.toTime||"18:59")+":59").getTime():null;
  return{from,to};
}
function anaShiftEndMs(sh){
  return Number(sh.clockOut)||Number(sh._dayEndedAt)||0;
}
function anaShiftIntervalInRange(sh,range){
  const start=Number(sh.clockIn)||0;
  let end=anaShiftEndMs(sh);
  if(!start||!end||!isFinite(start)||!isFinite(end)||end<=start)return null;
  end=Math.min(end,start+MAX_SHIFT_MS);
  const from=range&&range.from?range.from:null;
  const to=range&&range.to?range.to:null;
  const overlapStart=from?Math.max(start,from):start;
  const overlapEnd=to?Math.min(end,to):end;
  if(!isFinite(overlapStart)||!isFinite(overlapEnd)||overlapEnd<=overlapStart)return null;
  return{start:overlapStart,end:overlapEnd};
}
function anaMergedIntervalMs(intervals){
  const sorted=(intervals||[]).filter(i=>i&&i.end>i.start).sort((a,b)=>a.start-b.start);
  let total=0,current=null;
  sorted.forEach(i=>{
    if(!current){current={start:i.start,end:i.end};return;}
    if(i.start<=current.end)current.end=Math.max(current.end,i.end);
    else{total+=current.end-current.start;current={start:i.start,end:i.end};}
  });
  if(current)total+=current.end-current.start;
  return safeDurationMs(total);
}
function anaCastNameKey(name){
  return String(name||"").replace(/\s+/g,"").trim();
}
function anaShiftRowsForCast(castId,castName,filtered){
  const range=anaDetailRange();
  const nameKey=anaCastNameKey(castName);
  const allShifts=Object.values(getAnalysisBizDays()).filter(day=>day&&day.endedAt).flatMap(d=>Object.values(d.shifts||{}).map(sh=>({...sh,_dayEndedAt:d.endedAt,_dayDate:d.date})));
  const seen=new Set();
  return allShifts.filter(sh=>{
    const idMatched=String(sh.castId)===String(castId);
    const nameMatched=nameKey&&anaCastNameKey(sh.castName)===nameKey;
    if(!idMatched&&!nameMatched)return false;
    const key=sh.id||[sh.castId,sh.clockIn,sh.clockOut].join("_");
    if(seen.has(key))return false;
    seen.add(key);
    return !!anaShiftIntervalInRange(sh,range);
  }).sort((a,b)=>(a.clockIn||0)-(b.clockIn||0));
}
function anaCastDetailRows(filtered,castId,castName){
  const cid=String(castId);
  const days={};
  const ensure=(date)=>days[date]||(days[date]={date,firstIn:null,lastOut:null,hasOpenShift:false,shiftIntervals:[],workMs:0,honCount:0,honSales:0,banaiCount:0,banaiExtSales:0,dohanCount:0,honLiquors:[],banaiLiquors:[],drinkCounts:{p2000:0,p3000:0,other:{}}});
  anaShiftRowsForCast(cid,castName,filtered).forEach(sh=>{
    const range=anaDetailRange();
    const interval=anaShiftIntervalInRange(sh,range);
    if(!interval)return;
    const date=sh._dayDate||anaBizDateFromMs(sh.clockIn);
    const row=ensure(date);
    row.shiftIntervals.push(interval);
    row.firstIn=row.firstIn?Math.min(row.firstIn,interval.start):interval.start;
    row.lastOut=row.lastOut?Math.max(row.lastOut,interval.end):interval.end;
    const clockOut=anaShiftEndMs(sh);
    if(clockOut)row.lastOut=row.lastOut?Math.max(row.lastOut,clockOut):clockOut;
    else row.hasOpenShift=true;
  });
  filtered.forEach(rec=>{
    const items=rec.items||[];
    const date=anaBizDateFromMs(rec.startTime);
    const row=ensure(date);
    const isHon=anaHasHonCast(rec,cid);
    if(isHon){
      row.honCount+=1;
      row.honSales+=anaHonShare(rec,cid);
      items.filter(isBanaiExtensionBackItem).forEach(i=>row.honLiquors.push(anaLiquorLabel(i)));
    }
    row.dohanCount+=castDohanCount(items,cid);
    row.banaiCount+=items.filter(i=>i.isBanaiShimei&&String(i.castId)===cid).length;
    if(!items.some(i=>i.isHonShimei)&&items.some(i=>anaBanaiExtMatch(i,cid))){
      const det=anaBanaiExtensionDetails(items,cid,rec.subtotal);
      row.banaiExtSales+=det.sales;
      row.banaiLiquors.push(...det.liquors);
    }
    anaMergeDrinkCounts(row.drinkCounts,anaCastDrinkCounts(items,cid));
  });
  Object.values(days).forEach(row=>{row.workMs=anaMergedIntervalMs(row.shiftIntervals);});
  return Object.values(days).sort((a,b)=>b.date.localeCompare(a.date));
}
function anaCastDetailHtml(filtered,castId,castName){
  const rows=anaCastDetailRows(filtered,castId,castName);
  if(!rows.length)return'<div style="padding:18px;text-align:center;color:#666;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);border-radius:8px;">対象データなし</div>';
  return rows.map(row=>{
    const total=row.honSales+row.banaiExtSales;
    const honLiquors=[...new Set(row.honLiquors)].join(" / ")||"なし";
    const banaiLiquors=[...new Set(row.banaiLiquors)].join(" / ")||"なし";
    const workH=anaFmtWorkMs(row.workMs);
    const inText=anaTime(row.firstIn)||"-";
    const outText=row.hasOpenShift?"出勤中":(anaTime(row.lastOut)||"-");
    return '<div class="glass" style="border-radius:8px;padding:12px;margin-bottom:10px;">'
      +'<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:10px;"><div style="font-size:15px;font-weight:800;color:#d4a017;">'+row.date+'</div><div style="font-size:14px;font-weight:800;color:#e8dcc8;">合計 '+pAmt(total)+'</div></div>'
      +'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;margin-bottom:10px;">'
      +anaMiniMetric("出勤",inText,"#e8dcc8")+anaMiniMetric("退勤",outText,"#e8dcc8")+anaMiniMetric("勤務",workH,"#38bdf8")
      +anaMiniMetric("本指名",row.honCount+"件","#ff4444")+anaMiniMetric("本指名売上",pAmt(row.honSales),"#d4a017")
      +anaMiniMetric("場内指名",row.banaiCount+"件","#4ade80")+anaMiniMetric("場内延長売上",pAmt(row.banaiExtSales),"#ffa500")
      +anaMiniMetric("同伴",row.dohanCount+"件","#e8dcc8")
      +'</div>'
      +'<div style="font-size:12px;line-height:1.7;color:#bbb;border-top:1px solid rgba(255,255,255,.06);padding-top:8px;">'
      +'<div><span style="color:#888;">ボトル・シャンパン（本指名）</span> '+honLiquors+'</div>'
      +'<div><span style="color:#888;">ボトル・シャンパン（場内延長）</span> '+banaiLiquors+'</div>'
      +'<div><span style="color:#888;">キャストDrink</span> '+anaDrinkCountText(row.drinkCounts)+'</div>'
      +'</div>'
      +'</div>';
  }).join("");
}
function anaMiniMetric(label,value,color){
  return'<div style="padding:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;"><div style="font-size:10px;color:#888;margin-bottom:3px;">'+label+'</div><div style="font-size:13px;font-weight:800;color:'+color+';word-break:break-word;">'+value+'</div></div>';
}
function exportUriageCSV(filtered,castId,castName){
  const cid=String(castId);
  const records=filtered.filter(h=>(h.items||[]).some(i=>(i.isHonShimei||i.isBanaiShimei)&&String(i.castId)===cid));
  const honRecs=records.filter(h=>(h.items||[]).some(i=>i.isHonShimei&&String(i.castId)===cid));
  const kumi=records.length;
  const guests=records.reduce((a,h)=>a+gmsGuestCount(h),0);
  // 本指名売上: 同テーブルの本指名人数で均等分配
  const sub=honRecs.reduce((a,h)=>a+anaHonShare(h,cid),0);
  // 場内延長売上: オールフリーのみ・場内延長以降の小計を対象キャスト数で均等分配
  const banaiExtRecs=filtered.filter(h=>(h.items||[]).some(i=>anaBanaiExtMatch(i,cid))&&!(h.items||[]).some(i=>i.isHonShimei));
  const banaiExtSub=banaiExtRecs.reduce((a,h)=>a+banaiExtensionSalesForCast(h.items,cid,h.subtotal),0);
  const banaiExtBack=banaiExtRecs.reduce((a,h)=>a+banaiExtensionBackSalesForCast(h.items,cid,h.subtotal),0);
  const hon=honRecs.length;
  const ban=records.filter(h=>(h.items||[]).some(i=>i.isBanaiShimei&&String(i.castId)===cid)).length;
  const banaiExt=banaiExtRecs.length;
  const dohan=filtered.reduce((sum,h)=>sum+castDohanCount(h.items,cid),0);
  const workHStr=_fmtWorkH(_getShiftMsForCast(castId,filtered));
  const bom="\uFEFF";
  const rows=[
["キャスト","本指名小計","場内延長小計","組数","総客数","本指名件数","場内指名件数","場内延長件数","同伴件数","稼働時間(h)"],
[castName,Math.round(sub),Math.round(banaiExtSub),Math.round(banaiExtBack),kumi,guests,hon,ban,banaiExt,dohan,workHStr]
  ];
  rows[0]=["キャスト","本指名小計","場内延長小計","場内延長バック（内数）","組数","総客数","本指名件数","場内指名件数","場内延長件数","同伴件数","稼働時間(h)"];
  _dlCSV(bom+rows.map(r=>r.join(",")).join("\n"),"uriage_"+castName+".csv");
}
function exportAssignHistCSV(){
  const allA=Object.values(S.assignments||{}).sort((a,b)=>a.startTime-b.startTime);
  const curFilter=window._assignHistFilter||"all";
  const filtered=curFilter==="all"?allA:allA.filter(a=>a.type===curFilter);
  const sessionMap={};
  filtered.forEach(a=>{
const sid=a.sessionId||("nosid_"+a.startTime);
const key=a.tableId+"::"+sid;
if(!sessionMap[key])sessionMap[key]={tableId:a.tableId,sid,assigns:[]};
sessionMap[key].assigns.push(a);
  });
  const doneSessions=Object.values(sessionMap)
.filter(({tableId,assigns})=>{
  const currentSess=S.sessions[tableId];
  const sessionId=assigns[0].sessionId;
  if(currentSess&&(sessionId==null||assigns.some(a=>assignmentMatchesSession(a,currentSess))))return false;
  return true;
})
.sort((a,b)=>{
  const ta=a.assigns[0].sessionId||a.assigns[0].startTime;
  const tb=b.assigns[0].sessionId||b.assigns[0].startTime;
  return tb-ta;
});
  const bom="\uFEFF";
  const rows=[["テーブル","備考","入店時刻","キャスト名","タイプ","開始","終了","時間(分)"]];
  doneSessions.forEach(({tableId,assigns})=>{
const t=S.tables.find(t=>t.id===tableId);
const label=t?.label||tableId;
const sessionTs=assigns[0].sessionId||assigns[0].startTime;
const inTime=new Date(sessionTs).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
const histRec=(S.history||[]).find(h=>h.tableId===tableId&&assignmentMatchesSession(assigns[0],h));
const note=histRec?.note||"";
const doneA=assigns.filter(a=>a.endTime).sort((a,b)=>a.startTime-b.startTime);
doneA.forEach(a=>{
  const sT=new Date(a.startTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
  const eT=new Date(a.endTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
  const dur=Math.round((a.endTime-a.startTime)/60000);
  const typeLbl=ASSIGN_TYPES[a.type]?.label||a.type;
  rows.push([label,note,inTime,a.castName,typeLbl,sT,eT,dur]);
});
  });
  _dlCSV(bom+rows.map(r=>r.map(v=>'"'+(String(v).replace(/"/g,'""'))+'"').join(",")).join("\n"),"assign_hist.csv");
}
function _dlCSV(csvStr,filename){
  const blob=new Blob([csvStr],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}
function _xlsxEscape(v){
  return String(v??"").replace(/[<>&"]/g,ch=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;"}[ch]));
}
function _xlsxCol(n){
  let s="";
  while(n>0){n--;s=String.fromCharCode(65+(n%26))+s;n=Math.floor(n/26);}
  return s;
}
function _xlsxTextWidth(v){
  return Array.from(String(v??"")).reduce((sum,ch)=>sum+(/[ -~]/.test(ch)?1:2),0);
}
function _xlsxAutoColWidth(rows,colIdx,minWidth=16){
  const widest=Math.max(minWidth,...(rows||[]).map(row=>_xlsxTextWidth((row||[])[colIdx])));
  return Math.min(255,Math.ceil(widest*1.05+2));
}
function _xlsxColsXml(maxCols,widths=[]){
  const cols=[];
  for(let idx=0;idx<maxCols;idx++){
    const fallback=idx===0?18:16;
    const width=Math.min(255,Math.max(8,Number(widths[idx])||fallback));
    cols.push('<col min="'+(idx+1)+'" max="'+(idx+1)+'" width="'+width+'" customWidth="1"/>');
  }
  return '<cols>'+cols.join("")+'</cols>';
}
function _xlsxSheet(rows,options={}){
  const maxCols=Math.max(1,...(rows||[]).map(r=>(r||[]).length));
  const cols=_xlsxColsXml(maxCols,options.columnWidths||[]);
  const body=rows.map((row,rIdx)=>'<row r="'+(rIdx+1)+'">'+row.map((v,cIdx)=>{
    const ref=_xlsxCol(cIdx+1)+(rIdx+1);
    return '<c r="'+ref+'" t="inlineStr"><is><t>'+_xlsxEscape(v)+'</t></is></c>';
  }).join("")+'</row>').join("");
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    +'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
    +'<sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="18"/>'
    +cols
    +'<sheetData>'+body+'</sheetData></worksheet>';
}
function _crc32(bytes){
  let crc=~0;
  for(let i=0;i<bytes.length;i++){
    crc^=bytes[i];
    for(let j=0;j<8;j++)crc=(crc>>>1)^(0xEDB88320&-(crc&1));
  }
  return ~crc>>>0;
}
function _u16(arr,v){arr.push(v&255,(v>>>8)&255);}
function _u32(arr,v){arr.push(v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255);}
function _dosDateTime(){
  const d=new Date();
  return{time:(d.getHours()<<11)|(d.getMinutes()<<5)|Math.floor(d.getSeconds()/2),date:((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate()};
}
function _zipStore(files){
  const enc=new TextEncoder();
  const out=[],central=[];
  let offset=0;
  const dt=_dosDateTime();
  files.forEach(file=>{
    const name=enc.encode(file.name);
    const data=typeof file.data==="string"?enc.encode(file.data):file.data;
    const crc=_crc32(data);
    const local=[];
    _u32(local,0x04034b50);_u16(local,20);_u16(local,0);_u16(local,0);_u16(local,dt.time);_u16(local,dt.date);
    _u32(local,crc);_u32(local,data.length);_u32(local,data.length);_u16(local,name.length);_u16(local,0);
    out.push(...local,...name,...data);
    const cent=[];
    _u32(cent,0x02014b50);_u16(cent,20);_u16(cent,20);_u16(cent,0);_u16(cent,0);_u16(cent,dt.time);_u16(cent,dt.date);
    _u32(cent,crc);_u32(cent,data.length);_u32(cent,data.length);_u16(cent,name.length);_u16(cent,0);_u16(cent,0);_u16(cent,0);_u16(cent,0);_u32(cent,0);_u32(cent,offset);
    central.push(...cent,...name);
    offset=out.length;
  });
  const centralOffset=out.length;
  out.push(...central);
  const end=[];
  _u32(end,0x06054b50);_u16(end,0);_u16(end,0);_u16(end,files.length);_u16(end,files.length);_u32(end,central.length);_u32(end,centralOffset);_u16(end,0);
  out.push(...end);
  return new Uint8Array(out);
}
function _xlsxSheetName(name){
  return _xlsxEscape(String(name||"Data").replace(/[\[\]\*\/\\\?:]/g,"").slice(0,31)||"Data");
}
function _downloadXLSX(rows,filename,sheetName,options={}){
  const safeSheet=_xlsxSheetName(sheetName);
  const files=[
    {name:"[Content_Types].xml",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'},
    {name:"_rels/.rels",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
    {name:"xl/workbook.xml",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="'+safeSheet+'" sheetId="1" r:id="rId1"/></sheets></workbook>'},
    {name:"xl/_rels/workbook.xml.rels",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'},
    {name:"xl/worksheets/sheet1.xml",data:_xlsxSheet(rows,options)}
  ];
  const blob=new Blob([_zipStore(files)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}
function _paymentBreakdownFromHist(hist){
  const out={cashTotal:0,cardTotal:0,cashRows:[],cardRows:[]};
  (hist||[]).forEach(h=>{
    const parts=(h.splits&&h.splits.length)?h.splits:[{method:h.payMethod==="card"?"card":"cash",amount:h.total}];
    parts.forEach(sp=>{
      const method=sp.method==="card"?"card":"cash";
      const amount=Math.max(0,Number(sp.amount)||0);
      const row=[
        new Date(h.startTime||h.endTime||Date.now()).toLocaleString("ja-JP"),
        h.tableLabel||"",
        gmsGuestCount(h)+"名",
        Math.round(amount),
        Math.round(Number(h.total)||0),
        h.note||""
      ];
      if(method==="card"){out.cardTotal+=amount;out.cardRows.push(row);}
      else{out.cashTotal+=amount;out.cashRows.push(row);}
    });
  });
  out.cashTotal=Math.round(out.cashTotal);
  out.cardTotal=Math.round(out.cardTotal);
  return out;
}
function _accountingRowsFromHist(hist){
  const data=_paymentBreakdownFromHist(hist);
  const header=["日時","テーブル","人数","会計金額","伝票合計","備考"];
  return [
    ["会計データ"],
    ["現金会計 合計",data.cashTotal],
    ["カード会計 合計",data.cardTotal],
    [],
    ["現金会計履歴"],
    header,
    ...(data.cashRows.length?data.cashRows:[["履歴なし"]]),
    [],
    ["カード会計履歴"],
    header,
    ...(data.cardRows.length?data.cardRows:[["履歴なし"]])
  ];
}
function _salesDataStatsFromHist(hist){
  const map={};
  const ensure=(id,name)=>{
    const key=String(id||("name:"+name)||"unknown");
    if(!map[key])map[key]={castId:String(id||""),castName:name||"不明",honShimeiSales:0,banaiExtensionSales:0,honShimeiSalesItems:[],banaiExtensionSalesItems:[],honCount:0,banaiCount:0,dohanCount:0,champagneWineItems:[],keepBottleItems:[],roomChargeItems:[]};
    if((!map[key].castName||map[key].castName==="不明")&&name)map[key].castName=name;
    if(!map[key].honShimeiSalesItems)map[key].honShimeiSalesItems=[];
    if(!map[key].banaiExtensionSalesItems)map[key].banaiExtensionSalesItems=[];
    if(!map[key].champagneWineItems)map[key].champagneWineItems=[];
    if(!map[key].keepBottleItems)map[key].keepBottleItems=[];
    if(!map[key].roomChargeItems)map[key].roomChargeItems=[];
    return map[key];
  };
  const liquorCategory=item=>{
    const c=gmsItemCategory(item);
    return c==="champagneWine"||c==="keepBottle"?c:"";
  };
  const isRoomChargeItem=item=>{
    const c=gmsItemCategory(item);
    return !!item&&(item.isRoomCharge||item.isVipCharge||item.isKaraokeCharge||item.roomType==="vip"||item.roomType==="karaoke"||c==="vipRoom"||c==="karaokeRoom");
  };
  const salesItemAmountLabel=item=>{
    const amount=Math.abs((Number(item.price)||0)*Math.max(1,Number(item.qty||item.quantity)||1));
    return "\u00a5"+fmt(amount);
  };
  const targetNameSuffix=names=>{
    const unique=[...new Set((names||[]).filter(Boolean).map(String))];
    return unique.length>1?"("+unique.join("\u30fb")+")":"";
  };
  const addLiquor=(row,item,targetNames=[])=>{
    const c=liquorCategory(item);
    if(!c)return;
    const label=anaLiquorLabel(item)+" "+salesItemAmountLabel(item)+targetNameSuffix(targetNames);
    if(c==="champagneWine")row.champagneWineItems.push(label);
    else row.keepBottleItems.push(label);
  };
  const addRoomCharge=(row,item,targetNames=[])=>{
    if(!isRoomChargeItem(item))return;
    row.roomChargeItems.push(anaLiquorLabel(item)+" "+salesItemAmountLabel(item)+targetNameSuffix(targetNames));
  };
  (hist||[]).forEach(h=>{
    const items=h.items||[];
    const honItems=items.filter(i=>i&&i.isHonShimei);
    const uniqueHon=[...new Map(honItems.map(i=>[String(i.castId||itemCastName(i)),i])).values()];
    if(uniqueHon.length){
      const share=Math.floor(recordSalesSubtotal(h)/uniqueHon.length);
      uniqueHon.forEach(i=>{
        const row=ensure(i.castId,itemCastName(i)||i.castName);
        row.honShimeiSales+=share;
        row.honShimeiSalesItems.push(share);
      });
      honItems.forEach(i=>{ensure(i.castId,itemCastName(i)||i.castName).honCount+=Math.max(1,Number(i.qty)||1);});
      const liquorItems=items.filter(i=>i&&liquorCategory(i));
      const roomChargeItems=items.filter(isRoomChargeItem);
      const honTargetNames=uniqueHon.map(i=>itemCastName(i)||i.castName||gmsCastName(i.castId,"")).filter(Boolean);
      uniqueHon.forEach(i=>{
        const row=ensure(i.castId,itemCastName(i)||i.castName);
        liquorItems.forEach(item=>addLiquor(row,item,honTargetNames));
        roomChargeItems.forEach(item=>addRoomCharge(row,item,honTargetNames));
      });
    }
    items.forEach(item=>{
      const id=dohanTargetCastId(item);
      if(id)ensure(id,gmsCastName(id,String(item.castId||"")===id?itemCastName(item):"")).dohanCount+=Math.max(1,Number(item.qty)||1);
    });
    items.filter(i=>i&&i.isBanaiShimei).forEach(i=>{
      ensure(i.castId,itemCastName(i)||i.castName).banaiCount+=Math.max(1,Number(i.qty)||1);
    });
    if(!honItems.length){
      const recordBanaiSales={};
      const salesScale=recordSalesScale(items,h.subtotal);
      banaiExtensionSalesPhases(items).forEach(phase=>{
        const share=Math.floor(((phase.total||0)+(phase.backTotal||0))*salesScale/Math.max(1,phase.ids.length));
        phase.ids.forEach(id=>{
          const row=ensure(id,gmsCastName(id,""));
          row.banaiExtensionSales+=share;
          recordBanaiSales[id]=(recordBanaiSales[id]||0)+share;
        });
      });
      Object.entries(recordBanaiSales).forEach(([id,amount])=>ensure(id,gmsCastName(id,"")).banaiExtensionSalesItems.push(amount));
      let currentIds=[];
      items.forEach(item=>{
        if(item&&item.isBanaiExtension){
          currentIds=[...new Set([...(item.banaiExtCastIds||[]),item.banaiExtCastId,item.castId].filter(x=>x!=null&&x!=="").map(String))];
        }
        if(!currentIds.length||!item||item.isDiscount||(!liquorCategory(item)&&!isRoomChargeItem(item)))return;
        const currentNames=currentIds.map(id=>gmsCastName(id,"")).filter(Boolean);
        currentIds.forEach(id=>{
          const row=ensure(id,gmsCastName(id,""));
          addLiquor(row,item,currentNames);
          addRoomCharge(row,item,currentNames);
        });
      });
    }
  });
  return Object.values(map)
    .map(r=>({...r,honShimeiSalesItems:r.honShimeiSalesItems||[],banaiExtensionSalesItems:r.banaiExtensionSalesItems||[],champagneWineItems:r.champagneWineItems||[],keepBottleItems:r.keepBottleItems||[],roomChargeItems:r.roomChargeItems||[]}))
    .filter(r=>r.honShimeiSales||r.banaiExtensionSales||r.honShimeiSalesItems.length||r.banaiExtensionSalesItems.length||r.honCount||r.banaiCount||r.dohanCount||r.champagneWineItems.length||r.keepBottleItems.length||r.roomChargeItems.length)
    .sort((a,b)=>String(a.castName).localeCompare(String(b.castName),"ja-JP"));
}
function _salesDataTotalsFromHist(hist){
  return _salesDataStatsFromHist(hist).reduce((sum,row)=>({
    honShimeiSales:sum.honShimeiSales+Math.round(row.honShimeiSales||0),
    banaiExtensionSales:sum.banaiExtensionSales+Math.round(row.banaiExtensionSales||0),
    honCount:sum.honCount+Math.round(row.honCount||0),
    banaiCount:sum.banaiCount+Math.round(row.banaiCount||0),
    dohanCount:sum.dohanCount+Math.round(row.dohanCount||0)
  }),{honShimeiSales:0,banaiExtensionSales:0,honCount:0,banaiCount:0,dohanCount:0});
}
function _salesDataBreakdownLabel(amounts,total){
  const values=(amounts||[]).map(value=>Math.round(Number(value)||0));
  if(!values.length)return "";
  const labels=values.map(value=>"\u00a5"+fmt(value));
  if(values.length>1)labels.push("合計 \u00a5"+fmt(Math.round(Number(total)||0)));
  return labels.join(" / ");
}
function _salesDataRowsFromHist(hist){
  const stats=_salesDataStatsFromHist(hist);
  const totals=_salesDataTotalsFromHist(hist);
  const rows=[
    ["キャスト名","本指名売上","場内延長売上","指名本数","場内指名本数","同伴本数"],
    ...stats.map(r=>[r.castName,_salesDataBreakdownLabel(r.honShimeiSalesItems,r.honShimeiSales),_salesDataBreakdownLabel(r.banaiExtensionSalesItems,r.banaiExtensionSales),Math.round(r.honCount),Math.round(r.banaiCount),Math.round(r.dohanCount)])
  ];
  rows[0].push("シャンパン・ワイン","キープボトル","室料");
  stats.forEach((r,idx)=>rows[idx+1].push((r.champagneWineItems||[]).join(" / "),(r.keepBottleItems||[]).join(" / "),(r.roomChargeItems||[]).join(" / ")));
  if(stats.length)rows.push(["全キャスト合計",totals.honShimeiSales,totals.banaiExtensionSales,totals.honCount,totals.banaiCount,totals.dohanCount]);
  if(stats.length)rows[rows.length-1].push("","","");
  return rows;
}
function _salesDataColumnWidths(rows){
  const widths=[18,16,16,12,14,12,24,24,24];
  widths[1]=_xlsxAutoColWidth(rows,1,16);
  widths[2]=_xlsxAutoColWidth(rows,2,16);
  widths[6]=_xlsxAutoColWidth(rows,6,24);
  widths[7]=_xlsxAutoColWidth(rows,7,24);
  widths[8]=_xlsxAutoColWidth(rows,8,24);
  return widths;
}
function _castDrinkRowsFromHist(hist){
  const map={};
  const totals={p2000:0,p3000:0,other:{},all:0};
  (hist||[]).forEach(h=>(h.items||[]).forEach(item=>{
    const isDrink=item?.category==="castDrink"||(item?.id&&String(item.id).startsWith("cd_"));
    if(!isDrink)return;
    const name=String(item.castName||itemCastName(item)||"\u4e0d\u660e");
    const key=String(item.castId||"name:"+name);
    if(!map[key])map[key]={name,p2000:0,p3000:0,other:{}};
    if(map[key].name==="\u4e0d\u660e"&&name!=="\u4e0d\u660e")map[key].name=name;
    const qty=Math.max(1,Number(item.qty||item.quantity)||1);
    const price=Math.max(0,Number(item.price)||0);
    totals.all+=qty;
    if(price===2000){
      map[key].p2000+=qty;
      totals.p2000+=qty;
    }else if(price===3000){
      map[key].p3000+=qty;
      totals.p3000+=qty;
    }else{
      map[key].other[price]=(map[key].other[price]||0)+qty;
      totals.other[price]=(totals.other[price]||0)+qty;
    }
  }));
  const rows=[["\u30ad\u30e3\u30b9\u30c8\u540d","2000\u5186","3000\u5186","\u305d\u306e\u4ed6\u91d1\u984d","\u5408\u8a08\u676f\u6570"]];
  Object.values(map).sort((a,b)=>a.name.localeCompare(b.name,"ja-JP")).forEach(row=>{
    const otherKeys=Object.keys(row.other).sort((a,b)=>Number(a)-Number(b));
    const otherCount=otherKeys.reduce((sum,price)=>sum+row.other[price],0);
    const other=otherKeys.length?otherKeys.map(price=>(Number(price)?String(Number(price))+"\u5186":"\u305d\u306e\u4ed6")+"("+row.other[price]+"\u676f)").join(" / "):"0\u676f";
    rows.push([row.name,row.p2000+"\u676f",row.p3000+"\u676f",other,(row.p2000+row.p3000+otherCount)+"\u676f"]);
  });
  if(rows.length>1){
    const totalOtherKeys=Object.keys(totals.other).sort((a,b)=>Number(a)-Number(b));
    const totalOther=totalOtherKeys.length?totalOtherKeys.map(price=>(Number(price)?String(Number(price))+"\u5186":"\u305d\u306e\u4ed6")+"("+totals.other[price]+"\u676f)").join(" / "):"0\u676f";
    rows.push(["\u5168\u30ad\u30e3\u30b9\u30c8\u5408\u8a08",totals.p2000+"\u676f",totals.p3000+"\u676f",totalOther,totals.all+"\u676f"]);
  }
  return rows;
}
function exportDrinkDataXLSX(){
  if(!posIsOp())return posDenyAccess();
  const rows=_castDrinkRowsFromHist(S.history||[]);
  if(rows.length<=1){alert("出力するキャストDrinkデータがありません");return;}
  const date=S.activeBizDay||getBizDate();
  _downloadXLSX(rows,"drink_data_"+date+".xlsx","Drink");
}
function exportAccountingDataXLSX(){
  if(!posIsOp())return posDenyAccess();
  const hist=S.history||[];
  if(!hist.length){alert("出力する会計データがありません");return;}
  const date=S.activeBizDay||getBizDate();
  _downloadXLSX(_accountingRowsFromHist(hist),"accounting_data_"+date+".xlsx","Accounting");
}
function exportSalesDataXLSX(){
  if(!posIsOp())return posDenyAccess();
  const rows=_salesDataRowsFromHist(S.history||[]);
  if(rows.length<=1){alert("出力する売上データがありません");return;}
  const date=S.activeBizDay||getBizDate();
  _downloadXLSX(rows,"sales_data_"+date+".xlsx","Sales",{columnWidths:_salesDataColumnWidths(rows)});
}

// ===== RECEIPT PRINT END =====

// 概算：指定延長分数でのコスト計算
function freeDrinkLabel(minutes,isExtension){
  if(isExtension===true)return "\u30d5\u30ea\u30fc\u30c9\u30ea\u30f3\u30af\uff08\u5ef6\u9577"+minutes+"\u5206\uff09";
  if(isExtension===false)return "\u30d5\u30ea\u30fc\u30c9\u30ea\u30f3\u30af\u3010\u6982\u7b97"+minutes+"\u5206\u3011";
  return minutes?"\u30d5\u30ea\u30fc\u30c9\u30ea\u30f3\u30af"+minutes+"\u5206":"\u30d5\u30ea\u30fc\u30c9\u30ea\u30f3\u30af0\u5186";
}
function isFreeDrinkItem(i){
  const id=String(i?.id||"");
  const label=String(i?.label||"");
  return !!(i?.isFreeDrink||id==="fd"||id==="fd_add"||id==="freedrink"||id.startsWith("fd_")||label.includes("\u30d5\u30ea\u30fc\u30c9\u30ea\u30f3\u30af"));
}
function hasFreeDrinkItem(s){return (s?.items||[]).some(isFreeDrinkItem);}
function freeDrinkPriceForMinutes(minutes){
  const m=Math.max(30,Number(minutes)||60);
  return Math.ceil(m/30)*1000;
}
function singleChargePrice(){
  const scOpt=(S.menus.options||[]).find(o=>o.id==="sc");
  const price=Number(scOpt?.price);
  return scOpt?.price!=null&&Number.isFinite(price)&&price>=0?price:2000;
}
function extensionMinutesTotal(s){
  return (s?.items||[]).reduce((sum,i)=>sum+(i.isExtension&&Number(i.extMinutes)>0?Number(i.extMinutes):0),0);
}
function isSingleChargeExtensionEligible(s){
  return POS_CHARGES.eligible(s);
}
function calcEstForMinutes(s,extraMinutes,includeRoomCharge,includeSingle=POS_CHARGES.defaultSC(s)){
  const exact=S.menus.extensions.find(e=>Number(e.minutes)===Number(extraMinutes));
  const base=exact||S.menus.extensions.find(e=>Number(e.minutes)===30)||S.menus.extensions.find(e=>Number(e.minutes)===60);
  const ext=base?{...base,minutes:Number(extraMinutes),label:exact?exact.label:"延長"+extraMinutes+"分",price:exact?exact.price:Math.round(base.price*extraMinutes/base.minutes)}:null;
  const result=extraMinutes>0&&ext?extensionAdditions(s,ext,{roomIncluded:includeRoomCharge,singleIncluded:includeSingle,groupId:"estimate"}):{items:[],roomType:"",roomChargeMissing:false,singleChargeUnresolved:false};
  return{...ct({...s,items:[...s.items,...result.items]}),...result,extraItems:result.items,extraMinutes,extensionMenuMissing:extraMinutes>0&&!ext};
}

function calcEst(){
  const s=S.sessions[at];if(!s)return{total:0,extraItems:[]};
  return calcEstForMinutes(s,estCustomMin||0,estIncludeRoom,estIncludeSingle);
}

function openEstimate(){estCustomMin=0;estIncludeRoom=false;estIncludeSingle=POS_CHARGES.defaultSC(S.sessions[at]);om("est");}
function setEstimateRoomIncluded(value){estIncludeRoom=!!value;rModal();}
function setEstimateSingleIncluded(value){estIncludeSingle=!!value;rModal();}

function updateEstPreview(){
  const s=S.sessions[at];if(!s)return;
  const customEl=document.getElementById("est-custom-min");
  estCustomMin=customEl?Math.max(0,parseInt(customEl.value||"0",10)||0):0;
  const cur=ct(s);
  const r30=calcEstForMinutes(s,30,estIncludeRoom,estIncludeSingle);
  const r60=calcEstForMinutes(s,60,estIncludeRoom,estIncludeSingle);
  const rCustom=estCustomMin>0?calcEstForMinutes(s,estCustomMin,estIncludeRoom,estIncludeSingle):null;
  const el=document.getElementById("est-preview");if(!el)return;

  // 現在の明細ブロック
  function itemRows(items){
let h="";
items.forEach(i=>{
  const isDisc=i.isDiscount;
  const lb=i.qty>1?i.label+" ×"+i.qty:i.label;
  h+='<div style="display:flex;justify-content:space-between;font-size:12px;padding:2px 0;color:'+(isDisc?"#ff6b6b":"#bbb")+'">'
    +'<span>'+lb+'</span><span style="color:'+(isDisc?"#ff6b6b":"#d4a017")+';white-space:nowrap;">'+(isDisc?"-":"")+'¥'+fmt(Math.abs(i.price*(i.qty||1)))+'</span></div>';
});
return h;
  }
  // 延長追加分のみの内訳
  function extRows(extraItems){
if(!extraItems||!extraItems.length)return "";
let h='<div style="margin-top:6px;padding:6px 8px;background:rgba(255,165,0,.08);border-radius:4px;border-left:2px solid rgba(255,165,0,.4);">'
  +'<div style="font-size:10px;color:#ffa500;letter-spacing:.08em;margin-bottom:3px;">延長追加分</div>';
extraItems.forEach(i=>{
  const lb=i.qty>1?i.label+" ×"+i.qty:i.label;
  h+='<div style="display:flex;justify-content:space-between;font-size:12px;padding:1px 0;color:#ffa500;">'
    +'<span>'+lb+'</span><span>¥'+fmt(i.price*(i.qty||1))+'</span></div>';
});
h+='</div>';
return h;
  }
  // 合計行
  function totalRow(result,label,col){
const hv=[...s.items,...(result.extraItems||[])].some(i=>i.isVipCharge);
return '<div style="margin-top:6px;padding:8px 0;border-top:1px solid rgba(255,255,255,.1);">'
  +(result.discountMode==="finalTotal"
    ?'<div style="display:flex;justify-content:space-between;font-size:11px;color:#666;margin-bottom:2px;"><span>通常小計</span><span>¥'+fmt(result.grossSubtotal)+'</span></div>'
     +'<div style="display:flex;justify-content:space-between;font-size:11px;color:#ff6b6b;margin-bottom:2px;"><span>割引</span><span>-¥'+fmt(result.discount)+'</span></div>'
     +'<div style="display:flex;justify-content:space-between;font-size:11px;color:#38bdf8;margin-bottom:2px;"><span>割引後小計</span><span>¥'+fmt(result.subtotal)+'</span></div>'
    :"")
  +'<div style="display:flex;justify-content:space-between;font-size:11px;color:#666;margin-bottom:2px;">'
  +'<span>税・SC ('+Math.round((result.rate||TAX_RATE)*100)+'%)</span><span>¥'+fmt(result.tax)+'</span></div>'
  +'<div style="display:flex;justify-content:space-between;align-items:baseline;">'
  +'<span style="font-size:12px;color:'+col+';">'+label+'</span>'
  +'<span style="font-size:18px;font-weight:700;color:'+col+';">¥'+fmt(result.total)+'</span>'
  +'</div></div>';
  }

  let h='<div style="border-top:1px solid rgba(255,255,255,.1);margin-top:14px;padding-top:14px;">';
  if(r30.roomChargeMissing)h+='<div style="padding:8px 10px;margin-bottom:10px;background:rgba(255,80,80,.08);border:1px solid rgba(255,80,80,.2);border-radius:5px;color:#ff6b6b;font-size:11px;">'+roomTypeLabel(r30.roomType)+'室料が未設定のため、室料を概算に含められません。</div>';
  if([r30,r60,rCustom].filter(Boolean).some(r=>r.singleChargeUnresolved||r.singleChargeConflict||r.extensionMenuMissing)){el.innerHTML='<div class="charge-error">概算を確定できません。延長メニューとSCの対象を確認してください。</div>';return;}
  // 現在のオーダー明細
  h+='<div style="margin-bottom:6px;"><div style="font-size:10px;color:#888;letter-spacing:.08em;margin-bottom:4px;">現在のオーダー</div>';
  h+=itemRows(s.items);
  h+=totalRow(cur,"現在の合計","#d4a017");
  h+='</div>';
  // +30分
  h+='<div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.06);">';
  h+=extRows(r30.extraItems);
  h+=totalRow(r30,"+30分延長後","#ffa500");
  h+='</div>';
  // +60分
  h+='<div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.06);">';
  h+=extRows(r60.extraItems);
  h+=totalRow(r60,"+60分延長後","#ffd700");
  h+='</div>';
  // カスタム
  if(rCustom&&estCustomMin!==30&&estCustomMin!==60){
h+='<div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.06);">';
h+=extRows(rCustom.extraItems);
h+=totalRow(rCustom,"+"+estCustomMin+"分延長後","#a78bfa");
h+='</div>';
  }
  h+='</div>';
  el.innerHTML=h;
}


function rModal(){
  const c=document.getElementById("md");if(!c)return;
  if(md==="shift"&&(!posRequireAttendanceBusinessDay(shiftMd.bizDayId))){md=null;c.innerHTML="";return;}
  if(!posCanOpenModal(md)){md=null;c.innerHTML="";posDenyAccess();return;}
  if(!md){c.innerHTML="";return;}
  if(md==="cashierClose"){c.innerHTML=cashierCloseHtml();return;}
  if(md==="settingsEditor"){const editor=getSettingsEditor();c.innerHTML=editor.renderModal();editor.mountModal?.();return;}
  if(md==="tablePreparation"){c.innerHTML=tablePreparationModalHtml();return;}
  if(chargeSaveBusy){c.innerHTML='<div class="mo"><div class="mb" role="status" aria-live="polite" style="max-width:400px;text-align:center;padding:36px 20px;"><span class="tc-save-spinner" aria-hidden="true"></span><div style="margin-top:16px;">明細を保存・同期中...</div></div></div>';return;}
  if(["anaListDate","anaListCast","anaListDetail"].includes(md)){c.innerHTML=listAnalysisModalHtml(md);return;}
  const s=at?S.sessions[at]:null;
  let h="";
  const isBig=DEV!=="mobile";

  if(md==="firebaseLock"){
h='<div class="mo" onclick="event.stopPropagation()"><div class="mb" onclick="event.stopPropagation()" style="max-width:430px;text-align:center;">'
  +'<div style="font-size:30px;margin-bottom:10px;">!</div>'
  +'<h3 style="font-size:17px;color:#ff6b6b;margin-bottom:12px;">Firebase接続確認中</h3>'
  +'<div style="font-size:13px;color:#aaa;line-height:1.8;margin-bottom:18px;text-align:left;">'+(window._firebaseLockMessage||"会計データ保護のため、保存系操作を停止しています。")+'</div>'
  +(window._fbConnected===true?'<button class="btn gbg" onclick="reloadForFirebaseResume()" style="width:100%;padding:13px;font-size:15px;font-weight:700;border-radius:6px;touch-action:manipulation;">最新化して再開</button>':'<button class="btn" onclick="location.reload()" style="width:100%;padding:13px;font-size:15px;font-weight:700;border-radius:6px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);color:#ddd;touch-action:manipulation;">接続を再確認</button>')
  +'</div></div>';
  }
  else if(md==="sessionConflict"){
h='<div class="mo" onclick="event.stopPropagation()"><div class="mb" onclick="event.stopPropagation()" style="max-width:420px;text-align:center;">'
  +'<div style="font-size:30px;margin-bottom:10px;">!</div>'
  +'<h3 style="font-size:17px;color:#ff6b6b;margin-bottom:12px;">保存を停止しました</h3>'
  +'<div style="font-size:13px;color:#aaa;line-height:1.8;margin-bottom:18px;text-align:left;">'+(window._sessionConflictMessage||"このテーブルは他端末で更新されています。最新状態を確認してください。")+'</div>'
  +'<button class="btn gbg" onclick="closeSessionConflict()" style="width:100%;padding:13px;font-size:15px;font-weight:700;border-radius:6px;touch-action:manipulation;">再読み込みして最新化</button>'
  +'</div></div>';
  }
  else if(md==="restore-conflicts"){
const byDate=window._pendingRestoreByDate||{};
const conflicts=Object.entries(byDate).filter(([,e])=>e.length>1).sort((a,b)=>b[0].localeCompare(a[0]));
let cHtml='';
conflicts.forEach(([date,entries])=>{
  cHtml+='<div style="margin-bottom:14px;padding:12px;background:rgba(56,189,248,.04);border:1px solid rgba(56,189,248,.15);border-radius:6px;">';
  cHtml+='<div style="font-size:13px;font-weight:700;color:#e8dcc8;margin-bottom:8px;">'+date+'</div>';
  entries.forEach(([bkKey,bk])=>{
    const isEdited=!!bk.edited;
    const isChosen=_rcChoices[date]===bkKey;
    const saved=new Date(bk.ts).toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
    const histCount=(bk.history||[]).length;
    const sales=(bk.history||[]).reduce((a,h)=>a+(h.total||0),0);
    cHtml+='<button class="btn" data-date="'+date+'" data-bkkey="'+bkKey+'" onclick="_rcChoices[this.dataset.date]=this.dataset.bkkey;rModal()" style="width:100%;text-align:left;padding:10px 12px;margin-bottom:6px;border-radius:5px;background:'+(isChosen?"rgba(56,189,248,.18)":"rgba(255,255,255,.03)")+';border:2px solid '+(isChosen?"#38bdf8":"rgba(255,255,255,.08)")+';color:'+(isChosen?"#38bdf8":"#aaa")+';touch-action:manipulation;cursor:pointer;">'
      +(isChosen?'<span style="font-size:13px;margin-right:6px;">✓</span>':'<span style="font-size:13px;margin-right:6px;opacity:.3;">○</span>')
      +(isEdited?'<span style="font-size:10px;font-weight:700;background:rgba(56,189,248,.2);color:#38bdf8;padding:1px 6px;border-radius:3px;margin-right:6px;">編集済</span>':'<span style="font-size:10px;background:rgba(255,255,255,.08);color:#888;padding:1px 6px;border-radius:3px;margin-right:6px;">元データ</span>')
      +'会計 '+histCount+'件 &nbsp;·&nbsp; ¥'+Number(sales).toLocaleString("ja-JP")+'<span style="font-size:10px;color:#555;margin-left:8px;">保存: '+saved+'</span>'
      +'</button>';
  });
  cHtml+='</div>';
});
h='<div class="mo" onclick="event.stopPropagation()"><div class="mb" onclick="event.stopPropagation()" style="max-width:500px;max-height:90vh;overflow-y:auto;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:#38bdf8;">全件復旧 — データ選択</h3>'
  +'<div style="font-size:12px;color:#666;margin-bottom:14px;">同じ営業日のバックアップが複数あります。各日付で復旧に使用するデータを選択してください。</div>'
  +cHtml
  +'<button class="btn gbg" onclick="execRestoreAllWithChoices()" style="width:100%;padding:13px;font-weight:700;font-size:15px;border-radius:6px;touch-action:manipulation;margin-top:4px;">選択したデータで全件復旧</button>'
  +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:8px;padding:9px;font-size:13px;color:#555;background:none;touch-action:manipulation;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md==="deleteSession"&&s){
const tl=S.tables.find(t=>t.id===at)?.label||at;
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:340px;text-align:center;">'
  +'<div style="font-size:30px;margin-bottom:10px;">⚠️</div>'
  +'<h3 style="font-size:16px;color:#ff4444;margin-bottom:14px;">テーブル削除</h3>'
  +'<div style="font-size:14px;color:#888;margin-bottom:8px;">本当に</div>'
  +'<div style="font-size:22px;font-weight:700;color:#ff4444;background:rgba(255,68,68,.12);border:1px solid rgba(255,68,68,.3);border-radius:6px;padding:8px 20px;margin-bottom:8px;letter-spacing:.05em;">'+tl+'</div>'
  +'<div style="font-size:14px;color:#888;margin-bottom:6px;">を削除しますか？</div>'
  +'<div style="font-size:11px;color:#ff4444;margin-bottom:22px;font-weight:700;">この操作は取り消せません</div>'
  +'<div style="display:flex;gap:8px;">'
  +'<button class="btn" onclick="closeM()" style="flex:1;padding:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:14px;touch-action:manipulation;">キャンセル</button>'
  +'<button class="btn" onclick="execDeleteSession()" style="flex:1;padding:12px;background:rgba(255,30,30,.18);border:1px solid rgba(255,30,30,.4);color:#ff4444;border-radius:6px;font-size:14px;font-weight:700;touch-action:manipulation;">削除する</button>'
  +'</div></div></div>';
  }
  else if(md==="opsMenu"){
const loLbl=S.loMode?"LO（オン中）":"LO";
const loCol=S.loMode?"rgba(255,68,68,.18)":"rgba(255,255,255,.05)";
const loBdr=S.loMode?"rgba(255,68,68,.35)":"rgba(255,255,255,.1)";
const loTxt=S.loMode?"#ff4444":"#e8dcc8";
const prLbl=priceHidden?"¥表示（非表示中）":"¥表示";
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:320px;">'
  +'<h3 style="font-size:15px;color:#d4a017;margin-bottom:16px;">営業メニュー</h3>'
  +'<button class="btn" onclick="closeM();toggleLO()" style="width:100%;padding:14px;margin-bottom:10px;background:'+loCol+';border:1px solid '+loBdr+';color:'+loTxt+';border-radius:6px;font-size:15px;font-weight:700;text-align:left;touch-action:manipulation;">'+loLbl+'</button>'
  +'<button class="btn" onclick="closeM();togglePriceHide()" style="width:100%;padding:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#e8dcc8;border-radius:6px;font-size:15px;font-weight:700;text-align:left;touch-action:manipulation;">'+prLbl+'</button>'
  +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:12px;padding:10px;background:none;border:none;color:#555;font-size:13px;touch-action:manipulation;">閉じる</button>'
  +'</div></div>';
  }
  else if(md==="mgmtMenu"){
const isAdm=sessionStorage.getItem(posAdminStorageKey())==="1";
const admLbl=isAdm?"管理モード（オン中）":"管理モード";
const admCol=isAdm?"rgba(212,160,23,.18)":"rgba(255,255,255,.05)";
const admBdr=isAdm?"rgba(212,160,23,.35)":"rgba(255,255,255,.1)";
const admTxt=isAdm?"#d4a017":"#e8dcc8";
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:320px;">'
  +'<h3 style="font-size:15px;color:#ff6b6b;margin-bottom:16px;">管理メニュー</h3>'
  +'<button class="btn" onclick="closeM();toggleAdminMode()" style="width:100%;padding:14px;margin-bottom:10px;background:'+admCol+';border:1px solid '+admBdr+';color:'+admTxt+';border-radius:6px;font-size:15px;font-weight:700;text-align:left;touch-action:manipulation;">'+admLbl+'</button>'
  +(S.activeBizDay?'<button class="btn" onclick="closeM();om(\'endBizDay\')" style="width:100%;padding:14px;background:rgba(255,80,80,.12);border:1px solid rgba(255,80,80,.3);color:#ff6b6b;border-radius:6px;font-size:15px;font-weight:700;text-align:left;touch-action:manipulation;">営業終了</button>':"")
  +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:12px;padding:10px;background:none;border:none;color:#555;font-size:13px;touch-action:manipulation;">閉じる</button>'
  +'</div></div>';
  }
  else if(md==="loModeOn"){
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:340px;text-align:center;">'
  +'<h3 style="font-size:17px;color:#ff4444;margin-bottom:16px;">ラストオーダーモード</h3>'
  +'<div style="font-size:14px;color:#aaa;margin-bottom:22px;">ラストオーダーモードをオンにしますか？<br><span style="font-size:12px;color:#666;">全テーブルにLO未が表示されます</span></div>'
  +'<div style="display:flex;gap:8px;">'
  +'<button class="btn" onclick="closeM()" style="flex:1;padding:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:14px;touch-action:manipulation;">キャンセル</button>'
  +'<button class="btn" onclick="execLOStart()" style="flex:1;padding:12px;background:rgba(255,68,68,.15);border:1px solid rgba(255,68,68,.35);color:#ff4444;border-radius:6px;font-size:14px;font-weight:700;touch-action:manipulation;">オンにする</button>'
  +'</div></div></div>';
  }
  else if(md==="loList"){
const activeTbls=S.tables.filter(t=>S.sessions[t.id]);
const pending=activeTbls.filter(t=>S.loStatus[t.id]!=="done");
const done=activeTbls.filter(t=>S.loStatus[t.id]==="done");
let tblHtml='';
pending.forEach(t=>{
  tblHtml+='<button class="btn" data-tid="'+t.id+'" onclick="window._loTableId=this.dataset.tid;md=\'loConfirm\';rModal()" style="width:100%;text-align:left;padding:10px 14px;margin-bottom:6px;background:rgba(255,68,68,.08);border:1px solid rgba(255,68,68,.2);color:#ff4444;border-radius:6px;font-size:15px;font-weight:700;touch-action:manipulation;">'+t.label+'　<span style="font-size:12px;font-weight:400;color:#ff6666;">LO未</span></button>';
});
if(!pending.length)tblHtml='<div style="font-size:13px;color:#4ade80;padding:12px 0;text-align:center;">全テーブルのLOが完了しています</div>';
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:380px;">'
  +'<h3 style="font-size:16px;color:#ff4444;margin-bottom:4px;">LO未テーブル一覧</h3>'
  +'<div style="font-size:12px;color:#666;margin-bottom:14px;">LO未: '+pending.length+'卓　LO完: '+done.length+'卓</div>'
  +tblHtml
  +'<div style="margin-top:14px;display:flex;gap:8px;">'
  +(done.length?'<button class="btn" onclick="md=\'loFix\';rModal()" style="flex:1;padding:10px;background:rgba(56,189,248,.08);border:1px solid rgba(56,189,248,.2);color:#38bdf8;border-radius:6px;font-size:13px;touch-action:manipulation;">LO修正</button>':"")
  +'<button class="btn" onclick="execLOEnd()" style="flex:1;padding:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#666;border-radius:6px;font-size:13px;touch-action:manipulation;">LO終了</button>'
  +'<button class="btn" onclick="closeM()" style="flex:1;padding:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:13px;touch-action:manipulation;">閉じる</button>'
  +'</div></div></div>';
  }
  else if(md==="loConfirm"){
const tbl=S.tables.find(t=>t.id===window._loTableId);
const tl=tbl?tbl.label:window._loTableId;
h='<div class="mo" onclick="md=\'loList\';rModal()"><div class="mb" onclick="event.stopPropagation()" style="max-width:340px;text-align:center;">'
  +'<div style="font-size:14px;color:#888;margin-bottom:8px;">ラストオーダー完了確認</div>'
  +'<div style="font-size:22px;font-weight:700;color:#d4a017;background:rgba(212,160,23,.1);border:1px solid rgba(212,160,23,.25);border-radius:6px;padding:8px 20px;margin-bottom:12px;">'+tl+'</div>'
  +'<div style="font-size:14px;color:#aaa;margin-bottom:22px;">のラストオーダーを完了しますか？</div>'
  +'<div style="display:flex;gap:8px;">'
  +'<button class="btn" onclick="md=\'loList\';rModal()" style="flex:1;padding:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:14px;touch-action:manipulation;">いいえ</button>'
  +'<button class="btn" onclick="execLOComplete()" style="flex:1;padding:12px;background:rgba(56,189,248,.15);border:1px solid rgba(56,189,248,.3);color:#38bdf8;border-radius:6px;font-size:14px;font-weight:700;touch-action:manipulation;">はい</button>'
  +'</div></div></div>';
  }
  else if(md==="loFix"){
const activeTbls=S.tables.filter(t=>S.sessions[t.id]);
const done=activeTbls.filter(t=>S.loStatus[t.id]==="done");
let tblHtml='';
done.forEach(t=>{
  tblHtml+='<button class="btn" data-tid="'+t.id+'" onclick="execLOUndone(this.dataset.tid)" style="width:100%;text-align:left;padding:10px 14px;margin-bottom:6px;background:rgba(56,189,248,.08);border:1px solid rgba(56,189,248,.2);color:#38bdf8;border-radius:6px;font-size:15px;font-weight:700;touch-action:manipulation;">'+t.label+'　<span style="font-size:12px;font-weight:400;">LO完 → LO未に戻す</span></button>';
});
if(!done.length)tblHtml='<div style="font-size:13px;color:#666;padding:12px 0;text-align:center;">LO完了のテーブルはありません</div>';
h='<div class="mo" onclick="md=\'loList\';rModal()"><div class="mb" onclick="event.stopPropagation()" style="max-width:380px;">'
  +'<h3 style="font-size:16px;color:#38bdf8;margin-bottom:14px;">LO修正</h3>'
  +tblHtml
  +'<button class="btn" onclick="md=\'loList\';rModal()" style="width:100%;margin-top:10px;padding:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:13px;touch-action:manipulation;">戻る</button>'
  +'</div></div>';
  }
  else if(md==="confirm-del"){
const deleting=(s?.items||[]).find(i=>i.id===window._delItemId);
const deletingGroup=POS_CHARGES.isParent(deleting)?(s.items||[]).filter(i=>i.id===deleting.id||(deleting.groupId&&i.groupId===deleting.groupId)):[];
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:320px;text-align:center;">'
  +'<div style="font-size:32px;margin-bottom:10px;">⚠️</div>'
  +'<h3 style="font-size:16px;color:#ff6b6b;margin-bottom:10px;">削除の確認</h3>'
  +'<div style="font-size:13px;color:#e8dcc8;margin-bottom:6px;font-weight:600;">「'+(window._delItemLabel||'このアイテム')+'」</div>'
  +'<div style="font-size:13px;color:#888;margin-bottom:22px;">を削除しますか？</div>'
  +(deletingGroup.length?'<div class="charge-delete-list">'+deletingGroup.map(i=>'<div>'+chargeHtml(i.label)+' · ¥'+fmt(i.price*(i.qty||1))+'</div>').join('')+'<div>終了時刻 −'+deleting.extMinutes+'分</div></div>':'')
  +'<div style="display:flex;gap:8px;">'
  +'<button class="btn" onclick="closeM()" style="flex:1;padding:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:14px;touch-action:manipulation;">キャンセル</button>'
  +'<button class="btn" onclick="execDelItem()" style="flex:1;padding:12px;background:rgba(255,80,80,.15);border:1px solid rgba(255,80,80,.3);color:#ff6b6b;border-radius:6px;font-size:14px;font-weight:700;touch-action:manipulation;">削除する</button>'
  +'</div></div></div>';
  }
  else if(md==="co"&&s){
// ステップ1：明細確認
const{grossSubtotal,subtotal,discount,tax,total,rate,discountMode}=ct(s);const hv=(s?.items||[]).some(i=>i.isVipCharge);
const includedTax=includedConsumptionTax(total);
let rows="";
[...s.items].filter(i=>i&&!i.isDiscount).forEach(i=>{rows+='<div class="ir"><span style="color:#bbb;">'+(i.qty>1?i.label+" × "+i.qty:i.label)+'</span><span style="color:#d4a017;">'+pAmt(Math.abs(i.price*(i.qty||1)))+'</span></div>';});
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:460px;">'
  +'<h3 style="margin-bottom:16px;font-size:16px;color:#d4a017;">会計</h3>'
  +rows
  +'<div style="margin-top:12px;padding-top:12px;border-top:1px solid rgba(255,255,255,.1);">'
  +(discountMode==="finalTotal"
    ?'<div class="ir"><span style="font-size:12px;color:#888;">通常小計</span><span>'+pAmt(grossSubtotal)+'</span></div>'
     +'<div class="ir"><span style="font-size:12px;color:#ff6b6b;">割引</span><span style="color:#ff6b6b;">-'+pAmt(discount)+'</span></div>'
     +'<div class="ir"><span style="font-size:12px;color:#0f4ab8;font-weight:700;">割引後小計</span><span style="color:#0f4ab8;font-weight:700;">'+pAmt(subtotal)+'</span></div>'
    :'<div class="ir"><span style="font-size:12px;color:#888;">小計</span><span>'+pAmt(subtotal)+'</span></div>')
  +'<div class="ir"><span style="font-size:12px;color:#888;">tax+SC ('+Math.round((rate||TAX_RATE)*100)+'%)</span><span>'+pAmt(tax)+'</span></div>'
  +'<div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;"><span style="font-size:14px;font-weight:700;">合計</span><span style="font-size:24px;font-weight:700;color:#d4a017;">'+pAmt(total)+'</span></div>'
  +'<div style="display:flex;justify-content:flex-end;font-size:12px;color:#888;margin-top:4px;">消費税額　10%　¥'+fmt(includedTax)+'</div>'
  +'</div>'
  +'<div style="display:flex;gap:6px;margin-top:16px;">'
  +'<button class="btn" onclick="printCheckoutGuest()" style="flex:1;padding:11px 6px;font-size:12px;font-weight:700;border-radius:6px;background:rgba(56,189,248,.08);border:1px solid rgba(56,189,248,.25);color:#38bdf8;touch-action:manipulation;">🖨 ゲスト用</button>'
  +'<button class="btn" onclick="openSplitPrint()" style="flex:1;padding:11px 6px;font-size:12px;font-weight:700;border-radius:6px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.15);color:#ddd;touch-action:manipulation;">割勘印刷</button>'
  +'<button class="btn gbg" onclick="md=\'co2\';rModal()" style="flex:2;padding:11px 8px;font-size:14px;font-weight:700;border-radius:6px;touch-action:manipulation;">会計終了 →</button>'
  +'</div>'
  +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:8px;padding:9px;font-size:13px;color:#555;background:none;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md==="coSplit"){
    h=splitPrintModalHtml();
  }
  else if(md==="co2"&&checkoutBusy&&checkoutProgress){
const progress=checkoutProgress;
h='<div class="mo" onclick="event.stopPropagation()"><div class="mb" onclick="event.stopPropagation()" style="max-width:460px;">'
  +'<div style="min-height:330px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px 12px;">'
  +(progress.percent>=100
    ?'<div style="width:54px;height:54px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(74,222,128,.12);border:2px solid #16a34a;color:#16a34a;font-size:28px;font-weight:900;margin-bottom:18px;">\u2713</div>'
    :'<div class="sp" aria-hidden="true" style="width:50px;height:50px;margin-bottom:18px;"></div>')
  +'<div style="font-size:17px;font-weight:800;color:#0f172a;margin-bottom:8px;">'+progress.message+'</div>'
  +'<div style="font-size:34px;font-weight:900;color:'+(progress.percent>=100?'#047857':'#0f4ab8')+';margin-bottom:16px;">'+progress.percent+'%</div>'
  +'<div style="width:100%;max-width:330px;height:12px;background:#e2e8f0;border-radius:6px;overflow:hidden;margin-bottom:16px;" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+progress.percent+'">'
  +'<div style="height:100%;width:'+progress.percent+'%;background:'+(progress.percent>=100?'#16a34a':'#0f4ab8')+';border-radius:6px;transition:width .25s ease;"></div></div>'
  +(progress.slow&&progress.percent<100?'<div style="max-width:340px;padding:10px 12px;background:#fff7ed;border:1px solid #fdba74;border-radius:6px;color:#9a3412;font-size:12px;font-weight:700;line-height:1.6;margin-bottom:12px;">通信に時間がかかっています。このままお待ちください</div>':'')
  +'<div style="font-size:12px;color:#64748b;line-height:1.7;">保存完了まで画面を閉じずにお待ちください<br>再度ボタンを押す必要はありません</div>'
  +'</div></div></div>';
  }
  else if(md==="co2"&&s){
const{total}=ct(s);
// splitsが空なら初期化（合計全額・現金）
if(!coState.splits||coState.splits.length===0)
  coState.splits=[{method:"cash",amount:total}];
const splits=coState.splits;
const splitTotal=splits.reduce((a,sp)=>a+(sp.amount||0),0);
const remaining=total-splitTotal;
const paymentError=checkoutPaymentError(total,splits);
const invalidPayment=splits.some(sp=>!Number.isSafeInteger(sp.amount)||sp.amount<0||!["cash","card"].includes(sp.method));
let splitRows="";
splits.forEach((sp,i)=>{
  splitRows+='<div style="display:flex;gap:6px;align-items:center;margin-bottom:10px;flex-wrap:wrap;">';
  splitRows+='<button class="btn" onclick="spSetMethod('+i+',\'cash\')" style="width:52px;padding:8px 4px;border-radius:6px;font-size:11px;font-weight:700;background:'+(sp.method==="cash"?"linear-gradient(135deg,#b8960c,#e8c84a)":"rgba(255,255,255,.06)")+';border:2px solid '+(sp.method==="cash"?"#b8960c":"rgba(255,255,255,.1)")+';color:'+(sp.method==="cash"?"#1a1200":"#666")+';touch-action:manipulation;">現金</button>';
  splitRows+='<button class="btn" onclick="spSetMethod('+i+',\'card\')" style="width:52px;padding:8px 4px;border-radius:6px;font-size:11px;font-weight:700;background:'+(sp.method==="card"?"rgba(56,189,248,.2)":"rgba(255,255,255,.06)")+';border:2px solid '+(sp.method==="card"?"#38bdf8":"rgba(255,255,255,.1)")+';color:'+(sp.method==="card"?"#38bdf8":"#666")+';touch-action:manipulation;">カード</button>';
  splitRows+='<input type="number" min="0" step="1" inputmode="numeric" class="ip sp-amt" value="'+(Number.isFinite(sp.amount)?sp.amount:"")+'" style="width:110px;font-size:16px;font-weight:700;" oninput="spUpdateAmt('+i+',this.value)"/>';
  if(splits.length>1)splitRows+='<button class="btn" onclick="spRemove('+i+')" style="width:28px;height:28px;border-radius:50%;background:rgba(255,80,80,.15);color:#ff6b6b;font-size:14px;touch-action:manipulation;">×</button>';
  splitRows+='</div>';
});
h='<div class="mo" onclick="event.stopPropagation()"><div class="mb" onclick="event.stopPropagation()" style="max-width:460px;">'
  +'<div style="display:flex;align-items:center;gap:10px;margin-bottom:16px;">'
  +'<button class="btn" onclick="md=\'co\';coState.splits=[];rModal()" style="padding:6px 10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:4px;font-size:13px;touch-action:manipulation;">← 戻る</button>'
  +'<h3 style="font-size:16px;color:#d4a017;margin:0;">会計終了</h3>'
  +'</div>'
  +(checkoutError?'<div style="padding:10px 12px;margin-bottom:14px;background:#fef2f2;border:1px solid #fca5a5;border-radius:6px;color:#b91c1c;font-size:12px;font-weight:700;line-height:1.6;">'+checkoutError+'</div>':'')
  +'<div style="text-align:center;padding:12px;margin-bottom:16px;border:1px solid rgba(212,160,23,.2);border-radius:8px;background:rgba(212,160,23,.06);">'
  +'<div style="font-size:11px;color:#888;margin-bottom:2px;">合計金額</div>'
  +'<div style="font-size:28px;font-weight:700;color:#d4a017;font-family:monospace;">'+pAmt(total)+'</div>'
  +'</div>'
  +'<div class="st" style="margin-bottom:8px;">支払い内訳 <span style="font-size:11px;color:#666;font-weight:400;">現=現金 カ=カード</span></div>'
  +'<div id="split-rows">'+splitRows+'</div>'
  +'<button class="btn" onclick="spAdd('+total+')" style="width:100%;padding:8px;margin-bottom:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:4px;font-size:13px;touch-action:manipulation;">＋ 支払いを分ける</button>'
  // 残額表示：常にdivを出しておき中身をspUpdateAmtで更新する
  +'<div id="sp-remain" style="text-align:right;font-size:14px;font-weight:700;margin-bottom:10px;padding:8px 12px;border-radius:6px;'
    +(invalidPayment
      ?'color:#ff6b6b;background:rgba(255,80,80,.08);border:1px solid rgba(255,80,80,.2);">'+paymentError
      :remaining>0
      ?'color:#ff6b6b;background:rgba(255,80,80,.08);border:1px solid rgba(255,80,80,.2);">残り ¥'+fmt(remaining)
      :remaining<0
        ?'color:#ff6b6b;background:rgba(255,80,80,.08);border:1px solid rgba(255,80,80,.2);">超過 ¥'+fmt(-remaining)
        :'color:#4ade80;background:rgba(74,222,128,.08);border:1px solid rgba(74,222,128,.2);">✓ 過不足なし')
  +'</div>'
  // 確定ボタン：合計が一致している場合のみ活性
  +(!paymentError
    ?'<button id="sp-confirm-btn" class="btn gbg" onclick="checkout()" style="width:100%;padding:14px;font-size:16px;font-weight:700;border-radius:8px;touch-action:manipulation;">✓ 会計終了を確定する</button>'
    :'<button id="sp-confirm-btn" class="btn" disabled style="width:100%;padding:14px;font-size:16px;font-weight:700;border-radius:8px;opacity:.4;cursor:not-allowed;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.1);color:#666;">金額を合わせてください</button>')
  +'</div></div>';
  }
  else if(md==="disc"&&s){
const grossSubtotal=sessionGrossSubtotal(s);
const standard=standardChargeFromSubtotal(grossSubtotal);
const hasAdjusted=hasActiveAdjustedTotal(s,grossSubtotal)&&ct(s).discountMode==="finalTotal";
const currentValue=hasAdjusted?String(s.adjustedTotal):"";
const preview=adjustedTotalResult(s,currentValue);
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:400px;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:#b91c1c;">割引後の合計金額</h3>'
  +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0;">'
  +'<div style="padding:9px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;"><div style="font-size:10px;color:#64748b;margin-bottom:3px;">通常小計</div><div style="font-size:15px;font-weight:800;color:#0f172a;">¥'+fmt(grossSubtotal)+'</div></div>'
  +'<div style="padding:9px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;"><div style="font-size:10px;color:#64748b;margin-bottom:3px;">通常合計</div><div style="font-size:15px;font-weight:800;color:#0f172a;">¥'+fmt(standard.total)+'</div></div>'
  +'</div>'
  +'<input type="number" id="adjusted-total-input" inputmode="numeric" pattern="[0-9]*" min="'+roundCharge(standard.tax)+'" step="100" class="ip" placeholder="割引後の合計金額（100円単位）" value="'+currentValue+'" oninput="updateAdjustedTotalPreview()" onkeydown="if(event.key===\'Enter\')applyAdjustedTotal()" style="font-size:20px;font-weight:800;text-align:right;margin-bottom:12px;" />'
  +'<div id="adjusted-total-preview" style="margin-bottom:14px;">'+adjustedTotalPreviewHtml(preview)+'</div>'
  +'<button id="adjusted-total-apply" class="btn gbg" onclick="applyAdjustedTotal()" '+(preview.valid?'':'disabled')+' style="width:100%;padding:12px;font-size:14px;font-weight:800;">'+(hasAdjusted?'変更を適用':'割引を適用')+'</button>'
  +(hasAdjusted?'<button class="btn" onclick="clearAdjustedTotal()" style="width:100%;margin-top:8px;padding:10px;color:#b91c1c;border-color:#fca5a5;">割引を解除</button>':'')
  +'<button class="btn" onclick="closeM()" style="margin-top:8px;font-size:12px;color:#555;background:none;width:100%;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md==="cu"){
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:360px;">'
  +'<h3 style="margin-bottom:16px;font-size:16px;color:#aaa;">カスタム金額</h3>'
  +'<div class="st" style="margin-bottom:6px;">品名（任意）</div>'
  +'<input class="ip" id="cu-label" placeholder="例：サービス料" autocomplete="off" style="margin-bottom:12px;" />'
  +'<div class="st" style="margin-bottom:6px;">金額 *</div>'
  +'<input type="number" inputmode="numeric" class="ip" id="cu-price" inputmode="numeric" pattern="[0-9]*" placeholder="例：5000" style="margin-bottom:16px;" />'
  +'<button class="btn gbg" onclick="addCustom()" style="width:100%;padding:11px;font-weight:700;font-size:14px;border-radius:4px;touch-action:manipulation;">追加する</button>'
  +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:8px;padding:9px;font-size:13px;color:#555;background:none;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md==="gcu"){
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:360px;">'
  +'<h3 style="margin-bottom:16px;font-size:16px;color:#38bdf8;">カスタム金額（ゲスト）</h3>'
  +'<div class="st" style="margin-bottom:6px;">品名（任意）</div>'
  +'<input class="ip" id="gcu-label" placeholder="例：サービス料" autocomplete="off" style="margin-bottom:12px;" />'
  +'<div class="st" style="margin-bottom:6px;">金額 *</div>'
  +'<input type="number" inputmode="numeric" class="ip" id="gcu-price" pattern="[0-9]*" placeholder="例：5000" style="margin-bottom:16px;" />'
  +'<button class="btn" onclick="addGuestCustom()" style="width:100%;padding:11px;font-weight:700;font-size:14px;border-radius:4px;background:rgba(56,189,248,.2);border:1px solid rgba(56,189,248,.4);color:#38bdf8;touch-action:manipulation;">追加する</button>'
  +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:8px;padding:9px;font-size:13px;color:#555;background:none;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md==="setPrice"&&s){h=setPriceModalHtml(s);}
  else if(md==="reduce-guests"&&s){
let gbs="";
for(let n=s.guests-1;n>=1;n--){
  gbs+='<button class="btn" onclick="reduceGuests('+n+')" style="width:56px;height:56px;border-radius:6px;font-weight:700;font-size:22px;background:rgba(56,189,248,.1);border:1px solid rgba(56,189,248,.3);color:#38bdf8;touch-action:manipulation;">'+n+'</button>';
}
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:380px;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:#38bdf8;">次セット人数</h3>'
  +'<div style="font-size:12px;color:#666;margin-bottom:16px;">現在 '+s.guests+'名</div>'
  +'<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;">'+gbs+'</div>'
  +'<button class="btn" onclick="closeM()" style="width:100%;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#888;border-radius:4px;font-size:13px;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md==="add-set"&&s){
// 追加人数の状態（nmi流用せず専用変数）
const addN=window._addSetN||1;
let gbs="";
[1,2,3,4,5,6].forEach(n=>{
  gbs+='<button class="btn" data-n="'+n+'" onclick="window._addSetN='+n+';rModal()" style="width:48px;height:48px;border-radius:6px;font-weight:700;font-size:18px;background:'+(addN===n?"linear-gradient(135deg,#b8960c,#e8c84a)":"rgba(255,255,255,.06)")+';border:2px solid '+(addN===n?"#b8960c":"rgba(255,255,255,.1)")+';color:'+(addN===n?"#1a1200":"#e8dcc8")+';touch-action:manipulation;">'+n+'</button>';
});
let setList="";
const _allSets=[...(S.menus.normalSets||[]).map(s=>({...s,_cat:"通常"})),...(S.menus.sets||[]).map(s=>({...s,_cat:"特別"}))];
_allSets.forEach(sm=>{
  setList+='<button class="btn" data-sid="'+sm.id+'" onclick="addSetToSession(this.dataset.sid,window._addSetN||1)" style="text-align:left;padding:12px 14px;border-radius:6px;background:rgba(212,160,23,.1);border:1px solid rgba(212,160,23,.3);color:#e8dcc8;display:flex;justify-content:space-between;width:100%;margin-bottom:8px;touch-action:manipulation;">'
    +'<span style="font-size:14px;">'+sm.label+'<span style="font-size:10px;color:#888;margin-left:6px;">'+sm._cat+'</span></span>'
    +'<span style="color:#d4a017;white-space:nowrap;">¥'+fmt(sm.price*addN)+' ('+addN+'名)</span>'
    +'</button>';
});
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:440px;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:#d4a017;">セット追加</h3>'
  +'<div style="font-size:12px;color:#666;margin-bottom:14px;">現在 '+s.guests+'名 → 追加人数を選んでセットを選択</div>'
  +'<div class="st" style="margin-bottom:8px;">追加人数</div>'
  +'<div style="display:flex;gap:8px;margin-bottom:16px;">'+gbs+'</div>'
  +'<div class="st" style="margin-bottom:8px;">セットメニュー</div>'
  +setList
  +'<button class="btn" onclick="window._addSetN=1;closeM()" style="margin-top:8px;width:100%;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#888;border-radius:4px;font-size:13px;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md==="add-hon"&&s){
// 後から本指名追加
const curHon=(s.honShimeis||[]);
let cb="";
sc().forEach(c=>{
  const already=(s?.items||[]).some(i=>i.isHonShimei&&i.castId===c.id);
  cb+='<button class="btn" '+(already?"disabled":"")+' data-cid="'+c.id+'" onclick="addHonShimeiToSession(parseInt(this.dataset.cid))" style="padding:12px 8px;background:'+(already?"rgba(212,160,23,.05)":"rgba(212,160,23,.12)")+';border:1px solid '+(already?"rgba(212,160,23,.15)":"rgba(212,160,23,.35)")+';color:'+(already?"#555":"#d4a017")+';border-radius:6px;font-size:14px;text-align:center;cursor:'+(already?"default":"pointer")+';">'+(already?"✓ ":"")+c.name+'<div style="font-size:10px;margin-top:2px;opacity:.6;">'+(already?"追加済み":"¥"+fmt(HON_SHIMEI_PRICE))+'</div></button>';
});
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:500px;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:#d4a017;">本指名を追加</h3>'
  +'<div style="font-size:12px;color:#666;margin-bottom:16px;">¥'+fmt(HON_SHIMEI_PRICE)+'/名</div>'
  +'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;max-height:50vh;overflow-y:auto;">'+cb+'</div>'
  +'<button class="btn" onclick="closeM()" style="margin-top:16px;width:100%;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#888;border-radius:4px;font-size:13px;">閉じる</button>'
  +'</div></div>';
  }
  else if(md==="cd"){
// キャスト選択：大型グリッドUI（指名メニューと同じスタイル）
let cb="";
castOrderCandidates().forEach(c=>{
  const sel=cdc===c.id;
  cb+='<button class="btn" data-cid="'+gmsEscapeHtml(c.id)+'" onclick="scc(this.dataset.cid)" style="padding:16px 8px;background:'+(sel?"rgba(124,77,255,.3)":"rgba(124,77,255,.1)")+';border:1px solid '+(sel?"#7c4dff":"rgba(124,77,255,.3)")+';color:'+(sel?"#e0cfff":"#a78bfa")+';border-radius:8px;font-size:15px;font-weight:600;text-align:center;touch-action:manipulation;">'
    +(sel?"✓ ":"")+gmsEscapeHtml(c.name)
    +'</button>';
});
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:500px;">'
  +'<h3 style="margin-bottom:16px;font-size:16px;color:#d4a017;">キャストドリンク</h3>'
  +(cds===0
    ?'<div class="st" style="margin-bottom:10px;">'+(offDutyCastSelection&&posIsOp()?"休み":"キャストを選択")+'</div>'
     +'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;max-height:55vh;overflow-y:auto;">'+cb+'</div>'
     +offDutyCastButton()
    :'<div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:14px;padding:6px 14px;background:rgba(124,77,255,.2);border:1px solid rgba(124,77,255,.4);border-radius:20px;">'
     +'<span style="font-size:14px;color:#a78bfa;font-weight:600;">'+S.casts.find(c=>c.id===cdc)?.name+'</span>'
     +'<button class="btn" onclick="cds=0;rModal()" style="background:none;color:#666;font-size:12px;padding:0;">✕</button>'
     +'</div>'
     +'<div class="st" style="margin-bottom:10px;">ドリンクを選択</div>'
     +castDrinkMenuOptionsHtml(cdc)
  )
  +'<button class="btn" onclick="closeM()" style="margin-top:16px;width:100%;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#666;border-radius:6px;font-size:13px;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md&&md.startsWith("liquor_")&&s){
// 酒類カテゴリモーダル
const liquorKey=md.replace("liquor_","");
const liquorLabels={champagne:"シャンパン・ワイン",keepBottles:"キープボトル"};
const liquorCols={champagne:"#ffd700",keepBottles:"#f59e0b"};
const items=S.menus[liquorKey]||[];
const lbl=liquorLabels[liquorKey]||liquorKey;
const col=liquorCols[liquorKey]||"#aaa";
let btns="";
items.forEach(item=>{
  btns+='<button class="btn" data-iid="'+item.id+'" onclick="odq(this.dataset.iid)" style="padding:16px 8px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);color:#e8dcc8;border-radius:8px;font-size:14px;font-weight:600;text-align:center;touch-action:manipulation;">'+item.label+'<div style="font-size:12px;color:'+col+';margin-top:4px;">¥'+fmt(item.price)+'</div></button>';
});
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:500px;">'
  +'<h3 style="margin-bottom:4px;font-size:18px;color:'+col+';">'+lbl+'</h3>'
  +'<div style="font-size:12px;color:#666;margin-bottom:16px;">設定タブから追加・編集できます</div>'
  +(items.length
    ?'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;max-height:60vh;overflow-y:auto;margin-bottom:16px;">'+btns+'</div>'
    :'<div style="font-size:14px;color:#555;padding:20px;text-align:center;margin-bottom:16px;">メニュー未設定<br><span style="font-size:12px;">設定タブの「酒類」から追加してください</span></div>'
  )
  +'<button class="btn" onclick="closeM()" style="width:100%;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#666;border-radius:6px;font-size:13px;">閉じる</button>'
  +'</div></div>';
  }
  else if(md==="liquor-target"&&s&&qm){
const candidates=gmsBottleBackTargetCasts(s.items||[]);
const selectedIds=gmsUniqueStrings(qm.itemData?.backTargetCastIds||[]);
const eligibleIds=gmsBottleBackEligibleCastIds(s.items||[]);
const selectionComplete=gmsSameStringSet(selectedIds,eligibleIds);
let targetButtons="";
candidates.forEach(c=>{
  const selected=selectedIds.includes(String(c.id));
  targetButtons+='<button class="btn" data-cid="'+c.id+'" onclick="selectLiquorBackCast(this.dataset.cid)" style="padding:14px 8px;background:'+(selected?'rgba(212,160,23,.25)':'rgba(212,160,23,.1)')+';border:1px solid '+(selected?'#d4a017':'rgba(212,160,23,.3)')+';color:#d4a017;border-radius:7px;font-size:14px;font-weight:700;text-align:center;touch-action:manipulation;">'+(selected?'✓ ':'')+c.name+'</button>';
});
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:500px;">'
  +'<h3 style="margin-bottom:4px;font-size:17px;color:#d4a017;">'+qm.label+'</h3>'
  +'<div style="font-size:12px;color:#666;margin-bottom:8px;">本指名・場内延長の売上対象キャスト全員を選択してください</div>'
  +'<div style="font-size:11px;color:#888;margin-bottom:16px;">複数対象の場合は人数で均等分配します。対象 '+eligibleIds.length+'名／現在 '+selectedIds.length+'名選択中</div>'
  +(candidates.length?'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;max-height:55vh;overflow-y:auto;">'+targetButtons+'</div>':'<div style="padding:18px;text-align:center;color:#b91c1c;font-size:13px;">選択できるキャストがいません。キャストを登録してから注文してください。</div>')
  +'<div style="display:grid;grid-template-columns:1fr 2fr;gap:8px;margin-top:14px;">'
  +'<button class="btn" onclick="closeM();qm=null;qv=1;" style="padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#666;border-radius:6px;font-size:13px;">キャンセル</button>'
  +'<button class="btn gbg" '+(selectionComplete?'onclick="confirmLiquorBackCasts()"':'disabled')+' style="padding:10px;border-radius:6px;font-size:14px;font-weight:800;'+(selectionComplete?'':'opacity:.45;')+'">数量選択へ</button>'
  +'</div>'
  +'</div></div>';
  }
  else if(md==="ext"&&s){
    h=extensionModalHtml(s);
  }
  else if(md==="sc-add"&&s){
    h=singleChargeModalHtml(s);
  }
  else if(md==="room"&&s){
const existingRoom=roomTypeFromItem(POS_CHARGES.targetItems(s,chargeTargetId).find(POS_CHARGES.isRoom));
const roomBtn=(type,label,color,bg,border)=>{
  const selected=existingRoom===type;
  return '<button class="btn" onclick="md=\'room-'+type+'\';rModal()" style="padding:22px 10px;background:'+bg+';border:2px solid '+(selected?color:border)+';color:'+color+';border-radius:8px;font-size:17px;font-weight:700;text-align:center;touch-action:manipulation;">'+(selected?'✓ ':'')+label+'<div style="font-size:11px;margin-top:5px;opacity:.7;">'+roomMenuItems(type).length+'件設定</div></button>';
};
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:400px;">'
  +'<h3 style="margin-bottom:5px;font-size:17px;color:#d4a017;">室料</h3>'
  +chargeTargetSelect(s)
  +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">'
  +roomBtn("vip","VIP","#a78bfa","rgba(124,77,255,.15)","rgba(124,77,255,.35)")
  +roomBtn("karaoke","カラオケ","#38bdf8","rgba(56,189,248,.1)","rgba(56,189,248,.3)")
  +'</div>'
  +(existingRoom?'<div style="font-size:11px;color:#888;margin-top:12px;">現在: '+roomTypeLabel(existingRoom)+'室料</div>':'')
  +'<button class="btn" onclick="closeM()" style="margin-top:16px;font-size:12px;color:#555;background:none;width:100%;">キャンセル</button>'
  +'</div></div>';
  }
  else if((md==="room-vip"||md==="room-karaoke")&&s){
const roomType=md==="room-karaoke"?"karaoke":"vip";
const roomTarget=POS_CHARGES.groups(s).find(g=>g.id===chargeTargetId);
const roomGuests=roomTarget?roomTarget.parent.qty:s.guests;
const roomMenus=roomMenuItems(roomType);
const roomColor=roomType==="karaoke"?"#38bdf8":"#a78bfa";
const roomBg=roomType==="karaoke"?"rgba(56,189,248,.1)":"rgba(124,77,255,.15)";
const roomBorder=roomType==="karaoke"?"rgba(56,189,248,.3)":"rgba(124,77,255,.35)";
let roomButtons="";
roomMenus.forEach(item=>{
  const qty=roomType==="karaoke"?Math.max(1,Number(roomGuests)||1):1;
  roomButtons+='<button class="btn" data-room-type="'+roomType+'" data-room-id="'+item.id+'" onclick="addRoomCharge(this.dataset.roomType,this.dataset.roomId)" style="padding:15px 9px;background:'+roomBg+';border:1px solid '+roomBorder+';color:'+roomColor+';border-radius:7px;text-align:center;touch-action:manipulation;"><div style="font-weight:700;font-size:14px;">'+item.label+'</div><div style="font-size:13px;margin-top:5px;">¥'+fmt(item.price*qty)+'</div>'+(roomType==="karaoke"?'<div style="font-size:10px;margin-top:2px;opacity:.65;">¥'+fmt(item.price)+' × '+qty+'名</div>':'')+'</button>';
});
h='<div class="mo" onclick="md=\'room\';rModal()"><div class="mb" onclick="event.stopPropagation()" style="max-width:420px;">'
  +'<h3 style="margin-bottom:5px;font-size:17px;color:'+roomColor+';">'+roomTypeLabel(roomType)+'室料</h3>'
  +chargeTargetSelect(s)
  +'<div style="font-size:12px;color:#666;margin-bottom:16px;">'+(roomType==="karaoke"?roomGuests+'名分':'一組分')+'</div>'
  +(roomMenus.length?'<div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;">'+roomButtons+'</div>':'<div style="padding:22px 10px;text-align:center;color:#666;font-size:13px;border:1px solid rgba(255,255,255,.08);border-radius:7px;">設定タブで'+roomTypeLabel(roomType)+'室料を登録してください</div>')
  +'<button class="btn" onclick="md=\'room\';rModal()" style="margin-top:16px;font-size:12px;color:#777;background:none;width:100%;">← 種類選択へ戻る</button>'
  +'</div></div>';
  }
  else if(md==="fd"&&s){
let fb='<div style="display:grid;grid-template-columns:1fr;gap:8px;">';
FREE_DRINK_OPTIONS.forEach(o=>{const priceText=o.price===0?"\u00a50":"\u00a5"+fmt(o.price)+" / "+o.minutes+"\u5206";fb+='<button class="btn" onclick="selectFreeDrink('+o.minutes+','+o.price+')" style="padding:14px 12px;background:rgba(0,180,255,.1);border:1px solid rgba(0,180,255,.3);color:#38bdf8;border-radius:6px;text-align:left;touch-action:manipulation;"><div style="font-weight:700;font-size:14px;">'+o.label+'</div><div style="font-size:12px;margin-top:4px;color:#8bdcff;">'+priceText+'</div></button>';});
fb+='</div>';
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:380px;"><h3 style="margin-bottom:16px;font-size:16px;color:#38bdf8;">\u30d5\u30ea\u30fc\u30c9\u30ea\u30f3\u30af</h3>'+fb+'<button class="btn" onclick="closeM()" style="margin-top:16px;font-size:12px;color:#555;background:none;width:100%;">\u30ad\u30e3\u30f3\u30bb\u30eb</button></div></div>';
  }
  else if(md==="qty"&&qm){
const btnSzQ=isBig?"50px":"44px";const fszQ=isBig?"18px":"16px";
const qtyUnit=qm.unitLabel||"個";const qtyLabel=qm.qtyLabel||"個数を選択";const qtyConfirm=qm.confirmLabel||"追加する";
let qbs="";[1,2,3,4,5,6,7,8].forEach(n=>{qbs+='<button class="btn" data-qbtn="'+n+'" onclick="updateQtyDisplay('+n+')" style="width:'+btnSzQ+';height:'+btnSzQ+';border-radius:6px;font-weight:700;font-size:'+fszQ+';background:'+(qv===n?"linear-gradient(135deg,#b8960c,#e8c84a)":"rgba(255,255,255,.06)")+';color:'+(qv===n?"#1a1200":"#e8dcc8")+';touch-action:manipulation;">'+n+'</button>';});
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:360px;">'
  +'<h3 style="margin-bottom:16px;font-size:15px;color:#d4a017;">'+qm.label+'</h3>'
  +'<div class="st">'+qtyLabel+'</div>'
  +'<div style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;">'+qbs+'</div>'
  +'<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">'
  +'<button class="btn" onclick="updateQtyDisplay(Math.max(1,qv-1))" style="width:44px;height:44px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);color:#e8dcc8;font-size:22px;border-radius:6px;touch-action:manipulation;">−</button>'
  +'<input type="number" inputmode="numeric" min="1" id="qty-inp" class="ip" style="text-align:center;font-size:20px;font-weight:700;" value="'+qv+'" oninput="updateQtyDisplay(this.value)"/>'
  +'<button class="btn" onclick="updateQtyDisplay(qv+1)" style="width:44px;height:44px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);color:#e8dcc8;font-size:22px;border-radius:6px;touch-action:manipulation;">＋</button>'
  +'</div>'
  +'<div id="qty-preview" style="text-align:center;margin-bottom:16px;"><span style="font-size:13px;color:#888;">'+qv+qtyUnit+' × ¥'+fmt(qm.price)+' = </span><span style="font-size:18px;font-weight:700;color:#d4a017;">¥'+fmt(qv*qm.price)+'</span></div>'
  +'<button class="btn gbg" onclick="confQty()" style="width:100%;padding:13px;font-weight:700;font-size:15px;border-radius:6px;touch-action:manipulation;">'+qtyConfirm+'</button>'
  +'<button class="btn" onclick="closeM();qv=1;" style="width:100%;margin-top:8px;padding:9px;font-size:13px;color:#555;background:none;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md==="banai-ext-cast"&&s){
// 場内延長: このテーブルの場内指名キャスト一覧を複数選択
const banaiCids=s.banaiShimeis||[];
let cb="";
banaiCids.forEach(cid=>{
  const c=S.casts.find(c=>c.id===cid);if(!c)return;
  const sel=banaiExtCastIds.includes(cid);
  cb+='<button class="btn" data-cid="'+c.id+'" onclick="toggleBanaiExtCast(parseInt(this.dataset.cid))" style="padding:16px 12px;background:'+(sel?"rgba(255,165,0,.3)":"rgba(255,165,0,.08)")+';border:1px solid '+(sel?"rgba(255,165,0,.8)":"rgba(255,165,0,.3)")+';color:'+(sel?"#ffd066":"#ffa500")+';border-radius:6px;font-size:15px;font-weight:700;text-align:center;touch-action:manipulation;">'+(sel?"✓ ":"")+c.name+'<div style="font-size:10px;opacity:.7;margin-top:4px;">'+(sel?"選択中":"タップで選択")+'</div></button>';
});
if(!cb)cb='<div style="font-size:13px;color:#555;padding:16px;text-align:center;">場内指名キャストなし</div>';
const selCount=banaiExtCastIds.length;
const confirmDisabled=selCount===0;
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:440px;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:#ffa500;">場内延長 — キャスト選択</h3>'
  +'<div style="font-size:12px;color:#666;margin-bottom:16px;">延長売上を帰属させるキャストを選択（複数可）</div>'
  +'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin-bottom:14px;">'+cb+'</div>'
  +(selCount>0?'<div style="font-size:12px;color:#ffa500;margin-bottom:10px;padding:6px 10px;background:rgba(255,165,0,.08);border-radius:4px;">'+selCount+'名選択中（延長売上を均等分配）</div>':"")
  +'<button class="btn" onclick="confirmBanaiExtCasts()" '+(confirmDisabled?'disabled style="opacity:.35;cursor:default;"':"")+' style="width:100%;padding:12px;background:rgba(255,165,0,.15);border:1px solid rgba(255,165,0,.4);color:#ffa500;border-radius:6px;font-size:14px;font-weight:700;touch-action:manipulation;">延長時間を選択 →</button>'
  +'<button class="btn" onclick="banaiExtCastIds=[];closeM()" style="width:100%;margin-top:8px;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#888;border-radius:4px;font-size:13px;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md==="banai"&&s){
const al=(s?.items||[]).filter(i=>i.isBanaiShimei);
let alh="";
if(al.length){alh='<div style="margin-bottom:12px;padding:10px 12px;background:rgba(74,222,128,.06);border:1px solid rgba(74,222,128,.15);border-radius:6px;"><div style="font-size:10px;color:#4ade80;letter-spacing:.1em;margin-bottom:6px;">追加済み</div><div style="display:flex;flex-wrap:wrap;gap:6px;">';al.forEach(i=>{alh+='<span style="background:rgba(74,222,128,.15);border:1px solid rgba(74,222,128,.3);border-radius:20px;padding:3px 10px;font-size:12px;color:#4ade80;">'+(S.casts.find(c=>c.id===i.castId)?.name||i.label)+'</span>';});alh+='</div></div>';}
let cb="";castOrderCandidates().forEach(c=>{
  const isHon=(s.items||[]).some(i=>i.isHonShimei&&String(i.castId)===String(c.id));
  const added=(s.items||[]).some(i=>i.isBanaiShimei&&String(i.castId)===String(c.id));
  cb+='<button class="btn" data-cid="'+gmsEscapeHtml(c.id)+'" '+(isHon||added?'disabled':'onclick="event.stopPropagation();addBanai(this.dataset.cid)"')+' style="padding:12px 8px;border:1px solid #94a3b8;border-radius:6px;font-size:14px;">'+gmsEscapeHtml(c.name)+(isHon?'（本指名）':added?'（追加済み）':'')+'</button>';
});
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:500px;"><h3 style="margin-bottom:4px;font-size:16px;color:#4ade80;">場内指名'+(offDutyCastSelection&&posIsOp()?'：休み':'')+'</h3><div style="font-size:12px;color:#666;margin-bottom:16px;">¥'+fmt(BANAI_SHIMEI_PRICE)+'/名</div>'+alh+'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;max-height:50vh;overflow:auto;">'+cb+'</div>'+offDutyCastButton()+'<button class="btn" onclick="closeM()" style="margin-top:16px;width:100%;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#888;border-radius:4px;font-size:13px;">閉じる</button></div></div>';
  }
  else if(md&&String(md).indexOf("ci-")===0){
const tl=S.tables.find(t=>t.id===at)?.label||"";
const titleColor="#d4a017";
const head='<div class="mo" onclick="cancelCheckin()"><div class="mb" onclick="event.stopPropagation()" style="max-width:520px;"><h3 style="font-size:17px;color:'+titleColor+';margin-bottom:4px;">'+tl+' &#12481;&#12455;&#12483;&#12463;&#12452;&#12531;</h3>';
const foot='<button class="btn" '+(checkinBusy?'disabled':'onclick="cancelCheckin()"')+' style="margin-top:12px;width:100%;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#888;border-radius:4px;font-size:13px;touch-action:manipulation;'+(checkinBusy?'opacity:.45;':'')+'">&#12461;&#12515;&#12531;&#12475;&#12523;</button></div></div>';
if(md==="ci-guests"){
  let body='<div style="font-size:12px;color:#666;margin-bottom:14px;">&#20154;&#25968;&#12434;&#36984;&#25246;</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(62px,1fr));gap:8px;">';
  [1,2,3,4,5,6,7,8,9,10,11,12].forEach(n=>{body+='<button class="btn" onclick="ciSetGuests('+n+')" style="height:48px;border-radius:8px;font-size:17px;font-weight:900;background:rgba(212,160,23,.12);border:1px solid rgba(212,160,23,.3);color:#d4a017;touch-action:manipulation;">'+n+'</button>';});
  body+='</div><div style="display:flex;gap:8px;margin-top:10px;"><input id="ci-guests-custom" type="number" inputmode="numeric" min="1" max="99" class="ip" placeholder="&#12381;&#12398;&#20182;" style="flex:1;font-size:16px;"><button class="btn gbg" onclick="ciSetGuests(document.getElementById(\'ci-guests-custom\').value)" style="padding:10px 18px;font-weight:700;border-radius:6px;">OK</button></div>';
  h=head+body+foot;
}else if(md==="ci-set-type"){
  const normalCount=(S.menus.normalSets||[]).length;
  const specialCount=(S.menus.sets||[]).length;
  let body='<div style="font-size:12px;color:#666;margin-bottom:14px;">&#12475;&#12483;&#12488;&#31278;&#21029;&#12434;&#36984;&#25246;</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">';
  body+='<button class="btn" onclick="ciSelectSetType(\'normal\')" style="padding:18px 10px;border-radius:8px;background:rgba(212,160,23,.12);border:1px solid rgba(212,160,23,.32);color:#d4a017;font-weight:900;touch-action:manipulation;">&#36890;&#24120;&#12475;&#12483;&#12488;<div style="font-size:11px;color:#888;margin-top:5px;font-weight:500;">'+(normalCount?normalCount+'&#31278;':'&#26410;&#35373;&#23450;')+'</div></button>';
  body+='<button class="btn" onclick="ciSelectSetType(\'special\')" style="padding:18px 10px;border-radius:8px;background:rgba(124,77,255,.12);border:1px solid rgba(124,77,255,.32);color:#a78bfa;font-weight:900;touch-action:manipulation;">&#29305;&#21029;&#12475;&#12483;&#12488;<div style="font-size:11px;color:#888;margin-top:5px;font-weight:500;">'+(specialCount?specialCount+'&#31278;':'&#26410;&#35373;&#23450;')+'</div></button>';
  body+='</div><button class="btn" onclick="ciGo(\'ci-guests\')" style="width:100%;padding:10px;margin-top:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#888;border-radius:4px;">&#25147;&#12427;</button>';
  h=head+body+foot;
}else if(md==="ci-set"){
  const isNormal=ci.setType==="normal";
  const menus=isNormal?(S.menus.normalSets||[]):(S.menus.sets||[]);
  const setLabel=isNormal?'&#36890;&#24120;&#12475;&#12483;&#12488;':'&#29305;&#21029;&#12475;&#12483;&#12488;';
  let body='<div style="font-size:12px;color:#666;margin-bottom:14px;">'+setLabel+'&#12434;&#36984;&#25246;</div><div style="max-height:58vh;overflow-y:auto;">';
  menus.forEach(m=>{body+='<button class="btn" data-sid="'+m.id+'" onclick="ciSelectSet(this.dataset.sid)" style="width:100%;margin-bottom:8px;padding:14px 16px;text-align:left;display:flex;justify-content:space-between;gap:10px;border-radius:6px;background:rgba(212,160,23,.1);border:1px solid rgba(212,160,23,.3);color:#e8dcc8;touch-action:manipulation;"><span>'+m.label+'</span><span style="color:#d4a017;white-space:nowrap;">&#165;'+fmt(m.price)+' / '+m.minutes+'&#20998;</span></button>';});
  if(!menus.length)body+='<div style="font-size:13px;color:#555;padding:18px;text-align:center;">&#12513;&#12491;&#12517;&#12540;&#26410;&#35373;&#23450;</div>';
  body+='</div><button class="btn" onclick="ciGo(\'ci-set-type\')" style="width:100%;padding:10px;margin-top:8px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#888;border-radius:4px;">&#25147;&#12427;</button>';
  h=head+body+foot;
}else if(md==="ci-time"){
  if(!etv)etv=roundHHMM(5);
  let body='<div style="font-size:12px;color:#666;margin-bottom:14px;">&#20837;&#24215;&#26178;&#21051;&#12434;&#36984;&#25246;</div><div style="display:flex;align-items:center;gap:8px;">';
  body+='<button class="btn" onclick="etv=adjustHHMM(etv||roundHHMM(5),-5);rModal()" style="width:46px;height:46px;font-size:18px;font-weight:900;border-radius:8px;background:rgba(255,255,255,.08);color:#ccc;">-</button>';
  body+='<input type="time" step="300" class="ip" value="'+etv+'" onchange="etv=this.value" style="flex:1;height:46px;font-size:20px;text-align:center;">';
  body+='<button class="btn" onclick="etv=adjustHHMM(etv||roundHHMM(5),5);rModal()" style="width:46px;height:46px;font-size:18px;font-weight:900;border-radius:8px;background:rgba(255,255,255,.08);color:#ccc;">+</button></div>';
  body+='<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;">';[-30,-15,-10,-5,5,10,15,30].forEach(d=>{body+='<button class="btn" onclick="etv=adjustHHMM(etv||roundHHMM(5),'+d+');rModal()" style="flex:1;min-width:48px;padding:7px 4px;font-size:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#aaa;border-radius:6px;">'+(d>0?'+':'')+d+'</button>';});body+='</div>';
  body+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;"><button class="btn" onclick="ciGo(\'ci-set\')" style="padding:10px;background:rgba(255,255,255,.04);color:#888;border-radius:4px;">&#25147;&#12427;</button><button class="btn gbg" onclick="ciGo(\'ci-hon\')" style="padding:10px;font-weight:700;border-radius:4px;">&#27425;&#12408;</button></div>';
  h=head+body+foot;
}else if(md==="ci-hon"){
  let body='<div style="font-size:12px;color:#666;margin-bottom:14px;">&#26412;&#25351;&#21517;&#12461;&#12515;&#12473;&#12488;&#12434;&#36984;&#25246;&#65288;&#12394;&#12375;&#12391;&#12418;&#21487;&#65289;</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;max-height:50vh;overflow-y:auto;">';
  sc().forEach(c=>{const sel=ci.honShimeis.includes(c.id);body+='<button class="btn" data-cid="'+c.id+'" onclick="ciToggleHon(this.dataset.cid)" style="padding:13px 8px;border-radius:6px;font-size:14px;background:'+(sel?'rgba(212,160,23,.22)':'rgba(124,77,255,.1)')+';border:1px solid '+(sel?'#d4a017':'rgba(124,77,255,.3)')+';color:'+(sel?'#d4a017':'#a78bfa')+';touch-action:manipulation;">'+(sel?'&#10003; ':'')+c.name+'</button>';});
  body+='</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;"><button class="btn" onclick="ciGo(\'ci-time\')" style="padding:10px;background:rgba(255,255,255,.04);color:#888;border-radius:4px;">&#25147;&#12427;</button><button class="btn gbg" onclick="ciAfterHon()" style="padding:10px;font-weight:700;border-radius:4px;">&#27425;&#12408;</button></div>';
  h=head+body+foot;
}else if(md==="ci-douhan"){
  const douhanIds=gmsUniqueStrings(ci.douhanCastIds||[]);
  let body='<div style="font-size:12px;color:#666;margin-bottom:5px;">同伴したキャストを複数選択できます（同伴なしも可）</div><div style="font-size:11px;color:#888;margin-bottom:14px;">選択したキャスト1名につき同伴料を1本登録します。現在 '+douhanIds.length+'名／'+douhanIds.length+'本</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;">';
  body+='<button class="btn" onclick="ciSetDouhanCast(\'\')" style="padding:14px 8px;border-radius:7px;background:'+(!ci.douhan?'rgba(255,255,255,.12)':'rgba(255,255,255,.04)')+';border:1px solid '+(!ci.douhan?'#94a3b8':'rgba(255,255,255,.1)')+';color:#aaa;font-weight:700;">'+(!ci.douhan?'&#10003; ':'')+'同伴なし</button>';
  ci.honShimeis.forEach(cid=>{const c=sc().find(c=>String(c.id)===String(cid));if(!c)return;const sel=douhanIds.includes(String(cid));body+='<button class="btn" data-cid="'+c.id+'" onclick="ciSetDouhanCast(this.dataset.cid)" style="padding:14px 8px;border-radius:7px;background:'+(sel?'rgba(212,160,23,.22)':'rgba(124,77,255,.1)')+';border:1px solid '+(sel?'#d4a017':'rgba(124,77,255,.3)')+';color:'+(sel?'#d4a017':'#a78bfa')+';font-weight:800;">'+(sel?'&#10003; ':'')+c.name+'</button>';});
  body+='</div>';
  body+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;"><button class="btn" onclick="ciGo(\'ci-hon\')" style="padding:10px;background:rgba(255,255,255,.04);color:#888;border-radius:4px;">&#25147;&#12427;</button><button class="btn gbg" onclick="ciAfterDouhan()" style="padding:10px;font-weight:700;border-radius:4px;">&#27425;&#12408;</button></div>';
  h=head+body+foot;
}else if(md==="ci-single"){
  const sel=!!ci.single;
  let body='<div style="font-size:12px;color:#666;margin-bottom:14px;">&#12471;&#12531;&#12464;&#12523;&#12481;&#12515;&#12540;&#12472;&#65288;&#20219;&#24847;&#65289;</div>';
  body+='<button class="btn" onclick="ciSetSingle(!ci.single)" style="width:100%;padding:16px;font-weight:900;border-radius:8px;background:'+(sel?'rgba(212,160,23,.22)':'rgba(255,255,255,.05)')+';border:1px solid '+(sel?'#d4a017':'rgba(255,255,255,.1)')+';color:'+(sel?'#d4a017':'#aaa')+';touch-action:manipulation;">'+(sel?'&#10003; ':'')+'&#12471;&#12531;&#12464;&#12523;&#12481;&#12515;&#12540;&#12472;</button>';
  body+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;"><button class="btn" onclick="ciGo(\''+(ci.honShimeis.length?'ci-douhan':'ci-hon')+'\')" style="padding:10px;background:rgba(255,255,255,.04);color:#888;border-radius:4px;">&#25147;&#12427;</button><button class="btn gbg" onclick="ciAfterSingle()" style="padding:10px;font-weight:700;border-radius:4px;">&#27425;&#12408;</button></div>';
  h=head+body+foot;
}else if(md==="ci-note"){
  let body='<div style="font-size:12px;color:#666;margin-bottom:14px;">&#20633;&#32771;&#65288;&#20219;&#24847;&#65289;</div><input id="ci-note-input" class="ip" maxlength="40" value="'+(ci.note||'')+'" placeholder="&#20363;: VIP&#24076;&#26395;&#12394;&#12393;" oninput="ci.note=this.value" style="font-size:15px;margin-bottom:12px;">';
  body+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><button class="btn" '+(checkinBusy?'disabled':'onclick="ciGo(\''+(ci.guests===1?'ci-single':(ci.honShimeis.length?'ci-douhan':'ci-hon'))+'\')"')+' style="padding:10px;background:rgba(255,255,255,.04);color:#888;border-radius:4px;'+(checkinBusy?'opacity:.45;':'')+'">&#25147;&#12427;</button><button id="ci-start-btn" class="btn gbg" '+(checkinBusy?'disabled':'onclick="startSession()"')+' style="padding:10px;font-weight:900;border-radius:4px;'+(checkinBusy?'opacity:.55;cursor:not-allowed;':'')+'">'+(checkinBusy?'&#20445;&#23384;&#20013;...':'&#20837;&#24215;&#12473;&#12479;&#12540;&#12488;')+'</button></div>';
  h=head+body+foot;
}
  }
    else if(md==="setDetail"&&s){
const items=(s.items||[]).filter(isSetCatItem);
const delSt='width:26px;height:26px;border-radius:50%;background:rgba(255,80,80,.15);color:#ff6b6b;font-size:14px;flex-shrink:0;touch-action:manipulation;';
let rows=items.map(i=>{const lb=i.qty>1?i.label+" × "+i.qty:i.label;const editable=i.isSet||POS_CHARGES.isParent(i);return'<div class="ir set-detail-row"><span class="set-detail-label">'+chargeHtml(lb)+'</span><div class="set-detail-actions"><span>¥'+fmt(Math.abs(i.price*(i.qty||1)))+'</span>'+(editable?'<button class="btn set-price-edit" data-iid="'+chargeHtml(i.id)+'" onclick="openSetPrice(this.dataset.iid)" title="セット料金を訂正" aria-label="'+chargeHtml(i.label)+'の料金訂正">料金訂正</button>':'')+(posIsOp()&&CAST_DRINK_CHANGE.isBanai(i)?'<button type="button" class="btn drink-change-open" data-iid="'+chargeHtml(i.id)+'" onclick="openBanaiOrderChange(this.dataset.iid)" aria-label="'+chargeHtml(i.label)+'の順番変更">順番変更</button>':'')+'<button class="btn" data-iid="'+chargeHtml(i.id)+'" onclick="remItemDetail(this.dataset.iid)" style="'+delSt+'">×</button></div></div>';}).join("");
if(!rows)rows='<div style="font-size:12px;color:#444;padding:8px 0;">なし</div>';
const onIds=getOndutyIds();const cols2='repeat(auto-fill,minmax(110px,1fr))';
const _scP=singleChargePrice();
let addBtns='<button class="menu-btn" onclick="om(\'add-set\')" style="background:rgba(212,160,23,.12);border-color:rgba(212,160,23,.35);color:#d4a017;">人数追加</button>';
addBtns+='<button class="menu-btn" onclick="om(\'add-hon\')" style="background:rgba(212,160,23,.12);border-color:rgba(212,160,23,.35);color:#d4a017;">本指名追加<br><small>¥'+fmt(HON_SHIMEI_PRICE)+'</small></button>';
if(onIds.size>0)addBtns+='<button class="menu-btn" onclick="om(\'banai\')" style="background:rgba(80,200,120,.1);border-color:rgba(80,200,120,.3);color:#4ade80;">場内指名<br><small>¥'+fmt(BANAI_SHIMEI_PRICE)+'</small></button>';
addBtns+='<button class="menu-btn" onclick="openChargeTarget(\'sc-add\')" style="background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.15);color:#ccc;">SC追加<br><small>¥'+fmt(_scP)+'</small></button>';
addBtns+='<button class="menu-btn" onclick="tryExt()" style="background:rgba(255,165,0,.1);border-color:rgba(255,165,0,.3);color:#ffa500;">延長<br><small>30/60分</small></button>';
addBtns+='<button class="menu-btn" onclick="openChargeTarget(\'room\')" style="background:rgba(124,77,255,.12);border-color:rgba(124,77,255,.3);color:#a78bfa;">室料<br><small>VIP / カラオケ</small></button>';
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:500px;">'
  +'<h3 style="margin-bottom:12px;font-size:16px;color:#d4a017;">セット</h3>'
  +'<div class="charge-breakdown">滞在 '+s.guests+'名 / 来店累計 '+gmsGuestCount(s)+'名</div>'
  +(POS_CHARGES.blockState(s).conflicts.length?'<div class="charge-error">SCの対象時間に重複があります。金額変更なし・要確認</div>':'')
  +'<div style="max-height:35vh;overflow-y:auto;margin-bottom:12px;">'+rows+'</div>'
  +setChangesHtml(s)
  +'<div class="st" style="margin-bottom:8px;">追加</div>'
  +'<div style="display:grid;grid-template-columns:'+cols2+';gap:8px;margin-bottom:14px;">'+addBtns+'</div>'
  +'<button class="btn" onclick="closeM()" style="width:100%;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#666;border-radius:6px;font-size:13px;">閉じる</button>'
  +'</div></div>';
  }
  else if(md==="guestDetail"&&s){
const items=(s.items||[]).filter(isGuestCatItem);
const delSt='width:26px;height:26px;border-radius:50%;background:rgba(255,80,80,.15);color:#ff6b6b;font-size:14px;flex-shrink:0;touch-action:manipulation;';
let rows=items.map(i=>{const lb=i.qty>1?i.label+" × "+i.qty:i.label;return'<div class="ir" style="min-height:36px;gap:4px;"><span style="flex:1;color:#ccc;font-size:13px;line-height:1.4;">'+lb+'</span><div style="display:flex;align-items:center;gap:5px;flex-shrink:0;"><span style="color:#38bdf8;font-size:13px;font-weight:600;">¥'+fmt(Math.abs(i.price*(i.qty||1)))+'</span><button class="btn" data-iid="'+i.id+'" onclick="remItemDetail(this.dataset.iid)" style="'+delSt+'">×</button></div></div>';}).join("");
if(!rows)rows='<div style="font-size:12px;color:#444;padding:8px 0;">なし</div>';
const cols2='repeat(auto-fill,minmax(110px,1fr))';
let addBtns='<button class="menu-btn" onclick="ofdq()" style="background:rgba(0,180,255,.1);border-color:rgba(0,180,255,.3);color:#38bdf8;">\u30d5\u30ea\u30fc\u30c9\u30ea\u30f3\u30af<br><small>60/30/0\u5186</small></button>';
(S.menus.drinks||[]).forEach(d=>{addBtns+='<button class="menu-btn" data-did="'+d.id+'" onclick="odq(this.dataset.did)">'+d.label+'<br><small>¥'+fmt(d.price)+'</small></button>';});
addBtns+='<button class="menu-btn" onclick="om(\'gcu\')" style="background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.12);color:#aaa;">カスタム<br><small>金額追加</small></button>';
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:500px;">'
  +'<h3 style="margin-bottom:12px;font-size:16px;color:#38bdf8;">ゲストオーダー</h3>'
  +'<div style="max-height:35vh;overflow-y:auto;margin-bottom:12px;">'+rows+'</div>'
  +'<div class="st" style="margin-bottom:8px;">追加</div>'
  +'<div style="display:grid;grid-template-columns:'+cols2+';gap:8px;margin-bottom:14px;">'+addBtns+'</div>'
  +'<button class="btn" onclick="closeM()" style="width:100%;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#666;border-radius:6px;font-size:13px;">閉じる</button>'
  +'</div></div>';
  }
  else if(md==="castDrinkChange"&&s){h=castDrinkChangeHtml();}
  else if(md==="castDetail"&&s){
const items=(s.items||[]).filter(isCastCatItem);
const delSt='width:26px;height:26px;border-radius:50%;background:rgba(255,80,80,.15);color:#ff6b6b;font-size:14px;flex-shrink:0;touch-action:manipulation;';
let rows=items.map(i=>{const lb=i.qty>1?i.label+" × "+i.qty:i.label;return'<div class="ir cast-detail-row"><span class="cast-detail-label">'+chargeHtml(lb)+'</span><div class="cast-detail-actions"><span style="color:#a78bfa;font-size:13px;font-weight:600;">¥'+fmt(Math.abs(i.price*(i.qty||1)))+'</span>'+(posIsOp()&&CAST_DRINK_CHANGE.isDrink(i)?'<button type="button" class="btn drink-change-open" data-iid="'+chargeHtml(i.id)+'" onclick="openCastDrinkEdit(this.dataset.iid)">変更</button>':'')+'<button class="btn" data-iid="'+chargeHtml(i.id)+'" onclick="remItemDetail(this.dataset.iid)" style="'+delSt+'">×</button></div></div>';}).join("");
if(!rows)rows='<div style="font-size:12px;color:#444;padding:8px 0;">なし</div>';
const onIds=getOndutyIds();const cols2='repeat(auto-fill,minmax(110px,1fr))';
const champItems2=S.menus.champagne||[];
const keepBottleItems=S.menus.keepBottles||[];
const castPresets=S.menus.castCustomItems||[];
let addBtns='<button class="menu-btn" onclick="om(\'liquor_champagne\')" style="background:rgba(255,215,0,.12);border-color:rgba(255,215,0,.35);color:#ffd700;">シャンパン・ワイン<br><small>'+(champItems2.length?champItems2.length+'種':'未設定')+'</small></button>';
addBtns+='<button class="menu-btn" onclick="om(\'liquor_keepBottles\')" style="background:rgba(245,158,11,.12);border-color:rgba(245,158,11,.35);color:#f59e0b;">キープボトル<br><small>'+(keepBottleItems.length?keepBottleItems.length+'種':'未設定')+'</small></button>';
if(onIds.size>0)addBtns+='<button class="menu-btn" onclick="om(\'cd\')" style="background:rgba(124,77,255,.15);border-color:rgba(124,77,255,.35);color:#a78bfa;">キャストDrink<br><small>各種</small></button>';
castPresets.forEach(cp=>{addBtns+='<button class="menu-btn" data-cpid="'+cp.id+'" onclick="addCastCustomItem(this.dataset.cpid)" style="background:rgba(167,139,250,.1);border-color:rgba(167,139,250,.25);color:#c4b5fd;">'+cp.label+'<br><small>¥'+fmt(cp.price)+'</small></button>';});
addBtns+='<button class="menu-btn" onclick="om(\'cu\')" style="background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.12);color:#aaa;">カスタム<br><small>金額追加</small></button>';
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:500px;">'
  +'<h3 style="margin-bottom:12px;font-size:16px;color:#a78bfa;">キャストオーダー</h3>'
  +'<div style="max-height:35vh;overflow-y:auto;margin-bottom:12px;">'+rows+'</div>'
  +'<div class="st" style="margin-bottom:8px;">追加</div>'
  +'<div style="display:grid;grid-template-columns:'+cols2+';gap:8px;margin-bottom:14px;">'+addBtns+'</div>'
  +'<button class="btn" onclick="closeM()" style="width:100%;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#666;border-radius:6px;font-size:13px;">閉じる</button>'
  +'</div></div>';
  }

  else if(md==="et"&&s&&entryTimeBusy){
h='<div class="mo" onclick="event.stopPropagation()"><div class="mb" onclick="event.stopPropagation()" style="max-width:360px;">'
  +'<div role="status" aria-live="polite" style="padding:28px 0;text-align:center;">'
  +'<span class="tc-save-spinner" aria-hidden="true"></span>'
  +'<div style="margin-top:12px;">入店時刻と付け回し履歴を保存中...</div>'
  +'</div></div></div>';
  }
  else if(md==="et"&&s){
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:360px;">'
  +'<h3 style="margin-bottom:8px;font-size:16px;color:#d4a017;">入店時刻を変更</h3>'
  +'<div style="font-size:12px;color:#888;margin-bottom:12px;">現在: '+new Date(s.startTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"})+'</div>'
  +'<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">'
  +'<button class="btn" onclick="etv=adjustHHMM(etv,-5);document.getElementById(\'eti\').value=etv" style="width:48px;height:48px;font-size:20px;font-weight:700;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#ccc;border-radius:8px;touch-action:manipulation;">−</button>'
  +'<input type="time" class="ip" id="eti" step="300" value="'+etv+'" onchange="etv=this.value" style="flex:1;font-size:22px;text-align:center;height:48px;padding:0;"/>'
  +'<button class="btn" onclick="etv=adjustHHMM(etv,5);document.getElementById(\'eti\').value=etv" style="width:48px;height:48px;font-size:20px;font-weight:700;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#ccc;border-radius:8px;touch-action:manipulation;">＋</button>'
  +'</div>'
  +'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">'
  +(()=>{let btns="";[-30,-15,-10,-5,5,10,15,30].forEach(d=>{const lbl=(d>0?"+":"")+d+"分";btns+='<button class="btn" onclick="etv=adjustHHMM(etv,'+d+');document.getElementById(\'eti\').value=etv" style="flex:1;min-width:44px;padding:7px 2px;font-size:11px;font-weight:700;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#aaa;border-radius:6px;touch-action:manipulation;">'+lbl+'</button>';});return btns;})()
  +'</div>'
  +'<div style="font-size:11px;color:#666;margin-bottom:14px;">※セット終了予定時刻も自動で更新されます</div>'
  +'<div style="display:flex;gap:10px;">'
  +'<button class="btn gbg" onclick="applyET()" style="flex:1;padding:12px;font-weight:700;font-size:14px;border-radius:4px;touch-action:manipulation;">変更する</button>'
  +'<button class="btn" onclick="closeM()" style="flex:1;padding:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:4px;">キャンセル</button>'
  +'</div></div></div>';
  }
  else if(md==="editpay"){
const eh=S.history.find(x=>x.id===editPayHid);
if(!eh){h='<div class="mo" onclick="closeM()"><div class="mb">エラー</div></div>';}
else{
  // 既存splitsまたはlegacy payMethodから初期値生成
  const initSplits=eh.splits&&eh.splits.length>0
    ?eh.splits
    :[{method:eh.payMethod||"cash",amount:eh.total}];
  let epRows="";
  initSplits.forEach(sp=>{
    epRows+='<div class="editpay-row" data-method="'+(sp.method||"cash")+'" style="display:flex;gap:6px;align-items:center;margin-bottom:8px;flex-wrap:wrap;">';
    epRows+='<button class="btn ep-method-btn" data-m="cash" onclick="epToggleMethod(this,\'cash\')" style="width:52px;padding:8px 4px;border-radius:6px;font-size:11px;font-weight:700;background:'+(sp.method==="cash"?"linear-gradient(135deg,#b8960c,#e8c84a)":"rgba(255,255,255,.06)")+';border:2px solid '+(sp.method==="cash"?"#b8960c":"rgba(255,255,255,.1)")+';color:'+(sp.method==="cash"?"#1a1200":"#666")+';touch-action:manipulation;">現金</button>';
    epRows+='<button class="btn ep-method-btn" data-m="card" onclick="epToggleMethod(this,\'card\')" style="width:52px;padding:8px 4px;border-radius:6px;font-size:11px;font-weight:700;background:'+(sp.method==="card"?"rgba(56,189,248,.2)":"rgba(255,255,255,.06)")+';border:2px solid '+(sp.method==="card"?"#38bdf8":"rgba(255,255,255,.1)")+';color:'+(sp.method==="card"?"#38bdf8":"#666")+';touch-action:manipulation;">カード</button>';
    epRows+='<input type="number" inputmode="numeric" class="ip editpay-amt" value="'+sp.amount+'" style="width:110px;font-size:16px;font-weight:700;"/>';
    epRows+='<button class="btn" onclick="this.closest(\'.editpay-row\').remove()" style="width:28px;height:28px;border-radius:50%;background:rgba(255,80,80,.15);color:#ff6b6b;font-size:14px;touch-action:manipulation;">×</button>';
    epRows+='</div>';
  });
  h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:460px;">'
    +'<h3 style="margin-bottom:4px;font-size:16px;color:#38bdf8;">支払記録を変更</h3>'
    +'<div style="font-size:12px;color:#666;margin-bottom:14px;">'+eh.tableLabel+' &nbsp;合計 '+pAmt(eh.total)+'</div>'
    +'<div class="st" style="margin-bottom:8px;">支払い内訳 <span style="font-size:11px;color:#666;font-weight:400;">現=現金 カ=カード</span></div>'
    +'<div id="editpay-rows">'+epRows+'</div>'
    +'<button class="btn" onclick="epAddRow()" style="width:100%;padding:8px;margin-bottom:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:4px;font-size:13px;touch-action:manipulation;">＋ 支払いを追加</button>'
    +'<div style="display:flex;gap:8px;">'
    +'<button class="btn gbg" onclick="saveHistPay()" style="flex:2;padding:12px;font-size:14px;font-weight:700;border-radius:6px;touch-action:manipulation;">保存する</button>'
    +'<button class="btn" onclick="closeM()" style="flex:1;padding:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:4px;">キャンセル</button>'
    +'</div></div></div>';
}
  }
  else if(md==="shift"){
// 出勤・退勤登録モーダル
const isIn=shiftMd.mode==="in";
const title=isIn?"出勤登録":"退勤登録";
const onduty=getOnduty();
if(shiftMd.step==="cast"){
  let castBtns="";
  let correctionGuide="";
  if(isIn){
    const onIds=new Set(onduty.map(sh=>String(sh.castId)));
    const doneIds=new Set(Object.values(S.shifts||{}).filter(sh=>sh.clockOut).map(sh=>String(sh.castId)));
    if(doneIds.size)correctionGuide='<p style="font-size:12px;color:#aaa;line-height:1.5;margin:12px 0 0;">誤って退勤を登録した場合は、出勤管理の「退勤済み」から「退勤取消」を選んでください。</p>';
    sc().forEach(c=>{
      const castId=String(c.id);
      const status=onIds.has(castId)?"出勤中":doneIds.has(castId)?"退勤済み":"";
      castBtns+='<button class="btn" '+(status?"disabled":"")+' data-cid="'+gmsEscapeHtml(castId)+'" onclick="shiftMd.castId=this.dataset.cid;shiftMd.step=\'time\';shiftMd.time=roundHHMM(15);rModal()" style="padding:14px 8px;background:'+(status?"rgba(255,255,255,.02)":"rgba(74,222,128,.08)")+';border:2px solid '+(status?"rgba(255,255,255,.06)":"rgba(74,222,128,.3)")+';color:'+(status?"#444":"#e8dcc8")+';border-radius:8px;font-size:14px;font-weight:700;text-align:center;cursor:'+(status?"not-allowed":"pointer")+';touch-action:manipulation;">'
        +'<div style="font-size:15px;margin-bottom:3px;">'+c.name+'</div>'
        +(status?'<div style="font-size:10px;color:#aaa;">'+status+'</div>':'<div style="font-size:10px;color:#4ade8077;">タップして選択</div>')
        +'</button>';
    });
  } else {
    // 退勤：出勤中のキャスト一覧
    if(!onduty.length){
      castBtns='<div style="color:#555;font-size:13px;padding:12px 0;">出勤中のキャストはいません</div>';
    } else {
      onduty.forEach(sh=>{
        const inT=new Date(sh.clockIn).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
        castBtns+='<button class="btn" data-sid="'+sh.id+'" onclick="shiftMd.shiftId=this.dataset.sid;shiftMd.step=\'time\';shiftMd.time=roundHHMM(15);rModal()" style="padding:14px 8px;background:rgba(255,80,80,.08);border:2px solid rgba(255,80,80,.3);color:#e8dcc8;border-radius:8px;font-size:14px;font-weight:700;text-align:center;touch-action:manipulation;">'
          +'<div style="font-size:15px;margin-bottom:3px;">'+sh.castName+'</div>'
          +'<div style="font-size:10px;color:#ff6b6b;">'+inT+'〜</div></button>';
      });
    }
  }
  h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:520px;">'
    +'<div style="display:flex;align-items:center;gap:10px;margin-bottom:20px;">'
    +'<div style="width:10px;height:10px;border-radius:50%;background:'+(isIn?"#4ade80":"#ff6b6b")+';">'
    +'</div>'
    +'<h3 style="font-size:18px;font-weight:700;color:'+(isIn?"#4ade80":"#ff6b6b")+';">'+title+'</h3>'
    +'</div>'
    +'<div style="font-size:12px;color:#666;margin-bottom:12px;letter-spacing:.05em;">'+(isIn?"出勤するキャストを選択":"退勤するキャストを選択")+'</div>'
    +'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;max-height:55vh;overflow-y:auto;">'+castBtns+'</div>'
    +correctionGuide
    +'<button class="btn" onclick="closeM()" style="margin-top:18px;width:100%;padding:11px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#666;border-radius:6px;font-size:13px;">キャンセル</button>'
    +'</div></div>';
} else if(shiftMd.step==="time"){
  const name=isIn
    ?S.casts.find(c=>String(c.id)===String(shiftMd.castId))?.name
    :S.shifts[shiftMd.shiftId]?.castName;
  h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:380px;">'
    +'<h3 style="margin-bottom:4px;font-size:16px;color:'+(isIn?"#4ade80":"#ff6b6b")+';">'+title+'</h3>'
    +'<div style="font-size:15px;font-weight:700;color:#e8dcc8;margin-bottom:16px;">'+(name||"不明")+'</div>'
    +'<div class="st" style="margin-bottom:8px;">'+(isIn?"出勤時刻":"退勤時刻")+'</div>'
    +'<div style="display:flex;align-items:center;gap:8px;margin-bottom:16px;">'
    +'<button class="btn" onclick="shiftMd.time=adjustHHMM(shiftMd.time,-15);rModal()" style="width:48px;height:48px;font-size:20px;font-weight:700;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#ccc;border-radius:8px;touch-action:manipulation;">−</button>'
    +'<input type="time" id="shift-time" class="ip" step="900" value="'+shiftMd.time+'" style="flex:1;font-size:22px;text-align:center;height:48px;padding:0;" oninput="shiftMd.time=this.value" onchange="shiftMd.time=this.value"/>'
    +'<button class="btn" onclick="shiftMd.time=adjustHHMM(shiftMd.time,15);rModal()" style="width:48px;height:48px;font-size:20px;font-weight:700;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#ccc;border-radius:8px;touch-action:manipulation;">＋</button>'
    +'</div>'
    +'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px;">'
    +(()=>{let btns="";[-60,-30,-15,15,30,60].forEach(d=>{const lbl=(d>0?"+":"")+d+"分";btns+='<button class="btn" onclick="shiftMd.time=adjustHHMM(shiftMd.time,'+d+');rModal()" style="flex:1;min-width:52px;padding:8px 4px;font-size:12px;font-weight:700;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#aaa;border-radius:6px;touch-action:manipulation;">'+lbl+'</button>';});return btns;})()
    +'</div>'
    +'<div style="display:flex;gap:8px;">'
    +'<button class="btn gbg" onclick="confirmShiftTime()" style="flex:2;padding:13px;font-size:15px;font-weight:700;border-radius:6px;touch-action:manipulation;">登録する</button>'
    +'<button class="btn" onclick="shiftMd.step=\'cast\';rModal()" style="flex:1;padding:13px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;">← 戻る</button>'
    +'</div></div></div>';
} else if(shiftMd.step==="edit"){
  const sh=S.shifts[shiftMd.shiftId];if(!sh){closeM();return;}
  const inHHMM=new Date(sh.clockIn).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}).replace(/:/g,":");
  const outHHMM=sh.clockOut?new Date(sh.clockOut).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}).replace(/:/g,":"):"";
  h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:340px;">'
    +'<h3 style="margin-bottom:4px;font-size:16px;color:#d4a017;">シフト編集</h3>'
    +'<div style="font-size:15px;font-weight:700;color:#e8dcc8;margin-bottom:16px;">'+sh.castName+'</div>'
    +'<div class="st" style="margin-bottom:6px;">出勤時刻</div>'
    +'<input type="time" id="se-in" class="ip" step="900" value="'+inHHMM+'" style="font-size:16px;margin-bottom:12px;width:100%;max-width:200px;display:block;"/>'
    +'<div class="st" style="margin-bottom:6px;">退勤時刻（未退勤の場合は空欄）</div>'
    +'<input type="time" id="se-out" class="ip" step="900" value="'+outHHMM+'" style="font-size:16px;margin-bottom:14px;width:100%;max-width:200px;display:block;"/>'
    +'<div style="display:flex;gap:8px;">'
    +'<button class="btn gbg" onclick="saveShiftEdit()" style="flex:2;padding:12px;font-size:14px;font-weight:700;border-radius:6px;touch-action:manipulation;">保存する</button>'
    +'<button class="btn" onclick="deleteShift(shiftMd.shiftId)" style="flex:1;padding:12px;background:rgba(255,80,80,.12);border:1px solid rgba(255,80,80,.3);color:#ff6b6b;border-radius:6px;font-size:13px;touch-action:manipulation;">削除</button>'
    +'</div>'
    +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:8px;padding:9px;font-size:12px;color:#555;background:none;">キャンセル</button>'
    +'</div></div>';
}
  }
  else if(md==="tsuke"){
// 付け回しモーダル（at=nullのリスト画面からも開ける）
const onIds=getOndutyIds();
if(tsukeMd.step==="cast"){
  let castBtns="";
  sc().forEach(c=>{
    const sh=getShiftByCastId(c.id);
    const isOn=!!sh;
    const status=sh?(sh.status||"waiting"):"none";
    const hasActiveA=Object.values(S.assignments||{}).some(a=>String(a.castId)===String(c.id)&&!a.endTime);
    // 待機中または休憩中のキャストのみ選択可（テーブルについているactiveは不可）
    const canSelect=isOn&&!hasActiveA;
    const statusLbl=!isOn?"未出勤":hasActiveA?"付回中":status==="break"?"休憩中":"待機中";
    const statusCol=!isOn?"#444":hasActiveA?"#a78bfa":status==="break"?"#ffa500":"#4ade80";
    castBtns+='<button class="btn" '+(canSelect?"":"disabled")+' data-cid="'+c.id+'" onclick="tsukeMd.castId=this.dataset.cid;tsukeMd.step=\'type\';rModal()" style="padding:12px 8px;background:'+(canSelect?"rgba(74,222,128,.08)":"rgba(255,255,255,.02)")+';border:1px solid '+(canSelect?"rgba(74,222,128,.25)":"rgba(255,255,255,.06)")+';color:'+(canSelect?"#e8dcc8":"#444")+';border-radius:6px;font-size:14px;font-weight:600;text-align:center;cursor:'+(canSelect?"pointer":"not-allowed")+';touch-action:manipulation;">'
      +c.name
      +'<div style="font-size:10px;margin-top:3px;color:'+statusCol+';">'+statusLbl+'</div>'
      +'</button>';
  });
  h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:500px;">'
    +'<h3 style="margin-bottom:4px;font-size:16px;color:#a78bfa;">付け回し</h3>'
    +'<div style="font-size:12px;color:#666;margin-bottom:16px;">キャストを選択（出勤中のみ選択可）</div>'
    +'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;max-height:50vh;overflow-y:auto;">'+castBtns+'</div>'
    +'<button class="btn" onclick="closeM()" style="margin-top:16px;width:100%;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#888;border-radius:4px;font-size:13px;">キャンセル</button>'
    +'</div></div>';
} else if(tsukeMd.step==="type"){
  const cname=S.casts.find(c=>String(c.id)===String(tsukeMd.castId))?.name||"";
  // limitedTypesが未設定（手動フロー等）でtableIdが判明している場合はここで算出
  if(tsukeMd.limitedTypes===undefined&&tsukeMd.castId){
    const _tid=tsukeMd.tableId||at||"";
    if(_tid){
      const _ag=getAutoType(tsukeMd.castId,_tid);
      if(_ag.autoType){tsukeMd.type=_ag.autoType;tsukeMd.step='time';rModal();return;}
      tsukeMd.limitedTypes=_ag.limitedTypes;
    }
  }
  let typeBtns="";
  const _showTypes=tsukeMd.limitedTypes
    ?Object.entries(ASSIGN_TYPES).filter(([k])=>tsukeMd.limitedTypes.includes(k))
    :Object.entries(ASSIGN_TYPES);
  _showTypes.forEach(([key,{label,col}])=>{
    typeBtns+='<button class="btn" onclick="tsukeMd.type=\''+key+'\';tsukeMd.step=\'time\';rModal()" style="flex:1;padding:16px 8px;border-radius:8px;font-size:15px;font-weight:700;background:rgba(0,0,0,.2);border:2px solid '+col+';color:'+col+';text-align:center;touch-action:manipulation;">'+label+'</button>';
  });
  h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:420px;">'
    +'<h3 style="margin-bottom:4px;font-size:16px;color:#a78bfa;">付け回し</h3>'
    +'<div style="font-size:15px;font-weight:700;color:#e8dcc8;margin-bottom:16px;">'+cname+'</div>'
    +'<div class="st" style="margin-bottom:10px;">種別を選択</div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;">'+typeBtns+'</div>'
    +'<button class="btn" onclick="tsukeMd.step=\'cast\';rModal()" style="margin-top:14px;width:100%;padding:9px;color:#888;background:none;font-size:13px;">← 戻る</button>'
    +'</div></div>';
} else if(tsukeMd.step==="time"){
  const cname=S.casts.find(c=>String(c.id)===String(tsukeMd.castId))?.name||"";
  // リスト画面から来た場合はtsukeMd.tableId、注文画面から来た場合はat
  const targetTid=tsukeMd.tableId||at||"";
  const tlbl=ASSIGN_TYPES[tsukeMd.type]?.label||"";
  const tcol=ASSIGN_TYPES[tsukeMd.type]?.col||"#a78bfa";
  if(!tsukeMd.time)tsukeMd.time=roundHHMM(5);
  // テーブル選択UI（リスト画面から来た場合でtableIdが未設定の場合）
  let tblSel="";
  if(!tsukeMd.tableId&&!at){
    const activeTids=S.tables.filter(t=>S.sessions[t.id]);
    tblSel='<div class="st" style="margin-bottom:6px;">テーブルを選択</div>'
      +'<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px;">'
      +activeTids.map(t=>'<button class="btn" data-tid="'+t.id+'" onclick="tsukeMd.tableId=this.dataset.tid;rModal()" style="padding:8px 12px;border-radius:6px;font-size:13px;font-weight:700;background:'+(tsukeMd.tableId===t.id?"rgba(167,139,250,.3)":"rgba(167,139,250,.1)")+';border:1px solid '+(tsukeMd.tableId===t.id?"#a78bfa":"rgba(167,139,250,.3)")+';color:#a78bfa;touch-action:manipulation;">'+t.label+'</button>').join("")
      +'</div>';
  }
  const tname=S.tables.find(t=>t.id===targetTid)?.label||(tblSel?"未選択":"");
  h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:360px;">'
    +'<h3 style="margin-bottom:4px;font-size:16px;color:#a78bfa;">付け回し</h3>'
    +'<div style="margin-bottom:14px;">'
    +'<span style="font-size:15px;font-weight:700;color:#e8dcc8;">'+cname+'</span>'
    +'<span style="font-size:12px;padding:2px 8px;border:1px solid '+tcol+';color:'+tcol+';border-radius:4px;margin-left:8px;">'+tlbl+'</span>'
    +(tname?'<div style="font-size:12px;color:#888;margin-top:4px;">→ '+tname+'</div>':"")
    +'</div>'
    +tblSel
    // Now/時刻指定トグル
    +'<div style="display:flex;gap:8px;margin-bottom:14px;">'
    +'<button class="btn" onclick="tsukeMd.useNow=true;rModal()" style="flex:1;padding:11px;font-size:14px;font-weight:700;border-radius:6px;touch-action:manipulation;background:'+(tsukeMd.useNow?'linear-gradient(135deg,#b8960c,#e8c84a)':'rgba(255,255,255,.06)')+';border:2px solid '+(tsukeMd.useNow?'#b8960c':'rgba(255,255,255,.1)')+';color:'+(tsukeMd.useNow?'#1a1200':'#888')+';">Now</button>'
    +'<button class="btn" onclick="tsukeMd.useNow=false;if(!tsukeMd.time)tsukeMd.time=roundHHMM(5);rModal()" style="flex:1;padding:11px;font-size:14px;font-weight:700;border-radius:6px;touch-action:manipulation;background:'+(!tsukeMd.useNow?'rgba(167,139,250,.2)':'rgba(255,255,255,.06)')+';border:2px solid '+(!tsukeMd.useNow?'#a78bfa':'rgba(255,255,255,.1)')+';color:'+(!tsukeMd.useNow?'#a78bfa':'#888')+';">時刻指定</button>'
    +'</div>'
    +(!tsukeMd.useNow?'<input type="time" id="tsuke-time" class="ip" step="300" value="'+tsukeMd.time+'" style="font-size:16px;margin-bottom:14px;width:100%;max-width:200px;display:block;" oninput="tsukeMd.time=this.value" onchange="tsukeMd.time=this.value"/>':'')
    +(tsukeMd.useNow?'<div style="font-size:12px;color:#888;margin-bottom:14px;padding:8px 12px;background:rgba(212,160,23,.06);border:1px solid rgba(212,160,23,.15);border-radius:6px;">確定した瞬間からカウント開始</div>':'')
    +'<div style="display:flex;gap:8px;">'
    +'<button class="btn gbg" onclick="confirmTsuke()" style="flex:2;padding:13px;font-size:15px;font-weight:700;border-radius:6px;touch-action:manipulation;">確定</button>'
    +'<button class="btn" onclick="tsukeMd.step=\'type\';rModal()" style="flex:1;padding:13px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;">← 戻る</button>'
    +'</div></div></div>';
}
  }
  else if(md&&md.startsWith("loadBizDayConfirm_")){
const dayId=md.replace("loadBizDayConfirm_","");
const day=S.bizDays[dayId];
if(!day){h='<div class="mo" onclick="closeM()"><div class="mb">エラー</div></div>';}
else{
  const sales=(day.history||[]).reduce((a,h2)=>a+(h2.total||0),0);
  const shiftCount=Object.values(day.shifts||{}).length;
  h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:440px;">'
    +'<h3 style="margin-bottom:4px;font-size:18px;color:#38bdf8;">過去データ読み込み</h3>'
    +'<div style="font-size:14px;font-weight:700;color:#e8dcc8;margin-bottom:4px;">'+day.date+'</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:16px;">'
    +'<div style="padding:8px;background:rgba(212,160,23,.06);border:1px solid rgba(212,160,23,.15);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">売上</div><div style="font-size:13px;font-weight:700;color:#d4a017;">'+pAmt(sales)+'</div></div>'
    +'<div style="padding:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">会計</div><div style="font-size:13px;font-weight:700;color:#e8dcc8;">'+(day.history||[]).length+'件</div></div>'
    +'<div style="padding:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">出勤</div><div style="font-size:13px;font-weight:700;color:#e8dcc8;">'+shiftCount+'名</div></div>'
    +'</div>'
    +'<div style="padding:12px;background:rgba(56,189,248,.05);border:1px solid rgba(56,189,248,.15);border-radius:6px;font-size:12px;color:#888;margin-bottom:20px;line-height:1.8;">'
    +'このデータを読み込むとフロア・リスト・出勤タブが操作できる状態になります。<br>'
    +'「営業終了 → 保存」で上書き保存できます。<br>'
    +'<span style="color:#38bdf8;">元のバックアップは保持されたまま、別データとして保存されます。</span>'
    +'</div>'
    +'<div style="display:flex;gap:8px;">'
    +'<button class="btn" data-ldid="'+dayId+'" onclick="loadBizDayForReEdit(this.dataset.ldid)" style="flex:2;padding:14px;font-size:15px;font-weight:700;border-radius:8px;background:rgba(56,189,248,.15);border:1px solid rgba(56,189,248,.35);color:#38bdf8;touch-action:manipulation;">読み込む</button>'
    +'<button class="btn" onclick="closeM()" style="flex:1;padding:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:8px;">キャンセル</button>'
    +'</div></div></div>';
}
  }
  else if(md==="gmsTargetEdit"){
const day=S.bizDays[gmsTargetEdit.dayId],record=day?.history?.[gmsTargetEdit.historyIndex];
if(!day||!record){closeM();return;}
const entries=gmsTargetEntries(record),correction=gmsGetTargetCorrection(gmsTargetEdit.dayId,record,gmsTargetEdit.historyIndex),candidates=gmsTargetCandidatesWithCorrection(day,record,correction);
const typeLabel=cast=>cast.castType==="trial"?"体入":cast.castType==="dispatch"?"派遣":"在籍";
let sections="";
entries.forEach(entry=>{
  const selected=gmsUniqueStrings(gmsTargetEdit.selections[entry.key]||[]);
  const entryCandidates=candidates.filter(cast=>gmsUniqueStrings(entry.eligibleCastIds||[]).includes(String(cast.id)));
  const note=entry.category==="dohan"
    ?"記録済み同伴料 "+entry.requiredCount+"本に対し、本指名キャストから同伴した"+entry.requiredCount+"名を選択"
    :"本指名・場内延長の売上対象 "+entry.requiredCount+"名を全員選択。複数の場合は均等分配";
  const unknownIds=selected.filter(id=>!entryCandidates.some(cast=>String(cast.id)===id));
  let buttons=entryCandidates.map(cast=>{
    const active=selected.includes(String(cast.id));
    return '<button class="btn" data-key="'+gmsEscapeHtml(entry.key)+'" data-cid="'+gmsEscapeHtml(cast.id)+'" onclick="toggleGmsTargetCast(this.dataset.key,this.dataset.cid)" style="padding:11px 7px;border-radius:6px;background:'+(active?'rgba(167,139,250,.25)':'rgba(255,255,255,.04)')+';border:1px solid '+(active?'#a78bfa':'rgba(255,255,255,.1)')+';color:'+(active?'#d8c8ff':'#aaa')+';font-size:13px;font-weight:700;touch-action:manipulation;">'+(active?'✓ ':'')+gmsEscapeHtml(cast.name)+'<div style="font-size:9px;opacity:.6;margin-top:2px;">'+typeLabel(cast)+'</div></button>';
  }).join("");
  buttons+=unknownIds.map(id=>'<button class="btn" data-key="'+gmsEscapeHtml(entry.key)+'" data-cid="'+gmsEscapeHtml(id)+'" onclick="toggleGmsTargetCast(this.dataset.key,this.dataset.cid)" style="padding:11px 7px;border-radius:6px;background:rgba(255,80,80,.12);border:1px solid rgba(255,80,80,.35);color:#ff9b9b;font-size:12px;">✓ 不明 ('+gmsEscapeHtml(id)+')<div style="font-size:9px;margin-top:2px;">解除してください</div></button>').join("");
  sections+='<div style="padding:12px;background:rgba(255,255,255,.025);border:1px solid rgba(255,255,255,.08);border-radius:8px;margin-bottom:12px;">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:3px;"><div style="font-size:14px;font-weight:800;color:#e8dcc8;">'+gmsEscapeHtml(entry.label)+'</div><div style="font-size:11px;color:#d4a017;">¥'+fmt(entry.amount)+'</div></div>'
    +'<div style="font-size:10px;color:#777;margin-bottom:10px;">'+note+'（現在 '+selected.length+'名）</div>'
    +'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:7px;max-height:34vh;overflow-y:auto;">'+(buttons||'<div style="font-size:12px;color:#ff6b6b;">選択できるキャストがいません</div>')+'</div>'
    +'</div>';
});
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:560px;">'
  +'<h3 style="margin-bottom:4px;font-size:17px;color:#a78bfa;">同伴・ボトルバック対象修正</h3>'
  +'<div style="font-size:12px;color:#888;margin-bottom:4px;">'+gmsEscapeHtml(day.date)+' ／ '+gmsEscapeHtml(record.tableLabel||"")+'</div>'
  +'<div style="font-size:11px;color:#666;margin-bottom:14px;">対象キャストだけを修正します。会計金額・決済・本指名・場内指名は変更しません。</div>'
  +sections
  +'<div style="display:grid;grid-template-columns:1fr 2fr;gap:8px;margin-top:14px;">'
  +'<button class="btn" onclick="md=\'editBizDay_'+gmsEscapeHtml(gmsTargetEdit.dayId)+'\';rModal()" style="padding:11px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;">戻る</button>'
  +'<button class="btn gbg" onclick="saveGmsTargetEdit()" style="padding:11px;border-radius:6px;font-weight:800;">対象キャストを保存</button>'
  +'</div></div></div>';
  }
  else if(md&&md.startsWith("editBizDay_")){
const dayId=md.replace("editBizDay_","");
const day=S.bizDays[dayId];
if(!day){closeM();return;}
const isActive=dayId===S.activeBizDay;
// 売上明細の編集（支払変更）
const hist=day.history||[];
let histRows="";
hist.forEach((h,i)=>{
  const payBadge=h.splits&&h.splits.length>0
    ?h.splits.map(sp=>(sp.method==="card"?"カード":"現金")+"¥"+fmt(sp.amount)).join(" ")
    :(h.payMethod==="card"?"カード":"現金")+"¥"+fmt(h.total);
  const effective=gmsApplyStoredTargetCorrection(dayId,day,h,i);
  const targetEntries=gmsTargetEntries(h),targetSelections=gmsInitialTargetSelections(effective.errors.length?h:effective.record);
  const targetIncomplete=effective.errors.length>0||targetEntries.some(entry=>!gmsTargetSelectionComplete(entry,targetSelections[entry.key]));
  histRows+='<div class="ir" style="font-size:12px;align-items:flex-start;">'
    +'<span style="color:#bbb;">'+gmsEscapeHtml(h.tableLabel)+' '+gmsGuestCount(h)+'名</span>'
    +'<div style="display:flex;align-items:center;justify-content:flex-end;gap:7px;flex-wrap:wrap;">'
    +'<span style="color:#d4a017;">'+pAmt(h.total)+'</span>'
    +'<span style="color:#666;font-size:10px;">'+payBadge+'</span>'
    +(!isActive&&targetEntries.length?'<button class="btn" data-dayid="'+gmsEscapeHtml(dayId)+'" data-idx="'+i+'" onclick="openGmsTargetEdit(this.dataset.dayid,parseInt(this.dataset.idx))" style="padding:3px 7px;background:'+(targetIncomplete?'rgba(255,165,0,.13)':'rgba(167,139,250,.1)')+';border:1px solid '+(targetIncomplete?'rgba(255,165,0,.4)':'rgba(167,139,250,.3)')+';color:'+(targetIncomplete?'#ffa500':'#a78bfa')+';border-radius:3px;font-size:10px;font-weight:700;touch-action:manipulation;">'+(targetIncomplete?'要設定 ':'')+'対象キャスト</button>':'')
    +(isActive?'':'<button class="btn" data-dayid="'+dayId+'" data-idx="'+i+'" onclick="deleteBizDayHist(this.dataset.dayid,parseInt(this.dataset.idx))" style="padding:2px 7px;background:rgba(255,80,80,.1);border:1px solid rgba(255,80,80,.2);color:#ff6b6b;border-radius:3px;font-size:10px;touch-action:manipulation;">削除</button>')
    +'</div></div>';
});
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:500px;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:#d4a017;">営業日編集</h3>'
  +'<div style="font-size:13px;color:#888;margin-bottom:16px;">'+day.date+'</div>'
  // 日付変更
  +(isActive?'':'<div class="st" style="margin-bottom:6px;">日付</div>'
    +'<input type="date" id="edit-biz-date" class="ip" value="'+day.date+'" style="margin-bottom:16px;font-size:16px;"/>')
  // 売上一覧
  +(hist.length?'<div class="st" style="margin-bottom:8px;">売上明細 ('+hist.length+'件)</div>'+histRows:'<div style="font-size:12px;color:#555;margin-bottom:12px;">売上データなし</div>')
  +'<div style="display:flex;gap:8px;margin-top:16px;">'
  +(isActive?'':'<button class="btn gbg" onclick="saveBizDayEdit(\''+dayId+'\')" style="flex:2;padding:12px;font-size:14px;font-weight:700;border-radius:6px;touch-action:manipulation;">保存する</button>')
  +'<button class="btn" onclick="closeM()" style="flex:1;padding:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;">閉じる</button>'
  +'</div></div></div>';
  }
  else if(md&&md.startsWith("deleteBizDay_")){
const dayId=md.replace("deleteBizDay_","");
const day=S.bizDays[dayId];
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:360px;">'
  +'<h3 style="margin-bottom:8px;font-size:16px;">営業日を削除しますか？</h3>'
  +'<div style="font-size:14px;font-weight:700;color:#e8dcc8;margin-bottom:4px;">'+(day?day.date:"")+'</div>'
  +'<div style="font-size:12px;color:#888;margin-bottom:20px;">この営業日のすべてのデータが削除されます。</div>'
  +'<div style="display:flex;gap:8px;">'
  +'<button class="btn" data-dayid="'+dayId+'" onclick="confirmDeleteBizDay(this.dataset.dayid)" style="flex:1;padding:12px;background:rgba(255,80,80,.15);border:1px solid rgba(255,80,80,.3);color:#ff6b6b;border-radius:6px;font-weight:700;touch-action:manipulation;">削除する</button>'
  +'<button class="btn" onclick="closeM()" style="flex:1;padding:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;">キャンセル</button>'
  +'</div></div></div>';
  }
  else if(md==="assignAction"){
// テーブル詳細でキャストをタップした時のアクションモーダル
const a=S.assignments[window._editAid];
if(!a){h='<div class="mo" onclick="closeM()"><div class="mb">エラー</div></div>';}
else{
  const col=ASSIGN_TYPES[a.type]?.col||"#888";
  const lbl=ASSIGN_TYPES[a.type]?.label||a.type;
  const elapsed=Date.now()-(a.attachedAt||a.startTime);
  const sT=new Date(a.startTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
  h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:380px;">'
    +'<div style="padding:14px;background:rgba(0,0,0,.2);border:1px solid '+col+'55;border-radius:8px;margin-bottom:16px;">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">'
    +'<div><span style="font-size:11px;padding:2px 7px;border:1px solid '+col+';color:'+col+';border-radius:3px;margin-right:8px;">'+lbl+'</span><span style="font-size:16px;font-weight:700;color:#e8dcc8;">'+a.castName+'</span></div>'
    +'<span style="font-size:20px;font-weight:700;font-family:monospace;color:'+col+';">'+ts(elapsed).slice(3)+'</span>'
    +'</div>'
    +'<div style="font-size:11px;color:#666;">開始: '+sT+'</div>'
    +'</div>'
    +'<div style="display:flex;flex-direction:column;gap:8px;">'
    +'<button class="btn" data-aid3b="'+a.id+'" onclick="endAssign(this.dataset.aid3b);closeM()" style="padding:12px;background:rgba(74,222,128,.1);border:1px solid rgba(74,222,128,.3);color:#4ade80;border-radius:6px;font-size:14px;font-weight:700;touch-action:manipulation;">→ 待機</button>'
    +'<button class="btn" data-cid7b="'+a.castId+'" onclick="moveToBreak(this.dataset.cid7b);closeM()" style="padding:12px;background:rgba(255,165,0,.1);border:1px solid rgba(255,165,0,.3);color:#ffa500;border-radius:6px;font-size:14px;font-weight:700;touch-action:manipulation;">→ 休憩</button>'
    +'<button class="btn" data-mv-aid="'+a.id+'" data-mv-cid="'+a.castId+'" data-mv-cname="'+a.castName+'" data-mv-tid="'+a.tableId+'" onclick="window._moveFromAid=this.dataset.mvAid;window._moveCastId=this.dataset.mvCid;window._moveCastName=this.dataset.mvCname;window._moveFromTableId=this.dataset.mvTid;md=\'moveToTable\';rModal()" style="padding:12px;background:rgba(167,139,250,.1);border:1px solid rgba(167,139,250,.3);color:#a78bfa;border-radius:6px;font-size:14px;font-weight:700;width:100%;touch-action:manipulation;">テーブル移動</button>'
    +'<div style="display:flex;gap:8px;">'
    +'<button class="btn" data-aidct3="'+a.id+'" onclick="openChangeType(this.dataset.aidct3)" style="flex:1;padding:10px;background:rgba(167,139,250,.08);border:1px solid rgba(167,139,250,.2);color:#a78bfa;border-radius:6px;font-size:13px;touch-action:manipulation;">タイプ変更</button>'
    +'<button class="btn" data-eid3="'+a.id+'" onclick="openEditAssignTime(this.dataset.eid3)" style="flex:1;padding:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:13px;touch-action:manipulation;">時刻変更</button>'
    +'</div>'
    +'<button class="btn" data-chist="'+a.castId+'" onclick="window._historyCastId=this.dataset.chist;md=\'castHistory\';rModal()" style="padding:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:13px;width:100%;touch-action:manipulation;">このキャストの履歴</button>'
    +'<button class="btn" data-aid4b="'+a.id+'" onclick="deleteAssign(this.dataset.aid4b)" style="padding:10px;background:rgba(255,80,80,.08);border:1px solid rgba(255,80,80,.2);color:#ff6b6b;border-radius:6px;font-size:13px;touch-action:manipulation;width:100%;">削除</button>'
    +'</div>'
    +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:10px;padding:9px;font-size:12px;color:#555;background:none;">閉じる</button>'
    +'</div></div>';
}
  }
  else if(md==="moveToTable"){
const fromTid=window._moveFromTableId;
const fromLabel=S.tables.find(t=>t.id===fromTid)?.label||"";
const activeTables=S.tables.filter(t=>S.sessions[t.id]&&t.id!==fromTid);
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:440px;padding:20px;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:#a78bfa;">テーブル移動</h3>'
  +'<div style="font-size:15px;font-weight:700;color:#e8dcc8;margin-bottom:4px;">'+(window._moveCastName||"")+'</div>'
  +(fromLabel?'<div style="font-size:12px;color:#888;margin-bottom:16px;">'+fromLabel+' → 移動先を選択</div>':"")
  +'<div class="st" style="margin-bottom:10px;">テーブルへ付ける</div>'
  +(activeTables.length
    ?'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:8px;margin-bottom:16px;">'
      +activeTables.map(t=>{const s2=S.sessions[t.id];return '<button class="btn" data-mvtid="'+t.id+'" onclick="execMoveToTable(this.dataset.mvtid)" style="padding:12px 8px;background:rgba(167,139,250,.1);border:2px solid rgba(167,139,250,.3);color:#a78bfa;border-radius:8px;font-size:13px;font-weight:700;text-align:center;touch-action:manipulation;">'+t.label+'<div style="font-size:10px;color:#a78bfa88;margin-top:2px;">'+(s2?.guests||"")+'名</div></button>';}).join("")
      +'</div>'
    :'<div style="font-size:12px;color:#444;margin-bottom:16px;padding:10px;background:rgba(255,255,255,.03);border-radius:6px;text-align:center;">移動先のテーブルなし</div>'
  )
  +'<button class="btn" onclick="closeM()" style="width:100%;padding:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:13px;touch-action:manipulation;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md==="anaDateSel"){
const busy=analysisSt.loading?' disabled':'';
const periodLabel=histFilter.from||"";
const periodTo=histFilter.to||"";
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:440px;padding:20px;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:#d4a017;">売上情報 — 期間選択</h3>'
  +'<div style="font-size:12px;color:#888;margin-bottom:16px;">表示したい期間を選択してください</div>'
  +'<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">'
  +'<input type="date"'+busy+' class="ip" style="flex:1;min-width:120px;" value="'+periodLabel+'" onchange="histFilter.from=this.value;" />'
  +'<span style="color:#555;font-size:12px;">〜</span>'
  +'<input type="date"'+busy+' class="ip" style="flex:1;min-width:120px;" value="'+periodTo+'" onchange="histFilter.to=this.value;" />'
  +'</div>'
  +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">'
  +'<button class="btn" '+busy+' onclick="anaSetMonth()" style="padding:6px 12px;background:rgba(184,150,12,.1);border:1px solid rgba(184,150,12,.2);color:#d4a017;border-radius:4px;font-size:12px;touch-action:manipulation;">当月</button>'
  +'<button class="btn" '+busy+' onclick="anaClrFilter()" style="padding:6px 12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:4px;font-size:12px;touch-action:manipulation;">クリア</button>'
  +'</div>'
  +(analysisSt.error?'<p class="la-error" role="alert">'+analysisSt.error+'</p>':'')
  +'<button class="btn gbg"'+busy+' onclick="anaNext()" style="width:100%;padding:11px;font-weight:700;font-size:14px;border-radius:6px;touch-action:manipulation;margin-bottom:8px;">'+(analysisSt.loading?'データを読み込み中…':'次へ（キャスト選択）')+'</button>'
  +'<button class="btn" onclick="closeM()" style="width:100%;padding:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:13px;touch-action:manipulation;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md==="anaCastSel"){
const isShimei=analysisSt.mode==="shimei";
const modeLabel=isShimei?"指名情報":"売上情報";
const modeColor=isShimei?"#ff6b6b":"#d4a017";
const modeBg=isShimei?"rgba(255,68,68,.08)":"rgba(212,160,23,.08)";
const modeBdr=isShimei?"rgba(255,68,68,.25)":"rgba(212,160,23,.25)";
const castBtns=activeRegularCasts().map(c=>'<button class="btn" onclick="analysisSt.castId=\''+c.id+'\';analysisSt.castName=\''+c.name+'\';md=\''+(isShimei?"anaDetail":"anaActionSel")+'\';rModal()" style="padding:10px 8px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);color:#e8dcc8;border-radius:8px;font-size:13px;font-weight:700;text-align:center;touch-action:manipulation;">'+c.name+'</button>').join("");
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:440px;padding:20px;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:'+modeColor+';">'+modeLabel+' — キャスト選択</h3>'
  +'<div style="font-size:12px;color:#888;margin-bottom:16px;">分析対象のキャストを選んでください</div>'
  +(isShimei?'<div style="margin-bottom:12px;"><button class="btn" onclick="analysisSt.castId=\'all\';analysisSt.castName=\'全キャスト\';md=\'anaDetail\';rModal()" style="width:100%;padding:11px;background:'+modeBg+';border:1px solid '+modeBdr+';color:'+modeColor+';border-radius:8px;font-size:14px;font-weight:700;touch-action:manipulation;">全キャスト</button></div>':"")
  +'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:8px;margin-bottom:16px;">'
  +castBtns
  +'</div>'
  +(!isShimei?'<button class="btn" onclick="md=\'anaDateSel\';rModal()" style="width:100%;margin-bottom:8px;padding:9px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#666;border-radius:6px;font-size:12px;touch-action:manipulation;">← 期間選択に戻る</button>':"")
  +'<button class="btn" onclick="closeM()" style="width:100%;padding:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:13px;touch-action:manipulation;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md==="anaActionSel"){
const {castName}=analysisSt;
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:420px;padding:20px;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:#d4a017;">'+castName+'</h3>'
  +'<div style="font-size:12px;color:#888;margin-bottom:16px;">表示する内容を選択してください</div>'
  +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">'
  +'<button class="btn" onclick="md=\'anaDetail\';rModal()" style="padding:16px 10px;background:rgba(212,160,23,.08);border:1px solid rgba(212,160,23,.25);color:#d4a017;border-radius:8px;font-size:14px;font-weight:800;touch-action:manipulation;">売上</button>'
  +'<button class="btn" onclick="md=\'anaCastInfo\';rModal()" style="padding:16px 10px;background:rgba(56,189,248,.08);border:1px solid rgba(56,189,248,.25);color:#38bdf8;border-radius:8px;font-size:14px;font-weight:800;touch-action:manipulation;">詳細情報</button>'
  +'</div>'
  +'<button class="btn" onclick="md=\'anaCastSel\';rModal()" style="width:100%;margin-bottom:8px;padding:9px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#666;border-radius:6px;font-size:12px;touch-action:manipulation;">← キャスト選択に戻る</button>'
  +'<button class="btn" onclick="closeM()" style="width:100%;padding:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:13px;touch-action:manipulation;">閉じる</button>'
  +'</div></div>';
  }
  else if(md==="anaCastInfo"){
const {castId,castName}=analysisSt;
const filtered=getFilteredHist();
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:760px;padding:20px;max-height:84vh;overflow-y:auto;">'
  +'<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">'
  +'<h3 style="font-size:16px;color:#38bdf8;">詳細情報 — '+castName+'</h3>'
  +'<button class="btn" onclick="md=\'anaActionSel\';rModal()" style="padding:5px 12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#888;border-radius:4px;font-size:12px;touch-action:manipulation;">戻る</button>'
  +'</div>'
  +anaCastDetailHtml(filtered,castId,castName)
  +'<button class="btn" onclick="md=\'anaActionSel\';rModal()" style="width:100%;margin-top:10px;padding:9px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#666;border-radius:6px;font-size:12px;touch-action:manipulation;">← 売上 / 詳細情報に戻る</button>'
  +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:6px;padding:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:13px;touch-action:manipulation;">閉じる</button>'
  +'</div></div>';
  }
  else if(md==="anaDetail"){
const {mode,castId,castName}=analysisSt;
const filtered=getFilteredHist();
const isShimei=mode==="shimei";
const modeColor=isShimei?"#ff6b6b":"#d4a017";
const modeLabel=isShimei?"指名情報":"売上";
let statsHtml="";
let histListHtml="";
let csvCall="";
let relevantRecs=[];
if(isShimei){
  if(castId==="all"){
    statsHtml+='<div style="display:grid;grid-template-columns:1fr auto auto;gap:4px;font-size:11px;color:#555;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06);margin-bottom:2px;"><span>キャスト</span><span style="text-align:right;">本指名</span><span style="text-align:right;">場内指名</span></div>';
    activeRegularCasts().forEach(c=>{
      const hon=filtered.filter(h=>(h.items||[]).some(i=>i.isHonShimei&&String(i.castId)===String(c.id))).length;
      const ban=filtered.filter(h=>(h.items||[]).some(i=>i.isBanaiShimei&&String(i.castId)===String(c.id))).length;
      if(!hon&&!ban)return;
      statsHtml+='<div style="display:grid;grid-template-columns:1fr auto auto;gap:4px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.04);"><span style="font-size:13px;color:#e8dcc8;">'+c.name+'</span><span style="font-size:13px;color:#ff4444;text-align:right;min-width:44px;">'+hon+'件</span><span style="font-size:13px;color:#4ade80;text-align:right;min-width:52px;">'+ban+'件</span></div>';
    });
    relevantRecs=filtered.filter(h=>(h.items||[]).some(i=>i.isHonShimei||i.isBanaiShimei));
    csvCall="exportAllShimeiCSV(getFilteredHist())";
  } else {
    const cid=String(castId);
    const hon=filtered.filter(h=>(h.items||[]).some(i=>i.isHonShimei&&String(i.castId)===cid)).length;
    const ban=filtered.filter(h=>(h.items||[]).some(i=>i.isBanaiShimei&&String(i.castId)===cid)).length;
    statsHtml+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:4px;">';
    statsHtml+='<div style="padding:10px;background:rgba(255,68,68,.06);border:1px solid rgba(255,68,68,.15);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;margin-bottom:2px;">本指名</div><div style="font-size:20px;font-weight:700;color:#ff4444;">'+hon+'<span style="font-size:12px;">件</span></div></div>';
    statsHtml+='<div style="padding:10px;background:rgba(74,222,128,.06);border:1px solid rgba(74,222,128,.15);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;margin-bottom:2px;">場内指名</div><div style="font-size:20px;font-weight:700;color:#4ade80;">'+ban+'<span style="font-size:12px;">件</span></div></div>';
    statsHtml+='</div>';
    relevantRecs=filtered.filter(h=>(h.items||[]).some(i=>(i.isHonShimei||i.isBanaiShimei)&&String(i.castId)===cid));
    csvCall="exportShimeiCastCSV(getFilteredHist(),'"+castId+"','"+castName+"')";
  }
} else {
  const cid=String(castId);
  const allRecs=filtered.filter(h=>(h.items||[]).some(i=>(i.isHonShimei||i.isBanaiShimei)&&String(i.castId)===cid));
  // 場内延長はオールフリー（本指名なし）のテーブルのみ対象
  const banaiExtRecs=filtered.filter(h=>(h.items||[]).some(i=>anaBanaiExtMatch(i,cid))&&!(h.items||[]).some(i=>i.isHonShimei));
  const honRecs=allRecs.filter(h=>(h.items||[]).some(i=>i.isHonShimei&&String(i.castId)===cid));
  const kumi=allRecs.length;
  const guests=allRecs.reduce((a,h)=>a+gmsGuestCount(h),0);
  // 本指名売上: テーブル小計を同テーブルの本指名人数で均等分配
  const sub=honRecs.reduce((a,h)=>a+anaHonShare(h,cid),0);
  // 場内延長売上: オールフリーのみ・場内延長以降の小計を対象キャスト数で均等分配
  const banaiExtSub=banaiExtRecs.reduce((a,h)=>a+banaiExtensionSalesForCast(h.items,cid,h.subtotal),0);
  const banaiExtBack=banaiExtRecs.reduce((a,h)=>a+banaiExtensionBackSalesForCast(h.items,cid,h.subtotal),0);
  const hon=honRecs.length;
  const ban=allRecs.filter(h=>(h.items||[]).some(i=>i.isBanaiShimei&&String(i.castId)===cid)).length;
  const banaiExt=banaiExtRecs.length;
  const dohan=filtered.reduce((sum,h)=>sum+castDohanCount(h.items,cid),0);
  const workHStr=_fmtWorkH(_getShiftMsForCast(castId,filtered));
  statsHtml+='<div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:6px;margin-bottom:6px;">';
  statsHtml+='<div style="padding:8px;background:rgba(212,160,23,.06);border:1px solid rgba(212,160,23,.15);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">小計（本指名）</div><div style="font-size:14px;font-weight:700;color:#d4a017;">'+pAmt(Math.round(sub))+'</div></div>';
  statsHtml+='<div style="padding:8px;background:rgba(255,165,0,.06);border:1px solid rgba(255,165,0,.2);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">小計（場内延長）</div><div style="font-size:14px;font-weight:700;color:#ffa500;">'+pAmt(Math.round(banaiExtSub))+'</div></div>';
  statsHtml+='<div style="padding:8px;background:rgba(245,158,11,.06);border:1px solid rgba(245,158,11,.2);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">うち場延バック</div><div style="font-size:14px;font-weight:700;color:#f59e0b;">'+pAmt(Math.round(banaiExtBack))+'</div></div>';
  statsHtml+='<div style="padding:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">組数</div><div style="font-size:15px;font-weight:700;color:#e8dcc8;">'+kumi+'<span style="font-size:11px;color:#888;">組</span></div></div>';
  statsHtml+='</div>';
  statsHtml+='<div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr 1fr;gap:6px;margin-bottom:4px;">';
  statsHtml+='<div style="padding:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">総客数</div><div style="font-size:14px;font-weight:700;color:#e8dcc8;">'+guests+'<span style="font-size:10px;color:#888;">名</span></div></div>';
  statsHtml+='<div style="padding:8px;background:rgba(255,68,68,.06);border:1px solid rgba(255,68,68,.15);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">本指名</div><div style="font-size:14px;font-weight:700;color:#ff4444;">'+hon+'件</div></div>';
  statsHtml+='<div style="padding:8px;background:rgba(74,222,128,.06);border:1px solid rgba(74,222,128,.15);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">場内指名</div><div style="font-size:14px;font-weight:700;color:#4ade80;">'+ban+'件</div></div>';
  statsHtml+='<div style="padding:8px;background:rgba(255,165,0,.06);border:1px solid rgba(255,165,0,.2);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">場内延長</div><div style="font-size:14px;font-weight:700;color:#ffa500;">'+banaiExt+'件</div></div>';
  statsHtml+='<div style="padding:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">同伴</div><div style="font-size:14px;font-weight:700;color:#e8dcc8;">'+dohan+'件</div></div>';
  statsHtml+='</div>';
  statsHtml+='<div style="display:grid;grid-template-columns:1fr;gap:6px;margin-bottom:4px;">';
  statsHtml+='<div style="padding:8px;background:rgba(56,189,248,.06);border:1px solid rgba(56,189,248,.15);border-radius:6px;text-align:center;"><div style="font-size:10px;color:#888;">稼働時間</div><div style="font-size:14px;font-weight:700;color:#38bdf8;">'+workHStr+'h</div></div>';
  statsHtml+='</div>';
  // 場内延長のあるレコードも含める
  const allRelevant=[...new Map([...allRecs,...banaiExtRecs].map(r=>[r.id,r])).values()];
  relevantRecs=allRelevant;
  csvCall="exportUriageCSV(getFilteredHist(),'"+castId+"','"+castName+"')";
}
if(relevantRecs.length){
  histListHtml+='<div style="margin-top:12px;border-top:1px solid rgba(255,255,255,.08);padding-top:10px;">';
  histListHtml+='<div style="font-size:11px;color:#666;margin-bottom:8px;">使用履歴 ('+relevantRecs.length+'件)</div>';
  [...relevantRecs].sort((a,b)=>b.startTime-a.startTime).forEach(rec=>{
    const dT=new Date(rec.startTime).toLocaleString("ja-JP",{month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"});
    const honN=(rec.items||[]).filter(i=>i.isHonShimei).map(itemCastName).filter(Boolean);
    const banN=(rec.items||[]).filter(i=>i.isBanaiShimei).map(itemCastName).filter(Boolean);
    histListHtml+='<div data-arid="'+rec.id+'" onclick="window._viewHistRec=_findHistRec(Number(this.dataset.arid));window._histDetailBack=\'anaDetail\';if(window._viewHistRec){md=\'viewHistDetail\';rModal();}" style="padding:7px 0;border-bottom:1px solid rgba(255,255,255,.04);display:flex;flex-wrap:wrap;align-items:center;gap:5px;cursor:pointer;">';
    histListHtml+='<span style="font-size:12px;font-weight:700;color:#d4a017;">'+rec.tableLabel+'</span>';
    if(rec.note)histListHtml+='<span style="font-size:11px;color:#ffa500;background:rgba(255,165,0,.1);padding:1px 6px;border-radius:8px;">'+rec.note+'</span>';
    histListHtml+='<span style="font-size:11px;color:#888;">'+dT+'</span>';
    histListHtml+='<span style="font-size:11px;color:#aaa;">'+gmsGuestCount(rec)+'名</span>';
    if(honN.length)histListHtml+='<span style="font-size:10px;color:#ff4444;background:rgba(255,68,68,.1);padding:1px 6px;border-radius:8px;">本: '+honN.join("・")+'</span>';
    if(banN.length)histListHtml+='<span style="font-size:10px;color:#4ade80;background:rgba(74,222,128,.1);padding:1px 6px;border-radius:8px;">場: '+banN.join("・")+'</span>';
    histListHtml+='<span style="margin-left:auto;font-size:11px;color:#d4a017aa;">小計 '+pAmt(rec.subtotal||rec.total)+'</span>';
    histListHtml+='<span style="font-size:10px;color:#d4a017;padding:1px 6px;border:1px solid rgba(212,160,23,.3);border-radius:3px;flex-shrink:0;">明細 ▶</span>';
    histListHtml+='</div>';
  });
  histListHtml+='</div>';
}
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:520px;padding:20px;max-height:82vh;overflow-y:auto;">'
  +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">'
  +'<h3 style="font-size:16px;color:'+modeColor+';">'+modeLabel+(castId==="all"?" (全キャスト)":" — "+castName)+'</h3>'
  +'<button class="btn" onclick="'+csvCall+'" style="padding:5px 14px;background:rgba(74,222,128,.08);border:1px solid rgba(74,222,128,.25);color:#4ade80;border-radius:4px;font-size:12px;touch-action:manipulation;">CSV</button>'
  +'</div>'
  +statsHtml
  +histListHtml
  +'<button class="btn" onclick="md=\''+(isShimei?'anaCastSel':'anaActionSel')+'\';rModal()" style="width:100%;margin-top:14px;padding:9px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#666;border-radius:6px;font-size:12px;touch-action:manipulation;">← 戻る</button>'
  +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:6px;padding:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:13px;touch-action:manipulation;">閉じる</button>'
  +'</div></div>';
  }
  else if(md==="viewHistDetail"){
const _hr=window._viewHistRec;
if(!_hr){h='<div class="mo" onclick="closeM()"><div class="mb">エラー</div></div>';}
else{
  const canRestoreHist=posIsOp()&&S.activeBizDay&&(S.history||[]).some(h=>String(h.id)===String(_hr.id));
  let itRows="";
  [...(_hr.items||[])].forEach(i=>{const isDisc=i.isDiscount;itRows+='<div class="ir" style="font-size:13px;"><span style="color:'+(isDisc?"#ff6b6b":"#bbb")+'">'+(i.qty>1?i.label+" × "+i.qty:i.label)+'</span><span style="color:'+(isDisc?"#ff6b6b":"#d4a017")+'">'+(isDisc?"-":"")+pAmt(Math.abs(i.price*(i.qty||1)))+'</span></div>';});
  h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:480px;">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;">'
    +'<div><span style="font-size:16px;font-weight:700;color:#d4a017;">'+_hr.tableLabel+'</span>'
    +(_hr.note?'<span style="font-size:12px;color:#ffa500;margin-left:8px;">'+_hr.note+'</span>':"")
    +'<span style="font-size:13px;color:#aaa;margin-left:8px;">'+gmsGuestCount(_hr)+'名</span></div>'
    +'<span style="font-size:12px;color:#888;">'+historyTimeLabel(_hr,false)+'</span>'
    +'</div>'
    +'<div style="margin-bottom:12px;">'+itRows+'</div>'
    +setChangesHtml(_hr)
    +'<div style="border-top:1px solid rgba(255,255,255,.08);padding-top:10px;">'
    +(_hr.discountMode==="finalTotal"
      ?'<div class="ir" style="font-size:12px;"><span style="color:#888;">通常小計</span><span>'+pAmt(_hr.grossSubtotal)+'</span></div>'
       +'<div class="ir" style="font-size:12px;"><span style="color:#ff6b6b;">割引</span><span style="color:#ff6b6b;">-'+pAmt(_hr.discount)+'</span></div>'
       +'<div class="ir" style="font-size:12px;"><span style="color:#0f4ab8;font-weight:700;">割引後小計</span><span style="color:#0f4ab8;font-weight:700;">'+pAmt(_hr.subtotal)+'</span></div>'
      :'<div class="ir" style="font-size:12px;"><span style="color:#888;">小計</span><span>'+pAmt(_hr.subtotal||_hr.total)+'</span></div>'
       +(_hr.discount>0?'<div class="ir" style="font-size:12px;"><span style="color:#ff6b6b;">割引</span><span style="color:#ff6b6b;">-'+pAmt(_hr.discount)+'</span></div>':""))
    +'<div class="ir" style="font-size:12px;"><span style="color:#888;">tax+SC ('+Math.round((_hr.rate||TAX_RATE)*100)+'%)</span><span>'+pAmt(_hr.tax)+'</span></div>'
    +'<div class="ir" style="font-size:15px;font-weight:700;"><span>合計</span><span style="color:#d4a017;">'+pAmt(_hr.total)+'</span></div>'
    +'</div>'
    +(canRestoreHist?'<button class="btn" data-rhid="'+_hr.id+'" onclick="restoreHistoryToFloor(this.dataset.rhid)" style="width:100%;margin-top:16px;padding:10px;background:rgba(74,222,128,.08);border:1px solid rgba(74,222,128,.25);color:#4ade80;border-radius:6px;font-size:13px;font-weight:800;touch-action:manipulation;">フロア復活して再編集</button>':'')
    +(window._histDetailBack?'<button class="btn" onclick="md=\''+window._histDetailBack+'\';rModal()" style="width:100%;margin-top:16px;padding:9px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#666;border-radius:6px;font-size:12px;touch-action:manipulation;">← 売上情報に戻る</button>':'')
    +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:'+(window._histDetailBack?'6':'16')+'px;padding:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:13px;">閉じる</button>'
    +'</div></div>';
}
  }
  else if(md==="castStatus"){
const castId=window._statusCastId;
const sh=getShiftByCastId(castId);
if(!sh){h='<div class="mo" onclick="closeM()"><div class="mb">エラー</div></div>';}
else{
  const status=sh.status||"waiting";
  const statusLbl=status==="break"?"休憩中":"待機中";
  const statusBg=status==="break"?"rgba(255,165,0,.1)":"rgba(74,222,128,.1)";
  const statusCol=status==="break"?"#ffa500":"#4ade80";
  const logs=sh.statusLog||[];
  const lastLog=logs.filter(l=>l.status===status&&!l.endTime).pop();
  const elapsed=lastLog?(Date.now()-lastLog.startTime):(Date.now()-sh.clockIn);
  const inT=new Date(sh.clockIn).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
  const activeTables=S.tables.filter(t=>S.sessions[t.id]);
  h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:440px;padding:20px;">'
    // キャスト名・状態
    +'<div style="text-align:center;padding:18px;background:'+statusBg+';border:2px solid '+statusCol+'44;border-radius:12px;margin-bottom:18px;">'
    +'<div style="font-size:24px;font-weight:700;color:#e8dcc8;letter-spacing:.05em;margin-bottom:6px;">'+sh.castName+'</div>'
    +'<div style="font-size:14px;color:'+statusCol+';margin-bottom:10px;">'+statusLbl+'&nbsp;&nbsp;入店: '+inT+'〜</div>'
    +'<div data-modal-timer="'+(lastLog?lastLog.startTime:sh.clockIn)+'" style="font-size:32px;font-family:monospace;font-weight:700;color:'+statusCol+';">'+ts(elapsed).slice(3)+'</div>'
    +'</div>'
    // テーブルへ付ける
    +'<div class="st" style="margin-bottom:10px;">テーブルへ付ける</div>'
    +(activeTables.length
      ?'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:8px;margin-bottom:16px;">'
        +activeTables.map(t=>{
          const ts2=S.sessions[t.id];
          const guests=ts2?.guests||"";
          return '<button class="btn" data-tid10="'+t.id+'" data-cid10b="'+castId+'" data-cn10b="'+sh.castName+'" onclick="openTsukeAuto(this.dataset.cid10b,this.dataset.cn10b,this.dataset.tid10,null)" style="padding:12px 8px;background:rgba(167,139,250,.1);border:2px solid rgba(167,139,250,.3);color:#a78bfa;border-radius:8px;font-size:13px;font-weight:700;text-align:center;touch-action:manipulation;">'+t.label+'<div style="font-size:10px;color:#a78bfa88;margin-top:2px;">'+guests+'名</div></button>';
        }).join("")
        +'</div>'
      :'<div style="font-size:12px;color:#444;margin-bottom:16px;padding:10px;background:rgba(255,255,255,.03);border-radius:6px;text-align:center;">入店中のテーブルなし</div>'
    )
    // 状態変更
    +'<div class="st" style="margin-bottom:10px;">状態を変更</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">'
    +(status!=="waiting"?'<button class="btn" data-cid10="'+castId+'" onclick="moveToWaiting(this.dataset.cid10);closeM()" style="padding:14px;background:rgba(74,222,128,.12);border:2px solid rgba(74,222,128,.3);color:#4ade80;border-radius:8px;font-size:14px;font-weight:700;touch-action:manipulation;">待機へ</button>':"<div></div>")
    +(status!=="break"?'<button class="btn" data-cid11="'+castId+'" onclick="moveToBreak(this.dataset.cid11);closeM()" style="padding:14px;background:rgba(255,165,0,.1);border:2px solid rgba(255,165,0,.3);color:#ffa500;border-radius:8px;font-size:14px;font-weight:700;touch-action:manipulation;">休憩へ</button>':"<div></div>")
    +'</div>'
    // 退勤登録 or 退勤取消
    +(sh.clockOut
      ?'<button class="btn" data-sid14="'+sh.id+'" onclick="cancelClockOut(this.dataset.sid14)" style="width:100%;padding:14px;background:rgba(74,222,128,.1);border:2px solid rgba(74,222,128,.3);color:#4ade80;border-radius:8px;font-size:15px;font-weight:700;margin-bottom:10px;touch-action:manipulation;">↩ 退勤を取消して出勤に戻す</button>'
      :'<button class="btn" data-sid13="'+sh.id+'" onclick="shiftMd={step:\'time\',mode:\'out\',castId:\''+castId+'\',shiftId:this.dataset.sid13,time:roundHHMM(15),bizDayId:S.activeBizDay};md=\'shift\';rModal()" style="width:100%;padding:14px;background:rgba(255,80,80,.12);border:2px solid rgba(255,80,80,.35);color:#ff6b6b;border-radius:8px;font-size:15px;font-weight:700;margin-bottom:10px;touch-action:manipulation;">退勤登録</button>'
    )
    +'<button class="btn" data-cid12="'+castId+'" onclick="window._historyCastId=this.dataset.cid12;md=\'castHistory\';rModal()" style="width:100%;padding:11px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;font-size:13px;touch-action:manipulation;">付け回し履歴</button>'
    +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:8px;padding:9px;font-size:12px;color:#555;background:none;">閉じる</button>'
    +'</div></div>';
}
  }
  else if(md==="castHistory"){
const castId=window._historyCastId;
const sh=Object.values(S.shifts||{}).find(sh=>String(sh.castId)===String(castId));
const cname=sh?.castName||S.casts.find(c=>String(c.id)===String(castId))?.name||"不明";
// このキャストの全付け回し履歴（現在の営業日）
const myA=Object.values(S.assignments||{}).filter(a=>String(a.castId)===String(castId)).sort((a,b)=>a.startTime-b.startTime);
// statusLog
const slog=(sh?.statusLog||[]).slice().reverse();
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:420px;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:#d4a017;">'+cname+' の履歴</h3>'
  +'<div style="font-size:11px;color:#666;margin-bottom:14px;">本営業日</div>'
  // 付け回し履歴
  +(myA.length?'<div class="st" style="margin-bottom:8px;">付け回し ('+myA.length+'件)</div>'
    +'<div style="max-height:30vh;overflow-y:auto;margin-bottom:14px;">'
    +myA.slice().reverse().map(a=>{
      const col=ASSIGN_TYPES[a.type]?.col||"#888";
      const lbl=ASSIGN_TYPES[a.type]?.label||a.type;
      const sT=new Date(a.startTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
      const eT=a.endTime?new Date(a.endTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}):"継続中";
      const dur=a.endTime?fmtDur(a.endTime-a.startTime):"";
      const tbl=S.tables.find(t=>t.id===a.tableId)?.label||a.tableId;
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.05);">'
        +'<div><span style="font-size:10px;padding:1px 5px;border:1px solid '+col+'77;color:'+col+';border-radius:3px;margin-right:6px;">'+lbl+'</span><span style="font-size:12px;color:#bbb;">'+tbl+'</span></div>'
        +'<span style="font-size:11px;color:#555;">'+sT+'〜'+eT+(dur?' ('+dur+')':'')+'</span>'
        +'</div>';
    }).join("")
    +'</div>':'<div style="font-size:12px;color:#444;margin-bottom:14px;">付け回し履歴なし</div>')
  // 待機・休憩ログ
  +(slog.length?'<div class="st" style="margin-bottom:8px;">待機・休憩ログ</div>'
    +'<div style="max-height:20vh;overflow-y:auto;">'
    +slog.map(l=>{
      const col=l.status==="waiting"?"#4ade80":"#ffa500";
      const lbl=l.status==="waiting"?"待機":"休憩";
      const sT=new Date(l.startTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
      const eT=l.endTime?new Date(l.endTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}):"継続中";
      const dur=l.endTime?fmtDur(l.endTime-l.startTime):(fmtDur(Date.now()-l.startTime)+"〜");
      return '<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.04);">'
        +'<span style="font-size:11px;color:'+col+';">'+lbl+'</span>'
        +'<span style="font-size:11px;color:#555;">'+sT+'〜'+eT+' ('+dur+')</span>'
        +'</div>';
    }).join("")+'</div>':'')
  +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:14px;padding:9px;font-size:12px;color:#555;background:none;">閉じる</button>'
  +'</div></div>';
  }
  else if(md==="changeType"){
const a=S.assignments[window._editAid];
if(!a){h='<div class="mo" onclick="closeM()"><div class="mb">エラー</div></div>';}
else{
  let typeBtns="";
  Object.entries(ASSIGN_TYPES).forEach(([key,{label,col}])=>{
    const isCur=a.type===key;
    typeBtns+='<button class="btn" data-key="'+key+'" data-aid6="'+a.id+'" onclick="changeAssignType(this.dataset.aid6,this.dataset.key)" style="flex:1;padding:14px 8px;border-radius:8px;font-size:14px;font-weight:700;background:'+(isCur?"rgba(0,0,0,.3)":"rgba(0,0,0,.15)")+';border:2px solid '+col+(isCur?""+"88":"")+';color:'+col+';text-align:center;touch-action:manipulation;">'+(isCur?"✓ ":"")+label+'</button>';
  });
  h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:380px;">'
    +'<h3 style="margin-bottom:4px;font-size:16px;color:#a78bfa;">タイプ変更</h3>'
    +'<div style="font-size:14px;font-weight:700;color:#e8dcc8;margin-bottom:16px;">'+a.castName+'</div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;">'+typeBtns+'</div>'
    +'<button class="btn" onclick="closeM()" style="width:100%;margin-top:12px;padding:9px;font-size:12px;color:#555;background:none;">キャンセル</button>'
    +'</div></div>';
}
  }
  else if(md==="editAssignTime"){
const a=S.assignments[window._editAid];
if(!a){h='<div class="mo" onclick="closeM()"><div class="mb">エラー</div></div>';}
else{
  const sHHMM=new Date(a.startTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
  const eHHMM=a.endTime?new Date(a.endTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}):"";
  const col=ASSIGN_TYPES[a.type]?.col||"#888";
  const lbl=ASSIGN_TYPES[a.type]?.label||a.type;
  h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:360px;">'
    +'<h3 style="margin-bottom:4px;font-size:16px;color:#a78bfa;">時刻変更</h3>'
    +'<div style="margin-bottom:14px;"><span style="font-size:11px;padding:2px 7px;border:1px solid '+col+';color:'+col+';border-radius:3px;margin-right:8px;">'+lbl+'</span><span style="font-size:15px;font-weight:700;color:#e8dcc8;">'+a.castName+'</span></div>'
    +'<div class="st" style="margin-bottom:6px;">開始時刻</div>'
    +'<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">'
    +'<button class="btn" onclick="const el=document.getElementById(\'eat-start\');el.value=adjustHHMM(el.value,-1);" style="width:40px;height:40px;font-size:16px;font-weight:700;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#ccc;border-radius:6px;touch-action:manipulation;">−</button>'
    +'<input type="time" id="eat-start" class="ip" value="'+sHHMM+'" style="flex:1;font-size:16px;text-align:center;height:40px;padding:0;"/>'
    +'<button class="btn" onclick="const el=document.getElementById(\'eat-start\');el.value=adjustHHMM(el.value,1);" style="width:40px;height:40px;font-size:16px;font-weight:700;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#ccc;border-radius:6px;touch-action:manipulation;">＋</button>'
    +'</div>'
    +'<div style="display:flex;gap:5px;margin-bottom:12px;">'
    +([-10,-5,-1,1,5,10].map(d=>'<button class="btn" onclick="const el=document.getElementById(\'eat-start\');el.value=adjustHHMM(el.value,'+d+');" style="flex:1;padding:5px 2px;font-size:11px;font-weight:700;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#aaa;border-radius:5px;touch-action:manipulation;">'+(d>0?"+":"")+d+'</button>').join(""))
    +'</div>'
    +(a.endTime
      ?'<div class="st" style="margin-bottom:6px;">終了時刻</div>'
      +'<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">'
      +'<button class="btn" onclick="const el=document.getElementById(\'eat-end\');el.value=adjustHHMM(el.value,-1);" style="width:40px;height:40px;font-size:16px;font-weight:700;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#ccc;border-radius:6px;touch-action:manipulation;">−</button>'
      +'<input type="time" id="eat-end" class="ip" value="'+eHHMM+'" style="flex:1;font-size:16px;text-align:center;height:40px;padding:0;"/>'
      +'<button class="btn" onclick="const el=document.getElementById(\'eat-end\');el.value=adjustHHMM(el.value,1);" style="width:40px;height:40px;font-size:16px;font-weight:700;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#ccc;border-radius:6px;touch-action:manipulation;">＋</button>'
      +'</div>'
      +'<div style="display:flex;gap:5px;margin-bottom:14px;">'
      +([-10,-5,-1,1,5,10].map(d=>'<button class="btn" onclick="const el=document.getElementById(\'eat-end\');el.value=adjustHHMM(el.value,'+d+');" style="flex:1;padding:5px 2px;font-size:11px;font-weight:700;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#aaa;border-radius:5px;touch-action:manipulation;">'+(d>0?"+":"")+d+'</button>').join(""))
      +'</div>'
      :"")
    +'<div style="display:flex;gap:8px;">'
    +'<button class="btn gbg" onclick="saveAssignTimeEdit()" style="flex:2;padding:12px;font-size:14px;font-weight:700;border-radius:6px;touch-action:manipulation;">保存する</button>'
    +'<button class="btn" onclick="closeM()" style="flex:1;padding:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:6px;">キャンセル</button>'
    +'</div></div></div>';
}
  }
  else if(md==="startBizDay"){
const todayStr=getBizDate();
const selDate=window._selBizDate||todayStr;
const already=!!S.bizDays[selDate];
const rangeStr=getBizDateRange(selDate);
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:400px;">'
  +'<h3 style="margin-bottom:4px;font-size:18px;color:#d4a017;">営業を開始する</h3>'
  +'<div style="font-size:12px;color:#666;margin-bottom:20px;">営業日を選択してください</div>'
  +'<div class="st" style="margin-bottom:8px;">営業日</div>'
  +'<input type="date" class="ip" id="biz-date-input" value="'+selDate+'" style="font-size:16px;margin-bottom:8px;width:100%;max-width:200px;display:block;" oninput="updateBizDateWarn(this.value);document.getElementById(\'biz-range-note\').textContent=getBizDateRange(this.value)"/>'
  +'<div id="biz-range-note" style="font-size:12px;color:#888;margin-bottom:14px;">'+rangeStr+'</div>'
  +'<div id="biz-date-warn" style="padding:10px 14px;background:rgba(255,165,0,.08);border:1px solid rgba(255,165,0,.25);border-radius:6px;margin-bottom:14px;font-size:13px;color:#ffa500;display:'+(already?"":"none")+';">'+(posIsOp()?'この日付は記録済みです。開始すると上書きされます。':'この日付は記録済みです。別の日付を選ぶか、OPに確認してください。')+'</div>'
  +'<div style="display:flex;gap:8px;">'
  +'<button class="btn gbg" onclick="startBizDay(document.getElementById(\'biz-date-input\').value)" style="flex:2;padding:14px;font-size:15px;font-weight:700;border-radius:8px;touch-action:manipulation;">開始する</button>'
  +'<button class="btn" onclick="window._selBizDate=null;closeM()" style="flex:1;padding:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:8px;">キャンセル</button>'
  +'</div></div></div>';
  }
  else if(md==="endBizDay"){
const active=S.activeBizDay?S.bizDays[S.activeBizDay]:null;
const sales=(S.history||[]).reduce((a,h)=>a+h.total,0);
const pendingSales=Object.values(S.sessions||{}).reduce((a,s)=>a+ct(s).total,0);
const shiftCount=Object.values(S.shifts||{}).length;
const assignCount=Object.values(S.assignments||{}).filter(a=>a.endTime).length;
const openSessions=Object.values(S.sessions||{}).length;
const onduty=getOnduty().sort((a,b)=>(a.clockIn||0)-(b.clockIn||0));
const hasOnduty=onduty.length>0;
const attendanceIssues=endBizDayAttendanceIssues||CAST_ORDER_ATTENDANCE.missingOrders(S.history,S.shifts,S.sessions,S.tables,S.casts);
const endBlocked=hasOnduty||attendanceIssues.length>0;
h='<div class="mo" onclick="event.stopPropagation()"><div class="mb" onclick="event.stopPropagation()" style="max-width:440px;">'
  +'<h3 style="margin-bottom:4px;font-size:18px;color:#ff6b6b;">営業終了</h3>'
  +'<div style="font-size:13px;color:#888;margin-bottom:'+(active?.isReEdit?"8px":"20px")+'">'+(active?active.date:"")+'</div>'
  +(active?.isReEdit?'<div style="padding:8px 12px;background:rgba(56,189,248,.08);border:1px solid rgba(56,189,248,.2);border-radius:5px;font-size:11px;color:#38bdf8;margin-bottom:14px;">過去データ読み込みモード — 保存時に編集済データとして別バックアップが作成されます</div>':"")
  // 本日サマリー
  +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:20px;">'
  +'<div style="padding:12px;background:rgba(74,222,128,.06);border:1px solid rgba(74,222,128,.15);border-radius:8px;text-align:center;"><div style="font-size:10px;color:#888;margin-bottom:4px;">会計済み売上</div><div style="font-size:18px;font-weight:700;color:#4ade80;">'+pAmt(sales)+'</div></div>'
  +(pendingSales>0?'<div style="padding:12px;background:rgba(255,165,0,.06);border:1px solid rgba(255,165,0,.15);border-radius:8px;text-align:center;"><div style="font-size:10px;color:#ff6b6b;margin-bottom:4px;">未会計</div><div style="font-size:18px;font-weight:700;color:#ffa500;">'+pAmt(pendingSales)+'</div></div>':'<div style="padding:12px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);border-radius:8px;text-align:center;"><div style="font-size:10px;color:#888;margin-bottom:4px;">出退勤</div><div style="font-size:18px;font-weight:700;color:#bbb;">'+shiftCount+'名</div></div>')
  +'</div>'
  +(openSessions>0?'<div style="padding:10px 14px;background:rgba(255,80,80,.08);border:1px solid rgba(255,80,80,.2);border-radius:6px;margin-bottom:16px;font-size:13px;color:#ff6b6b;">会計未了のテーブルが '+openSessions+' 卓あります</div>':"")
  +(hasOnduty?'<div style="padding:12px 14px;background:rgba(255,80,80,.1);border:1px solid rgba(255,80,80,.3);border-radius:8px;margin-bottom:16px;color:#ff6b6b;"><div style="font-size:13px;font-weight:700;margin-bottom:8px;">未退勤のキャストがいます。営業終了には全員の退勤が必須です。</div><div style="display:flex;flex-direction:column;gap:5px;">'+onduty.map(sh=>'<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;color:#ffd1d1;"><span>'+((sh.castName||"不明"))+'</span><span>出勤 '+new Date(sh.clockIn).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"})+'</span></div>').join("")+'</div></div>':"")
  +attendanceWarningHtml(attendanceIssues)
  +'<div style="display:flex;gap:8px;">'
  +'<button class="btn" '+(endBlocked?'disabled':'onclick="endBizDay()"')+' style="flex:2;padding:14px 8px;font-size:15px;font-weight:700;border-radius:8px;background:rgba(255,80,80,.15);border:1px solid rgba(255,80,80,.35);color:#ff6b6b;touch-action:manipulation;'+(endBlocked?'opacity:.45;cursor:not-allowed;':'')+'">終了して保存する</button>'
  +'<button class="btn" onclick="closeM()" style="flex:1;padding:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:8px;">戻る</button>'
  +'</div></div></div>';
  }
  else if(md==="dh"){
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:340px;"><h3 style="margin-bottom:12px;font-size:16px;">この履歴を削除しますか？</h3><p style="font-size:13px;color:#888;margin-bottom:20px;">削除した履歴は元に戻せません。</p><div style="display:flex;gap:10px;"><button class="btn" onclick="doh()" style="flex:1;padding:10px;background:rgba(255,80,80,.15);border:1px solid rgba(255,80,80,.3);color:#ff6b6b;border-radius:4px;font-weight:600;touch-action:manipulation;">削除する</button><button class="btn" onclick="closeM()" style="flex:1;padding:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#888;border-radius:4px;">キャンセル</button></div></div></div>';
  }
  else if(md==="tc"&&(s||tableChangeBusy)){
const tl=S.tables.find(t=>t.id===at)?.label||"";
let tbs="";
S.tables.filter(t=>t.id!==at).forEach(t=>{
  const pending=tablePreparationPending(t.id);
  const inuse=tableChangeBusy||!!S.sessions[t.id]||pending;
  tbs+='<button class="btn" '+(inuse?"disabled":"")+' data-tid="'+t.id+'" onclick="tableChange(this.dataset.tid)" style="padding:14px 10px;text-align:center;background:'+(inuse?"rgba(255,255,255,.02)":"rgba(0,200,255,.08)")+';border:1px solid '+(inuse?"rgba(255,255,255,.05)":"rgba(0,200,255,.25)")+';color:'+(inuse?"#444":"#38bdf8")+';border-radius:6px;font-size:14px;cursor:'+(inuse?"not-allowed":"pointer")+';touch-action:manipulation;">'
    +t.label+(inuse?'<div style="font-size:10px;color:#555;margin-top:3px;">'+(pending?"会計終了済":"使用中")+'</div>':'<div style="font-size:10px;margin-top:3px;opacity:.6;">移動</div>')+'</button>';
});
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:460px;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:#38bdf8;">テーブルチェンジ</h3>'
  +'<div style="font-size:12px;color:#666;margin-bottom:16px;">'+tl+' の内容を別のテーブルへ移動</div>'
  +(tableChangeBusy?'<div role="status" aria-live="polite" style="padding:28px 0;text-align:center;color:#38bdf8;"><span class="tc-save-spinner" aria-hidden="true"></span><div style="margin-top:12px;">テーブルを移動・同期中...</div></div>':'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;">'+tbs+'</div>')
  +'<button class="btn" '+(tableChangeBusy?'disabled':'')+' onclick="closeM()" style="margin-top:16px;width:100%;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#888;border-radius:4px;font-size:13px;">キャンセル</button>'
  +'</div></div>';
  }
  else if(md==="est"&&s){
const estimateRoomType=sessionRoomType(s);
h='<div class="mo" onclick="closeM()"><div class="mb" onclick="event.stopPropagation()" style="max-width:420px;">'
  +'<h3 style="margin-bottom:4px;font-size:16px;color:#ffd700;">概算</h3>'
  +'<div style="font-size:12px;color:#666;margin-bottom:16px;">'+S.tables.find(t=>t.id===at)?.label+' · '+s.guests+'名</div>'
  +chargeToggle("シングルチャージ",estIncludeSingle,"setEstimateSingleIncluded",!isSingleChargeExtensionEligible(s))
  +(estimateRoomType
    ?'<div style="margin-bottom:14px;"><div class="st" style="margin-bottom:8px;">'+roomTypeLabel(estimateRoomType)+'室料</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">'
     +'<button class="btn" onclick="setEstimateRoomIncluded(false)" style="padding:11px;border-radius:6px;font-size:14px;font-weight:700;background:'+(!estIncludeRoom?'rgba(255,255,255,.14)':'rgba(255,255,255,.04)')+';border:2px solid '+(!estIncludeRoom?'#aaa':'rgba(255,255,255,.1)')+';color:'+(!estIncludeRoom?'#fff':'#666')+';touch-action:manipulation;">なし</button>'
     +'<button class="btn" onclick="setEstimateRoomIncluded(true)" style="padding:11px;border-radius:6px;font-size:14px;font-weight:700;background:'+(estIncludeRoom?'rgba(124,77,255,.2)':'rgba(124,77,255,.06)')+';border:2px solid '+(estIncludeRoom?'#a78bfa':'rgba(124,77,255,.2)')+';color:'+(estIncludeRoom?'#d8c8ff':'#6b5a91')+';touch-action:manipulation;">あり</button>'
     +'</div><div style="font-size:11px;color:#777;margin-top:6px;">ありの場合、'+roomTypeLabel(estimateRoomType)+'室料を延長概算に含めます</div></div>'
    :'')
  // カスタム延長入力
  +'<div style="margin-bottom:14px;">'
  +'<div class="st" style="margin-bottom:8px;">カスタム延長（分）</div>'
  +'<div style="display:flex;gap:8px;align-items:center;">'
  +'<input type="number" id="est-custom-min" class="ip" inputmode="numeric" min="0" step="10" placeholder="例: 45" value="'+(estCustomMin||"")+'" oninput="updateEstPreview()" style="flex:1;font-size:16px;text-align:center;" />'
  +'<span style="color:#666;font-size:13px;white-space:nowrap;">分延長</span>'
  +'</div>'
  +'</div>'
  // プレビュー（モーダル表示後にupdateEstPreviewで動的生成）
  +'<div id="est-preview" style="overflow-y:auto;max-height:45vh;"></div>'
  // ボタン
  +'<div style="display:flex;gap:8px;margin-top:16px;">'
  +'<button class="btn" onclick="printEstimate()" style="flex:1;padding:12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.15);color:#ddd;border-radius:6px;font-size:14px;font-weight:600;touch-action:manipulation;">概算印刷</button>'
  +'<button class="btn" onclick="closeM()" style="flex:1;padding:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:#888;border-radius:6px;font-size:13px;">閉じる</button>'
  +'</div>'
  +'</div></div>';
// DOMに挿入後すぐにプレビュー更新
c.innerHTML=h;
updateEstPreview();
return;
  }
  c.innerHTML=h;
  if(md==="castDrinkChange"&&castDrinkChangeState?.mode!=="cast")updateDrinkEditPreview();
  if(md==="setPrice")updateSetPricePreview();
  if(md==="startBizDay")setTimeout(()=>{const input=document.getElementById("biz-date-input");if(input)updateBizDateWarn(input.value);},0);
}

function castOrderCandidates(){
  const onIds=new Set(getOnduty().map(sh=>String(sh.castId)));
  const offDuty=offDutyCastSelection&&posIsOp();
  return sc().filter(c=>offDuty?!onIds.has(String(c.id)):onIds.has(String(c.id)));
}
function requireCastOrderTarget(cid){
  if(!posCanView("floor")||!sc().some(c=>String(c.id)===String(cid)))return posDenyAccess();
  if(!posIsOp()&&!getOnduty().some(sh=>String(sh.castId)===String(cid)))return posDenyAccess();
  return true;
}
function toggleOffDutyCastSelection(){
  if(!posIsOp()||!posCanView("floor"))return posDenyAccess();
  if(md!=="banai"&&!(md==="cd"&&cds===0))return;
  offDutyCastSelection=!offDutyCastSelection;rModal();
}
function offDutyCastButton(){
  if(!posIsOp())return "";
  return '<button type="button" class="btn off-duty-cast-button" onclick="toggleOffDutyCastSelection()" aria-pressed="'+offDutyCastSelection+'">'+(offDutyCastSelection?"出勤中に戻る":"休み")+'</button>';
}
function attendanceWarningHtml(issues){
  if(!issues.length)return "";
  return '<div class="cast-attendance-warning" role="alert"><strong>出勤実績のないキャストへのオーダーがあります。営業終了できません。</strong><ul>'+issues.map(issue=>'<li><strong>'+gmsEscapeHtml((issue.source==="history"?"会計履歴：":"未会計：")+issue.tableLabel)+'</strong><div>'+gmsEscapeHtml(issue.castName+"（"+issue.kinds.join("・")+"）")+'</div>'+(issue.startTime?'<div>入店 '+gmsEscapeHtml(new Date(issue.startTime).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}))+'</div>':"")+'</li>').join("")+'</ul></div>';
}
function scc(id){if(!requireCastOrderTarget(id))return;cdc=S.casts.find(c=>String(c.id)===String(id)).id;cds=1;rModal();}
function addCDC(){const el=document.getElementById("cdp");const p=parseInt(el?.value||"",10);if(!Number.isFinite(p)||p<0)return;openCastDrinkQty(cdc,p,"その他 "+fmt(p)+"円");}
function addExt2(id){
  const input=document.getElementById("extension-guests");
  if(input)extensionGuests=Number(input.value);
  const e=S.menus.extensions.find(e=>e.id===id);if(e)return addExt(e,extSingleIncluded);
}
function tryExt(){
  if(!posRequireView("floor")||chargeSaveBusy||checkoutBusy||tableChangeBusy||entryTimeBusy)return;
  banaiExtCastIds=[];
  const s=S.sessions[at];if(!s){om('ext');return;}
  chargeSessionIdentity=cloneData(s);extensionGuests=s.guests;extRoomIncluded=!!POS_CHARGES.defaultRoomType(s);extSingleIncluded=POS_CHARGES.defaultSC(s);
  const isAllFree=!(s.honShimeis&&s.honShimeis.length>0);
  const hasBanai=(s.banaiShimeis||[]).length>0;
  if(isAllFree&&hasBanai){om('banai-ext-cast');}else{om('ext');}
}
function toggleBanaiExtCast(cid){
  banaiExtCastIds=banaiExtCastIds.includes(cid)?banaiExtCastIds.filter(id=>id!==cid):[...banaiExtCastIds,cid];
  rModal();
}
function confirmBanaiExtCasts(){if(banaiExtCastIds.length>0)om('ext');}
function addSCToSession(){
  const targetId=chargeTargetId,legacyId=chargeLegacyId;
  return saveChargeChange(s=>POS_CHARGES.addSC(s,targetId,offset=>({id:"sc_add_"+Date.now()+"_"+Math.random().toString(36).slice(2,8)+"_"+offset,label:"シングルチャージ"+(targetId==="base"?"":"（延長）"),price:singleChargePrice(),qty:1}),legacyId));
}
async function doh(){
  if(!posIsOp())return posDenyAccess();
  if(!posRequireView("history"))return;
  const expectedActiveBizDay=S.activeBizDay;
  const record=S.history.find(h=>String(h.id)===String(dhi));if(!record)return;
  return withDataOperation("history:"+record.id,async()=>{
    try{await guardedHistoryRecordUpdate(cloneData(record),null,expectedActiveBizDay);if(S.activeBizDay!==expectedActiveBizDay)return;sbs(true,"同期済み ✓");dhi=null;closeM();render();}
    catch(error){sbs(false,"保存エラー");alert(error.userMessage||"会計履歴を削除できませんでした。最新状態を確認してください。");}
  });
}

// ===== 出勤・退勤 =====
const ASSIGN_TYPES={hon:{label:"本指名",col:"#ff4444"},free:{label:"フリー",col:"#38bdf8"},help:{label:"ヘルプ",col:"#e8dcc8"},banai:{label:"場内指名",col:"#4ade80"}};
const TYPE_SFX={hon:"本",free:"F",help:"H",banai:"場"};
let shiftMd={step:"cast",mode:"in",castId:null,shiftId:null,time:"",bizDayId:null};
let tsukeMd={step:"cast",castId:null,type:null,time:"",useNow:true};

function nowHHMM(){const d=new Date();return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");}
// 営業日定義: 19:00～翌18:59。19:00以降は当日、18:59以前は前日が営業日
function getBizDate(){const d=new Date();if(d.getHours()<19){d.setDate(d.getDate()-1);}return d.toLocaleDateString("sv-SE");}
function getBizDateRange(dateStr){
  const d=new Date(dateStr+"T19:00:00");
  const next=new Date(d);next.setDate(next.getDate()+1);
  const fmt=dt=>(dt.getMonth()+1)+"/"+(dt.getDate());
  return fmt(d)+" 19:00 ～ "+fmt(next)+" 18:59";
}
function roundHHMM(stepMin){
  const d=new Date();
  const total=d.getHours()*60+d.getMinutes();
  const rounded=Math.round(total/stepMin)*stepMin;
  const h=Math.floor(rounded/60)%24;const m=rounded%60;
  return String(h).padStart(2,"0")+":"+String(m).padStart(2,"0");
}
function adjustHHMM(hhmm,deltaMins){
  // HH:MM を deltaMins 分増減して返す
  if(!hhmm||!hhmm.includes(":"))hhmm=roundHHMM(1);
  const [h,m]=hhmm.split(":").map(Number);
  let total=h*60+m+deltaMins;
  total=((total%1440)+1440)%1440; // 24時間循環
  return String(Math.floor(total/60)).padStart(2,"0")+":"+String(total%60).padStart(2,"0");
}
function hhmm2ts(hhmm,bizDate){
  if(!hhmm||!hhmm.includes(":"))return Date.now();
  const[h,m]=hhmm.split(":").map(Number);
  const baseBizDate=bizDate||S.activeBizDay||getBizDate();
  const d=new Date(baseBizDate+"T19:00:00");
  if(h>=19)d.setHours(h,m,0,0);
  else{d.setDate(d.getDate()+1);d.setHours(h,m,0,0);}
  return d.getTime();
}
function getOnduty(){
  return Object.values(S.shifts||{}).filter(sh=>!sh.clockOut);
}
function getOndutyIds(){return new Set(getOnduty().map(sh=>sh.castId));}
function getWaitingCasts(){return getOnduty().filter(sh=>(sh.status||"waiting")==="waiting");}
function getBreakCasts(){return getOnduty().filter(sh=>sh.status==="break");}
function getActiveCasts(){return getOnduty().filter(sh=>sh.status==="active");}
function getShiftByCastId(castId){return getOnduty().find(sh=>String(sh.castId)===String(castId));}
function fmtDur(ms){
  ms=safeDurationMs(ms);
  const h=Math.floor(ms/3600000);const m=Math.floor((ms%3600000)/60000);
  return h>0?h+"h"+m+"m":m+"m";
}
const MAX_SHIFT_MS=24*60*60*1000;
function safeDurationMs(ms){
  ms=Number(ms)||0;
  if(!isFinite(ms)||ms<=0)return 0;
  return Math.min(ms,MAX_SHIFT_MS);
}
function safeShiftDurationMs(sh,nowMs){
  if(!sh)return 0;
  const start=Number(sh.clockIn)||0;
  const end=Number(sh.clockOut)||Number(nowMs||Date.now());
  if(!start||!end||!isFinite(start)||!isFinite(end)||end<=start)return 0;
  return safeDurationMs(end-start);
}
function remoteActiveShift(root,castId){
  return Object.values(root.shifts||{}).find(sh=>String(sh.castId)===String(castId)&&!sh.clockOut);
}
function remoteActiveAssign(root,castId,ignoreIds=[]){
  const ignored=ignoreIds.map(String);
  return Object.values(root.assignments||{}).find(a=>String(a.castId)===String(castId)&&!a.endTime&&!ignored.includes(String(a.id)));
}

async function clockIn(castId,time,expectedActiveBizDay=S.activeBizDay){
  if(!posRequireAttendanceBusinessDay(expectedActiveBizDay))return;
  const c=S.casts.find(c=>String(c.id)===String(castId));
  if(!c)return;
  const t=hhmm2ts(time||nowHHMM(),expectedActiveBizDay);
  const sid="sh_"+Date.now()+"_"+Math.random().toString(36).slice(2,7);
  // statusLogは待機・休憩の開始/終了を記録する配列
  const castType=normalizeCastType(c.castType,c.isTrial,c.status);
  const desired={id:sid,castId:c.id,castName:c.name,castType,isTrial:castType==="trial",clockIn:t,clockOut:null,status:"waiting",statusLog:[{status:"waiting",startTime:t,endTime:null}]};
  await withDataOperation("cast:"+castId,async()=>{
    try{
      await guardedCheckedUpdateOptimistic(
        {[FB_ROOT+"/shifts/"+sid]:desired},
        root=>{
          if(remoteActiveShift(root,castId))return{ok:false,message:"このキャストは他端末で既に出勤中です。最新状態を確認してください。"};
          if(Object.values(root.shifts||{}).some(sh=>String(sh.castId)===String(castId)))return{ok:false,message:"このキャストはこの営業日ですでに退勤済みです。誤って退勤した場合は「退勤取消」を使ってください。"};
          return{ok:true};
        },
        {deferOptimistic:true,expectedActiveBizDay,createRecords:["shifts/"+sid],nodeUpdate:{expectedActiveBizDay,createRecords:["shifts/"+sid],readAllShiftCasts:[castId]}}
      );
      if(S.activeBizDay!==expectedActiveBizDay)return;
      sbs(true,"同期済み ✓");closeM();render();
    }catch(e){
      sbs(false,"保存エラー");
      alert(e.userMessage||"出勤保存に失敗しました。最新状態を確認してください。");
    }
  });
}
function shiftWithStatus(shift,newStatus,changedAt=Date.now()){
  if(!shift)return null;
  const sh=cloneData(shift);
  // 現在のstatusLogの最後のエントリを閉じる
  if(!sh.statusLog)sh.statusLog=[];
  const last=sh.statusLog[sh.statusLog.length-1];
  if(last&&!last.endTime)last.endTime=changedAt;
  // 新しいステータスを追加（activeはログ不要）
  if(newStatus==="waiting"||newStatus==="break"){
sh.statusLog.push({status:newStatus,startTime:changedAt,endTime:null});
  }
  sh.status=newStatus;
  return sh;
}
async function clockOut(shiftId,time,expectedActiveBizDay=S.activeBizDay){
  if(!posRequireAttendanceBusinessDay(expectedActiveBizDay))return;
  const current=S.shifts[shiftId];if(!current)return;
  const expected=cloneData(current);
  const desired=cloneData(current);
  desired.clockOut=hhmm2ts(time||nowHHMM(),expectedActiveBizDay);
  // 退勤が出勤より前なら翌日扱い
  if(desired.clockOut<=desired.clockIn)desired.clockOut+=86400000;
  if(desired.clockOut-desired.clockIn>86400000){alert("勤務時間は24時間以内にしてください。");return;}
  await withDataOperation("cast:"+current.castId,async()=>{
    try{
      await guardedCheckedUpdateOptimistic(
        {[FB_ROOT+"/shifts/"+shiftId]:desired},
        root=>{
          const remote=(root.shifts||{})[shiftId];
          if(!remote)return{ok:false,message:"この出勤データは他端末で削除されています。最新状態を確認してください。"};
          if(remote.clockOut)return{ok:false,message:"このキャストは他端末で既に退勤済みです。最新状態を確認してください。"};
          if(remoteActiveAssign(root,current.castId))return{ok:false,message:"付け回し中のため退勤できません。先に付け回しを終了してください。"};
          return{ok:true};
        },
        {deferOptimistic:true,expectedActiveBizDay,expectedRecords:{["shifts/"+shiftId]:expected},nodeUpdate:{expectedActiveBizDay,expectedRecords:{["shifts/"+shiftId]:expected},readActiveAssignCasts:[current.castId]}}
      );
      if(S.activeBizDay!==expectedActiveBizDay)return;
      sbs(true,"同期済み ✓");closeM();render();
    }catch(e){
      sbs(false,"保存エラー");
      alert(e.userMessage||"退勤保存に失敗しました。最新状態を確認してください。");
    }
  });
}
function saveLocalBackup(){/* localStorageバックアップは廃止、Firebase backup/bizDaysを使用 */}

async function cancelClockOut(shiftId){
  const expectedActiveBizDay=S.activeBizDay;
  if(!posRequireAttendanceBusinessDay(expectedActiveBizDay))return;
  if(!confirm("退勤をキャンセルして出勤状態に戻します。よろしいですか？"))return;
  const current=S.shifts[shiftId];if(!current)return;
  const expected=cloneData(current);
  const desired=cloneData(current);
  delete desired.clockOut;
  // statusをwaitingに戻す
  desired.status="waiting";
  await withDataOperation("cast:"+current.castId,async()=>{
    try{
      await guardedCheckedUpdateOptimistic(
        {[FB_ROOT+"/shifts/"+shiftId]:desired},
        root=>{
          const other=Object.values(root.shifts||{}).find(sh=>String(sh.castId)===String(current.castId)&&String(sh.id)!==String(shiftId)&&!sh.clockOut);
          if(other)return{ok:false,message:"このキャストは別の出勤記録ですでに出勤中です。"};
          return{ok:true};
        },
        {deferOptimistic:true,expectedActiveBizDay,expectedRecords:{["shifts/"+shiftId]:expected},nodeUpdate:{expectedActiveBizDay,expectedRecords:{["shifts/"+shiftId]:expected},readActiveShiftCasts:[current.castId]}}
      );
      if(S.activeBizDay!==expectedActiveBizDay)return;
      sbs(true,"同期済み ✓");closeM();render();
    }catch(e){
      sbs(false,"保存エラー");
      alert(e.userMessage||"退勤キャンセルの保存に失敗しました。最新状態を確認してください。");
    }
  });
}
function confirmShiftTime(){
  if(!posRequireAttendanceBusinessDay(shiftMd.bizDayId))return;
  const el=document.getElementById("shift-time");
  const t=(el&&el.value)?el.value:nowHHMM();
  if(shiftMd.mode==="in"){
clockIn(shiftMd.castId,t,shiftMd.bizDayId);
  }else{
clockOut(shiftMd.shiftId,t,shiftMd.bizDayId);
  }
}
function openShiftMd(mode){
  if(!posRequireAttendanceBusinessDay())return;
  shiftMd={step:"cast",mode,castId:null,shiftId:null,time:roundHHMM(15),bizDayId:S.activeBizDay};
  md="shift";rModal();
}
function editShift(sid){
  if(!posRequireAttendanceBusinessDay())return;
  shiftMd={step:"edit",mode:"in",castId:null,shiftId:sid,time:"",bizDayId:S.activeBizDay};md="shift";rModal();
}
async function saveShiftEdit(){
  const expectedActiveBizDay=shiftMd.bizDayId;
  if(!posRequireAttendanceBusinessDay(expectedActiveBizDay))return;
  const shiftId=shiftMd.shiftId;
  const current=S.shifts[shiftId];if(!current)return;
  const expected=cloneData(current);
  const desired=cloneData(current);
  const inEl=document.getElementById("se-in");
  const outEl=document.getElementById("se-out");
  if(inEl&&inEl.value)desired.clockIn=hhmm2ts(inEl.value,expectedActiveBizDay);
  if(outEl&&outEl.value){
desired.clockOut=hhmm2ts(outEl.value,expectedActiveBizDay);
if(desired.clockOut<=desired.clockIn)desired.clockOut+=86400000;
  }else{desired.clockOut=null;}
  if(desired.clockOut&&desired.clockOut-desired.clockIn>86400000){alert("勤務時間は24時間以内にしてください。");return;}
  await withDataOperation("cast:"+current.castId,async()=>{
    try{
      await guardedCheckedUpdateOptimistic(
        {[FB_ROOT+"/shifts/"+shiftId]:desired},
        root=>{
          const other=Object.values(root.shifts||{}).find(sh=>String(sh.castId)===String(current.castId)&&String(sh.id)!==String(shiftId)&&!sh.clockOut);
          if(!desired.clockOut&&other)return{ok:false,message:"このキャストは別の出勤記録ですでに出勤中です。"};
          if(!current.clockOut&&desired.clockOut&&remoteActiveAssign(root,current.castId))return{ok:false,message:"付け回し中のため退勤時刻を設定できません。先に付け回しを終了してください。"};
          return{ok:true};
        },
        {deferOptimistic:true,expectedActiveBizDay,expectedRecords:{["shifts/"+shiftId]:expected},nodeUpdate:{expectedActiveBizDay,expectedRecords:{["shifts/"+shiftId]:expected},readActiveShiftCasts:[current.castId],readActiveAssignCasts:[current.castId]}}
      );
      if(S.activeBizDay!==expectedActiveBizDay)return;
      sbs(true,"同期済み ✓");closeM();render();
    }catch(e){
      sbs(false,"保存エラー");
      alert(e.userMessage||"出退勤時刻の保存に失敗しました。最新状態を確認してください。");
    }
  });
}
async function deleteShift(sid){
  const expectedActiveBizDay=md==="shift"?shiftMd.bizDayId:S.activeBizDay;
  if(!posRequireAttendanceBusinessDay(expectedActiveBizDay))return;
  const current=S.shifts[sid];if(!current)return;
  if(!confirm("この出退勤記録を削除します。よろしいですか？"))return;
  const expected=cloneData(current);
  await withDataOperation("cast:"+current.castId,async()=>{
    try{
      await guardedShiftDelete(sid,expected,expectedActiveBizDay);
      if(S.activeBizDay!==expectedActiveBizDay)return;
      sbs(true,"同期済み ✓");closeM();render();
    }catch(e){
      sbs(false,"保存エラー");
      alert(e.userMessage||"出退勤記録の削除に失敗しました。最新状態を確認してください。");
    }
  });
}
function exportShiftCSV(){
  if(!posRequireAttendanceBusinessDay())return;
  const data=Object.values(S.shifts||{});
  if(!data.length){alert("出勤データがありません");return;}
  const bom="\uFEFF";
  const header=["キャスト名","出勤時刻","退勤時刻","勤務時間"].join(",");
  const rows=data.sort((a,b)=>a.clockIn-b.clockIn).map(sh=>{
const inT=new Date(sh.clockIn).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
const outT=sh.clockOut?new Date(sh.clockOut).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"}):"退勤なし";
const dur=sh.clockOut?fmtDur(sh.clockOut-sh.clockIn):"";
return[sh.castName,inT,outT,dur].join(",");
  });
  const csv=bom+header+"\n"+rows.join("\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob);
  const bizDate=S.activeBizDay||getBizDate();
  const a=document.createElement("a");a.href=url;a.download="shift_"+bizDate+".csv";a.click();URL.revokeObjectURL(url);
}

// ===== 付け回し =====
function confirmTsuke(){
  const tableId=tsukeMd.tableId||at;
  if(!tableId){alert("テーブルを選択してください");return;}
  if(!tsukeMd.castId){alert("キャストを選択してください");return;}
  if(!tsukeMd.type){alert("種別を選択してください");return;}
  const useNow=tsukeMd.useNow!==false; // デフォルトtrue
  const prevAssignId=tsukeMd.prevAssignId||null;
  if(useNow){
startAssignNow(tsukeMd.castId,tableId,tsukeMd.type,prevAssignId);
  }else{
const el=document.getElementById("tsuke-time");
const t=(el&&el.value)?el.value:nowHHMM();
startAssign(tsukeMd.castId,tableId,tsukeMd.type,t,prevAssignId);
  }
  tsukeMd={step:"cast",castId:null,type:null,tableId:null,time:"",useNow:true,prevAssignId:null};
}
async function startAssignNow(castId,tableId,type,prevAssignId=null){
  return startAssignAt(castId,tableId,type,Date.now(),prevAssignId);
}
async function startAssign(castId,tableId,type,time,prevAssignId=null){
  return startAssignAt(castId,tableId,type,hhmm2ts(time||nowHHMM()),prevAssignId);
}
async function startAssignAt(castId,tableId,type,startTs,prevAssignId=null){
  if(isPendingCastMove(castId,prevAssignId)){sbs(false,"保存中...");return;}
  const c=S.casts.find(c=>String(c.id)===String(castId));
  if(!c){alert("キャストが見つかりません");return;}
  const localSession=S.sessions[tableId];
  if(!localSession){alert("このテーブルは会計済み、または空席です。");return;}
  const shift=getShiftByCastId(castId);
  if(!shift){alert("出勤していないキャストは付け回しできません。");return;}
  const existing=Object.values(S.assignments||{}).find(a=>String(a.castId)===String(castId)&&!a.endTime&&String(a.id)!==String(prevAssignId||""));
  if(existing){alert(c.name+"は既に"+(S.tables.find(t=>t.id===existing.tableId)?.label||"他テーブル")+"についています");return;}
  const previous=prevAssignId?S.assignments[prevAssignId]:null;
  if(prevAssignId&&(!previous||previous.endTime||String(previous.castId)!==String(castId))){alert("移動元の付け回し情報が最新ではありません。");return;}
  const aid="a_"+Date.now()+"_"+Math.random().toString(36).slice(2,7);
  const desiredAssignment={id:aid,castId:c.id,castName:c.name,tableId,type,startTime:startTs,attachedAt:startTs,endTime:null,sessionId:localSession.startTime,typeHistory:[{type,startTime:startTs}]};
  const desiredShift=shiftWithStatus(shift,"active",Date.now());
  const desiredPrevious=previous?{...cloneData(previous),endTime:startTs}:null;
  const updates={
    [FB_ROOT+"/assignments/"+aid]:desiredAssignment,
    [FB_ROOT+"/shifts/"+shift.id]:desiredShift
  };
  const expectedRecords={["shifts/"+shift.id]:cloneData(shift)};
  if(desiredPrevious){
    updates[FB_ROOT+"/assignments/"+previous.id]=desiredPrevious;
    expectedRecords["assignments/"+previous.id]=cloneData(previous);
  }
  await withDataOperation("cast:"+castId,async()=>{
    try{
      closeM();
      await guardedCheckedUpdateOptimistic(
        updates,
        root=>{
          const remoteSession=(root.sessions||{})[tableId];
          if(!remoteSession||Number(remoteSession.startTime||0)!==Number(localSession.startTime||0))return{ok:false,message:"対象テーブルは他端末で会計または変更されています。"};
          const remoteShift=(root.shifts||{})[shift.id];
          if(!remoteShift||remoteShift.clockOut)return{ok:false,message:"このキャストは他端末で退勤済みです。"};
          if(remoteActiveAssign(root,castId,[prevAssignId].filter(Boolean)))return{ok:false,message:"このキャストは他端末で既に付け回し中です。"};
          if(prevAssignId){
            const remotePrevious=(root.assignments||{})[prevAssignId];
            if(!remotePrevious||remotePrevious.endTime)return{ok:false,message:"移動元の付け回しは他端末ですでに終了しています。"};
          }
          return{ok:true};
        },
        {expectedRecords,createRecords:["assignments/"+aid],nodeUpdate:{expectedRecords,createRecords:["assignments/"+aid],readPaths:["sessions/"+tableId],readActiveAssignCasts:[castId]}}
      );
      sbs(true,"同期済み ✓");closeM();render();
    }catch(e){
      sbs(false,"保存エラー");
      alert(e.userMessage||"付け回し保存に失敗しました。最新状態を確認してください。");
    }
  });
}
async function changeAssignType(aid,newType){
  if(isPendingAssignment(aid)){sbs(false,"保存中...");return;}
  const current=S.assignments[aid];if(!current)return;
  const expected=cloneData(current);
  const desired=assignmentWithType(current,newType);
  await withDataOperation("assignment:"+aid,async()=>{
    try{
      await guardedRecordSet("assignments",aid,expected,desired);
      sbs(true,"同期済み ✓");closeM();render();
    }catch(e){
      sbs(false,"保存エラー");
      alert(e.userMessage||"付け回し種別の保存に失敗しました。最新状態を確認してください。");
    }
  });
}
function openChangeType(aid){if(isPendingAssignment(aid)){sbs(false,"保存中...");return;}window._editAid=aid;md="changeType";rModal();}
function openCastStatusModal(castId){window._statusCastId=castId;md="castStatus";rModal();}
async function endAssign(aid){
  if(isPendingAssignment(aid)){sbs(false,"保存中...");return;}
  const current=S.assignments[aid];if(!current)return;
  const expected=cloneData(current);
  const now2=Date.now();
  const desired={...cloneData(current),endTime:now2};
  const shift=getShiftByCastId(current.castId);
  const desiredShift=shift?shiftWithStatus(shift,"waiting",now2):null;
  const updates={[FB_ROOT+"/assignments/"+aid]:desired};
  const expectedRecords={["assignments/"+aid]:expected};
  if(desiredShift){
    updates[FB_ROOT+"/shifts/"+shift.id]=desiredShift;
    expectedRecords["shifts/"+shift.id]=cloneData(shift);
  }
  await withDataOperation("cast:"+current.castId,async()=>{
    try{
      closeM();
      await guardedCheckedUpdateOptimistic(updates,root=>{
        const remote=(root.assignments||{})[aid];
        if(!remote)return{ok:false,message:"この付け回しは他端末で削除されています。最新状態を確認してください。"};
        if(remote.endTime)return{ok:false,message:"この付け回しは他端末で既に終了済みです。最新状態を確認してください。"};
        return{ok:true};
      },{expectedRecords,nodeUpdate:{expectedRecords}});
      sbs(true,"同期済み ✓");closeM();render();
    }catch(e){
      sbs(false,"保存エラー");
      alert(e.userMessage||"付け回し終了に失敗しました。最新状態を確認してください。");
    }
  });
}
async function moveToBreak(castId){
  if(isPendingCastMove(castId,null)){sbs(false,"保存中...");return;}
  const now2=Date.now();
  const assignment=Object.values(S.assignments||{}).find(x=>String(x.castId)===String(castId)&&!x.endTime);
  const shift=getShiftByCastId(castId);
  if(!shift){alert("出勤情報が見つかりません。最新状態を確認してください。");return;}
  const desiredShift=shiftWithStatus(shift,"break",now2);
  const updates={[FB_ROOT+"/shifts/"+shift.id]:desiredShift};
  const expectedRecords={["shifts/"+shift.id]:cloneData(shift)};
  if(assignment){
    updates[FB_ROOT+"/assignments/"+assignment.id]={...cloneData(assignment),endTime:now2};
    expectedRecords["assignments/"+assignment.id]=cloneData(assignment);
  }
  await withDataOperation("cast:"+castId,async()=>{
    try{
      closeM();
      await guardedCheckedUpdateOptimistic(updates,root=>{
        const remoteAssignment=remoteActiveAssign(root,castId);
        if(assignment&&(!remoteAssignment||String(remoteAssignment.id)!==String(assignment.id)))return{ok:false,message:"付け回し状態が他端末で変更されています。"};
        if(!assignment&&remoteAssignment)return{ok:false,message:"このキャストは他端末で付け回し中です。"};
        return{ok:true};
      },{expectedRecords,nodeUpdate:{expectedRecords,readActiveAssignCasts:[castId]}});
      sbs(true,"同期済み ✓");closeM();render();
    }catch(e){
      sbs(false,"保存エラー");
      alert(e.userMessage||"休憩への変更に失敗しました。最新状態を確認してください。");
    }
  });
}
async function moveToWaiting(castId){
  if(isPendingCastMove(castId,null)){sbs(false,"保存中...");return;}
  const shift=getShiftByCastId(castId);
  if(!shift){alert("出勤情報が見つかりません。最新状態を確認してください。");return;}
  const desiredShift=shiftWithStatus(shift,"waiting",Date.now());
  const expectedRecords={["shifts/"+shift.id]:cloneData(shift)};
  await withDataOperation("cast:"+castId,async()=>{
    try{
      closeM();
      await guardedCheckedUpdateOptimistic(
        {[FB_ROOT+"/shifts/"+shift.id]:desiredShift},
        root=>remoteActiveAssign(root,castId)
          ?{ok:false,message:"付け回し中のため待機へ変更できません。先に付け回しを終了してください。"}
          :{ok:true},
        {expectedRecords,nodeUpdate:{expectedRecords,readActiveAssignCasts:[castId]}}
      );
      sbs(true,"同期済み ✓");closeM();render();
    }catch(e){
      sbs(false,"保存エラー");
      alert(e.userMessage||"待機への変更に失敗しました。最新状態を確認してください。");
    }
  });
}
async function deleteAssign(aid){
  if(isPendingAssignment(aid)){sbs(false,"保存中...");return;}
  const current=S.assignments[aid];if(!current)return;
  if(!confirm("この付け回し履歴を削除します。よろしいですか？"))return;
  const expected=cloneData(current);
  const wasActive=!current.endTime;
  const shift=wasActive?getShiftByCastId(current.castId):null;
  const updates={[FB_ROOT+"/assignments/"+aid]:null};
  const expectedRecords={["assignments/"+aid]:expected};
  if(shift){
    updates[FB_ROOT+"/shifts/"+shift.id]=shiftWithStatus(shift,"waiting",Date.now());
    expectedRecords["shifts/"+shift.id]=cloneData(shift);
  }
  await withDataOperation("cast:"+current.castId,async()=>{
    try{
      closeM();
      await guardedCheckedUpdateOptimistic(updates,root=>{
        const remote=(root.assignments||{})[aid];
        if(!remote)return{ok:false,message:"この付け回しは他端末で既に削除されています。最新状態を確認してください。"};
        return{ok:true};
      },{expectedRecords});
      sbs(true,"同期済み ✓");closeM();render();
    }catch(e){
      sbs(false,"保存エラー");
      alert(e.userMessage||"付け回し削除に失敗しました。最新状態を確認してください。");
    }
  });
}

// ===== 出勤画面 =====
function rShifts(){
  if(!posCanView("shifts"))return '<div class="access-home">営業開始後に出勤画面を開いてください。</div>';
  // S.shiftsは現在の営業日データのみ含むため、追加フィルタリング不要
  const onduty=getOnduty().sort((a,b)=>a.clockIn-b.clockIn);
  const onIds=new Set(onduty.map(sh=>String(sh.castId)));
  const allToday=Object.values(S.shifts||{});
  const done=allToday.filter(sh=>sh.clockOut).sort((a,b)=>b.clockIn-a.clockIn);
  const totalMs=allToday.reduce((a,sh)=>a+safeShiftDurationMs(sh),0);
  const castIds=new Set();
  const duplicateCastIds=new Set();
  for(const sh of allToday){
    const castId=String(sh.castId);
    if(castIds.has(castId))duplicateCastIds.add(castId);
    castIds.add(castId);
  }
  const reviewBadge='<span style="color:#fbbf24;font-size:11px;font-weight:700;margin-left:8px;">要確認</span>';

  let html='<div style="max-width:720px;margin:0 auto;">';
  html+='<h2 style="font-family:Cormorant Garamond,serif;font-size:22px;color:#d4a017;margin-bottom:16px;">出勤管理</h2>';

  // アクションボタン
  html+='<div style="display:flex;gap:10px;margin-bottom:16px;">';
  html+='<button class="btn gbg" onclick="openShiftMd(\'in\')" style="flex:1;padding:14px;font-size:15px;font-weight:700;border-radius:8px;touch-action:manipulation;">出勤登録</button>';
  html+='<button class="btn" onclick="openShiftMd(\'out\')" style="flex:1;padding:14px;font-size:15px;font-weight:700;border-radius:8px;background:rgba(255,80,80,.12);border:1px solid rgba(255,80,80,.3);color:#ff6b6b;touch-action:manipulation;">退勤登録</button>';
  html+='<button class="btn" onclick="exportShiftCSV()" style="padding:14px 16px;background:rgba(74,222,128,.1);border:1px solid rgba(74,222,128,.25);color:#4ade80;border-radius:8px;font-size:13px;font-weight:600;touch-action:manipulation;">CSV</button>';
  html+='</div>';
  if(duplicateCastIds.size)html+='<div class="cast-attendance-warning" role="status"><strong>同じキャストに複数の出退勤記録があります。</strong><div>「要確認」の時刻を確認し、誤登録があれば「編集」から修正・削除してください。</div></div>';

  // 出勤中
  html+='<div class="glass" style="border-radius:8px;padding:16px;margin-bottom:14px;">';
  html+='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">';
  html+='<div class="st">出勤中 ('+onIds.size+'名)</div>';
  html+='<div style="font-size:12px;color:#888;">本日累計: <span style="color:#4ade80;font-weight:700;">'+fmtDur(totalMs)+'</span></div>';
  html+='</div>';
  if(!onduty.length){html+='<div style="font-size:13px;color:#444;padding:8px 0;">出勤中のキャストはいません</div>';}
  else onduty.forEach(sh=>{
const elapsed=safeShiftDurationMs(sh);
const inT=new Date(sh.clockIn).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
html+='<div class="ir" style="min-height:40px;">';
html+='<div style="flex:1;">';
html+='<span style="font-size:14px;font-weight:700;color:#e8dcc8;">'+sh.castName+'</span>';
if(duplicateCastIds.has(String(sh.castId)))html+=reviewBadge;
html+='<span style="font-size:11px;color:#888;margin-left:8px;">'+inT+'〜 ('+fmtDur(elapsed)+')</span>';
html+='</div>';
html+='<div style="display:flex;gap:6px;">';
html+='<button class="btn" data-sid="'+sh.id+'" onclick="editShift(this.dataset.sid)" style="padding:4px 10px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#aaa;border-radius:4px;font-size:11px;touch-action:manipulation;">編集</button>';
html+='</div>';
html+='</div>';
  });
  html+='</div>';

  // 退勤済み
  if(done.length){
html+='<div class="glass" style="border-radius:8px;padding:16px;">';
html+='<div class="st" style="margin-bottom:12px;">退勤済み</div>';
done.forEach(sh=>{
  const worked=safeShiftDurationMs(sh);
  const inT=new Date(sh.clockIn).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
  const outT=new Date(sh.clockOut).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
  html+='<div class="ir" style="font-size:13px;min-height:38px;">';
  html+='<div style="flex:1;">';
  html+='<span style="color:#bbb;font-weight:600;">'+sh.castName+'</span>';
  if(duplicateCastIds.has(String(sh.castId)))html+=reviewBadge;
  html+='<span style="color:#666;margin-left:10px;">'+inT+' → '+outT+'</span>';
  html+='<span style="color:#888;margin-left:8px;">('+fmtDur(worked)+')</span>';
  html+='</div>';
  html+='<div style="display:flex;gap:6px;">';
  html+='<button class="btn" data-sid="'+sh.id+'" onclick="cancelClockOut(this.dataset.sid)" style="padding:4px 10px;background:rgba(74,222,128,.08);border:1px solid rgba(74,222,128,.2);color:#4ade80;border-radius:4px;font-size:11px;touch-action:manipulation;">退勤取消</button>';
  html+='<button class="btn" data-sid="'+sh.id+'" onclick="editShift(this.dataset.sid)" style="padding:4px 8px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#aaa;border-radius:4px;font-size:11px;touch-action:manipulation;">編集</button>';
  html+='</div>';
  html+='</div>';
});
html+='</div>';
  }
  html+='</div>';
  return html;
}

// ===== CLOCK =====
// タイマー要素のみ更新（DOM再構築なし・軽量）
function tickTimers(){
  now=Date.now();
  // 時計
  const clkEl=document.getElementById("clk");
  if(clkEl)clkEl.textContent=new Date(now).toLocaleTimeString("ja-JP");
  document.querySelectorAll("[data-preparation-end]").forEach(el=>{
    const end=Number(el.dataset.preparationEnd);
    if(Number.isFinite(end)&&end>0)el.textContent=ts(now-end);
  });
  // モーダル内タイマー
  if(md){
document.querySelectorAll("[data-modal-timer]").forEach(el=>{
  const start=parseInt(el.dataset.modalTimer);
  if(!isNaN(start))el.textContent=ts(now-start).slice(3);
});
return;
  }
  // フロアオーダーモーダルのタイマー
  const fomTEl=document.getElementById("fom-timer");
  if(fomTEl&&at&&S.sessions[at]){
const _rv=rem(S.sessions[at].setEndTime);
const _urg=_rv!==null&&_rv>0&&_rv<600000;const _ovr=_rv!==null&&_rv<=0;
fomTEl.style.color=_ovr?"#ff4444":_urg?"#ff8c00":"#d4a017";
fomTEl.textContent=_rv===null?"—":_ovr?"- "+ts(-_rv):ts(_rv);
fomTEl.className=(_urg||_ovr?"urg":"");
  }
  // カウントダウンタイマー（テーブルカード）
  document.querySelectorAll("[data-countdown]").forEach(el=>{
const endTime=parseInt(el.dataset.countdown);if(isNaN(endTime))return;
const rv=endTime-now;
const urg=rv<600000&&rv>0;const exp=rv<=0;
const fmt=el.dataset.fmt||"p";
el.textContent=fmt==="r"?(exp?"- "+ts(-rv):"残 "+ts(rv)):(exp?"-"+ts(-rv):ts(rv));
el.style.color=exp?"#ff4444":urg?"#ff6b6b":"#d4a017";
el.classList.toggle("urg",urg||exp);
  });
  // 経過タイマー（アサイン・付け回し）
  document.querySelectorAll("[data-timer]").forEach(el=>{
const start=parseInt(el.dataset.timer);
if(!isNaN(start))el.textContent=ts(now-start).slice(3);
  });
}
setInterval(tickTimers,1000);


// ===== PWA =====
if(!window.__posDemo&&"serviceWorker"in navigator){navigator.serviceWorker.register("./sw.js").catch(()=>{});}

// ピンチズーム禁止（viewport の user-scalable=no を JS で代替）
document.addEventListener('gesturestart', e=>e.preventDefault(), {passive:false});
document.addEventListener('touchmove', e=>{if(e.touches.length>1)e.preventDefault();}, {passive:false});

// iOS PWA (standalone) キーボード強制フォーカス修正
// position:fixed 要素内の input/textarea をタップしてもキーボードが出ない問題を解消
// ※ iOS は setTimeout 内の focus() をブロックするため必ず同期で呼ぶ
if(navigator.standalone){
  document.addEventListener('touchend', function(e){
const t=e.target;
if(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'){
  if(document.activeElement!==t){
    t.focus(); // 同期呼び出し必須（setTimeout 不可）
  }
}
  });
}

// ===== 管理モード =====
function toggleAdminMode(){
  if(!posRequireView("admin"))return;
  const isAdmin=posIsOp()&&sessionStorage.getItem(posAdminStorageKey())==="1";
  if(isAdmin){
// OFFにする
sessionStorage.removeItem(posAdminStorageKey());
if(vw==="settings"){vw="floor";render();}else render();
  }else{
// ONにする（アクセスコード入力）
const code=prompt("管理モードのアクセスコードを入力してください");
if(code==="gen"){
  sessionStorage.setItem(posAdminStorageKey(),"1");
  render();
}else if(code!==null){
  alert("アクセスコードが違います");
}
  }
}

// ===== CLIENT UPDATE NOTIFICATIONS =====
function handleServiceWorkerUpdate(data){
  if(data?.type!=="SW_UPDATED"||typeof data.version!=="string"||!/^\d+\.\d+(?:\.\d+)?$/.test(data.version)||_verNum(data.version)<=_verNum(APP_VERSION))return false;
  // Worker notifications do not establish that the database version read succeeded.
  if(_verNum(data.version)>_verNum(window._posServiceWorkerVersion||"0"))window._posServiceWorkerVersion=data.version;
  if(window._fbFirstSync)showClientUpdateRequired();
  return true;
}

// ===== BOOT =====
function boot(){
  const app=document.getElementById("app");
  if(app)app.style.display="block";
  const lmsg=document.getElementById("lmsg");
  if(lmsg)lmsg.textContent="Syncing data...";
  const lsub=document.getElementById("lsub");
  if(lsub)lsub.textContent="Please wait until sync completes";
  window._fbFirstSync=false;
  initFB();
}
	function waitFirebaseReadyForBoot(){
	  const lmsg=document.getElementById("lmsg");
	  const lsub=document.getElementById("lsub");
	  const setMsg=(msg,sub)=>{if(lmsg)lmsg.textContent=msg;if(lsub)lsub.textContent=sub||"";};
	  if(window._fbReady){boot();return;}
	  setMsg("Firebaseに接続中...","回線状況により時間がかかる場合があります");
	  window.addEventListener("fbReady",()=>boot(),{once:true});
	  window.addEventListener("fbError",e=>{
	    setMsg("Firebase初期化エラー",(e.detail&&e.detail.message)?e.detail.message:"再読み込みしてください");
	  },{once:true});
	  setTimeout(()=>{if(!window._fbReady&&!window._fbInitError)setMsg("Firebase接続に時間がかかっています","このまま待機しています。Wi-Fiが安定しているか確認してください");},10000);
	  setTimeout(()=>{if(!window._fbReady&&!window._fbInitError)setMsg("Firebase接続を継続確認中...","まだ接続できていません。必要なら再読み込みしてください");},30000);
	  setTimeout(()=>{if(!window._fbReady&&!window._fbInitError)setMsg("Firebase接続未完了","回線確認後、再読み込みしてください");},60000);
	}
	waitFirebaseReadyForBoot();
