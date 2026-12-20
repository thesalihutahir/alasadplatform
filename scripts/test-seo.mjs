// Tests for data passed from server pages to client pages.
import assert from 'node:assert/strict';
import { serialize } from '../lib/serialize.js';

let passed = 0; let failed = 0;
async function t(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.stack || e}`); }
}
console.log('Server-rendered data');
await t('Firestore Timestamps become ISO strings, nested and in arrays', () => {
  const ts = { toDate: () => new Date('2025-03-01T10:00:00Z') };
  const out = serialize({ createdAt: ts, meta: { at: ts }, list: [ts, 1, 'a'] });
  assert.deepEqual(out, { createdAt: '2025-03-01T10:00:00.000Z', meta: { at: '2025-03-01T10:00:00.000Z' }, list: ['2025-03-01T10:00:00.000Z', 1, 'a'] });
});
await t('references become paths, geopoints plain, functions and class instances dropped', () => {
  class Odd { constructor() { this.x = 1; } }
  const out = serialize({ ref: { path: 'audios/a1', id: 'a1', firestore: {} }, geo: { latitude: 1, longitude: 2, extra: 3 }, fn: () => 1, odd: new Odd(), n: null });
  assert.deepEqual(out, { ref: 'audios/a1', geo: { latitude: 1, longitude: 2 }, n: null });
});
await t('client date handling works on the serialised value', () => {
  const v = serialize({ d: { toDate: () => new Date('2025-01-02T00:00:00Z') } }).d;
  const date = v.toDate ? v.toDate() : new Date(v);
  assert.equal(date.toISOString(), '2025-01-02T00:00:00.000Z');
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
