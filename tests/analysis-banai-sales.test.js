const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

process.env.TZ='Asia/Tokyo';
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
function source(from,to){
  const begin=app.indexOf(from),end=app.indexOf(to,begin+from.length);
  assert.ok(begin>=0&&end>begin,from+' extraction boundary');
  return app.slice(begin,end);
}
function contextFor(){
  const casts=['a','b','c'].map(id=>({id,name:id.toUpperCase()}));
  const context={
    Date,
    S:{casts,menus:{champagne:[],keepBottles:[]},bizDays:{}},
    histFilter:{},
    MAX_SHIFT_MS:24*60*60*1000,
    safeDurationMs:ms=>ms,
    allCasts:()=>casts,
    gmsUniqueStrings:values=>[...new Set(values.filter(v=>v!=null&&v!=='').map(String))],
    gmsInt:value=>Math.round(Number(value)||0),
    itemCastName:item=>item.castName||casts.find(c=>c.id===String(item.castId))?.name||'',
    fmt:value=>Number(value||0).toLocaleString('ja-JP'),
    pAmt:value=>'YEN '+Number(value||0).toLocaleString('ja-JP'),
    _getShiftMsForCast:()=>0,
    _fmtWorkH:()=> '0',
    _dlCSV:csv=>{context.csv=csv;}
  };
  vm.createContext(context);
  for(const [from,to] of [
    ['function gmsInt','function gmsHHMM'],
    ['function sessionGrossSubtotal','function standardChargeFromSubtotal'],
    ['function isSetCatItem','function isGuestCatItem'],
    ['function isBanaiExtensionBackItem','async function execDelItem'],
    ['function gmsItemCategory','function gmsCastIdentityResult'],
    ['function gmsCastName','function gmsTransactions'],
    ['function banaiExtensionSalesPhases','function exportAssignHistCSV'],
    ['function _salesDataStatsFromHist','function _salesDataColumnWidths'],
    ['function getFilteredHist','function exportCSV']
  ])vm.runInContext(source(from,to),context);
  const modal=source('else if(md==="anaDetail")','else if(md==="viewHistDetail")');
  vm.runInContext('function renderAnalysis(){let h="";const md="anaDetail";if(false){}'+modal+'return h;}',context);
  return context;
}
function record(items,overrides={}){
  return{
    id:1,startTime:Date.parse('2026-09-24T21:00:00+09:00'),tableLabel:'T1',guests:2,
    items,subtotal:items.filter(i=>!i.isDiscount).reduce((sum,i)=>sum+i.price*(i.qty||1),0),
    ...overrides
  };
}
function extension(ids,price=4000){
  return{isExtension:true,isBanaiExtension:true,banaiExtCastIds:ids,label:'Extension',price,qty:1};
}
function metric(html,label){
  const labelEnd=html.indexOf('>'+label+'</div>');
  assert.ok(labelEnd>=0,'missing metric: '+label);
  const match=html.slice(labelEnd+label.length+7).match(/<div[^>]*>([^<]*)/);
  assert.ok(match,'missing metric value: '+label);
  return match[1];
}
function verifyAnalysis(hist,expected){
  const ctx=contextFor();
  const before=JSON.stringify(hist);
  ctx.S.bizDays={closed:{date:'2026-09-24',endedAt:Date.parse('2026-09-25T06:00:00+09:00'),history:hist}};
  const filtered=ctx.getFilteredHist();
  const stats=ctx._salesDataStatsFromHist(hist);
  const exportRows=ctx._salesDataRowsFromHist(hist);
  const gmsSales=ctx.gmsCastSales(hist);
  for(const [cid,amount] of Object.entries(expected)){
    const name=cid.toUpperCase();
    assert.equal(stats.find(row=>row.castId===cid)?.banaiExtensionSales||0,amount,'data export baseline '+cid);
    const gms=gmsSales.find(row=>row.castId===cid);
    assert.equal(gms?.jonaiExtensionSales||0,amount,'GMS extension sales '+cid);
    if(gms)assert.equal(gms.totalAttributedSales,gms.honShimeiSales+amount,'GMS total must not add back sales twice '+cid);
    const exported=exportRows.find(row=>row[0]===name);
    if(amount)assert.ok(exported[2].includes('\u00a5'+ctx.fmt(amount)),'exported amount '+cid);
    const details=ctx.anaCastDetailRows(filtered,cid,name);
    assert.equal(details.reduce((sum,row)=>sum+row.banaiExtSales,0),amount,'daily analysis '+cid);
    assert.equal(metric(ctx.anaCastDetailHtml(filtered,cid,name),'場内延長売上'),ctx.pAmt(amount));
    ctx.analysisSt={mode:'uriage',castId:cid,castName:name};
    assert.equal(metric(ctx.renderAnalysis(),'小計（場内延長）'),ctx.pAmt(amount),'analysis summary '+cid);
    ctx.exportUriageCSV(filtered,cid,name);
    const csvRows=ctx.csv.trim().split('\n').map(row=>row.split(','));
    assert.equal(Number(csvRows[1][2]),amount,'analysis CSV '+cid);
  }
  const summary=ctx.gmsCastSalesSummary(gmsSales);
  assert.equal(summary.jonaiExtensionSales,ctx._salesDataTotalsFromHist(hist).banaiExtensionSales,'GMS sales summary');
  assert.equal(summary.totalAttributedSales,summary.honShimeiSales+summary.jonaiExtensionSales,'GMS total summary');
  assert.equal(JSON.stringify(hist),before,'analysis must not mutate stored history');
  return ctx;
}

