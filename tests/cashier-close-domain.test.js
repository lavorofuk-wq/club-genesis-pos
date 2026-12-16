'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { closeBusiness } = require('../dev-server/close.cjs');
const { source, clone, emulator, contextFor, fakeDb } = require('./helpers/scoped-runtime.cjs');
const attendance = require('../cast-order-attendance.js');
const GMS_JSON = require('../gms-json-core.js');

const id = '2026-12-15';
const startedAt = Date.parse('2026-12-15T21:00:00+09:00');
const now = Date.parse('2026-12-16T02:05:00+09:00');
const confirmed = { id, revision: 5, writeNonce: 'confirmed' };

function fixture() {
  const pos = {
    activeBizDay: id,
    _capabilities: { scopedAtomicValidationVersion: 614400, bizDayAtomicValidationVersion: 614100 },
    _bizDayRevisions: { [id]: 5 },
    _writeGate: { nonce: confirmed.writeNonce },
    _bizDayOperation: { type: 'start', nonce: 'start', dayId: id },
    bizDays: { [id]: { id, date: id, startedAt, _rev: 5 } },
    bizDaySummaries: { [id]: { id, date: id, startedAt, _dayRev: 5, sales: 0 } },
    tables: [{ id: 't1', label: 'T1' }, { id: 't2', label: 'T2' }],
    tablePreparations: { t2: { completedAt: now - 30000 } },
    casts: [{ id: 1, name: '甲', sortIndex: 1 }, { id: 2, name: '乙', sortIndex: 0 }],
    history: {
      cash: { id: 1, tableId: 't1', startTime: startedAt, endTime: startedAt + 60_000, total: 2600, payMethod: 'cash',
        items: [{ id: 'cd_1', category: 'castDrink', price: 2000, qty: 1, castId: 1 }] },
      card: { id: 2, tableId: 't2', startTime: now - 10_000_000, endTime: now - 5_000_000, total: 5200, payMethod: 'card' },
      split: { id: 3, tableId: 't2', startTime: now - 100_000, endTime: now - 30_000, total: 6500,
        payMethod: 'cash', splits: [{ method: 'cash', amount: 500 }, { method: 'card', amount: 6000 }] }
    },
    shifts: { s: { id: 's', castId: 1, clockIn: startedAt, clockOut: now - 10 } },
    assignments: { a: { id: 'a', castId: 1, tableId: 't1', startTime: startedAt, endTime: startedAt + 20_000 } }
  };
  return { 'pos-dev': pos, 'backup-dev': { bizDays: { old: { date: 'old', sales: 200 } } }, access: { roles: { test: 'cashier' } } };
}

function close(root, expected = confirmed) {
  return closeBusiness(root, expected, now, 'fresh');
}

function denied(root, message, expected) {
  const before = structuredClone(root);
  assert.throws(() => close(root, expected), error => {
    assert.match(error.userMessage, message);
    return true;
  });
  assert.deepEqual(root, before);
}

test('cashier closes one normal day across midnight and clears only live data', () => {
  const root = fixture();
  const before = structuredClone(root);
  const day = close(root);
  const pos = root['pos-dev'];
  assert.equal(day.id, id);
  assert.equal(day.endedAt, now);
  assert.equal(day.startedAt, startedAt);
  assert.equal(day._rev, 6);
  assert.deepEqual(day.history.map(h => h.id), [3, 2, 1]);
  assert.deepEqual(day.shifts, before['pos-dev'].shifts);
  assert.deepEqual(day.assignments, before['pos-dev'].assignments);
  assert.deepEqual(day.rosterSnapshot.casts.map(c => c.castId), ['2', '1']);
  assert.equal(day.rosterSnapshot.complete, true);
  assert.equal(pos.bizDaySummaries[id].sales, 14300);
  assert.equal(pos.bizDaySummaries[id]._dayRev, 6);
  assert.equal(pos._bizDayRevisions[id], 6);
  assert.equal(pos._writeGate.nonce, 'fresh');
  assert.equal(pos._writeGate.updatedAt, now);
  assert.equal(pos._bizDayOperation.expectedDayRev, 5);
  assert.equal(pos._bizDayOperation.expectedDayCounter, 5);
  assert.equal(pos._bizDayOperation.expectedWriteNonce, 'confirmed');
  assert.deepEqual(pos._bizDayOperation.expectedSessionStates.t2, { exists: false, revision: 0, nonce: '' });
  for (const key of ['history', 'sessions', 'shifts', 'assignments', 'activeBizDay']) assert.equal(key in pos, false);
  for (const key of ['tables', 'casts', 'tablePreparations']) assert.deepEqual(pos[key], before['pos-dev'][key]);
  assert.deepEqual(root.access, before.access);
  assert.deepEqual(root['backup-dev'].bizDays.old, before['backup-dev'].bizDays.old);
  assert.deepEqual(root['backup-dev'].bizDays[id].history, day.history);
  assert.notEqual(root['backup-dev'].bizDays[id].history, day.history);
  denied(root, /営業状態/);
});

