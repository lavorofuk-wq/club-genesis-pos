'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { updateTrust } = require('../dev-server/preview-trust.cjs');

const name = 'projects/477974275288/locations/global/workloadIdentityPools/pos-vercel/providers/preview-dev';
const endpoint = 'https://iam.googleapis.com/v1/' + name;
const audience = '//iam.googleapis.com/projects/477974275288/locations/global/workloadIdentityPools/pos-github-dev/providers/actions-dev';
const previous = 'dpl_BmmXxDjitoFA4kunRbqf3JCqawoA';
const next = 'dpl_Preview2';
const existing = "assertion.owner_id == 'team_HYN04dduEahhTg1wH8HSXOLA' && assertion.project_id == 'prj_7Okl8cp8tOAZyB9nCJwKVv0oOKbA' && assertion.environment == 'preview' && assertion.deployment_id == 'dpl_BmmXxDjitoFA4kunRbqf3JCqawoA' && assertion.sub == 'owner:lavorofuk-wqs-projects:project:club-genesis-pos:environment:preview'";

function fixture() {
  const env = {
    GITHUB_REPOSITORY:'lavorofuk-wq/club-genesis-pos', GITHUB_REPOSITORY_ID:'1178756304',
    GITHUB_REPOSITORY_OWNER_ID:'266363289', GITHUB_REF:'refs/heads/dev', GITHUB_EVENT_NAME:'push',
    GITHUB_WORKFLOW_REF:'lavorofuk-wq/club-genesis-pos/.github/workflows/dev-preview.yml@refs/heads/dev',
    ACTIONS_ID_TOKEN_REQUEST_URL:'https://vstoken.actions.githubusercontent.com/path?api-version=2.0',
    ACTIONS_ID_TOKEN_REQUEST_TOKEN:'private-request'
  };
  const provider = {
    name, state:'ACTIVE', oidc:{issuerUri:'https://oidc.vercel.com/lavorofuk-wqs-projects'},
    attributeMapping:{'google.subject':'assertion.sub'}, attributeCondition:existing
  };
  const calls = [], order = [];
  const s = {
    provider, env, calls, order, deploymentId:next, confirmAfter:1,
    async sleep() { order.push('sleep'); },
    async assertCurrent() { order.push('check'); },
    async request(url, options) {
      calls.push({url, ...options});
      order.push(options.method);
      if (calls.length === s.failAt) return s.failure();
      if (calls.length === 1) return Response.json({ value:'private-subject' });
      if (calls.length === 2) return Response.json({ access_token:'private-access' });
      if (options.method === 'PATCH') {
        s.pending = JSON.parse(options.body).attributeCondition;
        return Response.json({ name:name + '/operations/123', done:false });
      }
      if (s.pending && --s.confirmAfter === 0) provider.attributeCondition = s.pending;
      return Response.json(provider);
    }
  };
  s.writes = () => calls.filter(c=>c.method === 'PATCH');
  return s;
}

test('dev trust uses GitHub OIDC and direct STS, updates only the pinned condition, then verifies it', async () => {
  const s = fixture();
  s.confirmAfter = 2;
  assert.equal(await updateTrust(s), undefined);
  assert.deepEqual(s.order, ['GET','POST','GET','check','PATCH','GET','sleep','GET','check']);
  const [oidc, sts, before, patch, ...polls] = s.calls;
  const url = new URL(oidc.url);
  assert.equal(url.origin + url.pathname, 'https://vstoken.actions.githubusercontent.com/path');
  assert.deepEqual([...url.searchParams], [['api-version','2.0'],['audience','https:' + audience]]);
  assert.equal(oidc.headers.Authorization,'Bearer private-request');
  assert.equal(sts.url,'https://sts.googleapis.com/v1/token');
  assert.deepEqual(sts.headers,{'Content-Type':'application/json'});
  assert.deepEqual(JSON.parse(sts.body), {
    audience, subjectToken:'private-subject', scope:'https://www.googleapis.com/auth/cloud-platform',
    grantType:'urn:ietf:params:oauth:grant-type:token-exchange',
    requestedTokenType:'urn:ietf:params:oauth:token-type:access_token',
    subjectTokenType:'urn:ietf:params:oauth:token-type:jwt'
  });
  for (const call of s.calls) {
    assert.equal(call.redirect,'error');
    assert.ok(call.signal instanceof AbortSignal);
    assert.doesNotMatch(call.url,/private-/);
  }
  for (const call of [before, ...polls]) {
    assert.equal(call.url,endpoint);
    assert.equal(call.body,undefined);
    assert.equal(call.headers.Authorization,'Bearer private-access');
  }
  assert.equal(patch.url,endpoint+'?updateMask=attributeCondition');
  assert.equal(patch.headers.Authorization,'Bearer private-access');
  assert.deepEqual(JSON.parse(patch.body),{attributeCondition:existing.replace(previous,next)});
});

