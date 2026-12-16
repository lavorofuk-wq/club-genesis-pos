'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { missingOrders } = require('../cast-order-attendance.js');
const GMS_JSON = require('../gms-json-core.js');
const { compileHelpers } = require('./gms-op.cjs');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const version = app.match(/^const APP_VERSION="(\d+\.\d+(?:\.\d+)?)";/m)[1];
const scopedVersion = Number(app.match(/^const SCOPED_ATOMIC_VALIDATION_VERSION=(\d+);/m)[1]);
const dayVersion = Number(app.match(/^const BIZ_DAY_ATOMIC_VALIDATION_VERSION=(\d+);/m)[1]);

// Reuse the OP payment, roster, trial-event and summary logic. Only trusted
// application source is compiled; live Firebase values are passed as arguments.
const helpers = compileHelpers([
  ['_verNum', 'applyFixedShimeiPrices'],
  ['normalizeCastType', 'nextCastSortIndex'],
  ['emptyLifecycle', 'recordCastDeparture'],
  ['gmsIso', 'gmsIsoForEvent'],
  ['gmsStableId', 'gmsRosterSnapshot'],
  ['checkoutPaymentError', 'setCheckoutProgress'],
  ['bizDaySummary', 'historyPageEntries']
], '({ _verNum, normalizeCasts, allCasts, castSnapshot, emptyLifecycle, upsertLifecycleValue, checkoutPaymentError, bizDaySummary })');
const contextOptions = { contextCodeGeneration: { strings: false, wasm: false }, timeout: 3000 };

function reject(userMessage) {
  throw Object.assign(new Error('CASHIER_CLOSE_REJECTED'), { userMessage });
}