test('nomination reordering and extension reselection agree across data, analysis, CSV and GMS',()=>{
  const change=require('../cast-drink-change.js'),items=require('./helpers/banai-order-fixture.cjs').items;
  const initial=record(items()),category=contextFor().gmsItemCategory;
  verifyAnalysis([initial],{a:34000,b:15000});
  const shared=change.reorderBanai(initial,'nom-b',2,{ext1:['a','b']},category);
  verifyAnalysis([shared],{a:16000,b:31000});
  const single=change.reorderBanai(initial,'nom-b',2,{ext1:['b']},category);
  verifyAnalysis([single],{a:0,b:47000});
  const empty=change.reorderBanai(initial,'nom-a',9,{ext1:[],ext2:['b']},category);
  verifyAnalysis([empty],{a:0,b:17000});
  const laterEmpty=change.reorderBanai(initial,'nom-b',10,{ext2:[]},category);
  verifyAnalysis([laterEmpty],{a:32000,b:0});
  const discounted={...shared,subtotal:35000,adjustedTotal:53300,adjustedTotalTax:18300,adjustedTotalBaseSubtotal:61000};
  verifyAnalysis([discounted],{a:Math.floor(16000*35000/61000),b:Math.floor(16000*35000/61000)+Math.floor(15000*35000/61000)});
  const hon=record([...items(),{id:'hon',isHonShimei:true,castId:'a',castName:'A',price:0,qty:1}]);
  const next=change.reorderBanai(hon,'nom-b',2,{},category),ctx=verifyAnalysis([next],{a:0,b:0});
  assert.equal(ctx.gmsCastSales([next]).find(c=>c.castId==='a').honShimeiSales,61000);
});