test('OP and cashier close produce the same business records, trial roster and backup', async () => {
  const root = fixture();
  const pos = root['pos-dev'];
  pos.casts.push(
    { id: 3, name: '丙', castType: 'trial', trialBizDay: id, sortIndex: 2, registeredAt: startedAt },
    { id: 4, name: '丁', castType: 'trial', trialBizDay: '2026-12-16', sortIndex: 3 }
  );
  pos.castLifecycleLogs = { [id]: { trialCasts: [{ castId: '3', trialRegisteredAt: startedAt, existing: true }] } };
  pos._settingsRevisions = { castRoster: 13, menus: 3 };
  const S = clone(pos);
  S.history = Object.values(S.history).sort((a, b) => b.startTime - a.startTime);
  const saved = {};
  const ctx = {
    S, GMS_JSON, CAST_ORDER_ATTENDANCE: attendance, cloneData: clone, window: { _db: {} },
    Date: class extends Date { static now() { return now; } },
    BACKUP_ROOT: 'backup-dev', posIsOp: () => true, requireFirebaseReady: () => true, bizDayBusy: false,
    endBizDayAttendanceIssues: null, sbs() {}, render() {}, closeM() {}, cacheBackupDay() {}, vw: 'home',
    async guardedAtomicBizDayUpdate(type, dayId, current, next, values, backups) {
      assert.equal(type, 'end');
      const day = values['bizDays/' + dayId];
      day._rev++;
      values['bizDaySummaries/' + dayId]._dayRev = day._rev;
      Object.assign(saved, clone(values), clone(backups));
    }
  };
  vm.createContext(ctx);
  for (const bounds of [
    ['function normalizeCastType', 'function nextCastSortIndex'],
    ['function emptyLifecycle', 'function recordCastDeparture'],
    ['function gmsIso(', 'function gmsIsoForEvent'],
    ['function gmsStableId', 'function gmsRosterSnapshot'],
    ['function getOnduty()', 'function getOndutyIds'],
    ['function bizDaySummary', 'function historyPageEntries'],
    ['async function endBizDay()', '// ===== FLOOR =====']
  ]) vm.runInContext(source(...bounds), ctx);
  await ctx.endBizDay();
  const day = close(root);
  assert.deepEqual(day, saved['bizDays/' + id]);
  assert.deepEqual(root['pos-dev'].bizDaySummaries[id], saved['bizDaySummaries/' + id]);
  assert.deepEqual(root['backup-dev'].bizDays[id], saved['backup-dev/bizDays/' + id]);
  assert.deepEqual(root['pos-dev'].casts, saved.casts);
  assert.deepEqual(root['pos-dev'].castLifecycleLogs, saved.castLifecycleLogs);
  assert.equal(root['pos-dev'].castLifecycleLogs[id].trialCasts.length, 1);
  assert.equal(root['pos-dev'].castLifecycleLogs[id].trialCasts[0].trialEndedAt, now);
  assert.deepEqual(root['pos-dev']._settingsRevisions, { castRoster: 14, menus: 3 });
  assert.equal(root['pos-dev']._settingsWriteMeta.castRoster.nonce, 'fresh');
});

test('cashier may finalize a manual backup from this session and close a day with no receipts', () => {
  const root = fixture();
  root['backup-dev'].bizDays[id] = { date: id, startedAt, ts: startedAt };
  delete root['pos-dev'].history;
  delete root['pos-dev'].shifts;
  delete root['pos-dev'].assignments;
  assert.deepEqual(close(root).history, []);
  assert.equal(root['backup-dev'].bizDays[id].endedAt, now);
  assert.equal(root['pos-dev'].bizDaySummaries[id].sales, 0);
});

