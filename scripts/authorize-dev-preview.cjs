'use strict';

// This job reads GitHub's Vercel App records for this commit only. Never derive
// the destination, deployment ID or project from a commit message or PR input.
const REPO = 'lavorofuk-wq/club-genesis-pos';
const API = 'https://api.github.com/repos/' + REPO;
const BRANCH_URL = 'https://club-genesis-pos-git-dev-lavorofuk-wqs-projects.vercel.app/';
const dashboard = /^https:\/\/vercel\.com\/lavorofuk-wqs-projects\/club-genesis-pos\/([a-zA-Z0-9]{20,40})$/;
const uniqueHost = /^https:\/\/club-genesis-[a-z0-9]{8,16}-lavorofuk-wqs-projects\.vercel\.app\/?$/;
const fromVercel = entry => entry.creator?.id === 35613825 &&
  entry.creator.login === 'vercel[bot]' && entry.creator.type === 'Bot';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

function check(ok, message) {
  if (!ok) throw new Error(message);
}
function validateRun(env) {
  check(env.GITHUB_REPOSITORY === REPO && env.GITHUB_REPOSITORY_ID === '1178756304' &&
    env.GITHUB_REPOSITORY_OWNER_ID === '266363289' && env.GITHUB_REF === 'refs/heads/dev' &&
    env.GITHUB_EVENT_NAME === 'push' && /^[a-f0-9]{40}$/.test(env.GITHUB_SHA) &&
    env.GITHUB_WORKFLOW_REF === REPO + '/.github/workflows/dev-preview.yml@refs/heads/dev' &&
    env.GH_TOKEN, 'Only the POS dev push workflow may run');
}

function githubRead(token, request = fetch) {
  return async path => {
    const response = await request(API + path, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
      redirect: 'error', signal: AbortSignal.timeout(15000)
    });
    check(response.ok, 'GitHub metadata unavailable: HTTP ' + response.status);
    return response.json();
  };
}

// The commit status links to the Vercel dashboard (deployment ID without the
// dpl_ prefix). The GitHub deployment independently records Preview vs. production.
// Neither record alone is enough to grant access.
async function candidate(sha, read) {
  const head = await read('/git/ref/heads/dev');
  if (head.object?.sha !== sha) return { superseded: true };
  const statuses = await read('/commits/' + sha + '/statuses?per_page=100');
  const latest = statuses.find(s => s.context === 'Vercel' && fromVercel(s));
  if (!latest || latest.state === 'pending') return null;
  check(latest.state === 'success', 'Vercel did not successfully deploy this commit');
  const match = dashboard.exec(latest.target_url);
  check(match, 'Unexpected Vercel team, project or deployment ID');
  const deployments = await read('/deployments?sha=' + sha + '&per_page=100');
  const records = deployments.filter(fromVercel);
  if (!records.length) return null;
  check(records.every(d => d.environment === 'Preview' && d.original_environment === 'Preview' &&
    d.production_environment === false && d.sha === sha && (d.ref === sha || d.ref === 'dev') &&
    d.task === 'deploy' && Number.isSafeInteger(d.id)), 'Ambiguous or non-dev deployment');
  const deploy = records[0];
  const [state] = await read('/deployments/' + deploy.id + '/statuses?per_page=1');
  if (!state || ['pending', 'queued', 'in_progress'].includes(state.state)) return null;
  check(fromVercel(state) && state.environment === 'Preview' && state.state === 'success' &&
    state.deployment_url === API + '/deployments/' + deploy.id && uniqueHost.test(state.environment_url),
    'Preview status or URL did not match');
  // GitHub can deliver the two success records out of order. Do not pair a
  // re-deployment with a stale success from an earlier run of the same commit.
  const lag = Date.parse(state.created_at) - Date.parse(latest.created_at);
  if (!(Math.abs(lag) <= 60000)) return null;
  return { deploymentId: 'dpl_' + match[1], recordId: deploy.id, url: state.environment_url };
}

async function verifyProtection(url, request) {
  // Only fixed/validated Vercel hosts; no GitHub, Firebase or bypass token.
  const r = await request(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
  await r.body?.cancel();
  check(r.status === 302, 'Expected Vercel Authentication at the preview');
  const auth = new URL(r.headers.get('location'));
  check(auth.origin === 'https://vercel.com' && auth.pathname === '/sso-api' &&
    new URL(auth.searchParams.get('url')).origin === new URL(url).origin,
    'Unexpected preview login destination');
}

async function run({env = process.env, request = fetch, sleep = pause,
  authorize = require('../dev-server/preview-trust.cjs').updateTrust} = {}) {
  validateRun(env);
  const read = githubRead(env.GH_TOKEN, request);
  const current = () => candidate(env.GITHUB_SHA, read);
  let preview;
  for (let attempt = 0; attempt < 55; attempt++) {
    preview = await current();
    if (preview?.superseded) return 'Superseded dev push; no changes';
    if (preview) break;
    await sleep(7000);
  }
  check(preview, 'Timed out waiting for Vercel Preview');
  const assertCurrent = async () => {
    const fresh = await current();
    check(fresh?.deploymentId === preview.deploymentId && fresh.recordId === preview.recordId &&
      fresh.url === preview.url, 'A more recent deployment or dev commit was detected');
  };
  await Promise.all([BRANCH_URL, preview.url].map(url => verifyProtection(url, request)));
  console.log('Verified Vercel Preview for dev', env.GITHUB_SHA, preview.deploymentId);
  await authorize({deploymentId: preview.deploymentId, assertCurrent, env, request, sleep});
  await verifyProtection(BRANCH_URL, request);
  return 'Verified dev trust and protected preview endpoint for ' + preview.deploymentId;
}

if (require.main === module) {
  run().then(message => console.log(message)).catch(error => {
    // Do not print HTTP responses, OIDC tokens, runner environment or objects.
    const safe = String(error.message).split('\n')[0].slice(0,150)
      .replace(/https?:\/\/\S+/g, '[URL]').replace(/[A-Za-z0-9_.-]{40,}/g, '[redacted]');
    console.error('Unable to authorize POS dev:', safe);
    process.exitCode = 1;
  });
}
module.exports = { candidate, githubRead, run, verifyProtection };
