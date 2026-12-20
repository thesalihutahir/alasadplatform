/**
 * Makes Firestore data safe to pass from a server component to a client component:
 * Timestamps become ISO strings (client code already does `x.toDate ? x.toDate() : new Date(x)`),
 * document references become their path, anything else non-plain is dropped.
 */
export function serialize(value) {
  if (value === null || value === undefined) return value ?? null;
  if (typeof value !== 'object') return typeof value === 'function' || typeof value === 'symbol' ? undefined : value;
  if (typeof value.toDate === 'function') {
    try { return value.toDate().toISOString(); } catch { return null; }
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (typeof value.path === 'string' && typeof value.id === 'string' && value.firestore) return value.path;
  if (typeof value.latitude === 'number' && typeof value.longitude === 'number') return { latitude: value.latitude, longitude: value.longitude };
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return undefined;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    const s = serialize(v);
    if (s !== undefined) out[k] = s;
  }
  return out;
}