test('later payment corrections and removed receipts are reflected when a fresh close succeeds', () => {
  const root = fixture();
  const { history } = root['pos-dev'];
  delete history.card;
  history.split.splits = [{ method: 'card', amount: 6500 }];
  history.split.payMethod = 'card';
  history.zero = { id: 4, endTime: now, total: 0, splits: [{ method: 'cash', amount: 0 }] };
  const day = close(root);
  assert.deepEqual(day.history.find(h => h.id === 3).splits, history.split.splits);
  assert.equal(day.history.some(h => h.id === 2), false);
  assert.equal(root['pos-dev'].bizDaySummaries[id].sales, 9100);
});

for (const [name, mutate, message] of [
  ['not started', p => { delete p.activeBizDay; }, /営業状態/],
  ['next day started', p => { p.activeBizDay = '2026-12-16'; }, /営業状態/],
  ['reopened by OP', p => { p.bizDays[id].isReEdit = true; }, /通常営業/],
  ['already archived', p => { p.bizDays[id].endedAt = now; }, /通常営業/],
  ['day history restored', p => { p.bizDays[id].history = [p.history.cash]; }, /通常営業/],
  ['stale day revision', p => { p.bizDays[id]._rev++; }, /他端末/],
  ['stale counter', p => { p._bizDayRevisions[id]++; }, /他端末/],
  ['stale summary', p => { p.bizDaySummaries[id]._dayRev++; }, /他端末/],
  ['intervening payment edit', p => { p._writeGate.nonce = 'new-payment'; }, /他端末/],
  ['disabled concurrency checks', p => { delete p._capabilities; }, /保存ルール/],
  ['older server code', p => { p.appVersion = '9.999'; }, /バージョン/],
  ['unsettled zero-value table', p => { p.sessions = { t1: { items: [] } }; }, /未会計/],
  ['unsettled charge', p => { p.sessions = { t2: { total: 5000 } }; }, /未会計/],
  ['on-duty shift', p => { delete p.shifts.s.clockOut; }, /未退勤/],
  ['unattended drink', p => { delete p.shifts; }, /出勤実績/],
  ['unattended nomination', p => { p.history.card.items = [{ isBanaiShimei: true, castId: 2 }]; }, /出勤実績/],
  ['payment mismatch', p => { p.history.split.splits[0].amount++; }, /支払内訳/],
  ['invalid payment method', p => { p.history.split.splits[0].method = 'other'; }, /支払方法/],
  ['negative payment', p => { p.history.split.splits[0].amount = -500; }, /支払金額/],
  ['absent checkout time', p => { delete p.history.split.endTime; }, /会計済み伝票/],
  ['duplicate receipt', p => { p.history.card.id = '1'; }, /会計済み伝票/],
  ['backup from a different session', (_, root) => { root['backup-dev'].bizDays[id] = { date: id, startedAt: 100 }; }, /バックアップ/],
  ['previous OP close at same date', (_, root) => { root['backup-dev'].bizDays[id] = { date: id, startedAt, endedAt: now }; }, /バックアップ/]
]) test('cashier close rejects ' + name + ' without writes', () => {
  const root = fixture();
  mutate(root['pos-dev'], root);
  denied(root, message);
});

test('expected values can only identify the already active revision', () => {
  for (const overrides of [{ id: '2025-01-01' }, { revision: '5' }, { revision: 8 }, { writeNonce: null }]) {
    denied(fixture(), /他端末|営業状態/, { ...confirmed, ...overrides });
  }
});

