'use strict';
// Only for the isolated development project and its local emulator.
// Never publish these rules on the shared POS project.
const all=checks=>checks.map(test=>'('+test+')').join(' && ');

// The only source of a newly completed cashier receipt is an actual checkout.
// Check all three records in the same update, including the session deletion.
function cashierCheckout(db,day) {
  const after="newData.parent().parent()";
  const operation=after+".child('_scopedOperation')";
  const table="newData.child('tableId').val()";
  const session=db+".child('sessions').child("+table+")";
  const finished=operation+".child('records/sessions').child("+table+")";
  const receipt=operation+".child('records/history').child($id)";
  const preparation=after+".child('tablePreparations').child("+table+")";
  return all([
    "!data.exists()", "newData.child('id').isNumber()", "newData.child('id').val() + '' == $id",
    "newData.child('tableId').isString()", table+".matches(/^[^\\/]+$/)",
    session+".exists()", "!"+after+".child('sessions').child("+table+").exists()",
    "newData.child('sessionId').val() == "+session+".child('sessionId').val()",
    "newData.child('startTime').isNumber()", "newData.child('startTime').val() == "+session+".child('startTime').val()",
    "newData.child('endTime').isNumber()", "newData.child('endTime').val() > 0",
    "newData.child('total').isNumber()", "newData.child('total').val() >= 0",
    "newData.child('splits/0/amount').isNumber()", "newData.child('splits/0/amount').val() >= 0",
    "newData.child('payMethod').val() == newData.child('splits/0/method').val()",
    "newData.child('payMethod').val() == 'cash' || newData.child('payMethod').val() == 'card'",
    operation+".child('expectedActiveBizDay').val() == "+day+".val()",
    operation+".child('nonce').isString()", operation+".child('nonce').val() != "+db+".child('_scopedOperation/nonce').val()",
    operation+".child('nonce').val() == newData.child('_nodeWriteNonce').val()",
    receipt+".child('write').val() == true", finished+".child('deleted').val() == true",
    finished+".child('write').val() == true",
    "!"+db+".child('tablePreparations').child("+table+").exists()",
    preparation+".child('sessionId').val() == $id", preparation+".child('businessDate').val() == "+day+".val()",
    preparation+".child('completedAt').val() == newData.child('endTime').val()"
  ]);
}

