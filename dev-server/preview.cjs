'use strict';
// Local, synthetic fixtures only. Demo credentials are freshly generated and
// only inserted into the loopback page. Nothing is saved in the checkout.
const fs=require('node:fs');
const path=require('node:path');
const {start,origin}=require('./server.cjs');
const {execute}=require('./service.cjs');
const {demo,db,dayData,confirm}=require('../tests/helpers/cashier-demo.cjs');
function configure(assets,accounts,dir){
  let html=assets.get('/').toString();
  const buttons=Object.entries({cashier:'キャッシャー',op:'OP',list:'リスト'}).map(([role,label])=>{
    const {email,password}=accounts[role];
    return '<button type="button" style="padding:8px;margin:3px" onclick="document.getElementById(\'auth-email\').value=\''+email+'\';document.getElementById(\'auth-password\').value=\''+password+'\';this.form.requestSubmit()">'+label+'</button>';
  }).join('');
  html=html.replace('<h1 id="auth-title">スタッフログイン</h1>',
    '<h1 id="auth-title">ローカル検証用</h1><div>サンプルデータ専用。検証する権限を選んでください。</div><div>'+buttons+'</div>')
    .replace('<p>許可されたスタッフアカウントでログインしてください</p>','')
    .replace('店舗管理システム','検証用データ');
  assets.set('/',Buffer.from(html));
  assets.set('/index.html',Buffer.from(html));
  if(dir){
    for(const name of ['app','auth','database']){
      const file='firebase-'+name+'-compat.js';
      assets.set('/'+file,fs.readFileSync(path.resolve(dir,file)));
    }
    assets.set('/firebase-init.js',Buffer.from(assets.get('/firebase-init.js').toString().replaceAll('https://www.gstatic.com/firebasejs/9.23.0/','/')));
  }
}
async function preview(){
  const accounts=await demo();
  const root=await db();
  const pos=root['pos-dev'];
  execute(root,accounts.cashier.uid,'close',confirm(pos),Date.parse('2026-09-12T02:00:00+09:00'));
  const next=dayData('2026-09-12');
  for(const key of ['bizDays','bizDaySummaries','_bizDayRevisions'])next[key]={...root['pos-dev'][key],...next[key]};
  Object.assign(root['pos-dev'],next);
  await db('PUT',root);
  await start(assets=>configure(assets,accounts,process.argv[2]));
  console.log('Local synthetic POS preview ready at '+origin);
}
if(require.main===module)preview().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={configure};