test('the server close result meets OP rules and cannot be written directly by a cashier',
  { skip: process.env.POS_RULES_EMULATOR !== '1' }, async () => {
    const ns = 'demo-pos-close-domain';
    const op = await emulator(ns, 'closing-op');
    const cashier = await emulator(ns, 'closing-cashier');
    await op.request('.settings/rules', 'PUT', require('../dev-server/rules.cjs').devRules(), true);
    const root = fixture();
    root.access = {
      authorizedUsers: { 'closing-op': true, 'closing-cashier': true },
      roles: { 'closing-op': 'op', 'closing-cashier': 'cashier' }
    };
    root['pos-dev'].casts.push({ id: 3, name: '丙', castType: 'trial', trialBizDay: id, registeredAt: startedAt });
    const lateSession = { tableId: 't1', sessionId: 'late', startTime: now, _rev: 1, _nodeWriteVersion: 616900, _nodeWriteNonce: 'new-checkin' };
    const lateReceipt = {
      'pos-dev/history/late': { ...root['pos-dev'].history.cash, id: 99, _rev: 1, _nodeWriteVersion: 616900, _nodeWriteNonce: 'new-receipt' },
      'pos-dev/_writeGate': { versionNum: 616900, nonce: 'new-receipt' }
    };
    // Only a real checkout can create a receipt, even during an active day.
    // A check-in remains possible until the OP closes for the day.
    await op.request('', 'PUT', root, true);
    await assert.rejects(cashier.request('', 'PATCH', lateReceipt), { code: 'PERMISSION_DENIED' });
    await cashier.request('pos-dev/sessions/t1', 'PUT', lateSession);
    const revision = {
      'pos-dev/history/cash/_nodeWriteNonce': 'renamed',
      'pos-dev/history/cash/_rev': 1,
      'pos-dev/history/cash/_nodeWriteVersion': 616900,
      'pos-dev/_writeGate': { versionNum: 616900, nonce: 'renamed' }
    };
    await assert.rejects(cashier.request('', 'PATCH', { ...revision, 'pos-dev/history/cash/splits': [{method:'card',amount:30}] }),{code:'PERMISSION_DENIED'});
    await assert.rejects(cashier.request('', 'PATCH', { ...revision, 'pos-dev/history/cash/items': [{...root['pos-dev'].history.cash.items[0], castName:'改名'}] }), { code:'PERMISSION_DENIED' });
    assert.equal(await cashier.request('pos-dev/history/cash/items/0/castName'),root['pos-dev'].history.cash.items[0].castName ?? null);
    await op.request('', 'PUT', root, true);
    close(root);
    const updates = { ['backup-dev/bizDays/' + id]: root['backup-dev'].bizDays[id] };
    const pos = root['pos-dev'];
    for (const key of ['bizDays', 'bizDaySummaries', '_bizDayRevisions']) updates['pos-dev/' + key + '/' + id] = pos[key][id];
    for (const key of ['_settingsRevisions', '_settingsWriteMeta']) updates['pos-dev/' + key + '/castRoster'] = pos[key].castRoster;
    for (const key of ['_bizDayOperation', '_writeGate', 'activeBizDay', 'history', 'sessions', 'shifts', 'assignments', 'casts', 'castLifecycleLogs']) {
      updates['pos-dev/' + key] = pos[key] ?? null;
    }
    await assert.rejects(op.request('', 'PATCH', updates), { code: 'PERMISSION_DENIED' });
    await assert.rejects(op.request('', 'PATCH', { ...updates, 'backup-dev/latestNormalClose': { ...pos.bizDays[id], endedAt: now - 1 } }), { code: 'PERMISSION_DENIED' });
    updates['backup-dev/latestNormalClose']=pos.bizDays[id];
    await assert.rejects(cashier.request('', 'PATCH', updates), { code: 'PERMISSION_DENIED' });
    assert.equal(await op.request('pos-dev/activeBizDay'), id);
    await op.request('', 'PATCH', updates);
    assert.equal(await op.request('pos-dev/activeBizDay'), null);
    assert.equal(await op.request('backup-dev/latestNormalClose/endedAt'), now);
    await assert.rejects(op.request('backup-dev/latestNormalClose', 'DELETE'), { code: 'PERMISSION_DENIED' });
    await assert.rejects(op.request('backup-dev/latestNormalClose/endedAt', 'PUT', now + 1), { code: 'PERMISSION_DENIED' });
    await assert.rejects(cashier.request('backup-dev/latestNormalClose'), { code: 'PERMISSION_DENIED' });
    assert.equal(await op.request('backup-dev/bizDays/' + id + '/endedAt'), now);
    assert.equal(await op.request('pos-dev/bizDaySummaries/' + id + '/sales'), 14300);
    await assert.rejects(cashier.request('pos-dev/sessions/t1', 'PUT', lateSession), { code: 'PERMISSION_DENIED' });
    await assert.rejects(cashier.request('', 'PATCH', lateReceipt), { code: 'PERMISSION_DENIED' });
    assert.equal(await op.request('pos-dev/sessions'), null);
    assert.equal(await op.request('pos-dev/history'), null);
    await assert.rejects(cashier.request('pos-dev/bizDays/' + id), { code: 'PERMISSION_DENIED' });
    await assert.rejects(cashier.request('backup-dev/bizDays/' + id), { code: 'PERMISSION_DENIED' });
  });

