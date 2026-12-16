'use strict';
// This overlay belongs exclusively to the isolated POS demo. Never deploy the
// shared project's rules or include production branches in the demo.
function devRules() {
  const {rules:source}=require('../database.rules.json');
  const pos=structuredClone(source['pos-dev']);
  const rules={'.read':false,'.write':false,access:source.access,'pos-dev':pos,'backup-dev':source['backup-dev']};
  const cashier="root.child('access/roles').child(auth.uid).val() == 'cashier'";
  const authorized="auth != null && root.child('access/authorizedUsers').child(auth.uid).val() == true";
  const db="root.child('pos-dev')";
  const day=db+".child('activeBizDay')";
  const editing="("+day+".isString() && "+db+".child('bizDays').child("+day+".val()).child('isReEdit').val() == true)";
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
  pos['.validate']="("+pos['.validate']+") && (!"+active+".isString() || newData.child('activeBizDay').exists() || data.child('bizDays').child("+active+".val()).child('isReEdit').val() == true || ("+
    latest+".child('id').val() == "+active+".val() && "+latest+".child('_rev').val() == newData.child('_bizDayRevisions').child("+active+".val()).val()))";
  // A delayed checkout or check-in cannot recreate a live record after close.
  for(const node of [pos.sessions.$tableId,pos.history.$id]){
    node['.write']="(auth != null && (!("+cashier+") || "+day+".isString())) && ("+node['.write']+")";
  }
  // Existing receipts can only change payment through the validated API.
  // A roster rename may still change item names and revision metadata.
  const receipt=pos.history.$id;
  const rename=receipt['.write'].replace(/\b(data|newData)\b/g,'$1.parent()');
  for(const key of ['items','_rev','_nodeWriteNonce','_nodeWriteVersion']){
    receipt[key]={'.write':"data.parent().exists() && newData.exists() && ("+rename+")"};
  }
  receipt['.write']="!data.exists() && ("+receipt['.write']+")";
  // Isolated clients attach the prior submission ID to detect races with
  // another terminal, including OP corrections and cashier re-downloads.
  pos.gmsExportMeta={'.write':pos.$other['.write'],$day:{
    '.validate':"newData.child('submissionId').isString() && newData.child('expectedSubmission').val() == (data.child('submissionId').exists() ? data.child('submissionId').val() : '')"
  }};
  return {rules};
}
module.exports={devRules};
