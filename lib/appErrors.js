import { ApiError } from './admin/errors';
import { ROLE } from './roles';

/**
 * Short error reports from the two apps (POST /api/app-error). No personal data: app, version, Android version,
 * message and stack only. Stored server-only in app_errors and deleted after 90 days.
 */
export const KEEP_DAYS = 90;
const COL = (db) => db.collection('app_errors');
const s = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max) : '');
// Strip anything that looks like an email address or a long number (phone) from what the app sent.
const scrub = (t) => t.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email]').replace(/\+?\d[\d\s-]{8,}\d/g, '[number]');

export function cleanReport(body) {
  const app = body?.app === 'admin' ? 'admin' : body?.app === 'public' ? 'public' : '';
  const message = scrub(s(body?.message, 500));
  if (!app || !message) throw new ApiError(400, 'invalid', 'app and message are required.');
  return {
    app, message,
    version: s(body.version, 40), android: s(String(body.android ?? ''), 20), platform: s(body.platform, 20) || 'android',
    stack: scrub(s(body.stack, 4000)),
  };
}

export async function saveReport(deps, body) {
  const r = cleanReport(body);
  const now = deps.now();
  await COL(deps.db).add({ ...r, createdAt: now, expiresAt: new Date(now.getTime() + KEEP_DAYS * 86400_000) });
  return { ok: true };
}

export async function purgeOld(deps) {
  const old = await COL(deps.db).where('expiresAt', '<', deps.now()).limit(300).get();
  await Promise.all(old.docs.map((d) => d.ref.delete()));
  return old.size;
}

/** Super Admins: newest reports, grouped by message so repeats show as one line with a count. */
export async function listReports(deps, caller) {
  if (caller?.role !== ROLE.SUPER) throw new ApiError(403, 'forbidden', 'Only Super Admins can see app problem reports.');
  await purgeOld(deps).catch(() => {});
  const snap = await COL(deps.db).orderBy('createdAt', 'desc').limit(300).get();
  const groups = new Map();
  for (const d of snap.docs) {
    const r = d.data();
    const at = r.createdAt?.toDate ? r.createdAt.toDate().getTime() : new Date(r.createdAt).getTime();
    const key = `${r.app}|${r.message}`;
    const g = groups.get(key);
    if (g) { g.count += 1; g.versions.add(r.version); continue; }
    groups.set(key, { id: d.id, app: r.app, message: r.message, stack: r.stack, version: r.version, android: r.android, platform: r.platform, lastAt: at, count: 1, versions: new Set([r.version]) });
  }
  return { ok: true, keepDays: KEEP_DAYS, reports: [...groups.values()].map((g) => ({ ...g, versions: [...g.versions].filter(Boolean) })) };
}

export async function clearReports(deps, caller) {
  if (caller?.role !== ROLE.SUPER) throw new ApiError(403, 'forbidden', 'Only Super Admins can clear app problem reports.');
  const snap = await COL(deps.db).limit(500).get();
  await Promise.all(snap.docs.map((d) => d.ref.delete()));
  return { ok: true, removed: snap.size };
}