test('isolated dev rules block cashier access during OP re-edit and preserve existing OP/list actions',
  { skip: process.env.POS_RULES_EMULATOR !== '1' }, async () => {
    const ns = 'demo-pos-close-reedit';
    const op = await emulator(ns, 'op');
    const cashier = await emulator(ns, 'cashier');
    const list = await emulator(ns, 'list');
    const blocked = promise => assert.rejects(promise, { code: 'PERMISSION_DENIED' });
    await op.request('.settings/rules', 'PUT', require('../dev-server/rules.cjs').devRules(), true);
    const root = fixture();
    root.access = { authorizedUsers: { op: true, cashier: true, list: true }, roles: { op: 'op', cashier: 'cashier', list: 'list' } };
    await op.request('', 'PUT', root, true);
    assert.equal((await cashier.request('pos-dev/history/cash')).total, 2600);
    assert.equal((await list.request('pos-dev/shifts/s')).castId, 1);
    await blocked(list.request('pos-dev/bizDays/' + id));
    const previous = close(root);
    await op.request('', 'PUT', root, true);
    const state = await op.request('pos-dev');
    const ctx = contextFor(op.db(), state);
    const reEdit = { ...state.bizDays[id], isReEdit: true, endedAt: null };
    const summary = { ...state.bizDaySummaries[id], endedAt: null };
    const history = Object.fromEntries(previous.history.map(h => [h.id, h]));
    await ctx.guardedAtomicBizDayUpdate('reopen', id, null, id, {
      ['bizDays/' + id]: reEdit, ['bizDaySummaries/' + id]: summary,
      activeBizDay: id, history, shifts: previous.shifts, assignments: previous.assignments, sessions: null
    }, {}, { expectedDay: state.bizDays[id] });
    assert.equal(await cashier.request('pos-dev/_bizDayOperation/type'), 'reopen');
    for (const path of [
      'activeBizDay', 'sessions', 'sessions/t1', 'history', 'history/1', 'history/1/total',
      'shifts/s', 'assignments/a', 'tablePreparations/t2', 'bizDays/' + id, 'bizDaySummaries/' + id
    ]) await blocked(cashier.request('pos-dev/' + path));
    await blocked(cashier.request('pos-dev/history', 'GET', undefined, false, { orderBy: 'id', equalTo: 1 }));
    assert.equal(await op.request('pos-dev/history/1/total'), 2600);
    assert.equal(await op.request('backup-dev/bizDays/' + id + '/endedAt'), now);
    assert.equal(await list.request('pos-dev/activeBizDay'), id);
    assert.equal(await list.request('pos-dev/shifts/s/castId'), 1);
    await blocked(list.request('pos-dev/bizDays/' + id));
    await blocked(list.request('backup-dev/bizDays/' + id));
    const edit = {
      'pos-dev/history/1': { ...history[1], payMethod: 'card', _rev: 1, _nodeWriteVersion: 616900, _nodeWriteNonce: 'correct' },
      'pos-dev/_writeGate': { versionNum: 616900, nonce: 'correct' }
    };
    await blocked(cashier.request('', 'PATCH', edit));
    await blocked(list.request('', 'PATCH', edit));
    await op.request('', 'PATCH', edit);
    assert.equal(await op.request('pos-dev/history/1/payMethod'), 'card');
    const active = await op.request('pos-dev');
    const db = fakeDb(active);
    const listCtx = contextFor(db, active);
    listCtx.window._posRole = 'list';
    const record = { id: 's2', castId: '2', clockIn: startedAt, status: 'waiting' };
    await listCtx.guardedCheckedNodeUpdate({ 'pos-dev/shifts/s2': record }, null, { expectedRecords: { 'shifts/s2': null } });
    await blocked(cashier.request('', 'PATCH', db.writes[0]));
    await list.request('', 'PATCH', db.writes[0]);
    assert.equal(await op.request('pos-dev/shifts/s2/castId'), '2');
  });