test('set corrections and guest joins agree across data, analysis, CSV and GMS',()=>{
  const charges=require('../charge-core.js');
  for(const hon of [false,true]){
    const h=record([
      {id:'set',isSet:true,label:'Set',price:10000,qty:3,minutes:60},
      {id:'nom-a',castId:'a',castName:'A',price:2000,qty:1,...(hon?{isHonShimei:true}:{isBanaiShimei:true})},
      {id:'nom-b',castId:'b',castName:'B',price:2000,qty:1,...(hon?{isHonShimei:true}:{isBanaiShimei:true})},
      {...extension(['a','b'],8000),id:'ext',groupId:'phase',extMinutes:60,qty:2},
      {id:'bottle',category:'champagneWine',label:'Bottle',price:30000,qty:1}
    ],{guests:2,totalGuests:3,startTime:100000,setEndTime:7300000});
    charges.setPrice(h,'set',{id:'set90',label:'Set90',price:15000,minutes:90});
    charges.addGuestSet(h,{id:'set90',label:'Set90',price:15000,minutes:90},1,'joined');
    charges.setNextGuests(h,4);
    h.items.push({...extension(['a'],8000),id:'next',extMinutes:60,qty:4});
    h.subtotal=h.items.reduce((sum,i)=>sum+i.price*i.qty,0);
    const ctx=verifyAnalysis([h],hon?{a:0,b:0}:{a:62500,b:30500});
    assert.equal(ctx.gmsGuestCount(h),5);
    for(const row of ctx.gmsCastSales([h]))assert.equal(row.honShimeiSales,hon?71000:0);
  }
});

test('guest corrections and single-charge selection agree across data, analysis, CSV and GMS',()=>{
  const charges=require('../charge-core.js');
  for(const hon of [false,true]){
    const h=record([
      {id:'set',isSet:true,label:'Set',price:10000,qty:3,minutes:60},
      {id:'fd',isFreeDrink:true,price:2000,qty:3},
      {id:'room',isKaraokeCharge:true,roomType:'karaoke',price:1000,qty:3},
      {id:'nom-a',castId:'a',castName:'A',price:2000,qty:1,...(hon?{isHonShimei:true}:{isBanaiShimei:true})},
      {id:'nom-b',castId:'b',castName:'B',price:2000,qty:1,...(hon?{isHonShimei:true}:{isBanaiShimei:true})},
      {...extension(['a','b'],8000),id:'ext',groupId:'phase',extMinutes:60,qty:2},
      {id:'fd-ext',isFreeDrink:true,groupId:'phase',price:2000,qty:2},
      {id:'room-ext',isKaraokeCharge:true,roomType:'karaoke',groupId:'phase',price:1000,qty:2},
      {id:'drink',category:'castDrink',castId:'a',castName:'A',price:2000,qty:1},
      {id:'bottle',category:'champagneWine',label:'Bottle',price:30000,qty:1}
    ],{guests:2,totalGuests:3,startTime:100000,setEndTime:7300000});
    charges.setGuests(h,'set',4);
    h.subtotal=h.items.reduce((sum,i)=>sum+i.price*i.qty,0);
    verifyAnalysis([h],hon?{a:0,b:0}:{a:27000,b:27000});
    charges.setGuests(h,'ext',1);
    charges.setPriceSingle(h,'ext',true,()=>({id:'sc-new',label:'Single Charge',price:2000}));
    h.subtotal=h.items.reduce((sum,i)=>sum+i.price*i.qty,0);
    const ctx=verifyAnalysis([h],hon?{a:0,b:0}:{a:22500,b:22500});
    assert.equal(h.subtotal,101000);assert.equal(h.guests,1);assert.equal(ctx.gmsGuestCount(h),4);
    for(const row of ctx.gmsCastSales([h]))assert.equal(row.honShimeiSales,hon?50500:0);
  }
});

test('drink amount and order edits agree across data, analysis, CSV and GMS',()=>{
  const change=require('../cast-drink-change.js');
  const initial=record([{id:'set',isSet:true,price:10000,qty:1},
    {id:'a',isBanaiShimei:true,castId:'a',castName:'A',price:2000,qty:1},
    {id:'b',isBanaiShimei:true,castId:'b',castName:'B',price:2000,qty:1},
    {...extension(['a']),id:'ext-a'},
    {id:'cd_a',category:'castDrink',castId:'a',castName:'A',price:2000,qty:3},
    {...extension(['b']),id:'ext-b'},
    {id:'cd_b',category:'castDrink',castId:'b',castName:'B',price:1000,qty:1}]);
  const price=change.reprice(initial,'cd_a',{price:3000,qty:4});price.subtotal+=6000;
  verifyAnalysis([price],{a:16000,b:5000});
  const moved=change.reorder(price,'cd_a',6);
  verifyAnalysis([moved],{a:4000,b:17000});
  const beforeExtension=change.reorder(moved,'cd_a',3);
  verifyAnalysis([beforeExtension],{a:4000,b:5000});
  const hon={...moved,items:[...moved.items,{id:'hon',castId:'a',castName:'A',price:0,qty:1,isHonShimei:true}]};
  const ctx=verifyAnalysis([hon],{a:0,b:0});assert.equal(ctx.gmsCastSales([hon]).find(r=>r.castId==='a').honShimeiSales,35000);
});

