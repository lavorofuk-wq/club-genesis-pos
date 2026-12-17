'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const vm = require('node:vm');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const { exportLatest } = require('../dev-server/gms.cjs');
const core = require('../gms-json-core.js');

// Run OP's real export path on the existing closing fixture (no Firebase access).
const filename = require.resolve('./gms-rename-closing.test.js');
const fixture = vm.createContext({ require: createRequire(filename), __dirname });
const source = fs.readFileSync(filename, 'utf8');
const boundary = source.indexOf('for (const castType of');
assert.ok(boundary > 0);
vm.runInContext(source.slice(0, boundary), fixture);
const date = '2026-09-11';
const now = Date.parse('2026-09-12T02:45:00+09:00');
const clone = core.clone;
const withJst = fn => {
  const tz = process.env.TZ;
  try { process.env.TZ = 'Asia/Tokyo'; return fn(); }
  finally {
    if (tz == null) delete process.env.TZ;
    else process.env.TZ = tz;
  }
};

function closed(type = 'regular') {
  const state = fixture.registeredState(type);
  fixture.addOrders(state);
  return clone(fixture.closeSyntheticDay(state));
}

function opPayload(pos, options = {}) {
  const ctx = fixture.createContext();
  ctx.S = pos;
  const payload = withJst(() => clone(ctx.gmsClosingPayload(date, options)));
  assert.equal(payload._gmsError, undefined);
  delete payload._gmsMeta;
  return payload;
}

function rtdb(value) {
  if (value === null || typeof value !== 'object') return value;
  const copy = Array.isArray(value) ? [] : {};
  for (const [key, item] of Object.entries(value)) {
    const child = rtdb(item);
    if (child != null) copy[key] = child;
  }
  return Object.keys(copy).length ? copy : null;
}

function rejected(callback) {
  assert.throws(callback, error => error.message === 'GMS_EXPORT_REJECTED' &&
    typeof error.userMessage === 'string' && !/仮名|ルナ|2026-09|内部/.test(error.userMessage));
}

for (const type of ['regular', 'trial', 'dispatch']) {
  test('cashier matches OP JSON, ID, shifts in Japan, checksum and cross-device reissue for ' + type, () => {
    const pos = closed(type);
    const day = pos.bizDays[date], before = clone(pos);
    const expected = opPayload(pos);
    const { payload, meta } = exportLatest(pos, day, now);
    assert.deepEqual(payload, expected);
    assert.deepEqual(payload.transactions.map(tx => tx.splits.length), [2, 2]);
    assert.deepEqual(payload.castWork.map(row => [row.startTime, row.endTime]), [['20:00', '00:00'], ['20:00', '00:00']]);
    assert.deepEqual(core.validatePayload(payload), []);
    assert.equal(core.closingChecksum(payload), payload.checksum);
    assert.equal(meta.history.length, 1);
    assert.equal(meta.expectedSubmission, '');
    assert.deepEqual(pos, before);
    pos.gmsExportMeta[date] = rtdb(meta);
    pos.activeBizDay = '2026-09-12';
    pos.history = [{ id: 'do-not-use-current-sales' }];
    pos.bizDays['2026-09-12'] = { history: pos.history };
    const reissued = exportLatest(pos, day, now + 3600000);
    assert.equal(JSON.stringify(reissued.payload), JSON.stringify(payload));
    assert.equal(reissued.meta.history.length, 1);
    assert.equal(reissued.meta.expectedSubmission, meta.submissionId);
    assert.deepEqual(reissued.meta.payload, payload);
    // Before this feature, OP only stored the RTDB projection.
    delete pos.gmsExportMeta[date].payloadJson;
    assert.deepEqual(exportLatest(pos, day, now).payload, expected);
  });
}

test('saved OP correction and ID chain are retained, changes require OP', () => {
  const pos = closed();
  const day = pos.bizDays[date];
  pos.gmsExportMeta[date] = exportLatest(pos, day, now).meta;
  day.history[0].note = 'OP変更';
  rejected(() => exportLatest(pos, day, now));
  const correction = opPayload(pos, { correction: true });
  const { checksum, submissionId, generatedAt, supersedesSubmissionId } = correction;
  assert.equal(supersedesSubmissionId, pos.gmsExportMeta[date].submissionId);
  const history = [...pos.gmsExportMeta[date].history, { checksum, submissionId, generatedAt, supersedesSubmissionId }];
  pos.gmsExportMeta[date] = rtdb({
    schemaVersion: 3, contentHash: core.contentHash(correction), payload: correction,
    checksum, submissionId, generatedAt, supersedesSubmissionId, history
  });
  const next = exportLatest(pos, day, now + 99);
  assert.deepEqual(next.payload, correction);
  assert.deepEqual(next.meta.history, pos.gmsExportMeta[date].history);
});

