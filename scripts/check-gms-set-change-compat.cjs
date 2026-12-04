// Actual committed GMS code, synthetic POS data, no database access or GMS edits.
// Usage: node scripts/check-gms-set-change-compat.cjs <GMS repo> [git refs...]
const assert=require('node:assert/strict'),vm=require('node:vm');
const {loadGms,fixture}=require('./check-gms-discount-compat.cjs');
const {loadCostRetention}=require('./check-gms-drink-order-compat.cjs');
fixture.charges=require('../charge-core.js');
function buildPair(type,mode,custom,correction){
  const ctx=createContext(),state=registeredState(type);addOrders(state);
  state.castLifecycleLogs[businessDate].enteredCasts.forEach(r=>{r.enteredAt=clockIn;});
  state.castLifecycleLogs[businessDate].trialCasts.forEach(r=>{r.trialRegisteredAt=clockIn;r.trialEndedAt=clockOut;});
  const receipt=state.history[0],base=receipt.items[0],extension=receipt.items.find(i=>i.isExtension);
  base.minutes=60;base.qty=3;
  receipt.guests=3;receipt.totalGuests=3;receipt.setEndTime=receipt.startTime+120*60000;
  extension.extMinutes=60;extension.groupId='phase-one';extension.qty=2;
  extension.guestsBefore=3;extension.totalGuestsBefore=3;
  charges.setNextGuests(receipt,2);
  if(mode==='hon')receipt.items.filter(i=>i.isBanaiShimei).forEach(i=>{delete i.isBanaiShimei;i.isHonShimei=true;});
  if(correction){
    charges.attach(receipt,'base',[{id:'base-fd',label:'Free Drink',isFreeDrink:true,price:2000,qty:3},
      {id:'base-room',label:'Karaoke',roomType:'karaoke',isKaraokeCharge:true,price:1000,qty:3}]);
    charges.attach(receipt,'phase-one',[{id:'ext-fd',label:'Free Drink',isFreeDrink:true,price:2000,qty:2},
      {id:'ext-room',label:'Karaoke',roomType:'karaoke',isKaraokeCharge:true,price:1000,qty:2}]);
  }
  function exportState(){
    receipt.subtotal=receipt.items.reduce((sum,i)=>sum+i.price*i.qty,0);
    receipt.tax=Math.floor(receipt.subtotal*.3);receipt.total=receipt.subtotal+receipt.tax;
    receipt.splits=[{method:'cash',amount:receipt.total}];
    const closed=closeSyntheticDay(state);ctx.S=closed;const untouched=JSON.stringify(closed);
    const payload=clone(ctx.gmsClosingPayload(businessDate));assert.equal(payload._gmsError,undefined,payload._gmsError);delete payload._gmsMeta;
    assert.equal(GMS_JSON.validatePayload(payload).length,0);assert.equal(JSON.stringify(closed),untouched);
    return payload;
  }
  const before=exportState();
  if(correction){
    const baseChange=correction.startsWith('base'),increase=correction.endsWith('up');
    charges.setGuests(receipt,baseChange?base.id:extension.id,increase?4:1);
    if(!baseChange&&!increase)charges.setPriceSingle(receipt,extension.id,true,()=>({id:'corrected-sc',label:'シングルチャージ',price:2000}));
    const after=exportState(),salesDelta=baseChange?(increase?13000:-26000):(increase?30000:-13000);
    return{before,after,castId,otherId,correction,baseChange,salesDelta,afterGuests:receipt.totalGuests};
  }
  charges.setPrice(receipt,base.id,{id:'s90',label:'Set 90',price:15000,minutes:90},{custom,price:7000,allowCustom:true});
  charges.addGuestSet(receipt,{id:'s90',label:'Set 90',price:15000,minutes:90},1,'joined');
  charges.setNextGuests(receipt,4);
  receipt.items.push({id:'ext-next',label:'Next extension',price:8000,qty:4,isExtension:true,extMinutes:60,
    isBanaiExtension:true,banaiExtCastIds:[castId],banaiExtCastNames:[state.casts[0].name]});
  const after=exportState();
  return{before,after,castId,otherId,baseDelta:custom?-9000:15000};
}
vm.runInContext(buildPair.toString(),fixture);
async function check(gms,retainCosts,type,mode,custom,correction){
  const pair=JSON.parse(JSON.stringify(vm.runInContext(`buildPair(${JSON.stringify(type)},${JSON.stringify(mode)},${custom},${JSON.stringify(correction)})`,fixture)));
  const before=await gms.parsePosClosingV3(pair.before),after=await gms.parsePosClosingV3(pair.after);
  assert.equal(after.customers.totalCustomers,(pair.afterGuests??5)+2);assert.equal(before.customers.totalCustomers,5);
  assert.equal(after.transactions[0].guests,pair.afterGuests??5);assert.equal(before.transactions[0].guests,3);
  assert.deepEqual(after.castWork,before.castWork);
  for(const row of after.castSales){
    const old=before.castSales.find(r=>r.castId===row.castId);
    const honDelta=mode==='hon'?(pair.correction?pair.salesDelta/2:(pair.baseDelta+47000)/2):0;
    const banaiDelta=mode==='banai'?(pair.correction?(pair.baseChange?0:pair.salesDelta/2):(row.castId===pair.castId?39500:7500)):0;
    assert.equal(row.honShimeiSales-old.honShimeiSales,honDelta);
    assert.equal(row.jonaiExtensionSales-old.jonaiExtensionSales,banaiDelta);
    for(const key of ['drinkSales','jonaiExtensionBackSales','honShimeiCount','banaiShimeiCount','dohanCount'])assert.equal(row[key],old[key],key);
  }
  const mapping=Object.fromEntries(after.castWork.map(row=>[row.castId,{masterId:row.castId,name:row.castName,kind:row.castType,hourlyRate:3000}]));
  const liquor=[{kind:'champagneWine',name:'シャンパン',salePrice:30000,costPrice:4000},{kind:'keepBottle',name:'キープボトル',salePrice:20000,costPrice:3000}];
  const previous=gms.buildDailyCasts(before,mapping,liquor,{}),next=gms.buildDailyCasts(after,mapping,liquor,{});
  assert.equal(next.length,previous.length);
  for(const row of next){
    const old=previous.find(r=>r.posCastId===row.posCastId);
    const withoutKeys=rows=>(rows||[]).map(({sourceKey,...value})=>value);
    for(const key of ['bottles','drinkAllocations'])assert.deepEqual(withoutKeys(row[key]),withoutKeys(old[key]),key);
    for(const key of ['liquorCost','drinkSales','dohanCount','dohanBack','honShimeiCount','banaiShimeiCount'])assert.deepEqual(row[key],old[key],key);
    const sale=after.castSales.find(r=>r.castId===row.posCastId);
    assert.equal(row.honShimeiSales,sale.honShimeiSales);assert.equal(row.jonaiExtensionSales,sale.jonaiExtensionSales);
  }
  const oldIndex=before.transactions[0].items.findIndex(i=>i.itemId==='champagne'),newIndex=after.transactions[0].items.findIndex(i=>i.itemId==='champagne');
  const oldKey=gms.posItemOccurrenceKey(before.transactions[0],oldIndex),newKey=gms.posItemOccurrenceKey(after.transactions[0],newIndex);
  const retained=retainCosts(before,after,{[oldKey]:4000});
  assert.equal(retained[newKey],oldKey===newKey?4000:undefined,'SC insertion never transfers a manual bottle cost to a guessed occurrence');
}
async function main(){
  for(const ref of process.argv.slice(3).length?process.argv.slice(3):['origin/main','origin/dev']){
    const{gms,commit}=loadGms(ref),retainCosts=loadCostRetention(commit,gms);let cases=0;
    for(const type of ['regular','trial','dispatch'])for(const mode of ['hon','banai'])for(const custom of [false,true]){
      try{await check(gms,retainCosts,type,mode,custom);cases++;}catch(error){throw new Error(`${ref} ${type} ${mode} custom=${custom}`,{cause:error});}
    }
    for(const type of ['regular','trial','dispatch'])for(const mode of ['hon','banai'])for(const correction of ['base-up','base-down','extension-up','extension-down']){
      try{await check(gms,retainCosts,type,mode,false,correction);cases++;}catch(error){throw new Error(`${ref} ${type} ${mode} ${correction}`,{cause:error});}
    }
    console.log(`${ref} ${commit.slice(0,12)}: ${cases} cases passed (guest corrections, totals, fees, SC, phases, import, payroll sales and unchanged backs).`);
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
