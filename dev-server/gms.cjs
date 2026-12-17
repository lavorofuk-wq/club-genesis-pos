'use strict';

const GMS_JSON = require('../gms-json-core.js');
const { compileHelpers } = require('./gms-op.cjs');

// The browser renders shifts in the venue's time zone. A server may run in UTC.
class VenueDate extends Date {
  toLocaleTimeString(locale, options) {
    return super.toLocaleTimeString(locale, { ...options, timeZone: 'Asia/Tokyo' });
  }
}

const build = compileHelpers([
  ['normalizeCastType', 'nextCastSortIndex'],
  ['sessionGrossSubtotal', 'standardChargeFromSubtotal'],
  ['canonicalJsonValue', 'firebaseComparableValue'],
  ['cloneData', 'stripRootPath'],
  ['roomTypeFromItem', 'sessionRoomType'],
  ['checkoutPaymentError', 'setCheckoutProgress'],
  ['gmsDohanEligibleCastIds', 'gmsBuildTargetCorrection'],
  ['gmsInt', 'gmsLocalMeta'],
  ['gmsClosingBasePayload', 'gmsClosingPayload']
], [
  'const day = S.bizDays[id];',
  'const paymentError = day.history.some(row => checkoutPaymentError(row.total,',
  '  row.splits?.length ? row.splits : [{method: row.payMethod || "cash", amount: row.total}]));',
  'paymentError || gmsCastTypeSourceErrors(day, id).length ? null : gmsClosingBasePayload(id);'
].join('\n'));

class ExportError extends Error {
  constructor(userMessage = '営業データを確認できません。OPに確認を依頼してください。') {
    super('GMS_EXPORT_REJECTED');
    this.userMessage = userMessage;
  }
}

// RTDB removes nulls and empty arrays. Compare the stored projection, then
// verify the complete reconstructed file against its original checksum.
function storedValue(value) {
  if (value == null || typeof value !== 'object') return value ?? null;
  const entries = Object.entries(value).map(([k, v]) => [k, storedValue(v)]).filter(([, v]) => v !== null);
  return entries.length ? Object.fromEntries(entries) : null;
}

function reissue(base, previous) {
  const { submissionId, generatedAt, supersedesSubmissionId, checksum } = previous;
  if (previous.schemaVersion !== 3 || !submissionId || !previous.payload ||
      previous.contentHash !== GMS_JSON.contentHash(base)) {
    throw new ExportError('前回出力した内容を確認できません。訂正や再作成はOPに依頼してください。');
  }
  const payload = { ...base, submissionId, generatedAt };
  payload.source = { ...base.source, submissionId };
  if (supersedesSubmissionId) payload.supersedesSubmissionId = supersedesSubmissionId;
  payload.checksum = checksum;
  const { canonicalJson } = GMS_JSON;
  if (canonicalJson(storedValue(previous.payload)) !== canonicalJson(storedValue(payload))) throw new ExportError();
  if (previous.payloadJson != null) {
    const original = JSON.parse(previous.payloadJson);
    if (canonicalJson(original) !== canonicalJson(payload)) throw new ExportError();
    return original;
  }
  return payload;
}

// Called inside the authenticated server's transaction. Only the caller can
// select the latest normal close. Never resolve a client-supplied archive ID.
function exportLatest(pos, snapshot, now) {
  try {
    const id = snapshot?.date;
    if (typeof id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(id) ||
        new Date(id).toISOString().slice(0, 10) !== id || (snapshot.id != null && snapshot.id !== id) ||
        snapshot.isReEdit || !Number.isSafeInteger(snapshot.endedAt) || snapshot.endedAt <= 0) {
      throw new ExportError();
    }
    if (!Array.isArray(snapshot.history) || !snapshot.history.length) {
      throw new ExportError('直近の営業日に会計データがありません。');
    }
    const S = {
      bizDays: { [id]: snapshot },
      casts: (pos.casts || []).filter(cast => cast.active !== false),
      castLifecycleLogs: { [id]: pos.castLifecycleLogs?.[id] || {} },
      gmsTargetCorrections: { [id]: pos.gmsTargetCorrections?.[id] || {} }
    };
    const base = build.runInNewContext({ S, id, GMS_JSON, Date: VenueDate, gmsIsolated: () => true }, {
      contextCodeGeneration: { strings: false, wasm: false }, timeout: 5000
    });
    if (!base || base._gmsError || !base.transactions.length) throw new ExportError();
    const previous = pos.gmsExportMeta?.[id];
    const payload = previous == null
      ? GMS_JSON.prepareSubmission(base, {}, { generatedAt: new Date(snapshot.endedAt).toISOString() }).payload
      : reissue(GMS_JSON.clone(base), previous);
    if (GMS_JSON.validatePayload(payload).length) throw new ExportError();
    const { submissionId, generatedAt, checksum } = payload;
    const supersedesSubmissionId = payload.supersedesSubmissionId || null;
    const history = Array.isArray(previous?.history) ? [...previous.history] : [];
    if (!history.some(row => row.submissionId === submissionId)) {
      history.push({ submissionId, generatedAt, checksum, supersedesSubmissionId });
    }
    const meta = {
      schemaVersion: 3, submissionId, generatedAt, checksum, supersedesSubmissionId, history,
      contentHash: GMS_JSON.contentHash(payload), updatedAt: new Date(now).toISOString(),
      payload, payloadJson: JSON.stringify(payload), expectedSubmission: previous?.submissionId || ''
    };
    return { payload, meta };
  } catch (error) {
    if (error instanceof ExportError) throw error;
    throw new ExportError();
  }
}

module.exports = { exportLatest };
