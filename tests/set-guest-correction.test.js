const {test}=require('node:test');
const assert=require('node:assert/strict');
const charges=require('../charge-core.js');
const clone=value=>JSON.parse(JSON.stringify(value));
const minute=60000;
function fixture(){
  return{guests:3,totalGuests:3,startTime:1,setEndTime:1+60*minute,items:[
    {id:'base',isSet:true,label:'Set',qty:3,price:10000,minutes:60},
    {id:'fd',isFreeDrink:true,qty:3,price:2000},
    {id:'karaoke',roomType:'karaoke',qty:3,price:1000},
    {id:'vip',roomType:'vip',qty:1,price:30000},
    {id:'drink',category:'castDrink',qty:2,price:2000,castId:'A'},
    {id:'bottle',category:'champagneWine',qty:1,price:30000,backTargetCastIds:['A','B']}
  ]};
}
function extend(s,id,qty,minutes=60){
  const parent={id,groupId:id,isExtension:true,extMinutes:minutes,qty,price:8000,guestsBefore:s.guests,totalGuestsBefore:s.totalGuests,singleChargeIncluded:false};
  charges.setNextGuests(s,qty);s.items.push(parent,{id:'fd-'+id,groupId:id,isFreeDrink:true,qty,price:2000});s.setEndTime+=minutes*minute;
  return parent;
}
const row=(s,id)=>s.items.find(i=>i.id===id);
const count=s=>({current:s.guests,total:s.totalGuests});
test('current set correction updates headcounts and per-person fees, never individual orders or fixed room fees',()=>{
  const s=fixture(),original=clone(s);
  for(const people of [1,4,2,3]){
    charges.setGuests(s,'base',people);
    assert.deepEqual(count(s),{current:people,total:people});
    for(const id of ['base','fd','karaoke'])assert.equal(row(s,id).qty,people);
    for(const id of ['vip','drink','bottle'])assert.deepEqual(row(s,id),row(original,id));
    assert.equal(s.setEndTime,original.setEndTime);
  }
});
test('table and receipt headcount never falls below the first set but follows an increase in the latest extension',()=>{
  const s=fixture();extend(s,'e1',2);
  assert.equal(s.guests,2,'operational count follows the extension');
  assert.equal(charges.tableGuestCount(s),3,'table and receipt count retain the first-set headcount');
  charges.setGuests(s,'e1',4);
  assert.equal(s.guests,4);assert.equal(charges.tableGuestCount(s),4);
  extend(s,'e2',2);
  assert.equal(s.guests,2,'next extension uses the selected phase count');
  assert.equal(charges.tableGuestCount(s),3);
});
test('historical initial correction preserves later quantities and refreshes extension cancellation headcounts',()=>{
  for(const people of [1,2,4]){
    const s=fixture();extend(s,'e1',2);
    const later=clone(row(s,'e1')),fee=clone(row(s,'fd-e1'));
    charges.setGuests(s,'base',people);
    assert.deepEqual(count(s),{current:2,total:Math.max(people,2)});
    assert.deepEqual(row(s,'e1'),{...later,guestsBefore:people,totalGuestsBefore:people});
    assert.deepEqual(row(s,'fd-e1'),fee);
    charges.remove(s,'e1');assert.deepEqual(count(s),{current:people,total:people});
  }
});
test('middle and current extension corrections preserve other phases and can be cancelled in reverse',()=>{
  const s=fixture();extend(s,'e1',2);extend(s,'e2',4);
  const base=clone(row(s,'base')),last=clone(row(s,'e2'));
  charges.setGuests(s,'e1',5);
  assert.deepEqual(count(s),{current:4,total:5});assert.deepEqual(row(s,'base'),base);
  assert.deepEqual(row(s,'e2'),{...last,guestsBefore:5,totalGuestsBefore:5});
  assert.equal(row(s,'fd-e1').qty,5);assert.equal(row(s,'fd-e2').qty,4);
  charges.setGuests(s,'e2',6);assert.deepEqual(count(s),{current:6,total:6});
  charges.remove(s,'e2');assert.deepEqual(count(s),{current:5,total:5});
  charges.remove(s,'e1');assert.deepEqual(count(s),{current:3,total:3});
});
test('joined corrections update their own quantities, historical counters, and linked fees after removal and rejoining',()=>{
  const s=fixture();extend(s,'e1',2);
  const menu={id:'join',label:'Join',price:5000,minutes:60};
  charges.addGuestSet(s,menu,2,'j1');extend(s,'e2',3);
  charges.setGuests(s,'j1',1);
  assert.equal(row(s,'j1').qty,1);assert.equal(row(s,'j1').addedGuests,1);
  assert.equal(row(s,'e1').qty,2);assert.equal(row(s,'e2').qty,3);
  assert.deepEqual(count(s),{current:3,total:4});
  assert.equal(row(s,'e2').guestsBefore,3);assert.equal(row(s,'e2').totalGuestsBefore,4);
  assert.equal(row(s,'fd-e1').qty,3);
  charges.remove(s,'e2');charges.removeGuestSet(s,'j1');
  assert.deepEqual(count(s),{current:2,total:3});assert.equal(row(s,'fd-e1').qty,2);
  charges.addGuestSet(s,menu,2,'j2');assert.equal(row(s,'fd-e1').qty,4);
  charges.removeGuestSet(s,'j2');assert.equal(row(s,'fd-e1').qty,2);
});
test('initial correction includes known base joins and their cancellation keeps corrected fees consistent',()=>{
  const s=fixture();charges.addGuestSet(s,{id:'join',label:'Join',price:5000,minutes:60},2,'j');
  charges.setGuests(s,'base',4);
  assert.deepEqual(count(s),{current:6,total:6});assert.equal(row(s,'base').qty,4);
  assert.equal(row(s,'fd').qty,6);assert.equal(row(s,'karaoke').qty,6);
  charges.removeGuestSet(s,'j');assert.deepEqual(count(s),{current:4,total:4});
  assert.equal(row(s,'fd').qty,4);assert.equal(row(s,'karaoke').qty,4);
});
test('malformed or ambiguous guest history is rejected rather than guessed; unchanged quantities stay compatible',()=>{
  for(const change of [
    s=>s.guests=8,s=>s.totalGuests=8,
    s=>s.items.push({id:'base2',isSet:true,qty:1}),
    s=>s.items.push({id:'orphan',isFreeDrink:true,isExtension:true,qty:1}),
    s=>s.items.push({id:'join',isSet:true,qty:1,addedGuests:2,guestSetTarget:'base'}),
    s=>{extend(s,'e',2);row(s,'e').qty=0;}
  ]){
    const s=fixture();change(s);
    assert.throws(()=>charges.setGuests(s,'base',4),/set-guest-history|set-guests-invalid/);
    assert.doesNotThrow(()=>charges.setGuests(s,'base',3));
  }
  for(const n of ['',0,-1,1.5,100,NaN,Infinity])assert.throws(()=>charges.setGuests(fixture(),'base',n),/set-guests-invalid/);
  const s=fixture();charges.addGuestSet(s,{id:'j',label:'Join',price:1,minutes:60},1,'j');
  assert.throws(()=>charges.setGuests(s,'base',99),/set-guests-invalid/);
});
test('legacy sessions without a cumulative count can be derived from coherent recorded set quantities',()=>{
  const s=fixture();extend(s,'e',2);delete s.totalGuests;
  charges.setGuests(s,'base',4);assert.deepEqual(count(s),{current:2,total:4});
});
let sequence=0;
const fee=()=>({id:'sc-'+(++sequence),label:'シングルチャージ',price:2000});
test('single charge is explicit, preserves selected phase attribution, and never duplicates a paid 60-minute block',()=>{
  const s=fixture();const first=extend(s,'e1',1,30),second=extend(s,'e2',1,30);
  Object.assign(second,{isBanaiExtension:true,banaiExtCastIds:['A'],banaiExtCastNames:['A']});
  charges.setPriceSingle(s,'e2',true,fee);
  let fees=s.items.filter(charges.isSC);assert.equal(fees.length,1);assert.equal(fees[0].groupId,'e2');
  assert.deepEqual(fees[0].banaiExtCastIds,['A']);
  charges.setPriceSingle(s,'e1',true,fee);assert.equal(s.items.filter(charges.isSC).length,1);
  charges.setPriceSingle(s,'e2',false,fee);assert.equal(s.items.filter(charges.isSC).length,0);
  assert.equal(charges.priceSingleIncluded(s,'e1'),false);
  charges.setPriceSingle(s,'e1',true,fee);fees=s.items.filter(charges.isSC);
  assert.equal(fees.length,1);assert.equal(fees[0].groupId,'e1');
  assert.equal(charges.blockState(s).conflicts.length,0);
  assert.deepEqual(charges.nextSCOffsets(s,30),[0]);
  assert.equal(first.qty,1);
});
test('base single charge is inserted before extensions and false does not cancel unrelated phase charges',()=>{
  const s=fixture();extend(s,'e',1);charges.setPriceSingle(s,'e',true,fee);
  charges.setPriceSingle(s,'base',true,fee);
  const fees=s.items.filter(charges.isSC),base=fees.find(i=>!i.groupId);
  assert.ok(s.items.indexOf(base)<s.items.indexOf(row(s,'e')));
  assert.equal(base.isBanaiExtension,undefined);
  charges.setPriceSingle(s,'base',false,fee);
  assert.equal(s.items.filter(charges.isSC).length,1);assert.equal(s.items.find(charges.isSC).groupId,'e');
});
