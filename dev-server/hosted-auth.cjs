'use strict';

const { initializeApp } = require('firebase-admin/app');
const { getVercelOidcToken } = require('@vercel/oidc');
const { projectId, databaseURL } = require('../hosted-config.json');

const audience = '//iam.googleapis.com/projects/477974275288/locations/global/workloadIdentityPools/pos-vercel/providers/preview-dev';
const account = 'pos-preview@club-genesis-pos-dev.iam.gserviceaccount.com';
const cloud = 'https://www.googleapis.com/auth/cloud-platform';

// Both issuers use short-lived tokens. Project, audience and account are
// paired in server source, never inferred from HTTP headers or client data.
function federatedCredential({audience, account, check}, oidc = getVercelOidcToken, request = fetch) {
  let cached, pending;
  async function post(url, body, bearer) {
    const headers = { 'Content-Type': 'application/json' };
    if (bearer) headers.Authorization = 'Bearer ' + bearer;
    const response = await request(url, {
      method: 'POST', headers, body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000), redirect: 'error'
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw Error('Preview identity unavailable');
    }
    return response.json();
  }
  async function exchange() {
    const subjectToken = await oidc({ audience: 'https:' + audience });
    if (!subjectToken) throw Error('Missing preview identity');
    const federated = await post('https://sts.googleapis.com/v1/token', {
      audience, grantType: 'urn:ietf:params:oauth:grant-type:token-exchange',
      requestedTokenType: 'urn:ietf:params:oauth:token-type:access_token',
      subjectTokenType: 'urn:ietf:params:oauth:token-type:jwt', subjectToken, scope: cloud
    });
    if (!federated.access_token) throw Error('Missing federated identity');
    const result = await post('https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/' +
      account + ':generateAccessToken', {
      scope: [cloud, 'https://www.googleapis.com/auth/firebase.database', 'https://www.googleapis.com/auth/userinfo.email'],
      lifetime: '900s'
    }, federated.access_token);
    const expiry = Date.parse(result.expireTime);
    if (!result.accessToken || !(expiry > Date.now() + 30000)) throw Error('Invalid preview credential');
    cached = {token: result.accessToken, expiry};
  }
  return {
    async getAccessToken() {
      check();
      if (!cached || cached.expiry < Date.now() + 60000) {
        pending ||= exchange().finally(() => { pending = null; });
        await pending;
      }
      return {access_token: cached.token, expires_in: Math.floor((cached.expiry - Date.now()) / 1000)};
    }
  };
}

function previewCredential(env, oidc, request) {
  return federatedCredential({audience, account, check() {
    if (env.VERCEL_ENV !== 'preview' || env.VERCEL_GIT_COMMIT_REF !== 'dev' ||
        env.VERCEL_PROJECT_ID !== 'prj_7Okl8cp8tOAZyB9nCJwKVv0oOKbA' ||
        !/^dpl_[a-zA-Z0-9]+$/.test(env.VERCEL_DEPLOYMENT_ID) ||
        env.FIREBASE_AUTH_EMULATOR_HOST || env.FIREBASE_DATABASE_EMULATOR_HOST ||
        projectId !== 'club-genesis-pos-dev') throw Error('Invalid preview');
  }}, oidc, request);
}

let app;
function getApp() {
  app ||= initializeApp({ projectId, databaseURL, credential: previewCredential(process.env) }, 'pos-dev');
  return app;
}
module.exports = { getApp, previewCredential, federatedCredential };
