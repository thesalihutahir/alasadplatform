"use client";
// Drop-in replacements for the Firestore write functions used by the admin pages.
// They keep the familiar call shapes (addDoc / updateDoc / deleteDoc / setDoc /
// writeBatch / serverTimestamp) but send the change to the server, which checks
// permissions, validates, keeps version history and writes the audit log.
import { writeOps } from '@/lib/adminApi';

const SERVER_TS = Object.freeze({ __sv: 'ts' });
export const serverTimestamp = () => SERVER_TS;

function serialize(value) {
  if (value === undefined || typeof value === 'function') return undefined;
  if (value === null) return null;
  if (value === SERVER_TS) return { __sv: 'ts' };
  if (value instanceof Date) return { __ts: value.getTime() };
  if (typeof value === 'object') {
    if (typeof value.toMillis === 'function') return { __ts: value.toMillis() }; // Firestore Timestamp
    if (typeof File !== 'undefined' && (value instanceof File || value instanceof Blob)) return undefined;
    if (Array.isArray(value)) return value.map(serialize).filter((v) => v !== undefined);
    const out = {};
    for (const k of Object.keys(value)) {
      const s = serialize(value[k]);
      if (s !== undefined) out[k] = s;
    }
    return out;
  }
  return value;
}

const pathOf = (ref) => (ref && ref.path) || '';

export async function addDoc(collectionRef, data) {
  const res = await writeOps([{ op: 'create', path: pathOf(collectionRef), data: serialize(data) }]);
  return { id: res.results[0].id, path: res.results[0].path };
}

export async function updateDoc(docRef, data) {
  await writeOps([{ op: 'update', path: pathOf(docRef), data: serialize(data) }]);
}

export async function setDoc(docRef, data, options) {
  await writeOps([{ op: 'set', path: pathOf(docRef), data: serialize(data), merge: !!(options && options.merge) }]);
}

/** Deleting moves content to the Trash (restorable for 30 days); other records are removed. */
export async function deleteDoc(docRef) {
  await writeOps([{ op: 'delete', path: pathOf(docRef) }]);
}

export function writeBatch() {
  const ops = [];
  return {
    update(ref, data) { ops.push({ op: 'update', path: pathOf(ref), data: serialize(data) }); return this; },
    set(ref, data) { ops.push({ op: 'set', path: pathOf(ref), data: serialize(data) }); return this; },
    delete(ref) { ops.push({ op: 'delete', path: pathOf(ref) }); return this; },
    // Large cascades (e.g. moving a whole series to the Trash) are sent in safe-sized groups.
    async commit() { for (let i = 0; i < ops.length; i += 100) await writeOps(ops.slice(i, i + 100)); },
  };
}
