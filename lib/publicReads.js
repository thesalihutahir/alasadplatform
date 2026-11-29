"use client";
// Read helpers for PUBLIC pages. Same signatures as Firestore's getDocs / getDoc, but
// anything in the Trash, saved as a Draft, or scheduled for later is never returned.
import { getDocs as fsGetDocs, getDoc as fsGetDoc } from 'firebase/firestore';
import { isLive } from '@/lib/visibility';

export async function getDocs(q) {
  const snap = await fsGetDocs(q);
  const now = Date.now();
  const docs = snap.docs.filter((d) => isLive(d.data(), now));
  if (docs.length === snap.docs.length) return snap;
  return { docs, size: docs.length, empty: docs.length === 0, metadata: snap.metadata, forEach: (cb) => docs.forEach(cb) };
}

export async function getDoc(ref) {
  const snap = await fsGetDoc(ref);
  if (!snap.exists() || isLive(snap.data())) return snap;
  // Behave exactly like a missing document so detail pages show their normal "not found" state.
  return { id: snap.id, ref: snap.ref, exists: () => false, data: () => undefined };
}
