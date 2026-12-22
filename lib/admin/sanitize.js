import { isVideoKey } from '../r2';
import { COUNTER_FIELDS, PROTECTED_FIELDS, PUBLISH_STATES } from './collections';

const KEY_RE = /^[A-Za-z0-9_\-]{1,64}$/;
const URL_KEY_RE = /(url|image|cover|thumbnail|photo|logo|banner|avatar)$/i;
const MAX_STRING = 100000;
const MAX_ARRAY = 500;

export class ValidationError extends Error {
  constructor(message) { super(message); this.name = 'ValidationError'; this.status = 400; }
}

export function isSafeUrl(v) {
  if (v === '' || v == null) return true;
  if (typeof v !== 'string') return false;
  return /^https?:\/\//i.test(v) || v.startsWith('/');
}

/**
 * Convert a client JSON value into something safe to store.
 * - markers: { __ts: ms } -> Date (stored as Timestamp), { __sv: 'ts' } -> serverValue()
 * - drops undefined, enforces size/depth limits and key hygiene (no dots, no __proto__)
 */
export function sanitizeValue(v, { depth = 0, maxDepth = 4, serverValue } = {}, keyHint = '') {
  if (v === undefined) return undefined;
  if (v === null) return null;
  const t = typeof v;
  if (t === 'string') {
    if (v.length > MAX_STRING) throw new ValidationError(`"${keyHint}" is too long.`);
    if (URL_KEY_RE.test(keyHint) && !isSafeUrl(v)) throw new ValidationError(`"${keyHint}" must be a web address starting with https://.`);
    return v;
  }
  if (t === 'number') {
    if (!Number.isFinite(v)) throw new ValidationError(`"${keyHint}" must be a finite number.`);
    return v;
  }
  if (t === 'boolean') return v;
  if (Array.isArray(v)) {
    if (v.length > MAX_ARRAY) throw new ValidationError(`"${keyHint}" has too many items.`);
    if (depth >= maxDepth) throw new ValidationError(`"${keyHint}" is nested too deeply.`);
    return v.map((x) => sanitizeValue(x, { depth: depth + 1, maxDepth, serverValue }, keyHint)).filter((x) => x !== undefined);
  }
  if (t === 'object') {
    if (Object.prototype.hasOwnProperty.call(v, '__sv') && v.__sv === 'ts') return serverValue ? serverValue() : new Date();
    if (Object.prototype.hasOwnProperty.call(v, '__ts')) {
      const ms = Number(v.__ts);
      if (!Number.isFinite(ms)) throw new ValidationError(`"${keyHint}" is not a valid date.`);
      return new Date(ms);
    }
    if (depth >= maxDepth) throw new ValidationError(`"${keyHint}" is nested too deeply.`);
    const out = {};
    for (const k of Object.keys(v)) {
      if (!KEY_RE.test(k)) throw new ValidationError(`Field name "${k}" is not allowed.`);
      const s = sanitizeValue(v[k], { depth: depth + 1, maxDepth, serverValue }, k);
      if (s !== undefined) out[k] = s;
    }
    return out;
  }
  throw new ValidationError(`"${keyHint}" has an unsupported value.`);
}

/**
 * Clean a client payload for a given collection config.
 * Returns { data, dropped } where dropped lists protected fields that were ignored.
 */
export function cleanPayload(cfg, input, { mode, serverValue } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('Invalid data.');
  }
  const maxDepth = cfg.settings ? 8 : 4;
  const data = {};
  const dropped = [];
  for (const key of Object.keys(input)) {
    if (!KEY_RE.test(key)) throw new ValidationError(`Field name "${key}" is not allowed.`);
    if (PROTECTED_FIELDS.includes(key)) { dropped.push(key); continue; }
    if (COUNTER_FIELDS.includes(key)) {
      // Counters are never writable by editors. On create they start at zero.
      if (mode === 'create') data[key] = 0;
      else dropped.push(key);
      continue;
    }
    const s = sanitizeValue(input[key], { maxDepth, serverValue }, key);
    if (s !== undefined) data[key] = s;
  }

  if (data.videoFile != null && !isVideoKey(data.videoFile.key)) throw new ValidationError('The uploaded video is not valid. Please upload it again.');

  if (cfg.publishState && 'status' in data) {
    if (!PUBLISH_STATES.includes(data.status)) {
      throw new ValidationError('Status must be Draft, Published or Scheduled.');
    }
    if (data.status === 'Scheduled') {
      const when = data.publishAt instanceof Date ? data.publishAt : null;
      if (!when || Number.isNaN(when.getTime())) throw new ValidationError('Choose a date and time to publish.');
      if (when.getTime() < Date.now() - 60 * 1000) throw new ValidationError('The scheduled time must be in the future.');
    } else {
      data.publishAt = null;
    }
  } else if (!cfg.publishState && 'status' in data && typeof data.status === 'string' && data.status.length > 40) {
    throw new ValidationError('Status is too long.');
  }
  if (!cfg.publishState) delete data.publishAt;
  return { data, dropped };
}

/** Shallow list of changed fields with short before/after previews (for the audit log). */
export function diffFields(before = {}, after = {}) {
  const changes = {};
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const skip = new Set(['updatedAt', 'updatedBy', 'createdAt', 'createdBy', ...COUNTER_FIELDS]);
  for (const k of keys) {
    if (skip.has(k)) continue;
    const a = normalise(before[k]);
    const b = normalise(after[k]);
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    changes[k] = { from: preview(a), to: preview(b) };
    if (Object.keys(changes).length >= 25) break;
  }
  return changes;
}

function normalise(v) {
  if (v && typeof v === 'object' && typeof v.toMillis === 'function') return v.toMillis();
  if (v instanceof Date) return v.getTime();
  return v === undefined ? null : v;
}
function preview(v) {
  if (v === null) return null;
  if (typeof v === 'string') return v.length > 140 ? `${v.slice(0, 140)}…` : v;
  if (Array.isArray(v)) return `[${v.length} items]`;
  if (typeof v === 'object') return '{…}';
  return v;
}