function validDay(id) {
  if (typeof id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(id)) return false;
  const time = Date.parse(id + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === id;
}

function rows(collection) {
  if (collection == null) return [];
  if (typeof collection !== 'object') reject('営業データの形式を確認してください。');
  const values = Object.values(collection);
  if (values.some(row => !row || typeof row !== 'object' || Array.isArray(row))) {
    reject('営業データに不正な行があります。OPに確認してください。');
  }
  return values;
}

function checkCurrentDay(pos, expected, now, nonce) {
  const id = pos?.activeBizDay;
  if (!validDay(id) || expected?.id !== id) reject('営業状態が変わりました。最新データを確認してください。');
  const current = pos.bizDays?.[id];
  const summary = pos.bizDaySummaries?.[id];
  if (!current || current.id !== id || current.date !== id || current.endedAt != null ||
      current.isReEdit || pos._bizDayOperation?.type === 'reopen' ||
      !Number.isSafeInteger(current.startedAt) || current.startedAt <= 0 || current.startedAt > now ||
      rows(current.history).length || rows(current.shifts).length || rows(current.assignments).length) {
    reject('通常営業中の営業日だけ終了できます。OPに確認してください。');
  }
  const revision = pos._bizDayRevisions?.[id];
  if (!Number.isSafeInteger(revision) || revision < 1 || !Number.isSafeInteger(revision + 1) ||
      current._rev !== revision || expected.revision !== revision ||
      (summary && (summary._dayRev !== revision || summary.endedAt != null)) ||
      typeof expected.writeNonce !== 'string' || !expected.writeNonce ||
      expected.writeNonce !== pos._writeGate?.nonce || !nonce || nonce === expected.writeNonce ||
      nonce === pos._bizDayOperation?.nonce) {
    reject('他端末で営業データが変更されました。最新データを確認してから営業終了してください。');
  }
  if (!(pos._capabilities?.scopedAtomicValidationVersion >= scopedVersion) ||
      !(pos._capabilities?.bizDayAtomicValidationVersion >= dayVersion)) {
    reject('営業終了の保存ルールを確認できません。OPに確認してください。');
  }
  return current;
}

function checkedHistory(pos, op, casts, tables) {
  if (rows(pos.sessions).length) reject('未会計テーブルがあります。すべて会計してから営業終了してください。');
  if (rows(pos.shifts).some(shift => !shift.clockOut)) reject('未退勤のキャストがいます。全員の退勤を確認してください。');
  const history = rows(pos.history).sort((a, b) => b.startTime - a.startTime);
  const ids = new Set();
  for (const record of history) {
    if (record.id == null || !String(record.id) || ids.has(String(record.id)) ||
        !Number.isSafeInteger(record.endTime) || record.endTime <= 0 ||
        (record.items != null && !Array.isArray(record.items))) {
      reject('会計済み伝票のデータを確認してください。');
    }
    ids.add(String(record.id));
    const { total, payMethod, splits } = record;
    const parts = splits == null || (Array.isArray(splits) && !splits.length)
      ? [{ method: payMethod ?? 'cash', amount: total }] : splits;
    const error = op.checkoutPaymentError(total, parts);
    if (error) reject(error);
  }
  if (missingOrders(history, pos.shifts, {}, tables, casts).length) {
    reject('出勤実績のないキャストへのオーダーがあります。');
  }
  return history;
}

// Call only inside the authenticated dev transaction. The active day and all
// business data come from the transaction snapshot, never from a request body.
function closeBusiness(root, expected, now, nonce) {
  const pos = root['pos-dev'];
  const current = checkCurrentDay(pos, expected, now, nonce);
  const { id, startedAt, _rev: revision } = current;
  const backup = root['backup-dev'] || {};
  const previous = backup.bizDays?.[id];
  // A manual backup made during this very session may be finalized. A prior
  // close for the same date (OP overwrite-start) must never be overwritten.
  if (previous && (previous.date !== id || previous.startedAt !== startedAt || previous.endedAt != null || previous.edited)) {
    reject('この営業日には別のバックアップがあります。OPに確認してください。');
  }

  const casts = rows(pos.casts);
  const tables = rows(pos.tables);
  const op = helpers.runInNewContext({ S: { casts: casts.filter(c => c.active !== false) }, GMS_JSON }, contextOptions);
  const versionNum = op._verNum(version);
  if (pos.appVersion && !(versionNum >= op._verNum(String(pos.appVersion)))) {
    reject('アプリのバージョンが更新されました。再読み込みしてください。');
  }
  const history = checkedHistory(pos, op, casts, tables);
  const day = {
    ...current, _rev: revision + 1, endedAt: now, history,
    shifts: pos.shifts || {}, assignments: pos.assignments || {},
    rosterSnapshot: GMS_JSON.createRosterSnapshot(op.allCasts(), new Date(now).toISOString(), true)
  };
  delete day.isReEdit;
  const summary = { ...op.bizDaySummary(day, id), updatedAt: now };
  if (!Number.isSafeInteger(summary.sales)) reject('会計済み売上の合計額を確認してください。');

  const logs = { [id]: structuredClone(pos.castLifecycleLogs?.[id] || op.emptyLifecycle()) };
  const nextCasts = op.normalizeCasts(casts).filter(cast => {
    if (cast.active === false || cast.castType !== 'trial' || cast.trialBizDay !== id) return true;
    const event = op.castSnapshot(cast, {
      trialBizDay: id, trialRegisteredAt: cast.trialRegisteredAt || cast.registeredAt || null, trialEndedAt: now
    });
    op.upsertLifecycleValue(logs, id, 'trialCasts', event, 'castId');
    return false;
  });
  const snapshot = structuredClone({
    ts: now, date: id, startedAt, endedAt: now, history, shifts: day.shifts, assignments: day.assignments,
    rosterSnapshot: day.rosterSnapshot, castLifecycleLogs: logs[id]
  });
  const next = {
    ...pos,
    bizDays: { ...pos.bizDays, [id]: day },
    bizDaySummaries: { ...pos.bizDaySummaries, [id]: summary },
    _bizDayRevisions: { ...pos._bizDayRevisions, [id]: day._rev },
    _writeGate: { appVersion: version, versionNum, nonce, updatedAt: now },
    _bizDayOperation: {
      version: scopedVersion, type: 'end', dayId: id, nonce, updatedAt: now, backupKey: id,
      expectedActiveBizDay: id, expectedDayExists: true, expectedDayRev: revision, expectedDayCounter: revision,
      expectedWriteNonce: expected.writeNonce, endStateVersion: 1,
      expectedSessionStates: Object.fromEntries(tables.map(t => [String(t.id), { exists: false, revision: 0, nonce: '' }]))
    }
  };
  if (nextCasts.length !== casts.length) {
    const newRevision = (Number(pos._settingsRevisions?.castRoster) || 0) + 1;
    next.casts = structuredClone(nextCasts);
    next.castLifecycleLogs = { ...pos.castLifecycleLogs, [id]: structuredClone(logs[id]) };
    next._settingsRevisions = { ...pos._settingsRevisions, castRoster: newRevision };
    next._settingsWriteMeta = { ...pos._settingsWriteMeta, castRoster: { revision: newRevision, version: versionNum, nonce, updatedAt: now } };
  }
  for (const key of ['activeBizDay', 'history', 'sessions', 'assignments', 'shifts']) delete next[key];
  root['pos-dev'] = next;
  root['backup-dev'] = { ...backup, bizDays: { ...backup.bizDays, [id]: snapshot } };
  return day;
}

function correctPayment(pos, record, splits, now, nonce) {
  const op = helpers.runInNewContext({ S: {}, GMS_JSON }, contextOptions);
  const day = pos.bizDays?.[pos.activeBizDay];
  const versionNum = op._verNum(version);
  if (!day || day.isReEdit || day.endedAt || day.id !== pos.activeBizDay ||
      !record.endTime || !(pos._capabilities?.scopedAtomicValidationVersion >= scopedVersion) ||
      (pos.appVersion && !(versionNum >= op._verNum(String(pos.appVersion))))) {
    reject('営業状態とアプリのバージョンを確認してください。');
  }
  const error = op.checkoutPaymentError(record.total, splits);
  if (error) reject(error);
  record.splits = splits.map(({ method, amount }) => ({ method, amount }));
  record.payMethod = record.splits[0].method;
  delete record.receiptIssued;
  record._rev = (Number(record._rev) || 0) + 1;
  record._nodeWriteNonce = nonce;
  record._nodeWriteVersion = versionNum;
  pos._writeGate = { appVersion: version, versionNum, nonce, updatedAt: now };
}

module.exports = { closeBusiness, correctPayment };