test('drink reassignment preserves hon and extension allocation across data, analysis and GMS',()=>{
  const change=require('../cast-drink-change.js').change;
  for(const hon of [[],['a'],['a','b']]){
    const before=record([...hon.map(id=>({id:'hon_'+id,isHonShimei:true,castId:id,castName:id.toUpperCase(),price:2000,qty:1})),{id:'set',isSet:true,price:8000,qty:1},extension(['a']),
      {id:'cd_test',category:'castDrink',castId:'a',castName:'A',backTargetCastIds:['a'],backTargetCastNames:['A'],price:2000,qty:3},extension(['b'])],{honShimeis:hon});
    const after=change(before,'cd_test',{id:'c',name:'C'});
    const ctx=verifyAnalysis([after],hon.length?{a:0,b:0,c:0}:{a:10000,b:4000,c:0});
    const oldSales=ctx.gmsCastSales([before]),newSales=ctx.gmsCastSales([after]);
    for(const id of ['a','b','c']){
      const old=oldSales.find(r=>r.castId===id)||{},next=newSales.find(r=>r.castId===id)||{};
      for(const key of ['honShimeiSales','jonaiExtensionSales','jonaiExtensionBackSales'])assert.equal(next[key]||0,old[key]||0,key+' '+id);
    }
    assert.equal(newSales.find(r=>r.castId==='c').drinkSales,6000);
    assert.equal(newSales.find(r=>r.castId==='a').drinkSales,0);
    assert.equal(ctx.anaCastDrinkCounts(after.items,'a').p2000,0);
    assert.equal(ctx.anaCastDrinkCounts(after.items,'c').p2000,3);
  }
});
test('analysis includes post-extension bottles and room charges, but excludes pre-extension orders',()=>{
  const hist=[record([
    {isSet:true,label:'Set',price:8000},
    {category:'keepBottle',label:'Before extension',price:50000},
    extension(['a','b']),
    {category:'champagneWine',label:'Champagne',price:30000},
    {category:'keepBottle',label:'Bottle',price:10000,qty:2},
    {isRoomCharge:true,isVipCharge:true,label:'Room',price:15000},
    {category:'castDrink',castId:'a',label:'Drink',price:2000}
  ])];
  const ctx=verifyAnalysis(hist,{a:35500,b:35500,c:0});
  assert.deepEqual(Array.from(ctx.anaBanaiExtensionDetails(hist[0].items,'a',hist[0].subtotal).liquors),['Champagne','Bottle x2']);
  ctx.analysisSt={mode:'uriage',castId:'a',castName:'A'};
  assert.equal(metric(ctx.renderAnalysis(),'うち場延バック'),'YEN 25,000');
  ctx.exportUriageCSV(hist,'a','A');
  assert.ok(ctx.csv.split('\n')[0].includes('場内延長バック（内数）'));
  assert.equal(Number(ctx.csv.split('\n')[1].split(',')[3]),25000);
  const gms=ctx.gmsCastSales(hist);
  assert.equal(gms.find(row=>row.castId==='a').jonaiExtensionSales,35500);
  assert.equal(gms.find(row=>row.castId==='a').jonaiExtensionBackSales,25000);
});

test('discounted sales are floored after combining the phase including bottle amounts',()=>{
  verifyAnalysis([record([
    {isSet:true,price:1000},
    extension(['a','b','c'],4000),
    {category:'champagneWine',label:'Champagne',price:1001},
    {label:'Drink',price:1001},
    {isDiscount:true,price:500}
  ],{subtotal:3501})],{a:1000,b:1000,c:1000});
});

