// Database rules enforce the same roles. Keep every UI entry point consistent.
function posBusinessView(view){return ["floor","list","shifts","history","tableDetail","assignHistory"].includes(view);}
function posCashierPaused(){return window._posRole==="cashier"&&typeof S!=="undefined"&&!!S.cashierReEdit;}
function posCanView(view){return !window._posAccessInvalidated&&!!window.PosAccess&&window.PosAccess.canView(window._posRole,view)&&(!posBusinessView(view)||(typeof S!=="undefined"&&!!S.activeBizDay&&!posCashierPaused()));}
function posHostedDev(){return window.posFirebaseEnvironment?.mode==="hosted"||window.__posHostedDev!==undefined;}
function posAdminStorageKey(){return posHostedDev()?"genesis_admin:club-genesis-pos-dev":"genesis_admin";}
function posIsOp(){return !window._posAccessInvalidated&&window._posRole==="op";}
function posCanStartBusiness(){return !window._posAccessInvalidated&&!posCashierPaused()&&!!window.PosAccess?.canStartBusiness(window._posRole);}
function posDefaultView(){return S.activeBizDay?(posCanView("floor")?"floor":posCanView("list")?"list":"home"):"home";}
function posDenyAccess(){if(typeof sbs==="function")sbs(false,"この機能の利用権限がありません");return false;}
function posRequireView(view){return posCanView(view)||posDenyAccess();}
function posRequireAttendanceBusinessDay(expectedBizDay=S.activeBizDay){
  if(!posCanView("shifts")||!expectedBizDay||expectedBizDay!==S.activeBizDay){
    if(typeof sbs==="function")sbs(false,!S.activeBizDay?"営業開始後に出勤を登録してください":"営業状態が変更されています。出勤画面を開き直してください");
    return false;
  }
  return true;
}
function posBusinessModal(name){
  if(name==="castDrinkChange"||name==="editpay"||name==="setPrice"||name==="coSplit"||name==="cashierClose")return true;
  return ["shift","tsuke","assignAction","moveToTable","changeType","editAssignTime","castStatus","castHistory","tablePreparation","opsMenu","loModeOn","loList","loConfirm","loFix","confirm-del","co","co2","disc","cu","gcu","reduce-guests","add-set","add-hon","cd","liquor-target","ext","sc-add","room","room-vip","room-karaoke","fd","qty","banai-ext-cast","banai","setDetail","guestDetail","castDetail","et","dh","tc","est","deleteSession","endBizDay"].includes(name)||String(name||"").startsWith("ci-")||String(name||"").startsWith("liquor_");
}
function invalidateBusinessDayDialogs(previous,next){
  if(previous===next)return;
  cashierCloseContext=null;
  cashierPaymentContext=null;
  cashierDayGeneration++;
  if(typeof splitPrintState!=="undefined")splitPrintState=null;
  if(typeof castDrinkChangeState!=="undefined")castDrinkChangeState=null;
  if(typeof setPriceState!=="undefined")setPriceState=null;
  if(typeof extensionGuests!=="undefined")extensionGuests=null;
  if(typeof offDutyCastSelection!=="undefined")offDutyCastSelection=false;
  if(typeof endBizDayAttendanceIssues!=="undefined")endBizDayAttendanceIssues=null;
  if(typeof shiftMd!=="undefined")shiftMd={step:"cast",mode:"in",castId:null,shiftId:null,time:"",bizDayId:null};
  if(typeof editPayHid!=="undefined")editPayHid=null;
  if(typeof dhi!=="undefined")dhi=null;
  window._viewHistRec=null;window._histDetailBack=null;
  if(typeof md!=="undefined"&&(posBusinessModal(md)||md==="startBizDay"||md==="viewHistDetail")){
    md=null;
    const modal=document.getElementById("md");if(modal)modal.innerHTML="";
  }
  const floor=document.getElementById("floor-order-modal");if(floor)floor.style.display="none";
  if(typeof at!=="undefined")at=null;
  window._detailTid=null;
  if(typeof vw!=="undefined"&&posBusinessView(vw))vw=posDefaultView();
}
function posCanOpenModal(name){
  if(name==="setPrice"||name==="coSplit")return posCanView("floor");
  if(window._posAccessInvalidated)return false;
  if(!name)return true;
  if(!window.PosAccess?.normalizeRole(window._posRole))return false;
  if(posBusinessModal(name)&&!(typeof S!=="undefined"&&S.activeBizDay&&!posCashierPaused()))return false;
  if(name==="cashierClose")return cashierCanClose()&&cashierContextMatches(cashierCloseContext);
  if(name==="startBizDay")return posCanStartBusiness()&&!S.activeBizDay;
  if(posIsOp())return true;
  if(["firebaseLock","sessionConflict"].includes(name))return true;
  if(name==="settingsEditor")return posCanView("settings");
  if(name==="shift")return posCanView("shifts");
  if(["editpay","viewHistDetail"].includes(name))return posCanView("history");
  if(["tsuke","assignAction","moveToTable","changeType","editAssignTime","castStatus","castHistory","tablePreparation"].includes(name))return posCanView("list");
  const floorModals=["opsMenu","loModeOn","loList","loConfirm","loFix","confirm-del","co","co2","disc","cu","gcu","reduce-guests","add-set","add-hon","cd","liquor-target","ext","sc-add","room","room-vip","room-karaoke","fd","qty","banai-ext-cast","banai","setDetail","guestDetail","castDetail","et","tc","est"];
  return posCanView("floor")&&(floorModals.includes(name)||name.startsWith("ci-")||name.startsWith("liquor_"));
}
// Keep the cashier workflow separate from the OP close dialog and day picker.
let cashierCloseContext=null,cashierPaymentContext=null,cashierDayGeneration=0,cashierJob=null;
function cashierFeatureAvailable(){
  return window._posRole==="cashier"&&!!window._posUid&&posCanView("home")&&!posCashierPaused()&&window.posCashierApi?.available?.()===true;
}
function cashierCanClose(){return cashierFeatureAvailable()&&posCanView("history");}
function requiresCashierPaymentCheck(){
  return window._posRole==="cashier"&&(window.posCashierApi?.isolated?.()===true||cashierFeatureAvailable());
}
function cashierContext(){return {uid:window._posUid,day:S.activeBizDay,generation:cashierDayGeneration};}
function cashierContextMatches(context){
  return !!context&&context.uid===window._posUid&&context.day===S.activeBizDay&&context.generation===cashierDayGeneration&&cashierFeatureAvailable();
}
function cashierPaymentError(record){
  const parts=record.splits==null||(Array.isArray(record.splits)&&!record.splits.length)
    ?[{method:record.payMethod??"cash",amount:record.total}]:record.splits;
  return checkoutPaymentError(record.total,parts);
}
function cashierInvoiceComplete(record){return Number.isSafeInteger(record?.endTime)&&record.endTime>0;}
function cashierSalesHtml(){
  if(!cashierCanClose())return "";
  // history is the live set of completed invoices. A midnight rollover does not end the day.
  const history=(S.history||[]).filter(cashierInvoiceComplete);
  const {cash,card}=gmsPaymentTotals(history);
  return '<dl class="cashier-sales" aria-label="営業中の決済別売上">'
    +'<div><dt>現金売上</dt><dd>'+pAmt(cash)+'</dd></div>'
    +'<div><dt>カード売上</dt><dd>'+pAmt(card)+'</dd></div></dl>'
    +(history.some(cashierPaymentError)?'<p class="cashier-warning" role="alert">支払内訳が正しくない会計があります。支払変更から修正してください。</p>':'');
}
function cashierCloseIssues(){
  const unpaid=Object.keys(S.sessions||{}).length,onDuty=getOnduty();
  const issues=CAST_ORDER_ATTENDANCE.missingOrders(S.history,S.shifts,S.sessions,S.tables,S.casts);
  const messages=[];
  if(unpaid)messages.push('未会計のテーブルが'+unpaid+'卓あります。すべての会計を完了してください。');
  if(onDuty.length)messages.push('未退勤のキャストが'+onDuty.length+'名います。全員の退勤を登録してください。');
  if(!(S.history||[]).every(cashierInvoiceComplete))messages.push('会計終了時刻がない伝票があります。OPに確認してください。');
  if((S.history||[]).some(cashierPaymentError))messages.push('データタブで会計の支払内訳を修正してください。');
  return messages.map(message=>'<p class="cashier-warning" role="alert">'+message+'</p>').join("")+attendanceWarningHtml(issues);
}
function cashierCloseHtml(){
  const busy=!!cashierJob,issues=busy?"":cashierCloseIssues();
  return '<div class="mo"><div class="mb cashier-close" role="dialog" aria-modal="true" aria-labelledby="cashier-close-title">'
    +'<h3 id="cashier-close-title">営業終了</h3><p>営業日　'+gmsEscapeHtml(S.activeBizDay)+'</p>'
    +(busy?'<p role="status">営業データを保存しています…</p>':issues||'<p>営業を終了して、データを保存しますか？</p>')
    +'<div class="cashier-close-actions"><button class="btn" onclick="closeM()"'+(busy?' disabled':'')+'>戻る</button>'
    +'<button class="btn" id="cashier-close-confirm" onclick="confirmCashierClose()"'+(busy||issues?' disabled':'')+'>終了して保存する</button></div></div></div>';
}
function openCashierClose(){
  if(!cashierCanClose())return posDenyAccess();
  if(md||cashierJob||bizDayBusy||checkoutBusy||!requireFirebaseReady())return;
  cashierCloseContext=cashierContext();
  om("cashierClose");
}
async function confirmCashierClose(){
  const context=cashierCloseContext;
  if(md!=="cashierClose"||!posCanOpenModal("cashierClose"))return posDenyAccess();
  if(cashierJob||bizDayBusy||checkoutBusy||!requireFirebaseReady())return;
  if(cashierCloseIssues()){rModal();return;}
  cashierJob="close";
  try{
    rModal();
    if(!await window.posCashierApi.close())throw new Error("CASHIER_CLOSE_FAILED");
    // The day listener may already have invalidated this dialog or opened a new day.
    if(cashierContextMatches(context)&&md==="cashierClose"){
      closeM();vw="home";render();
    }
  }catch(error){
    if(cashierContextMatches(context))alert(error.userMessage||"営業終了に失敗しました。最新状態を確認してください。");
  }finally{
    cashierJob=null;
    if(md==="cashierClose")rModal();
    refreshCashierActions();
  }
}
function refreshCashierActions(){
  const button=document.getElementById("cashier-export-btn");
  if(button){
    button.disabled=!!cashierJob||!cashierFeatureAvailable();
    button.textContent=cashierJob==="export"?"出力中…":"JSON出力";
  }
  const close=document.getElementById("cashier-close-btn");
  if(close){
    const visible=cashierCanClose();
    close.style.display=visible?"":"none";
    close.parentElement?.classList.toggle("cashier-toolbar",visible);
    close.disabled=!!cashierJob;
  }
}
async function exportCashierLatest(){
  if(arguments.length||!cashierFeatureAvailable())return posDenyAccess();
  if(cashierJob||bizDayBusy||!requireFirebaseReady())return;
  const context=cashierContext();
  cashierJob="export";
  try{
    refreshCashierActions();
    const payload=await window.posCashierApi.exportLatest();
    if(!cashierContextMatches(context)||!requireFirebaseReady())return;
    if(validateGmsClosingPayload(payload).length)throw new Error("INVALID_CLOSING_JSON");
    gmsDownloadPayload(payload);
  }catch(error){
    if(cashierContextMatches(context))alert(error.userMessage||"JSONを出力できませんでした。最新状態を確認してください。");
  }finally{
    cashierJob=null;
    refreshCashierActions();
  }
}
function posLimitedHome(){
  const escape=value=>String(value||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const role=window._posRole,labels={floor:"フロア",list:"リスト",settings:"設定",shifts:"出勤",history:"データ"};
  const tabs=window.PosAccess?.tabs(role)||[];
  const pausedMessage=S.cashierMode==="reopen"?'OPが過去の営業日を編集中です。営業操作は編集終了後に再開できます。':
    S.cashierMode==="blocked"?'営業状態を確認できません。接続状態を確認し、再読み込みしてください。':'営業状態を確認しています…';
  return '<section class="access-home"><h2>'+escape(window.PosAccess?.label(role)||"アクセス確認中")+'</h2><p>'
    +(posCashierPaused()?pausedMessage:S.activeBizDay?'営業日：'+escape(S.activeBizDay):posCanStartBusiness()?'現在営業していません。営業日を選択して開始してください。':'現在営業していません。営業開始はキャッシャーまたはOPアカウントで操作してください。')
    +'</p>'+(!S.activeBizDay&&posCanStartBusiness()?'<button class="btn access-start-business" onclick="om(\'startBizDay\')">営業を開始する</button>':'')
    +(cashierFeatureAvailable()?'<div class="cashier-export"><span>GMS連携（直近の営業終了分）</span><button class="btn" id="cashier-export-btn" onclick="exportCashierLatest()"'+(cashierJob?' disabled':'')+'>'+(cashierJob==="export"?'出力中…':'JSON出力')+'</button></div>':'')
    +'<div class="access-home-tabs">'+tabs.filter(tab=>labels[tab]&&posCanView(tab)).map(tab=>'<button class="btn" onclick="sv(\''+tab+'\')">'+labels[tab]+'</button>').join('')+'</div></section>';
}
window.posClearPrivateState=function(){
  cashierCloseContext=null;
  cashierPaymentContext=null;
  cashierDayGeneration++;
  if(typeof splitPrintState!=="undefined")splitPrintState=null;
  if(typeof castDrinkChangeState!=="undefined")castDrinkChangeState=null;
  if(typeof setPriceState!=="undefined")setPriceState=null;
  if(typeof extensionGuests!=="undefined")extensionGuests=null;
  if(typeof chargeSessionIdentity!=="undefined")chargeSessionIdentity=null;
  if(typeof offDutyCastSelection!=="undefined")offDutyCastSelection=false;
  if(typeof endBizDayAttendanceIssues!=="undefined")endBizDayAttendanceIssues=null;
  if(typeof S!=="undefined"){
    S.history=[];S.sessions={};S.tablePreparations={};S.bizDays={};S.bizDaySummaries={};S.backups={};S.casts=[];S.tables=[];S.menus={};S.shifts={};S.assignments={};S.config={};S.castLifecycleLogs={};S.gmsExportMeta={};S.gmsTargetCorrections={};S.activeBizDay=null;
  }
  if(typeof md!=="undefined")md=null;
  if(typeof at!=="undefined")at=null;
  if(typeof vw!=="undefined")vw="home";
  if(typeof clearAccountAccessState==="function")clearAccountAccessState();
  try{sessionStorage.removeItem(posAdminStorageKey());}catch(error){}
  if(posHostedDev()&&typeof document!=="undefined")document.getElementById?.("dev-print-preview")?.remove();
};
