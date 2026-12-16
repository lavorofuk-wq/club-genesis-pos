'use strict';
// Local real SDK + Auth/RTDB emulator browser exercise. No external requests.
// node scripts/check-cashier-demo.cjs <playwright> <directory containing the three Firebase 9.23 compat bundles>
const {chromium}=require(process.argv[2]||'playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {demo,db,day,dayData}=require('../tests/helpers/cashier-demo.cjs');
const {start,origin}=require('../dev-server/server.cjs');
const {validatePayload}=require('../gms-json-core.js');
const dir=path.resolve(process.argv[3]);
async function main(){
  const server=await start();
  let browser;
  try{
    const accounts=await demo();
    browser=await chromium.launch({channel:'chrome',headless:true});
    const failures=[];
    async function login(role){
      const page=await browser.newPage({viewport:{width:1000,height:850},serviceWorkers:'block',acceptDownloads:true,timezoneId:'Asia/Tokyo'});
      page.setDefaultTimeout(12000);
      await page.route('**/*',route=>{
        const url=new URL(route.request().url());
        if(url.hostname==='127.0.0.1' && ['4189','9099','9017'].includes(url.port))return route.continue();
        if(url.origin==='https://www.gstatic.com'&&/^\/firebasejs\/9\.23\.0\/firebase-(app|auth|database)-compat\.js$/.test(url.pathname))
          return route.fulfill({path:path.join(dir,path.basename(url.pathname)),contentType:'text/javascript'});
        return route.abort();
      });
      page.on('pageerror',error=>failures.push(error.message));
      page.on('dialog',async dialog=>{
        const message=dialog.message();
        if(!message.startsWith('GMS取込JSONを出力しました')&&!message.includes('営業終了')&&!message.includes('他端末'))failures.push(message);
        await dialog.accept();
      });
      await page.goto(origin);
      await page.fill('#auth-email',accounts[role].email);
      await page.fill('#auth-password',accounts[role].password);
      await page.click('#auth-submit');
      await page.waitForFunction(()=>window._fbFirstSync&&window._fbConnected&&window.posCashierApi.isolated());
      return page;
    }
    async function download(page){
      await page.evaluate(()=>sv('home'));
      const [file]=await Promise.all([page.waitForEvent('download'),page.click('#cashier-export-btn')]);
      const json=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
      assert.deepEqual(validatePayload(json),[]);
      return json;
    }
    const [a,b,op,list]=await Promise.all(['cashier','cashier','op','list'].map(login));
    assert.equal(await list.isVisible('#nh'),false);
    for(const page of [op,list]){
      assert.equal(await page.isVisible('#cashier-close-btn'),false);
      assert.equal(await page.isVisible('#cashier-export-btn'),false);
    }
    for(const page of [a,b]){
      await page.click('#nh');
      await page.waitForSelector('.cashier-sales');
      const sales=await page.innerText('.cashier-sales');
      assert.match(sales,/現金売上[\s\S]*10,000[\s\S]*カード売上[\s\S]*20,000/);
      assert.equal(await page.locator('.data-current-summary').count(),0);
    }
    await a.evaluate(()=>editHistPay(S.history[0].id));
    await a.locator('.editpay-amt').first().fill('8000');
    await a.locator('.editpay-amt').last().fill('22000');
    await a.evaluate(()=>saveHistPay());
    await b.waitForFunction(()=>S.history[0]?.splits[0]?.amount===8000);
    await b.waitForFunction(()=>document.querySelector('.cashier-sales')?.innerText.includes('22,000'));
    for(const page of [a,b])await page.click('#cashier-close-btn');
    // Both real browser sessions confirmed the same day. Only one can commit.
    await Promise.all([a,b].map(page=>page.evaluate(()=>confirmCashierClose())));
    for(const page of [a,b]){
      await page.waitForFunction(()=>!S.activeBizDay&&!S.cashierReEdit&&!S.history.length);
      assert.equal(await page.isVisible('#nh'),false);
      assert.equal(await page.isVisible('#cashier-close-btn'),false);
      assert.equal(await page.isVisible('.cashier-sales'),false);
    }
    const root=await db();
    assert.equal(root['pos-dev'].bizDays[day]._rev,2);
    assert.equal(root['backup-dev'].latestNormalClose.date,day);
    const first=await download(a);
    assert.equal(first.businessDate,day);
    assert.equal(first.sales.cashSales,8000);
    assert.equal(first.sales.cardSales,22000);
    assert.deepEqual(await download(b),first);
    const next='2026-09-12';
    await a.evaluate(id=>startBizDay(id),next);
    await b.waitForFunction(id=>S.activeBizDay===id&&!S.cashierReEdit,next);
    assert.deepEqual(await download(b),first);
    const state=dayData(next);
    await db('PATCH',{'pos-dev/history':state.history,'pos-dev/shifts':state.shifts});
    await op.waitForFunction(id=>S.activeBizDay===id&&S.history.length===1&&S.bizDays[id]?.date===id,next);
    await op.evaluate(()=>endBizDay());
    await b.waitForFunction(()=>!S.activeBizDay&&!S.cashierReEdit);
    const [issued]=await Promise.all([op.waitForEvent('download'),op.evaluate(id=>exportGmsClosingJSON(id,false),next)]);
    const second=await download(b);
    assert.deepEqual(JSON.parse(fs.readFileSync(await issued.path(),'utf8')),second);
    assert.equal(second.businessDate,next);
    assert.notEqual(second.submissionId,first.submissionId);
    await op.evaluate(async id=>{await ensureBizDaysLoaded(true);await loadBizDayForReEdit(id);},day);
    await a.waitForFunction(()=>S.cashierReEdit&&S.cashierMode==='reopen');
    assert.equal(await a.evaluate(()=>S.history.length),0);
    assert.equal(await a.isVisible('#nh'),false);
    assert.equal(await a.isVisible('#cashier-export-btn'),false);
    await op.evaluate(()=>endBizDay());
    await a.waitForFunction(()=>!S.cashierReEdit&&!S.activeBizDay);
    assert.deepEqual(await download(a),second);
    assert.deepEqual(failures,[]);
    console.log('Chrome demo passed: cashier × 2, list, OP; mixed, simultaneous close, reissue, new day, OP close and reopen.');
  }catch(error){
    for(const page of browser?.contexts().flatMap(c=>c.pages())||[]){
      console.error(await page.evaluate(()=>({role:window._posRole,connected:window._fbConnected,sync:window._fbFirstSync,
        state:typeof S==='undefined'?null:[S.activeBizDay,S.cashierReEdit,S.cashierMode,S.history.length],
        error:document.querySelector('#auth-error')?.textContent,summary:document.body.innerText.slice(0,200)})).catch(()=>null));
    }
    throw error;
  }finally{await browser?.close();server.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
