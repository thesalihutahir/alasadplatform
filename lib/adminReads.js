"use client";
// Read helpers for admin pages: identical to Firestore's getDocs / onSnapshot, but
// items that are in the Trash are hidden from the normal lists.
import { getDocs as fsGetDocs, onSnapshot as fsOnSnapshot } from 'firebase/firestore';

function live(snap) {
  if (!snap || !snap.docs) return snap;
  const docs = snap.docs.filter((d) => !d.data().trashed);
  if (docs.length === snap.docs.length) return snap;
  return {
    docs,
    size: docs.length,
    empty: docs.length === 0,
    metadata: snap.metadata,
    forEach: (cb) => docs.forEach(cb),
    docChanges: (...a) => snap.docChanges(...a),
  };
}

export async function getDocs(q) {
  return live(await fsGetDocs(q));
}

export function onSnapshot(target, onNext, onError) {
  if (typeof onNext !== 'function') return fsOnSnapshot(target, onNext, onError);
  return fsOnSnapshot(target, (snap) => onNext(live(snap)), onError);
}