test('rounding for multiple ordinary orders matches the data export without bottles',()=>{
  verifyAnalysis([record([
    extension(['a','b','c'],4000),
    {label:'Drink',price:1000},
    {label:'Drink',price:1000}
  ])],{a:2000,b:2000,c:2000});
});

test('changing extension casts and returning to the same group preserves allocation',()=>{
  verifyAnalysis([record([
    extension(['a','b'],4001),
    {category:'champagneWine',price:10000},
    extension(['b'],4000),
    {category:'keepBottle',price:9000},
    extension(['b','a','a'],4001)
  ])],{a:9001,b:22001,c:0});
});

test('legacy extension cast IDs match all analysis views and the data export',()=>{
  for(const target of [{banaiExtCastId:'a'},{castId:'a'}]){
    verifyAnalysis([record([
      {isBanaiExtension:true,isExtension:true,label:'Extension',price:4000,...target},
      {category:'champagneWine',price:10000}
    ])],{a:14000,b:0});
  }
});

test('hon-shimei tables do not also accrue banai-extension sales',()=>{
  const ctx=verifyAnalysis([record([
    {isHonShimei:true,castId:'c',castName:'C',price:2000},
    extension(['a'],4000),
    {category:'champagneWine',price:10000}
  ])],{a:0,c:0});
  assert.equal(ctx._salesDataStatsFromHist(ctx.getFilteredHist()).find(row=>row.castId==='c').honShimeiSales,16000);
});

test('zero discounted subtotal and no extension produce no banai-extension sales',()=>{
  verifyAnalysis([record([extension(['a']),{category:'keepBottle',price:10000}],{subtotal:0})],{a:0});
  verifyAnalysis([record([{isBanaiShimei:true,castId:'a',price:2000},{category:'keepBottle',price:10000}])],{a:0});
});

test('multiple checkouts sum their independently rounded sales',()=>{
  verifyAnalysis([
    record([extension(['a','b','c'],4000)]),
    record([extension(['a','b','c'],4000)],{id:2})
  ],{a:2666,b:2666,c:2666});
});

test('hon-shimei sales use unique casts and floor each checkout in every view',()=>{
  for(const duplicate of [false,true]){
    const ctx=contextFor();
    const items=['a','b','c',...(duplicate?['a']:[])].map(castId=>({isHonShimei:true,castId,price:2000}));
    const hist=[record(items,{subtotal:10000}),record(items,{id:2,subtotal:10000})];
    const before=JSON.stringify(hist);
    ctx.S.bizDays={closed:{date:'2026-09-24',endedAt:1,history:hist}};
    for(const cid of ['a','b','c']){
      assert.equal(ctx._salesDataStatsFromHist(hist).find(r=>r.castId===cid).honShimeiSales,6666);
      assert.equal(ctx.gmsCastSales(hist).find(r=>r.castId===cid).honShimeiSales,6666);
      assert.equal(ctx.anaCastDetailRows(hist,cid,cid).reduce((s,r)=>s+r.honSales,0),6666);
      ctx.analysisSt={mode:'uriage',castId:cid,castName:cid};
      assert.equal(metric(ctx.renderAnalysis(),'小計（本指名）'),'YEN 6,666');
      ctx.exportUriageCSV(hist,cid,cid);
      assert.equal(Number(ctx.csv.split('\n')[1].split(',')[1]),6666);
    }
    assert.equal(JSON.stringify(hist),before);
  }
});

