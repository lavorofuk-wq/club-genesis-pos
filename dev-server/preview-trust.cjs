'use strict';

const { setTimeout: wait } = require('node:timers/promises');

const dev = {
  GITHUB_REPOSITORY: 'lavorofuk-wq/club-genesis-pos',
  GITHUB_REPOSITORY_ID: '1178756304',
  GITHUB_REPOSITORY_OWNER_ID: '266363289',
  GITHUB_REF: 'refs/heads/dev',
  GITHUB_EVENT_NAME: 'push',
  GITHUB_WORKFLOW_REF: 'lavorofuk-wq/club-genesis-pos/.github/workflows/dev-preview.yml@refs/heads/dev'
};
const pools = 'projects/477974275288/locations/global/workloadIdentityPools/';
const audience = '//iam.googleapis.com/' + pools + 'pos-github-dev/providers/actions-dev';
const provider = pools + 'pos-vercel/providers/preview-dev';
const endpoint = 'https://iam.googleapis.com/v1/' + provider;
const issuer = 'https://oidc.vercel.com/lavorofuk-wqs-projects';
const deployment = /^dpl_[a-zA-Z0-9]{1,64}$/;

function condition(id) {
  return "assertion.owner_id == 'team_HYN04dduEahhTg1wH8HSXOLA' && " +
    "assertion.project_id == 'prj_7Okl8cp8tOAZyB9nCJwKVv0oOKbA' && " +
    "assertion.environment == 'preview' && assertion.deployment_id == '" + id + "' && " +
    "assertion.sub == 'owner:lavorofuk-wqs-projects:project:club-genesis-pos:environment:preview'";
}

// Check the whole expression, including its order and whitespace. Never copy
// an unrecognized policy into the next deployment or repair drift silently.
function trustedDeployment(data) {
  const { oidc, attributeMapping, attributeCondition } = data;
  const id = typeof attributeCondition === 'string' &&
    /assertion\.deployment_id == '(dpl_[a-zA-Z0-9]{1,64})'/.exec(attributeCondition)?.[1];
  if (data.name !== provider || data.state !== 'ACTIVE' || data.disabled ||
      oidc?.issuerUri !== issuer || oidc.jwksJson || oidc.discoveryUri ||
      (oidc.allowedAudiences !== undefined && (!Array.isArray(oidc.allowedAudiences) || oidc.allowedAudiences.length)) ||
      attributeMapping?.['google.subject'] !== 'assertion.sub' || Object.keys(attributeMapping).length !== 1 ||
      !id || attributeCondition !== condition(id)) throw Error('Unexpected dev provider configuration');
  return id;
}

// Transport errors and OAuth error documents can contain credentials or URLs.
// Expose only fixed stage names, including on timeouts and malformed responses.
async function json(request, stage, url, options) {
  try {
    const response = await request(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(10000) });
    if (!response.ok) {
      await response.body?.cancel();
      throw Error();
    }
    const value = await response.json();
    if (!value || typeof value !== 'object' || Array.isArray(value) || value.error) throw Error();
    return value;
  } catch {
    throw Error(stage + ' failed');
  }
}

function bearer(token) {
  if (typeof token !== 'string' || !token || /\s/.test(token)) throw Error('Invalid preview credential');
  return { Authorization: 'Bearer ' + token };
}

async function credentials(env, request) {
  const url = URL.parse(env.ACTIONS_ID_TOKEN_REQUEST_URL);
  if (!url || url.protocol !== 'https:' || url.port || url.username || url.password || url.hash ||
      !/(^|\.)actions\.githubusercontent\.com$/.test(url.hostname)) throw Error('Invalid GitHub OIDC endpoint');
  url.searchParams.set('audience', 'https:' + audience);
  const { value } = await json(request, 'GitHub OIDC', url.href, {
    method: 'GET', headers: bearer(env.ACTIONS_ID_TOKEN_REQUEST_TOKEN)
  });
  if (typeof value !== 'string' || !value || /\s/.test(value)) throw Error('Invalid GitHub identity');
  const token = await json(request, 'Google STS', 'https://sts.googleapis.com/v1/token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audience, grantType: 'urn:ietf:params:oauth:grant-type:token-exchange',
      requestedTokenType: 'urn:ietf:params:oauth:token-type:access_token',
      subjectTokenType: 'urn:ietf:params:oauth:token-type:jwt', subjectToken: value,
      scope: 'https://www.googleapis.com/auth/cloud-platform'
    })
  });
  return bearer(token.access_token);
}

async function updateTrust({ deploymentId, assertCurrent, env = process.env, request = fetch, sleep = wait }) {
  if (Object.entries(dev).some(([key, value]) => env[key] !== value) ||
      typeof deploymentId !== 'string' || !deployment.test(deploymentId) || typeof assertCurrent !== 'function')
    throw Error('Invalid dev deployment context');

  async function checkCurrent() {
    try {
      if (await assertCurrent() !== false) return;
    } catch {}
    throw Error('Current dev deployment not confirmed');
  }
  const headers = await credentials(env, request);
  const read = async () => trustedDeployment(await json(request, 'Provider lookup', endpoint, { method: 'GET', headers }));
  const previous = await read();
  await checkCurrent();
  if (previous === deploymentId) return;

  // Serialize updates in the dev workflow. The API has no compare-and-swap
  // for attributeCondition, so do not retry a write or undo a competing update.
  await json(request, 'Provider update', endpoint + '?updateMask=attributeCondition', {
    method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ attributeCondition: condition(deploymentId) })
  });
  for (let attempt = 0; attempt < 15; attempt++) {
    if (attempt) await sleep(2000);
    const observed = await read();
    if (observed === deploymentId) {
      await checkCurrent();
      return;
    }
    if (observed !== previous) throw Error('Concurrent dev provider update');
  }
  throw Error('Dev provider update not confirmed');
}

module.exports = { updateTrust };
