'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { browserAssets } = require('../dev-server/build.cjs');
const config = require('../hosted-config.json');

function previewAssets(env) {
  const hosts = [env.VERCEL_BRANCH_URL, env.VERCEL_URL];
  if (env.VERCEL_ENV !== 'preview' || env.VERCEL_GIT_COMMIT_REF !== 'dev' ||
      !hosts.every(host => /^[a-z0-9-]+\.vercel\.app$/.test(host)) ||
      !hosts[0].includes('-git-dev-') || hosts.includes('club-genesis-pos.vercel.app')) {
    throw Error('This build is only for the dev branch on Vercel Preview');
  }
  const {projectId, appId, authDomain, databaseURL, apiKey} = config;
  if (projectId !== 'club-genesis-pos-dev' || !appId.startsWith('1:477974275288:web:') ||
      databaseURL !== 'https://club-genesis-pos-dev-default-rtdb.asia-southeast1.firebasedatabase.app' ||
      authDomain !== projectId + '.firebaseapp.com') throw Error('Unexpected Firebase app');
  const settings = JSON.stringify({projectId, appId, authDomain, databaseURL, apiKey, hosts}).replace(/</g, '\\u003c');
  const files = browserAssets();
  const html = files.get('/index.html').toString().replace('<head>', () =>
    '<head><script>window.__posHostedDev=' + settings + ';</script>');
  if (!html.includes('window.__posHostedDev=') || html.includes('__posDemo')) throw Error('Invalid dev entry point');
  files.set('/index.html', Buffer.from(html));
  files.set('/sw.js', fs.readFileSync(path.resolve(__dirname,'../sw.js')));
  for (const content of files.values()) {
    if (content.includes('club-genesis-5cba7') || content.includes('BEGIN PRIVATE KEY')) {
      throw Error('Unexpected configuration in preview');
    }
  }
  return files;
}
if (require.main === module) {
  const files = previewAssets(process.env);
  require('../api/cashier.js');
  const dist = path.resolve(__dirname,'../dist');
  fs.mkdirSync(dist, {recursive:true});
  for (const name of fs.readdirSync(dist)) {
    if (!files.has('/'+name) || !fs.lstatSync(path.join(dist,name)).isFile()) throw Error('Unexpected output file');
  }
  for (const [route,content] of files) fs.writeFileSync(path.join(dist,route.slice(1)),content);
  console.log('Built dev Preview', files.size, 'public files', process.env.VERCEL_BRANCH_URL);
}
module.exports = {previewAssets};
