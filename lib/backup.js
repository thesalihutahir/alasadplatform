import { gzipSync } from 'zlib';
import { Timestamp, GeoPoint, DocumentReference } from 'firebase-admin/firestore';

/**
 * Daily copy of the whole database (Firestore) into the foundation's private R2 bucket,
 * under backups/firestore-YYYY-MM-DD.jsonl.gz. Copies older than KEEP_DAYS are deleted.
 *
 * Each line is one document: { "p": "collection/id[/sub/id]", "d": { ...fields } }.
 * Special values keep their type: {"$t": ms} timestamp, {"$g": [lat, lng]} place,
 * {"$r": "path"} reference, {"$b": "base64"} bytes. Files in Firebase Storage are not included.
 *
 * Left out on purpose: secrets and sign-in codes that must never sit in a copy.
 */
export const KEEP_DAYS = 30;
export const PREFIX = 'backups/';
export const SKIP_COLLECTIONS = ['live_config', 'admin_second_step', 'admin_trusted_devices'];
const SUB_GROUPS = ['comments', 'revisions'];

export function encode(v) {
  if (v === null || v === undefined) return null;
  if (v instanceof Timestamp) return { $t: v.toMillis() };
  if (v instanceof Date) return { $t: v.getTime() };
  if (v instanceof GeoPoint) return { $g: [v.latitude, v.longitude] };
  if (v instanceof DocumentReference) return { $r: v.path };
  if (Buffer.isBuffer(v) || v instanceof Uint8Array) return { $b: Buffer.from(v).toString('base64') };
  if (Array.isArray(v)) return v.map(encode);
  if (typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encode(x)]));
  return v;
}

export const backupKey = (date) => `${PREFIX}firestore-${date.toISOString().slice(0, 10)}.jsonl.gz`;

/** deps: { db, r2, now() } → { key, docs, bytes, removed } */
export async function runBackup(deps) {
  if (!deps.r2) throw new Error('R2 storage is not set up on the hosting.');
  const lines = [];
  const counts = {};
  const add = (doc) => { lines.push(JSON.stringify({ p: doc.ref.path, d: encode(doc.data()) })); };
  for (const col of await deps.db.listCollections()) {
    if (SKIP_COLLECTIONS.includes(col.id)) continue;
    const snap = await col.get();
    snap.docs.forEach(add);
    counts[col.id] = snap.size;
  }
  for (const group of SUB_GROUPS) {
    const snap = await deps.db.collectionGroup(group).get();
    const nested = snap.docs.filter((d) => d.ref.path.split('/').length > 2 && !SKIP_COLLECTIONS.includes(d.ref.path.split('/')[0]));
    nested.forEach(add);
    counts[`*/${group}`] = nested.length;
  }
  const body = gzipSync(Buffer.from(`${lines.join('\n')}\n`, 'utf8'));
  const key = backupKey(deps.now());
  await deps.r2.put(key, body, 'application/gzip');

  // Keep the last KEEP_DAYS days.
  const cutoff = deps.now().getTime() - KEEP_DAYS * 86400_000;
  let removed = 0;
  for (const f of await deps.r2.list(PREFIX)) {
    const m = /firestore-(\d{4}-\d{2}-\d{2})\.jsonl\.gz$/.exec(f.key);
    if (m && Date.parse(`${m[1]}T23:59:59Z`) < cutoff) { await deps.r2.remove(f.key); removed += 1; }
  }
  return { key, docs: lines.length, bytes: body.length, removed, counts };
}