// Grant only the name leaves to the cast rename operation. The rest of the
// receipt (including every amount and cast ID) stays immutable to the client.
function renameGrant(levels,db,day,enabled,authorized,cashier) {
  const record='data'+'.parent()'.repeat(levels);
  const after='newData'+'.parent()'.repeat(levels+2);
  const operation=after+".child('_scopedOperation')";
  const oldRevision=db+".child('_settingsRevisions/castRoster')";
  return all([enabled,authorized,cashier,day+".isString()",record+".exists()","newData.exists()",
    after+".child('_writeGate/nonce').isString()",
    after+".child('_writeGate/nonce').val() != "+db+".child('_writeGate/nonce').val()",
    after+".child('_writeGate/versionNum').val() >= 614400",
    operation+".child('records/history').child($id).child('write').val() == true",
    operation+".child('nonce').isString()",operation+".child('nonce').val() != "+db+".child('_scopedOperation/nonce').val()",
    operation+".child('nonce').val() == "+after+".child('history').child($id).child('_nodeWriteNonce').val()",
    after+".child('_settingsRevisions/castRoster').val() == ("+oldRevision+".isNumber() ? "+oldRevision+".val() : 0) + 1",
    after+".child('_settingsWriteMeta/castRoster/revision').val() == "+after+".child('_settingsRevisions/castRoster').val()"
  ]);
}
function devRules() {
  const {rules:source}=require('../database.rules.json');
  const pos=structuredClone(source['pos-dev']);
  const backup=structuredClone(source['backup-dev']);
  const rules={'.read':false,'.write':false,access:structuredClone(source.access),'pos-dev':pos,'backup-dev':backup};
  const cashier="root.child('access/roles').child(auth.uid).val() == 'cashier'";
  const authorized="auth != null && root.child('access/authorizedUsers').child(auth.uid).val() == true";
  const db="root.child('pos-dev')";
  const day=db+".child('activeBizDay')";
  const editing="("+db+".child('_bizDayOperation/type').val() == 'reopen' || ("+day+".isString() && "+db+".child('bizDays').child("+day+".val()).child('isReEdit').val() == true))";
  const enabled="(auth != null && (!("+cashier+") || !"+editing+"))";
  // A more specific grant must not bypass a rejected parent. OP and list
  // retain their original grants. The operation type is safe to subscribe to
  // even during a reopen. No day contents or archive IDs are returned.
  function restrict(node, read) {
    for (const [key,value] of Object.entries(node)) {
      if ((key==='.write'||(read && key==='.read')) && typeof value==='string') {
        node[key]=enabled+" && ("+value+")";
      } else if (value && typeof value==='object') restrict(value,read);
    }
  }
  for (const [key,node] of Object.entries(pos)) {
    if (key.startsWith('.')) continue;
    restrict(node,['activeBizDay','sessions','history','shifts','assignments','tablePreparations'].includes(key));
  }
  pos._bizDayOperation.type['.read']=authorized+" && ("+cashier+")";
  // A legacy OP client must not silently leave the previous day exportable.
  // Only normal closes update this pointer. An OP re-edit keeps it untouched.
  const active="data.child('activeBizDay')";
  const latest="newData.parent().child('backup-dev/latestNormalClose')";
  const closed="newData.child('bizDays').child("+active+".val())";
  pos['.validate']="("+pos['.validate']+") && (!"+active+".isString() || newData.child('activeBizDay').exists() || data.child('bizDays').child("+active+".val()).child('isReEdit').val() == true || ("+
    all([latest+".child('id').val() == "+active+".val()",latest+".child('date').val() == "+active+".val()",
      latest+".child('_rev').val() == newData.child('_bizDayRevisions').child("+active+".val()).val()",
      latest+".child('startedAt').val() == "+closed+".child('startedAt').val()",
      latest+".child('endedAt').isNumber()",latest+".child('endedAt').val() == "+closed+".child('endedAt').val()",
      latest+".child('endedAt').val() == newData.parent().child('backup-dev/bizDays').child("+active+".val()).child('endedAt').val()"
    ])+"))";
  // Restrict the latest pointer independently from the OP backup browser.
  // Manual backups and removals only use the bizDays branch.
  const op=backup['.write'];
  backup['.write']=false;
  backup.bizDays={'.write':op};
  backup.latestNormalClose={'.write':all([op,day+".isString()","!"+editing,"newData.exists()",
    "!newData.parent().parent().child('pos-dev/activeBizDay').exists()",
    "newData.parent().parent().child('pos-dev/_bizDayOperation/type').val() == 'end'"
  ])};
  // A delayed checkout or check-in cannot recreate a live record after close.
  for(const node of [pos.sessions.$tableId,pos.history.$id]){
    node['.write']="(auth != null && (!("+cashier+") || "+day+".isString())) && ("+node['.write']+")";
  }
  // Existing receipts can only change payment through the validated API.
  // A roster rename may still change item names and revision metadata.
  const receipt=pos.history.$id;
  const rename=levels=>renameGrant(levels,db,day,enabled,authorized,cashier);
  for(const key of ['_rev','_nodeWriteNonce','_nodeWriteVersion'])receipt[key]={'.write':rename(1)};
  receipt.items={$item:{
    castName:{'.write':all([rename(3),"data.parent().child('castId').exists()","newData.isString()"])},
    backTargetCastNames:{$target:{'.write':all([rename(4),"data.parent().parent().child('backTargetCastIds').child($target).exists()","newData.isString()"])}}
  }};
  receipt['.write']=all([receipt['.write'],cashierCheckout(db,day)]);
  // Isolated clients attach the prior submission ID to detect races with
  // another terminal, including OP corrections and cashier re-downloads.
  pos.gmsExportMeta={'.write':pos.$other['.write'],$day:{
    '.validate':"newData.child('submissionId').isString() && newData.child('expectedSubmission').val() == (data.child('submissionId').exists() ? data.child('submissionId').val() : '')"
  }};
  return {rules};
}
module.exports={devRules};