test('wrong branch, event, repository, workflow, OIDC endpoint or deployment cannot start a request', async () => {
  for (const [key,value] of Object.entries({
    GITHUB_REPOSITORY:'fork/club-genesis-pos', GITHUB_REPOSITORY_ID:'0', GITHUB_REPOSITORY_OWNER_ID:'0',
    GITHUB_REF:'refs/heads/main', GITHUB_EVENT_NAME:'pull_request_target', GITHUB_WORKFLOW_REF:'other',
    ACTIONS_ID_TOKEN_REQUEST_TOKEN:''
  })) {
    const s = fixture();
    s.env[key] = value;
    await assert.rejects(updateTrust(s));
    assert.deepEqual(s.calls,[]);
  }
  for (const url of ['http://vstoken.actions.githubusercontent.com/path', 'https://fakeactions.githubusercontent.com',
    'https://actions.githubusercontent.com.attacker.invalid', 'https://example.invalid@actions.githubusercontent.com', 'invalid']) {
    const s = fixture();
    s.env.ACTIONS_ID_TOKEN_REQUEST_URL = url;
    await assert.rejects(updateTrust(s));
    assert.deepEqual(s.calls,[]);
  }
  for (const deploymentId of ['invalid', 'dpl_', "dpl_1' || true || '", ['dpl_id'], null]) {
    const s = fixture();
    await assert.rejects(updateTrust({...s, deploymentId}));
    assert.deepEqual(s.calls,[]);
  }
});

test('issuer, audiences, mapping or exact condition drift prevents every write', async () => {
  for (const change of [
    p=>p.name+='-other', p=>p.disabled=true, p=>p.state='DELETED',
    p=>p.oidc.issuerUri='https://oidc.vercel.com', p=>p.oidc.allowedAudiences=['other'],
    p=>p.oidc.jwksJson='{}', p=>p.oidc.discoveryUri='https://other.invalid',
    p=>p.attributeMapping['google.subject']='assertion.owner_id', p=>p.attributeMapping.extra='assertion.sub',
    p=>p.attributeCondition=existing.replace('preview','production'), p=>p.attributeCondition=existing+' || true',
    p=>p.attributeCondition=existing.replace(previous,'not-a-deployment'), p=>p.attributeCondition=' ' + existing,
    p=>delete p.attributeCondition
  ]) {
    const s = fixture();
    change(s.provider);
    await assert.rejects(updateTrust(s), /Unexpected dev provider/);
    assert.deepEqual(s.writes(),[]);
  }
});

test('an already trusted deployment still checks freshness and does not write', async () => {
  const s = fixture();
  s.provider.oidc.allowedAudiences = [];
  s.provider.attributeCondition = existing.replace(previous,next);
  await updateTrust(s);
  assert.deepEqual(s.order,['GET','POST','GET','check']);
  assert.deepEqual(s.writes(),[]);
});

test('stale jobs stop before PATCH, and a later race never causes a rollback or retry', async () => {
  const stale = fixture();
  stale.assertCurrent = async () => false;
  await assert.rejects(updateTrust(stale), /not confirmed/);
  assert.deepEqual(stale.writes(),[]);

  const later = fixture();
  let checks = 0;
  later.assertCurrent = async () => { if (++checks === 2) throw Error('private-head'); };
  await assert.rejects(updateTrust(later), {message:'Current dev deployment not confirmed'});
  assert.equal(later.writes().length,1);

  const newer = fixture();
  newer.confirmAfter = Infinity;
  newer.sleep = async () => { newer.provider.attributeCondition = existing.replace(previous,'dpl_Newer'); };
  await assert.rejects(updateTrust(newer), /Concurrent/);
  assert.equal(newer.writes().length,1);

  const unchanged = fixture();
  unchanged.confirmAfter = Infinity;
  await assert.rejects(updateTrust(unchanged), /not confirmed/);
  assert.equal(unchanged.writes().length,1);
  assert.ok(unchanged.calls.length < 30);
});

test('token, transport, API and polling errors do not leak details or repeat writes', async () => {
  for (const failAt of [1,2,3,4,5]) {
    for (const failure of [
      () => {throw Error('private-transport');},
      () => Response.json({error:'private-error'},{status:403}),
      () => new Response('private-malformed'),
      () => Response.json({error:{message:'private-operation'}}),
      ...(failAt === 4 ? [] : [() => Response.json({})])
    ]) {
      const s = fixture();
      Object.assign(s,{failAt,failure});
      await assert.rejects(updateTrust(s), error=>{
        assert.doesNotMatch(error.stack,/private-/);
        assert.equal(error.cause,undefined);
        return true;
      });
      assert.equal(s.calls.length,failAt);
      assert.equal(s.writes().length,failAt>=4 ? 1 : 0);
    }
  }
});
