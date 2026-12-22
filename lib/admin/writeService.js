import { ApiError } from './errors';
import { buildAudit, writeAudit } from './audit';
import { can } from '../permissions';
import { collectionConfig, COUNTER_FIELDS, MAX_REVISIONS } from './collections';
import { cleanPayload, diffFields, ValidationError } from './sanitize';
import { collectStoragePaths, R2_PREFIX } from './storageRefs';
import { SETTINGS_VALIDATORS } from './settingsValidators';

const SETTINGS_ID_RE = /^[a-z0-9_]{2,40}$/;
const MAX_OPS = 120;
const MAX_CHILDREN = 200;
const MEDIA = new Set(['audios', 'videos', 'podcasts', 'ebooks', 'gallery_photos', 'gallery_albums', 'audio_series', 'video_playlists', 'podcast_shows', 'ebook_collections']);

export function categoryOf(col, cfg) {
  if (cfg.settings) return 'settings';
  if (col === 'donations' || col === 'donation_funds') return 'finance';
  return MEDIA.has(col) ? 'media' : 'content';
}

export function titleOf(cfg, data = {}) {
  return String((cfg.titleField && data[cfg.titleField]) || data.title || data.name || data.headline || '').slice(0, 160);
}

const actorRef = (c) => ({ uid: c.uid, name: c.displayName || c.email });

function parsePath(path) {
  if (typeof path !== 'string') throw new ApiError(400, 'bad_path', 'Invalid path.');
  const parts = path.split('/').filter(Boolean);
  if (parts.length < 1 || parts.length > 2) throw new ApiError(400, 'bad_path', 'Invalid path.');
  return { col: parts[0], id: parts[1] || null };
}

async function resolveRelations(deps, cfg, data) {
  for (const rel of cfg.relations || []) {
    if (!(rel.field in data)) continue;
    const title = String(data[rel.field] || '').trim();
    if (!title) { data[rel.idField] = ''; continue; }
    const q = await deps.db.collection(rel.parent).where('title', '==', title).limit(1).get();
    data[rel.idField] = q.empty ? '' : q.docs[0].id;
  }
}

function stripForRevision(data) {
  const out = { ...data };
  COUNTER_FIELDS.forEach((k) => delete out[k]);
  return out;
}

function addRevision(deps, batch, col, id, before, caller, action) {
  const ref = deps.db.collection(col).doc(id).collection('revisions').doc();
  batch.set(ref, { savedAt: deps.serverTimestamp(), savedBy: actorRef(caller), action, data: stripForRevision(before) });
}

async function pruneRevisions(deps, col, id) {
  try {
    const snap = await deps.db.collection(col).doc(id).collection('revisions').orderBy('savedAt', 'desc').get();
    const extra = snap.docs.slice(MAX_REVISIONS);
    if (!extra.length) return;
    const b = deps.db.batch();
    extra.forEach((d) => b.delete(d.ref));
    await b.commit();
  } catch (e) { console.error('Revision prune failed:', e?.message || e); }
}

/** Remove Storage objects (best effort; failures are reported, never thrown). */
export async function deleteStoragePaths(deps, paths) {
  let deleted = 0;
  for (const p of paths) {
    try {
      if (p.startsWith(R2_PREFIX)) await deps.videos.remove(p.slice(R2_PREFIX.length));
      else await deps.bucket.file(p).delete({ ignoreNotFound: true });
      deleted += 1;
    }
    catch (e) { console.error('Storage delete failed:', p, e?.message || e); }
  }
  return deleted;
}

export async function collectDocFiles(deps, ref) {
  const paths = new Set();
  const snap = await ref.get();
  if (snap.exists) collectStoragePaths(snap.data(), deps.bucketName, paths);
  try {
    const revs = await ref.collection('revisions').get();
    revs.docs.forEach((d) => collectStoragePaths(d.data(), deps.bucketName, paths));
  } catch { /* no revisions */ }
  return [...paths];
}

/**
 * Execute a list of admin write operations atomically.
 * ops: [{ op: 'create'|'update'|'delete'|'set'|'restoreRevision', path, data?, revisionId? }]
 */
