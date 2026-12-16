// Usage: node scripts/check-cashier-gms-compat.cjs <local GMS repo>
// Compiles the existing dev import code in memory. Does not access Firebase.
'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { loadGms, fixture } = require('./check-gms-discount-compat.cjs');
const { exportLatest } = require('../dev-server/gms.cjs');
fixture.closeBusiness = require('../dev-server/close.cjs').closeBusiness;

process.env.TZ = 'Asia/Tokyo';
function buildDay(type, mode) {
  const state = registeredState(type);
  addOrders(state);
  const log = state.castLifecycleLogs[businessDate];
  for (const row of log.enteredCasts) row.enteredAt = clockIn;
  for (const row of log.trialCasts) {
    row.trialRegisteredAt = clockIn;
    row.trialEndedAt = clockOut;
  }
  state.history.push(...Object.values(state.sessions));
  state.sessions = {};
  for (const tx of state.history) {
    if (mode !== 'mixed') {
      tx.splits = [{ method: mode, amount: tx.total }];
      tx.payMethod = mode;
    }
  }
  state._capabilities = { scopedAtomicValidationVersion: 614400, bizDayAtomicValidationVersion: 614100 };
  state._writeGate = { nonce: 'confirmed' };
  state._bizDayRevisions = { [businessDate]: 1 };
  state.bizDays[businessDate] = { id: businessDate, date: businessDate, startedAt: clockIn, _rev: 1 };
  const root = { 'pos-dev': state };
  closeBusiness(root, { id: businessDate, revision: 1, writeNonce: 'confirmed' }, clockOut, 'closed');
  const pos = root['pos-dev'];
  const ctx = createContext();
  ctx.S = pos;
  const expected = clone(ctx.gmsClosingPayload(businessDate));
  assert.equal(expected._gmsError, undefined, expected._gmsError);
  delete expected._gmsMeta;
  return { pos, expected };
}

vm.runInContext(buildDay.toString(), fixture);
async function main() {
  const { gms, commit } = loadGms('dev');
  let cases = 0;
  for (const type of ['regular', 'trial', 'dispatch']) {
    for (const mode of ['cash', 'card', 'mixed']) {
      const { pos, expected } = JSON.parse(JSON.stringify(fixture.buildDay(type, mode)));
      const day = pos.bizDays[expected.businessDate];
      const first = exportLatest(pos, day, day.endedAt + 60000);
      assert.deepEqual(first.payload, expected);
      pos.gmsExportMeta[day.date] = first.meta;
      pos.activeBizDay = '2026-09-12';
      const next = exportLatest(pos, day, day.endedAt + 86400000);
      assert.deepEqual(next.payload, first.payload);
      for (const payload of [first.payload, next.payload]) {
        const imported = await gms.parsePosClosingV3(payload);
        assert.equal(imported.submissionId, expected.submissionId);
        assert.equal(imported.checksum, expected.checksum);
        assert.deepEqual(imported.sales, expected.sales);
        assert.equal(imported.transactions.length, 2);
        assert.equal(imported.castWork.length, 2);
        assert.equal(imported.castSales.length, 2);
        cases++;
      }
    }
  }
  console.log('GMS dev ' + commit.slice(0, 12) + ': ' + cases + ' imports passed (OP parity, checksums, payment totals, cast types, cross-midnight shifts, reissues).');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
