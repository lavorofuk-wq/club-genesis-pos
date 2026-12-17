(function(root){
  'use strict';
  // Firebase encodes sparse arrays as maps and omits null/empty children.
  function project(value){
    if(value==null||typeof value!=='object')return value??null;
    const entries=Object.keys(value).sort().map(key=>[key,project(value[key])]).filter(([,v])=>v!==null);
    return entries.length?Object.fromEntries(entries):null;
  }
  function fingerprint(state){
    const history=Object.values(state.history||{}).sort((a,b)=>String(a.id).localeCompare(String(b.id),'en'));
    return JSON.stringify(project({history,shifts:state.shifts,assignments:state.assignments,sessions:state.sessions}));
  }
  if(typeof module==='object'&&module.exports)module.exports={fingerprint};
  else root.cashierFingerprint=fingerprint;
})(globalThis);