export async function executeWrite(deps, caller, ops, ctx) {
  if (!Array.isArray(ops) || !ops.length) throw new ApiError(400, 'bad_request', 'Nothing to save.');
  if (ops.length > MAX_OPS) throw new ApiError(400, 'too_many', 'Too many changes in one request.');

  const batch = deps.db.batch();
  const results = [];
  const afterCommit = []; // hard-delete cleanups
  const revisionTargets = [];
  let batchOps = 0;

  for (const op of ops) {
    const verb = op?.op;
    const { col, id: pathId } = parsePath(op?.path);
    const cfg = collectionConfig(col);
    if (!cfg) throw new ApiError(403, 'forbidden_collection', 'That data cannot be changed from the admin panel.');
    if (col === 'general_settings' && pathId === 'live') throw new ApiError(403, 'forbidden', 'The live status is changed only by Go live in the Admin app.');

    if (!can(caller, cfg.cap)) {
      await writeAudit(deps, { actor: caller, action: `security.denied.${col}.${verb}`, category: 'security', outcome: 'denied',
        entity: { type: col, id: pathId || '', path: op.path }, summary: `Attempted to ${verb} ${cfg.label || col} without permission`, ctx });
      throw new ApiError(403, 'forbidden', 'You do not have permission to perform this action.');
    }

    const category = categoryOf(col, cfg);
    const bumps = () => { batchOps += 1; if (batchOps > 450) throw new ApiError(400, 'too_many', 'Too many linked records changed at once.'); };

    // ------------------------------------------------------------ SET (settings)
    if (verb === 'set') {
      if (!cfg.settings) throw new ApiError(400, 'bad_op', 'This item cannot be replaced.');
      if (!pathId || !SETTINGS_ID_RE.test(pathId)) throw new ApiError(400, 'bad_path', 'Invalid setting name.');
      const { data } = cleanPayload(cfg, op.data, { mode: 'update', serverValue: deps.serverTimestamp });
      if (col === 'general_settings' && SETTINGS_VALIDATORS[pathId]) SETTINGS_VALIDATORS[pathId](data);
      const ref = deps.db.collection(col).doc(pathId);
      const prev = await ref.get();
      const before = prev.exists ? prev.data() : {};
      batch.set(ref, { ...data, updatedAt: deps.serverTimestamp(), updatedBy: actorRef(caller) }, op.merge ? { merge: true } : undefined);
      bumps();
      batch.set(deps.db.collection('audit_logs').doc(), buildAudit(deps, {
        actor: caller, action: `${category}.${col}.${pathId}.update`, category,
        entity: { type: col, id: pathId, title: pathId, path: `${col}/${pathId}` },
        summary: `Updated site setting "${pathId.replace(/_/g, ' ')}"`, changes: diffFields(before, data), ctx }));
      bumps();
      results.push({ path: `${col}/${pathId}`, id: pathId, op: verb });
      continue;
    }

    // ---------------------------------------------------------------- CREATE
    if (verb === 'create') {
      if (pathId) throw new ApiError(400, 'bad_path', 'Creating requires a collection path.');
      if (cfg.settings || ['donations', 'volunteers', 'partners', 'contact_messages', 'newsletter_subscribers'].includes(col)) {
        throw new ApiError(400, 'bad_op', 'This record cannot be created from the admin panel.');
      }
      const { data } = cleanPayload(cfg, op.data, { mode: 'create', serverValue: deps.serverTimestamp });
      await resolveRelations(deps, cfg, data);
      if (cfg.publishState) {
        if (!data.status) data.status = 'Published';
        if (data.status === 'Published') data.publishedAt = deps.serverTimestamp();
      }
      const ref = deps.db.collection(col).doc();
      batch.set(ref, { ...data, createdAt: deps.serverTimestamp(), createdBy: actorRef(caller),
        updatedAt: deps.serverTimestamp(), updatedBy: actorRef(caller) });
      bumps();
      const title = titleOf(cfg, data);
      batch.set(deps.db.collection('audit_logs').doc(), buildAudit(deps, {
        actor: caller, action: `${category}.${col}.create`, category,
        entity: { type: col, id: ref.id, title, path: `${col}/${ref.id}` },
        summary: `Created ${cfg.label}${title ? ` "${title}"` : ''}${cfg.publishState ? ` (${data.status})` : ''}`, ctx }));
      bumps();
      results.push({ path: `${col}/${ref.id}`, id: ref.id, op: verb });
      continue;
    }

    if (!pathId) throw new ApiError(400, 'bad_path', 'An item id is required.');
    const ref = deps.db.collection(col).doc(pathId);
    const snap = await ref.get();
    if (!snap.exists) throw new ApiError(404, 'not_found', 'That item no longer exists.');
    const before = snap.data();
    const title = titleOf(cfg, before);

    // ---------------------------------------------------------------- UPDATE
    if (verb === 'update') {
      if (before.trashed) throw new ApiError(409, 'trashed', 'This item is in the Trash. Restore it before editing.');
      const { data } = cleanPayload(cfg, op.data, { mode: 'update', serverValue: deps.serverTimestamp });
      await resolveRelations(deps, cfg, data);
      if (cfg.publishState && data.status === 'Published' && before.status !== 'Published') {
        data.publishedAt = deps.serverTimestamp();
      }
      if (cfg.revisions) { addRevision(deps, batch, col, pathId, before, caller, 'update'); bumps(); revisionTargets.push([col, pathId]); }
      batch.update(ref, { ...data, updatedAt: deps.serverTimestamp(), updatedBy: actorRef(caller) });
      bumps();

      // Keep linked records consistent when a parent is renamed.
      const newTitle = cfg.titleField && cfg.titleField in data ? data[cfg.titleField] : null;
      if (cfg.children && newTitle != null && newTitle !== before[cfg.titleField]) {
        for (const child of cfg.children) {
          const kids = await deps.db.collection(child.collection).where(child.field, '==', before[cfg.titleField]).limit(MAX_CHILDREN + 1).get();
          if (kids.size > MAX_CHILDREN) throw new ApiError(400, 'too_many', 'Too many linked items to rename at once.');
          kids.docs.forEach((k) => { batch.update(k.ref, { [child.field]: newTitle, [child.idField]: pathId }); bumps(); });
        }
      }
      const changes = diffFields(before, data);
      batch.set(deps.db.collection('audit_logs').doc(), buildAudit(deps, {
        actor: caller, action: `${category}.${col}.update`, category, changes,
        entity: { type: col, id: pathId, title: titleOf(cfg, { ...before, ...data }), path: `${col}/${pathId}` },
        summary: `Edited ${cfg.label}${title ? ` "${title}"` : ''}${Object.keys(changes).length ? ` (${Object.keys(changes).slice(0, 6).join(', ')})` : ''}`, ctx }));
      bumps();
      results.push({ path: `${col}/${pathId}`, id: pathId, op: verb });
      continue;
    }

    // ---------------------------------------------------------------- DELETE
    if (verb === 'delete') {
      if (cfg.noDelete) throw new ApiError(405, 'no_delete', 'This record cannot be deleted. Mark it as voided instead.');
      if (cfg.trash) {
        if (before.trashed) { results.push({ path: `${col}/${pathId}`, id: pathId, op: verb }); continue; }
        if (cfg.revisions) { addRevision(deps, batch, col, pathId, before, caller, 'trash'); bumps(); revisionTargets.push([col, pathId]); }
        const patch = { trashed: true, trashedAt: deps.serverTimestamp(), trashedBy: actorRef(caller),
          updatedAt: deps.serverTimestamp(), updatedBy: actorRef(caller) };
        if (cfg.publishState) { patch.statusBeforeTrash = before.status || 'Published'; patch.status = 'Trashed'; }
        batch.update(ref, patch);
        bumps();
        batch.set(deps.db.collection('audit_logs').doc(), buildAudit(deps, {
          actor: caller, action: `${category}.${col}.trash`, category,
          entity: { type: col, id: pathId, title, path: `${col}/${pathId}` },
          summary: `Moved ${cfg.label}${title ? ` "${title}"` : ''} to Trash`, ctx }));
        bumps();
      } else {
        batch.delete(ref);
        bumps();
        batch.set(deps.db.collection('audit_logs').doc(), buildAudit(deps, {
          actor: caller, action: `${category}.${col}.delete`, category,
          entity: { type: col, id: pathId, title, path: `${col}/${pathId}` },
          summary: `Permanently deleted ${cfg.label}${title ? ` "${title}"` : ''}`, ctx }));
        bumps();
        afterCommit.push(async () => {
          const files = [...collectStoragePaths(before, deps.bucketName)];
          await deleteStoragePaths(deps, files);
          try { await deps.db.recursiveDelete(ref); } catch { /* ignore */ }
        });
      }
      results.push({ path: `${col}/${pathId}`, id: pathId, op: verb });
      continue;
    }

    // ------------------------------------------------------- RESTORE REVISION
    if (verb === 'restoreRevision') {
      if (!cfg.revisions) throw new ApiError(400, 'bad_op', 'No version history for this item.');
      if (before.trashed) throw new ApiError(409, 'trashed', 'Restore the item from Trash first.');
      const rev = await ref.collection('revisions').doc(String(op.revisionId || '')).get();
      if (!rev.exists) throw new ApiError(404, 'not_found', 'That version no longer exists.');
      const old = rev.data().data || {};
      const skip = new Set(['status', 'publishAt', 'publishedAt', 'trashed', 'trashedAt', 'trashedBy', 'statusBeforeTrash',
        'createdAt', 'createdBy', 'updatedAt', 'updatedBy', ...COUNTER_FIELDS]);
      const restored = {};
      Object.keys(old).forEach((k) => { if (!skip.has(k)) restored[k] = old[k]; });
      addRevision(deps, batch, col, pathId, before, caller, 'restore'); bumps(); revisionTargets.push([col, pathId]);
      batch.update(ref, { ...restored, updatedAt: deps.serverTimestamp(), updatedBy: actorRef(caller) });
      bumps();
      batch.set(deps.db.collection('audit_logs').doc(), buildAudit(deps, {
        actor: caller, action: `${category}.${col}.restore_version`, category,
        entity: { type: col, id: pathId, title, path: `${col}/${pathId}` },
        summary: `Restored an earlier version of ${cfg.label}${title ? ` "${title}"` : ''}`, ctx }));
      bumps();
      results.push({ path: `${col}/${pathId}`, id: pathId, op: verb });
      continue;
    }

    throw new ApiError(400, 'bad_op', 'Unknown operation.');
  }

  try {
    await batch.commit();
  } catch (err) {
    await writeAudit(deps, { actor: caller, action: 'system.write_failed', category: 'system', outcome: 'failed',
      summary: 'A save failed unexpectedly', reason: String(err?.message || err).slice(0, 200), ctx });
    throw new ApiError(500, 'write_failed', 'The change could not be saved. Please try again.');
  }
  for (const [c, i] of revisionTargets) await pruneRevisions(deps, c, i);
  for (const fn of afterCommit) await fn();
  return { ok: true, results };
}

export { ValidationError };
