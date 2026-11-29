import { can } from '../permissions';

const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : t instanceof Date ? t.getTime() : Number(t) || 0);

function shape(d) {
  const x = d.data();
  return { id: d.id, ...x, createdAt: ms(x.createdAt) };
}

/**
 * Audit listing. No composite indexes needed: Super Admins scan the newest entries
 * by time and filter in memory; other admins read only their own entries.
 * params: { category, outcome, actor, entityType, q, from, to, cursor, pageSize }
 */
export async function listAudit(deps, caller, params = {}) {
  const pageSize = Math.min(Math.max(parseInt(params.pageSize, 10) || 25, 5), 100);
  const match = (e) =>
    (!params.category || e.category === params.category) &&
    (!params.outcome || e.outcome === params.outcome) &&
    (!params.actor || e.actorUid === params.actor) &&
    (!params.entityType || e.entityType === params.entityType) &&
    (!params.from || e.createdAt >= Number(params.from)) &&
    (!params.to || e.createdAt <= Number(params.to)) &&
    (!params.q || `${e.summary} ${e.entityTitle} ${e.actorName} ${e.actorEmail} ${e.action}`.toLowerCase().includes(String(params.q).toLowerCase()));

  if (!can(caller, 'audit.read')) {
    // Own activity only
    const snap = await deps.db.collection('audit_logs').where('actorUid', '==', caller.uid).get();
    const all = snap.docs.map(shape).filter(match).sort((a, b) => b.createdAt - a.createdAt);
    const start = Number(params.cursor) || 0;
    const entries = all.slice(start, start + pageSize);
    return { ok: true, entries, nextCursor: start + pageSize < all.length ? String(start + pageSize) : null, scope: 'own' };
  }

  const entries = [];
  let last = params.cursor ? Number(params.cursor) : null;
  let scanned = 0;
  let exhausted = false;
  while (entries.length < pageSize && scanned < 1500 && !exhausted) {
    let q = deps.db.collection('audit_logs').orderBy('createdAt', 'desc');
    if (last) q = q.where('createdAt', '<', new Date(last));
    const snap = await q.limit(250).get();
    if (snap.empty) { exhausted = true; break; }
    for (const d of snap.docs) {
      const e = shape(d);
      last = e.createdAt || last;
      scanned += 1;
      if (match(e)) { entries.push(e); if (entries.length >= pageSize) break; }
    }
    if (snap.size < 250) exhausted = true;
  }
  const more = entries.length >= pageSize || !exhausted;
  return { ok: true, entries, nextCursor: more && last ? String(last) : null, scope: 'all' };
}
