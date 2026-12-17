'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { run, verifyProtection } = require('../scripts/authorize-dev-preview.cjs');

function example() {
  const sha = 'a'.repeat(40);
  const id = 'AbC0123456789defGhI987654321';
  const repo = 'lavorofuk-wq/club-genesis-pos';
  const api = 'https://api.github.com/repos/' + repo;
  const env = {
    GITHUB_REPOSITORY: repo, GITHUB_REPOSITORY_ID: '1178756304', GITHUB_REPOSITORY_OWNER_ID: '266363289',
    GITHUB_REF: 'refs/heads/dev', GITHUB_EVENT_NAME: 'push', GITHUB_SHA: sha, GH_TOKEN: 'fixture',
    GITHUB_WORKFLOW_REF: repo + '/.github/workflows/dev-preview.yml@refs/heads/dev'
  };
  const creator = { id:35613825, login:'vercel[bot]', type:'Bot' };
  const created_at = '2026-12-16T16:00:00Z';
  const commit = { creator, state:'success', context:'Vercel', created_at,
    target_url:'https://vercel.com/lavorofuk-wqs-projects/club-genesis-pos/' + id };
  const deploy = { id:2, sha, creator, ref:sha, environment:'Preview', original_environment:'Preview',
    production_environment:false, task:'deploy' };
  const status = { creator, state:'success', environment:'Preview', created_at,
    environment_url:'https://club-genesis-abcdef123-lavorofuk-wqs-projects.vercel.app',
    deployment_url:api + '/deployments/2' };
  const state = { env, commit, deploy, status, head:sha, writes:[], urls:[], attempts:0 };
  state.sleep = async () => { state.attempts++; state.onSleep?.(); };
  state.request = async (url, options) => {
    state.urls.push(url);
    if (url.startsWith(api+'/')) {
      assert.equal(options.headers.Authorization,'Bearer fixture');
      assert.equal(options.redirect,'error');
      if (url.endsWith('/git/ref/heads/dev')) return Response.json({object:{sha:state.head}});
      if (url.includes('/commits/'+sha+'/statuses')) return Response.json([commit]);
      if (url.includes('/deployments?sha='+sha)) return Response.json(state.deploys || [deploy]);
      if (url.endsWith('/deployments/2/statuses?per_page=1')) return Response.json([status]);
    }
    assert.ok([status.environment_url,'https://club-genesis-pos-git-dev-lavorofuk-wqs-projects.vercel.app/'].includes(url));
    assert.equal(options.headers,undefined);
    assert.equal(options.redirect,'manual');
    return new Response(null,{status:state.code||302,headers:{location:'https://vercel.com/sso-api?url='+encodeURIComponent(url)}});
  };
  state.authorize = async ({deploymentId,assertCurrent}) => {
    assert.equal(deploymentId,'dpl_'+id);
    state.beforeCheck?.();
    await assertCurrent();
    state.writes.push(deploymentId);
  };
  return state;
}

test('only a current successful Preview from the Vercel bot is selected; token stays on GitHub', async () => {
  const s=example();
  s.commit.state='pending';
  s.onSleep=()=>s.commit.state='success';
  assert.match(await run(s),/Verified dev/);
  assert.equal(s.attempts,1);
  assert.equal(s.writes.length,1);
});

test('unrelated branches, forks, tags and non-push events never reach the network', async () => {
  for (const patch of [{GITHUB_REF:'refs/heads/main'},{GITHUB_REF:'refs/tags/dev'},
    {GITHUB_REPOSITORY:'other/club-genesis-pos'},{GITHUB_REPOSITORY_ID:'123'},
    {GITHUB_REPOSITORY_OWNER_ID:'123'},{GITHUB_EVENT_NAME:'pull_request'},
    {GITHUB_WORKFLOW_REF:'other.yml'},{GITHUB_SHA:'../not-a-sha'},{GH_TOKEN:''}]) {
    const s=example(); Object.assign(s.env,patch);
    await assert.rejects(run(s),/dev push/);
    assert.deepEqual(s.urls,[]);
  }
});

test('failed, missing, forged, stale or production deployment signals cannot authorize a preview',async()=>{
  for (const mutate of [
    s=>s.commit.state='failure', s=>s.commit.creator={...s.commit.creator,id:10}, s=>s.commit.target_url+='?unsafe=1',
    s=>s.commit.target_url=s.commit.target_url.replace('club-genesis-pos','other'),
    s=>s.commit.target_url=s.commit.target_url.replace('lavorofuk-wqs-projects','another-team'),
    s=>s.deploy.ref='main', s=>s.deploy.environment='Production', s=>s.deploy.original_environment='Production',
    s=>s.deploy.production_environment=true, s=>s.deploy.creator={}, s=>s.deploy.sha='x',s=>s.deploys=[],
    s=>s.status.creator={}, s=>s.status.state='failure', s=>s.status.environment='Production',
    s=>s.status.environment_url='https://club-genesis-pos.vercel.app', s=>s.status.environment_url+='@example.org',
    s=>s.status.deployment_url+='0',s=>s.status.created_at='2025-12-01T00:00:00Z',
    s=>s.deploys=[s.deploy,{...s.deploy,production_environment:true}], s=>s.code=200
  ]) {
    const s=example();mutate(s);
    await assert.rejects(run(s));
    assert.deepEqual(s.writes,[]);
  }
});
test('a newer branch head, re-run or replaced deployment stops the old job before writing',async()=>{
  const old=example();old.head='newer';
  assert.match(await run(old),/Superseded/);
  assert.deepEqual(old.writes,[]);
  for(const replace of [s=>s.head='newer',s=>s.commit.target_url+='X',s=>s.status.state='pending']){
    const s=example();s.beforeCheck=()=>replace(s);
    await assert.rejects(run(s),/more recent/);
    assert.deepEqual(s.writes,[]);
  }
});
test('a changed SSO origin or redirect target is rejected',async()=>{
  for(const location of ['https://vercel.com/sso-api?url=https://example.org','https://example.org/sso-api?url=https://test.invalid']){
    await assert.rejects(verifyProtection('https://test.invalid',async()=>new Response(null,{status:302,headers:{location}})));
  }
});
test('workflow serializes dev pushes and requests only read permissions plus OIDC',()=>{
  const y=fs.readFileSync(require.resolve('../.github/workflows/dev-preview.yml'),'utf8').replaceAll('\r','');
  assert.match(y,/on:\n  push:\n    branches: \[dev\]\n\n/);
  assert.match(y,/cancel-in-progress: false/);
  assert.match(y,/persist-credentials: false/);
  assert.match(y,/actions\/checkout@[0-9a-f]{40}/);
  assert.deepEqual(y.match(/[\w-]+: write/g),['id-token: write']);
  assert.doesNotMatch(y,/secrets\.|workflow_dispatch|pull_request|repository_dispatch|--prod/);
});
