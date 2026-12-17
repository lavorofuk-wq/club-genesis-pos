'use strict';

const { previewAssets, writeAssets } = require('./build-preview.cjs');
const { publicAssets } = require('../dev-server/build.cjs');
const { productionReady, projectId, databaseURL, host } = require('../server/production.cjs');

function releaseAssets(env) {
  if (env.VERCEL_ENV === 'preview') return previewAssets(env);
  if (!productionReady(env)) throw Error('Expected the main production deployment');
  const files = publicAssets();
  const html = files.get('/index.html').toString();
  const init = files.get('/firebase-init.js').toString();
  if (/__posDemo|__posHostedDev|pos-development/.test(html) ||
      !init.includes('const productionOrigin="https://' + host + '"') ||
      !init.includes('projectId:"' + projectId + '"') || !init.includes('databaseURL:"' + databaseURL + '"') ||
      !files.get('/account-access-ui.js').includes('/project/' + projectId + '/authentication/')) {
    throw Error('Invalid production configuration');
  }
  return files;
}

if (require.main === module) writeAssets(releaseAssets(process.env));
module.exports = { releaseAssets };
