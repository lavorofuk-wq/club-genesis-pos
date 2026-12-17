'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { clone, contextFor, emulator, fixture } = require('./helpers/scoped-runtime.cjs');
const { productionRules } = require('../server/production-rules.cjs');
const baseline = require('../database.rules.json');

const localOnly = { skip: process.env.POS_RULES_EMULATOR !== '1' };
const denied = promise => assert.rejects(promise, { code: 'PERMISSION_DENIED' });
const operation = 'pos/_bizDayOperation/type';
const gate = updates => ({ ...updates, 'pos/_writeGate': { versionNum: 614400, nonce: randomUUID() } });

async function setup(name, state) {
  const ns = 'demo-pos-production-' + name;
  const op = await emulator(ns, 'op');
  const cashier = await emulator(ns, 'cashier');
  const list = await emulator(ns, 'list');
  const access = { authorizedUsers: { op: true, cashier: true, list: true }, roles: { op: 'op', cashier: 'cashier', list: 'list' } };
  await op.request('', 'PUT', { access, pos: state }, true);
  // The helper starts with the old rules. A missing operation has no data
  // in either phase, so only the grant can change the result of this read.
  await denied(cashier.request(operation));
  await op.request('.settings/rules', 'PUT', productionRules(), true);
  assert.equal(await cashier.request(operation), null);
  await denied(list.request(operation));
  await denied(cashier.request('pos/_bizDayOperation'));
  return { op, cashier, list };
}

function context(client, role, state) {
  const ctx = contextFor(client.db(), state);
  ctx.FB_ROOT = 'pos';
  ctx.BACKUP_ROOT = 'backup';
  ctx.withWriteGate = gate;
  ctx.window._posRole = role;
  ctx.window.posCashierApi = { isolated: () => true };
  return ctx;
}

test('production policy preserves access, default denials and all unrelated branches', () => {
  const before = clone(baseline);
  const { rules } = productionRules();
  assert.deepEqual(Object.keys(rules).sort(), Object.keys(before.rules).sort());
  for (const key of Object.keys(rules)) {
    if (key === 'pos' || key === 'backup') {
      assert.doesNotMatch(JSON.stringify(rules[key]), /(?:pos|backup)-dev/);
    } else {
      assert.deepEqual(rules[key], before.rules[key]);
    }
  }
  assert.deepEqual(baseline, before);
  assert.deepEqual(productionRules().rules, rules);
});

test('production cashier can check readiness but cannot inspect re-edits or archives', localOnly, async () => {
  const state = fixture();
  const { op, cashier, list } = await setup('access', state);
  const day = state.activeBizDay;
  assert.equal((await cashier.request('pos/sessions/t1')).sessionId, 's1');
  for (const [type, editing] of [['reopen', false], ['start', true]]) {
    await op.request('pos', 'PATCH', { '_bizDayOperation/type': type, ['bizDays/' + day + '/isReEdit']: editing }, true);
    assert.equal(await cashier.request(operation), type);
    for (const path of ['activeBizDay', 'history', 'shifts', 'sessions/t1', 'assignments', 'tablePreparations']) {
      await denied(cashier.request('pos/' + path));
    }
    assert.equal((await op.request('pos/sessions/t1')).sessionId, 's1');
  }
  for (const client of [cashier, list]) {
    for (const path of ['pos/bizDays/' + day, 'pos/bizDaySummaries', 'pos/gmsExportMeta', 'backup/bizDays', 'backup/latestNormalClose']) {
      await denied(client.request(path));
    }
  }
  await op.request('access/authorizedUsers/cashier', 'PUT', false, true);
  await denied(cashier.request(operation));
});

test('production cashier checkout succeeds but direct payment changes and deletion fail', localOnly, async () => {
  const state = { ...fixture(), tables: [{ id: 't1', label: '1' }] };
  const { op, cashier } = await setup('checkout', state);
  const ctx = context(cashier, 'cashier', state);
  const session = state.sessions.t1;
  const id = 1797429825768123;
  const path = 'pos/history/' + id;
  await ctx.guardedCloseSession('t1', clone(session), {
    id, tableId: 't1', sessionId: session.sessionId, startTime: session.startTime,
    endTime: 500, total: 6000, items: clone(session.items), payMethod: 'cash',
    splits: [{ method: 'cash', amount: 3500 }, { method: 'card', amount: 2500 }]
  });
  assert.equal(await op.request('pos/sessions/t1'), null);
  const receipt = await cashier.request(path);
  assert.equal(receipt.total, 6000);
  await denied(cashier.request('', 'PATCH', gate({ [path + '/splits/0/amount']: 1 })));
  await denied(cashier.request('', 'PATCH', gate({ [path]: null })));
  assert.deepEqual(await op.request(path), receipt);
});

test('production OP close requires an atomic latest snapshot and GMS writes reject stale IDs', localOnly, async () => {
  const state = { ...fixture(), activeBizDay: null, sessions: {}, shifts: {}, assignments: {} };
  const { op, cashier } = await setup('close', state);
  const id = '2026-09-08';
  const first = { id, date: id, startedAt: 1 };
  const cleared = { history: null, sessions: null, shifts: null, assignments: null };
  async function operate(closing, withPointer = true) {
    const ctx = context(closing ? op : cashier, closing ? 'op' : 'cashier', await op.request('pos'));
    ctx.window.posCashierApi.isolated = () => withPointer;
    const day = closing ? { ...first, endedAt: 2 } : first;
    const summary = { ...day, sales: 0, updatedAt: Date.now() };
    await ctx.guardedAtomicBizDayUpdate(closing ? 'end' : 'start', id, closing ? id : null, closing ? null : id,
      { ['bizDays/' + id]: day, ['bizDaySummaries/' + id]: summary, activeBizDay: closing ? null : id, ...cleared },
      closing ? { ['backup/bizDays/' + id]: day } : {}, closing ? { backupKey: id } : {});
  }
  await operate(false);
  await denied(operate(true, false));
  assert.equal(await cashier.request('pos/activeBizDay'), id);
  await operate(true);
  assert.deepEqual(await op.request('backup/latestNormalClose'), await op.request('pos/bizDays/' + id));
  await denied(cashier.request('backup/latestNormalClose'));
  await denied(op.request('backup/latestNormalClose', 'DELETE'));
  const meta = (submissionId, expectedSubmission) => gate({ ['pos/gmsExportMeta/' + id]: { submissionId, expectedSubmission } });
  await denied(cashier.request('', 'PATCH', meta('first', '')));
  await op.request('', 'PATCH', meta('first', ''));
  await denied(op.request('', 'PATCH', meta('second', '')));
  await op.request('', 'PATCH', meta('second', 'first'));
});
