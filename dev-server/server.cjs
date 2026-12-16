'use strict';
const http=require('node:http');
const {build}=require('./build.cjs');
const {admin,dbUrl,transact}=require('./service.cjs');
const {devRules}=require('./rules.cjs');
const origin='http://127.0.0.1:4189';
async function install(){
  const res=await fetch(dbUrl.replace('/.json','/.settings/rules.json'),{
    headers:admin,method:'PUT',body:JSON.stringify(devRules()),redirect:'error'
  });
  if(!res.ok)throw Error('Emulator rules were not installed: '+(await res.text()).slice(0,250));
}
function server(customize){
  const assets=build();
  if(customize)customize(assets);
  const types={js:'text/javascript',css:'text/css',png:'image/png',json:'application/json',html:'text/html'};
  return http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','DENY');
    function json(status,body){
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(body));
    }
    if(req.headers.host!==origin.slice(7))return json(403,{});
    if(req.method==='GET'){
      const file=req.url.split('?')[0];
      if(!assets.has(file))return json(404,{});
      res.writeHead(200,{'Content-Type':types[file.split('.').pop()]||'text/html'});
      return res.end(assets.get(file));
    }
    if(req.method!=='POST'||req.headers.origin!==origin||!['/cashier/close','/cashier/export','/cashier/payment'].includes(req.url)||
       req.headers['content-type']!=='application/json'||!req.headers.authorization?.startsWith('Bearer '))return json(403,{});
    try{
      let data='';
      for await(const part of req){
        data+=part;
        if(data.length>65536)return json(413,{});
      }
      let body;
      try{body=JSON.parse(data);}catch{return json(400,{});}
      const result=await transact(req.headers.authorization.slice(7),req.url.slice(9),body);
      return json(200,result);
    }catch(error){
      return json(error.status||409,{message:error.userMessage||'営業データを確認できません。接続と最新状態を確認してください。'});
    }
  });
}
async function start(customize){
  await install();
  const app=server(customize);
  return new Promise((resolve,reject)=>app.once('error',reject).listen(4189,'127.0.0.1',()=>resolve(app)));
}
if(require.main===module)start().then(()=>console.log('Isolated POS demo:',origin));
module.exports={origin,start,install};