test('an explicitly complete empty roster survives the RTDB round trip', () => {
  const pos = closed();
  pos.casts = [];
  pos.castLifecycleLogs = {};
  const day = pos.bizDays[date];
  day.rosterSnapshot.casts = [];
  day.shifts = {};
  day.assignments = {};
  day.history = [day.history[0]];
  day.history[0].items = [{ id: 'set', isSet: true, price: day.history[0].total, qty: 1 }];
  const expected = opPayload(pos);
  assert.equal(expected.rosterSnapshot.complete, true);
  pos.gmsExportMeta[date] = exportLatest(pos, day, now).meta;
  const loaded = rtdb(pos);
  assert.equal(loaded.bizDays[date].rosterSnapshot.casts, undefined);
  assert.deepEqual(exportLatest(loaded, loaded.bizDays[date], now).payload, expected);
  const ctx = fixture.createContext();
  ctx.S = loaded;
  ctx.window = { posCashierApi: { isolated: () => true } };
  ctx.posIsOp = () => true;
  const restored = clone(ctx.gmsClosingPayload(date));
  assert.equal(restored._gmsMeta.reused, true);
  delete restored._gmsMeta;
  assert.deepEqual(restored, expected);
});

test('broken stored submission cannot be downgraded to first export or a different file', () => {
  for (const damage of [
    m => { m.checksum = 'a'.repeat(64); },
    m => { m.contentHash = 'a'.repeat(64); },
    m => { m.payload.businessDate = '2026-09-01'; },
    m => { m.payloadJson = '{}'; },
    m => { delete m.submissionId; },
    m => { delete m.payload; },
    m => { m.schemaVersion = 2; }
  ]) {
    const pos = closed();
    const day = pos.bizDays[date];
    const meta = rtdb(exportLatest(pos, day, now).meta);
    damage(meta);
    pos.gmsExportMeta[date] = meta;
    rejected(() => exportLatest(pos, day, now));
  }
});

test('no fallback to other archives for empty, invalid or reopened snapshots', () => {
  for (const damage of [
    d => { d.history = []; },
    d => { d.endedAt = null; },
    d => { d.isReEdit = true; },
    d => { d.date = '2026-02-30'; },
    d => { d.id = '2026-09-10'; },
    d => { d.history[0].splits[0].amount++; },
    d => { d.history[0].splits[1].method = 'invalid'; },
    d => { d.history[0].items[1].castName = '内部矛盾'; },
    d => { d.history[0].items[1] = null; }
  ]) {
    const pos = closed(), day = clone(pos.bizDays[date]);
    damage(day);
    rejected(() => exportLatest(pos, day, now));
  }
});

test('saved OP target corrections are checked before issuance', () => {
  const pos = closed();
  const day = pos.bizDays[date], record = day.history[1];
  const ctx = fixture.createContext();
  ctx.S = pos;
  const key = ctx.gmsTargetCorrectionKey(record, 1);
  const selections = ctx.gmsInitialTargetSelections(record);
  selections.dohan.reverse();
  pos.gmsTargetCorrections[date] = { [key]: { selections, recordFingerprint: ctx.gmsTargetRecordFingerprint(record) } };
  const expected = opPayload(pos);
  assert.deepEqual(exportLatest(pos, day, now).payload, expected);
  pos.gmsTargetCorrections[date][key].recordFingerprint = 'stale';
  rejected(() => exportLatest(pos, day, now));
});

test('isolated OP restores original arrays for cashier-first downloads and avoids browser caches', async () => {
  const pos = closed(), day = pos.bizDays[date];
  const { meta, payload } = exportLatest(pos, day, now);
  const ctx = fixture.createContext();
  ctx.S = pos;
  ctx.S.gmsExportMeta[date] = rtdb(meta);
  let localCalls = 0, saved;
  ctx.window = { _db: {}, posCashierApi: { isolated: () => true } };
  ctx.posIsOp = () => true;
  ctx.localStorage = { getItem() { localCalls++; }, setItem() { localCalls++; } };
  ctx.guardedSet = async (path, entry) => {
    assert.equal(path, 'gmsExportMeta/' + date);
    saved = rtdb(entry);
  };
  const loaded = ctx.gmsGetExportMeta(date);
  assert.deepEqual(clone(loaded.payload), payload);
  const op = clone(meta);
  delete op.payloadJson;
  await ctx.gmsSaveExportMeta(date, op);
  assert.equal(localCalls, 0);
  assert.deepEqual(JSON.parse(saved.payloadJson), payload);
  assert.equal(saved.expectedSubmission, payload.submissionId);
  pos.gmsExportMeta[date] = saved;
  assert.deepEqual(exportLatest(pos, day, now).payload, payload);
  ctx.window.posCashierApi.isolated = () => false;
  await ctx.gmsSaveExportMeta(date, op);
  assert.equal(localCalls, 2);
  assert.equal(saved.payloadJson, undefined);
});