test('dohan counts only its recorded target, honors quantities, and does not guess missing targets',()=>{
  const ctx=contextFor();
  const hist=[record([
    {isHonShimei:true,castId:'a',price:2000},
    {isHonShimei:true,castId:'b',price:2000},
    {isBanaiShimei:true,castId:'c',price:2000},
    {category:'dohan',label:'同伴料',castId:'b',backTargetCastIds:['a'],price:3000,qty:2},
    {category:'dohan',label:'同伴料',castId:'a',price:3000},
    {category:'dohan',label:'同伴料',price:3000},
    {category:'dohan',label:'同伴料',backTargetCastIds:['a','b'],price:3000}
  ])];
  const before=JSON.stringify(hist);
  ctx.S.bizDays={closed:{date:'2026-09-24',endedAt:1,history:hist}};
  for(const [cid,expected] of [['a',3],['b',0],['c',0]]){
    assert.equal(ctx._salesDataStatsFromHist(hist).find(r=>r.castId===cid).dohanCount,expected);
    assert.equal(ctx.anaCastDetailRows(hist,cid,cid).reduce((s,r)=>s+r.dohanCount,0),expected);
    ctx.analysisSt={mode:'uriage',castId:cid,castName:cid};
    assert.equal(metric(ctx.renderAnalysis(),'同伴'),expected+'件');
    ctx.exportUriageCSV(hist,cid,cid);
    assert.equal(Number(ctx.csv.split('\n')[1].split(',')[9]),expected);
  }
  assert.equal(ctx._salesDataTotalsFromHist(hist).dohanCount,3);
  assert.equal(JSON.stringify(hist),before);
});

test('fixed-tax discounts use the reduced subtotal in hon-shimei analysis, data and GMS exports',()=>{
  const ctx=contextFor();
  Object.assign(ctx,{TAX_RATE:0.3,TOTAL_ROUND_UNIT:100,roundCharge:n=>Math.ceil(n/100)*100});
  vm.runInContext(source('function standardChargeFromSubtotal','function isV(id)'),ctx);
  for(const target of [50000,60000])for(const count of [1,2,3]){
    const ids=['a','b','c'].slice(0,count);
    const items=[{isSet:true,price:50000-count*2000},...ids.map(castId=>({isHonShimei:true,castId,price:2000}))];
    const totals=ctx.ct({items,adjustedTotal:target,adjustedTotalBaseSubtotal:50000,adjustedTotalTax:15000});
    assert.equal(totals.subtotal,target-15000);
    const hist=[record(items,totals)],before=JSON.stringify(hist);
    const expected=Math.floor((target-15000)/count);
    ctx.S.bizDays={closed:{date:'2026-09-24',endedAt:1,history:hist}};
    for(const cid of ids){
      assert.equal(ctx._salesDataStatsFromHist(hist).find(r=>r.castId===cid).honShimeiSales,expected);
      assert.equal(ctx.gmsCastSales(hist).find(r=>r.castId===cid).honShimeiSales,expected);
      assert.equal(ctx.anaCastDetailRows(hist,cid,cid).reduce((s,r)=>s+r.honSales,0),expected);
      ctx.analysisSt={mode:'uriage',castId:cid,castName:cid};
      assert.equal(metric(ctx.renderAnalysis(),'小計（本指名）'),ctx.pAmt(expected));
      ctx.exportUriageCSV(hist,cid,cid);
      assert.equal(Number(ctx.csv.split('\n')[1].split(',')[1]),expected);
    }
    assert.equal(JSON.stringify(hist),before);
  }
});

test('fixed-tax discounts scale post-extension sales including bottles, excluding pre-extension orders',()=>{
  const ctx=contextFor();
  Object.assign(ctx,{TAX_RATE:0.3,TOTAL_ROUND_UNIT:100,roundCharge:n=>Math.ceil(n/100)*100});
  vm.runInContext(source('function standardChargeFromSubtotal','function isV(id)'),ctx);
  for(const target of [50000,60000,15000])for(const count of [1,2,3]){
    const ids=['a','b','c'].slice(0,count);
    const items=[{isSet:true,price:30000},extension(ids,4000),{category:'champagneWine',price:16000}];
    const totals=ctx.ct({items,adjustedTotal:target,adjustedTotalBaseSubtotal:50000,adjustedTotalTax:15000});
    assert.equal(totals.tax,15000);
    assert.equal(totals.subtotal,target-15000);
    const expected=Math.floor(20000*((target-15000)/50000)/count);
    verifyAnalysis([record(items,totals)],Object.fromEntries(ids.map(id=>[id,expected])));
  }
});
