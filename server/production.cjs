'use strict';

const projectId = 'club-genesis-5cba7';
const databaseURL = 'https://club-genesis-5cba7-default-rtdb.asia-southeast1.firebasedatabase.app';
const host = 'club-genesis-pos.vercel.app';
const audience = '//iam.googleapis.com/projects/591051426146/locations/global/workloadIdentityPools/pos-vercel-prod/providers/production';
const account = 'pos-production@club-genesis-5cba7.iam.gserviceaccount.com';

function productionReady(env) {
  return env.VERCEL_ENV === 'production' && env.VERCEL_GIT_COMMIT_REF === 'main' &&
    env.VERCEL_PROJECT_ID === 'prj_7Okl8cp8tOAZyB9nCJwKVv0oOKbA' &&
    /^dpl_[a-zA-Z0-9]+$/.test(env.VERCEL_DEPLOYMENT_ID) &&
    !env.FIREBASE_AUTH_EMULATOR_HOST && !env.FIREBASE_DATABASE_EMULATOR_HOST;
}

module.exports = Object.freeze({projectId, databaseURL, host, audience, account, productionReady});
