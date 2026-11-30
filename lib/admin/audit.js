// Builds trustworthy audit entries. Only the server writes them; the actor
// comes from a verified ID token + the stored admin record, never from the client.

const trim = (v, n) => (typeof v === 'string' && v.length > n ? `${v.slice(0, n)}…` : v);

export const AUDIT_CATEGORIES = ['auth', 'content', 'media', 'admin', 'settings', 'finance', 'security', 'system'];

export function buildAudit(deps, { actor, action, category, outcome = 'success', entity = {}, summary = '', changes, reason, ctx = {} }) {
  const entry = {
    createdAt: deps.serverTimestamp(),
    actorUid: actor?.uid || 'system',
    actorEmail: actor?.email || '',
    actorName: actor?.displayName || actor?.email || 'System',
    actorRole: actor?.isPrimary ? 'primary' : (actor?.role || 'system'),
    action,
    category: category || action.split('.')[0],
    outcome, // success | denied | failed
    entityType: entity.type || '',
    entityId: entity.id || '',
    entityTitle: trim(entity.title || '', 160),
    entityPath: entity.path || '',
    summary: trim(summary, 300),
    ip: ctx.ip || '',
    userAgent: trim(ctx.ua || '', 200),
  };
  if (changes && Object.keys(changes).length) entry.changes = changes;
  if (reason) entry.reason = trim(reason, 300);
  return entry;
}

/** Standalone (non-batched) audit write. Never throws; logging must not break the request. */
export async function writeAudit(deps, params) {
  try {
    await deps.db.collection('audit_logs').add(buildAudit(deps, params));
  } catch (err) {
    console.error('Audit write failed:', err?.message || err);
  }
}

export function requestContext(request) {
  const fwd = request.headers.get('x-forwarded-for') || '';
  return {
    ip: fwd.split(',')[0].trim() || request.headers.get('x-real-ip') || '',
    ua: request.headers.get('user-agent') || '',
    origin: request.headers.get('origin') || new URL(request.url).origin,
  };
}