test('production OP restores legacy arrays only from a locally verified copy of the same remote submission', async () => {
  const pos = closed();
  const { meta, payload } = exportLatest(pos, pos.bizDays[date], now);
  const remote = rtdb(meta);
  delete remote.payloadJson;
  const ctx = fixture.createContext();
  ctx.S = pos;
  ctx.S.gmsExportMeta[date] = remote;
  ctx.window = { _db: {}, posFirebaseEnvironment: { mode: 'production' }, posCashierApi: { isolated: () => true } };
  ctx.posIsOp = () => true;
  let local = clone(payload), saved, reads = 0;
  ctx.localStorage = {
    getItem() { reads++; return JSON.stringify({ [date]: { payload: local, updatedAt: 'ignored' } }); },
    setItem() { assert.fail('A reissue must not create new local metadata'); }
  };
  ctx.guardedSet = async (_path, value) => { saved = value; };
  const restored = ctx.gmsGetExportMeta(date);
  assert.deepEqual(clone(restored.payload), payload);
  assert.equal(restored.updatedAt, remote.updatedAt);
  assert.equal(reads, 1);
  await ctx.gmsSaveExportMeta(date, restored);
  assert.equal(saved.expectedSubmission, remote.submissionId);
  assert.deepEqual(JSON.parse(saved.payloadJson), payload);
  ctx.gmsGetExportMeta(date);
  assert.equal(reads, 1);
  ctx.S.gmsExportMeta[date] = remote;
  for (const change of [
    p => { p.sales.totalSales++; },
    p => { p.checksum = 'a'.repeat(64); },
    p => { p.submissionId = 'other'; },
    p => { p.businessDate = '2026-09-10'; }
  ]) {
    local = clone(payload);
    change(local);
    assert.equal(ctx.gmsGetExportMeta(date), remote);
  }
  delete ctx.S.gmsExportMeta[date];
  assert.deepEqual(clone(ctx.gmsGetExportMeta(date)), {});
});

test('cashier and list cannot request OP exports, arbitrary reissues, rebuilds or cached payloads', async () => {
  const ctx = fixture.createContext();
  vm.runInContext(fixture.sourceBetween('function gmsDownloadPayload', 'async function loadBizDayForReEdit'), ctx);
  ctx.S = closed();
  ctx.S.gmsExportMeta[date] = exportLatest(ctx.S, ctx.S.bizDays[date], now).meta;
  let denied = 0, calls = 0;
  const unexpected = () => { calls++; };
  ctx.localStorage = { getItem: unexpected, setItem: unexpected };
  ctx.ensureGmsDayLoaded = ctx.guardedSet = ctx.gmsDownloadPayload = unexpected;
  ctx.posIsOp = () => ctx.window._posRole === 'op' && !ctx.window._posAccessInvalidated;
  ctx.posDenyAccess = () => { denied++; };
  for (const isolated of [true, false]) {
    for (const role of ['cashier', 'list', 'op']) {
      ctx.window = { _db: {}, _posRole: role, _posAccessInvalidated: role === 'op',
        posCashierApi: { isolated: () => isolated } };
      await ctx.redownloadGmsClosingJSON(date);
      await ctx.exportGmsClosingJSON(date, false);
      await ctx.exportGmsClosingJSON(date, true);
      await ctx.rebuildUnsubmittedGmsClosingJSON(date);
      await assert.rejects(ctx.gmsSaveExportMeta(date, {}), /GMS_ACCESS_DENIED/);
      assert.deepEqual(clone(ctx.gmsGetExportMeta(date)), {});
      assert.deepEqual(clone(ctx.gmsLocalMeta()), {});
      assert.equal(ctx.gmsPutLocalMeta({}), false);
    }
  }
  assert.equal(denied, 24);
  assert.equal(calls, 0);
});

test('isolated OP refreshes metadata, then aborts without download if role is revoked', async () => {
  const ctx = fixture.createContext();
  vm.runInContext(fixture.sourceBetween('function gmsDownloadPayload', 'async function loadBizDayForReEdit'), ctx);
  ctx.S = closed();
  ctx.window = { _db: {}, _posUid: 'op-user', posCashierApi: { isolated: () => true } };
  let op = true, refresh = 0, denied = 0;
  ctx.posIsOp = () => op;
  ctx.posDenyAccess = () => { denied++; };
  ctx.ensureGmsDayLoaded = async (dayId, force) => {
    if (dayId === date && force) refresh++;
    op = false;
  };
  await ctx.exportGmsClosingJSON(date, false);
  op = true;
  await ctx.redownloadGmsClosingJSON(date);
  assert.equal(denied, 2);
  assert.equal(refresh, 2);
  op = true;
  ctx.guardedSet = async () => { op = false; };
  await assert.rejects(ctx.gmsSaveExportMeta(date, {}), /GMS_ACCESS_DENIED/);
  assert.deepEqual(clone(ctx.S.gmsExportMeta), {});
});
