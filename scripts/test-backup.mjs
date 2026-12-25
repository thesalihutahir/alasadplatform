// Tests for the daily database backup.
import assert from 'node:assert/strict';
import { gunzipSync } from 'zlib';
import { Timestamp } from 'firebase-admin/firestore';
import { runBackup, encode, backupKey } from '../lib/backup.js';

let passed = 0; let failed = 0;
async function t(name, fn) { try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.stack || e}`); } }
const doc = (path, data) => ({ ref: { path }, data: () => data });
const col = (id, docs) => ({ id, get: async () => ({ docs, size: docs.length }) });

console.log('Backup');
await t('copies every collection and nested comments, skips secrets, keeps types, deletes copies older than 30 days', async () => {
  const now = new Date('2026-12-25T02:00:00Z');
  const files = new Map([['backups/firestore-2026-11-20.jsonl.gz', 1], ['backups/firestore-2026-12-01.jsonl.gz', 1], ['videos/123.mp4', 1]]);
  const r2 = {
    put: async (k, body) => { files.set(k, body); },
    list: async (prefix) => [...files.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })),
    remove: async (k) => { files.delete(k); },
  };
  const db = {
    listCollections: async () => [
      col('articles', [doc('articles/a1', { title: 'Tafsir', publishedAt: Timestamp.fromMillis(1000), tags: ['x'] })]),
      col('live_config', [doc('live_config/main', { streamKey: 'SECRET' })]),
      col('users', [doc('users/u1', { email: 'a@b.c' })]),
    ],
    collectionGroup: async () => ({}),
  };
  db.collectionGroup = (g) => ({ get: async () => ({ docs: g === 'comments' ? [doc('articles/a1/comments/c1', { message: 'Masha Allah' })] : [] }) });
  const r = await runBackup({ db, r2, now: () => now });
  assert.equal(r.key, 'backups/firestore-2026-12-25.jsonl.gz');
  assert.equal(r.docs, 3);
  assert.equal(r.removed, 1);
  assert.ok(files.has('backups/firestore-2026-12-01.jsonl.gz'));
  assert.ok(files.has('videos/123.mp4'), 'videos untouched');
  const lines = gunzipSync(files.get(r.key)).toString('utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(lines[0], { p: 'articles/a1', d: { title: 'Tafsir', publishedAt: { $t: 1000 }, tags: ['x'] } });
  assert.ok(!JSON.stringify(lines).includes('SECRET'));
  assert.equal(lines[2].p, 'articles/a1/comments/c1');
});
await t('encode and key', () => {
  assert.deepEqual(encode({ a: new Date(5), b: Buffer.from('hi'), c: null }), { a: { $t: 5 }, b: { $b: 'aGk=' }, c: null });
  assert.equal(backupKey(new Date('2027-01-02T23:00:00Z')), 'backups/firestore-2027-01-02.jsonl.gz');
});
await t('fails clearly without R2', async () => { await assert.rejects(runBackup({ db: {}, r2: null, now: () => new Date() }), /R2/); });

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
