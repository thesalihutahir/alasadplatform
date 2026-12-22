// Helpers for finding stored files referenced by a document: Firebase Storage objects,
// and uploaded videos on Cloudflare R2, which are listed with an "r2:" prefix.
import { isVideoKey } from '../r2';

export const R2_PREFIX = 'r2:';

/** Decode a Firebase download URL (or gs-style URL) into an object path inside `bucket`. */
export function storagePathFromUrl(url, bucket) {
  if (typeof url !== 'string' || !bucket) return null;
  try {
    const u = new URL(url);
    if (u.hostname === 'firebasestorage.googleapis.com') {
      const m = u.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
      if (m && m[1] === bucket) return decodeURIComponent(m[2]);
    }
    if (u.hostname === 'storage.googleapis.com') {
      const prefix = `/${bucket}/`;
      if (u.pathname.startsWith(prefix)) return decodeURIComponent(u.pathname.slice(prefix.length));
    }
  } catch { /* not a URL */ }
  return null;
}

/** Walk any value and collect the storage paths referenced in it. */
export function collectStoragePaths(value, bucket, out = new Set(), depth = 0) {
  if (depth > 8 || value == null) return out;
  if (typeof value === 'string') {
    const p = storagePathFromUrl(value, bucket);
    if (p) out.add(p);
    else if (isVideoKey(value)) out.add(R2_PREFIX + value);
  } else if (Array.isArray(value)) {
    value.forEach((v) => collectStoragePaths(v, bucket, out, depth + 1));
  } else if (typeof value === 'object') {
    for (const k of Object.keys(value)) collectStoragePaths(value[k], bucket, out, depth + 1);
  }
  return out;
}
