'use strict';
// Build only the browser assets for an isolated local preview. Server source,
// emulator configuration and fixtures never enter the served directory.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
function publicAssets(){
  const worker=read('sw.js');
  const version=read('app.js').match(/^const APP_VERSION="([\d.]+)"/m)[1];
  if(!worker.includes("RELEASE_VERSION = '"+version+"'"))throw Error('Version mismatch');
  const assets=vm.runInNewContext(worker.slice(0,worker.indexOf('self.addEventListener'))+'\nASSETS;',{}, {timeout:1000});
  const files=new Map();
  for(const asset of assets){
    const name=asset.split('?')[0].slice(2);
    if(!name)continue;
    if(!/^[\w.-]+\.(?:js|css|html|png|json)$/.test(name))throw Error('Invalid asset');
    if(name.endsWith('.js'))new vm.Script(read(name),{filename:name});
    files.set('/'+name,fs.readFileSync(path.join(root,name)));
  }
  let html=read('index.html');
  for(const [,url] of html.matchAll(/(?:src|href)="([\w.-]+\?v=[\d.]+)"/g)){
    if(!assets.includes('./'+url)||!url.endsWith('?v='+version))throw Error('Missing '+url);
  }
  files.set('/index.html',Buffer.from(html));
  files.set('/sw.js',Buffer.from(worker));
  return files;
}
function browserAssets(){
  const files=publicAssets();
  // Never serve the shared Firebase configuration, even if initialization
  // fails or is attempted without the local demo marker.
  const init=read('firebase-init.js').replace(/^  const cfg=\{.*\};$/m,'  const cfg=null;');
  if(init.includes('club-genesis-5cba7')||!init.includes('const cfg=null;'))throw Error('Firebase isolation failed');
  files.set('/firebase-init.js',Buffer.from(init));
  const consoleLink='https://console.firebase.google.com/project/club-genesis-5cba7/authentication/users';
  files.set('/account-access-ui.js',Buffer.from(read('account-access-ui.js').replace(consoleLink,
    'https://console.firebase.google.com/project/club-genesis-pos-dev/authentication/users')));
  return files;
}
function build(){
  const files=browserAssets();
  const html=files.get('/index.html').toString()
    .replace('<head>','<head><script>window.__posDemo=true;</script>').replace(/<link[^>]*https:[^>]*>/g,'');
  if(!html.includes('window.__posDemo=true;'))throw Error('Demo only');
  files.set('/index.html',Buffer.from(html));
  files.set('/',files.get('/index.html'));
  return files;
}
if(require.main===module){
  require('./service.cjs');
  require('./rules.cjs').devRules();
  const files=build();
  console.log('Isolated preview compiled:',files.size,'assets and routes');
}
module.exports={build,browserAssets,publicAssets};
