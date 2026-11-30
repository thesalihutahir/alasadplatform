import { ApiError } from './errors';
import { buildAudit } from './audit';
import { can } from '../permissions';
import { COLLECTIONS, collectionConfig, TRASH_DAYS } from './collections';
import { categoryOf, titleOf, collectDocFiles, deleteStoragePaths } from './writeService';

const DAY = 24 * 60 * 60 * 1000;
const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : t instanceof Date ? t.getTime() : Number(t) || 0);
const trashCols = () => Object.keys(COLLECTIONS).filter((c) => COLLECTIONS[c].trash);

export async function listTrash(deps) {
  const items = [];
  const snaps = await Promise.all(trashCols().map(async (col) => [col, await deps.db.collection(col).where('trashed', '==', true).get()]));
  for (const [col, snap] of snaps) {
    const cfg = COLLECTIONS[col];
    snap.docs.forEach((d) => {
      const data = d.data();
      const trashedAt = ms(data.trashedAt);
      items.push({
        path: `${col}/${d.id}`, collection: col, id: d.id, label: cfg.label, title: titleOf(cfg, data) || '(untitled)',
        trashedAt, trashedBy: data.trashedBy?.name || '',
        daysLeft: Math.max(0, Math.ceil((trashedAt + TRASH_DAYS * DAY - deps.now().getTime()) / DAY)),
      });
    });
  }
  items.sort((a, b) => b.trashedAt - a.trashedAt);
  return { ok: true, items };
}

export async function restoreItem(deps, caller, path, ctx) {
  const [col, id] = String(path || '').split('/');
  const cfg = collectionConfig(col);
  if (!cfg || !cfg.trash || !id) throw new ApiError(400, 'bad_path', 'Invalid item.');
  if (!can(caller, 'trash.restore') || !can(caller, cfg.cap)) throw new ApiError(403, 'forbidden', 'You do not have permission to perform this action.');
  const ref = deps.db.collection(col).doc(id);
  const snap = await ref.get();
  if (!snap.exists || !snap.data().trashed) throw new ApiError(404, 'not_found', 'That item is not in the Trash.');
  const data = snap.data();
  const patch = {
    trashed: deps.deleteField(), trashedAt: deps.deleteField(), trashedBy: deps.deleteField(), statusBeforeTrash: deps.deleteField(),
    updatedAt: deps.serverTimestamp(), updatedBy: { uid: caller.uid, name: caller.displayName || caller.email },
  };
  if (cfg.publishState) patch.status = data.statusBeforeTrash || 'Draft';
  const batch = deps.db.batch();
  batch.update(ref, patch);
  const title = titleOf(cfg, data);
  batch.set(deps.db.collection('audit_logs').doc(), buildAudit(deps, {
    actor: caller, action: `${categoryOf(col, cfg)}.${col}.restore`, category: categoryOf(col, cfg),
    entity: { type: col, id, title, path }, summary: `Restored ${cfg.label}${title ? ` "${title}"` : ''} from Trash`, ctx }));
  await batch.commit();
  return { ok: true };
}

async function purgeOne(deps, actor, col, id, ctx, reason) {
  const cfg = COLLECTIONS[col];
  const ref = deps.db.collection(col).doc(id);
  const snap = await ref.get();
  if (!snap.exists) return false;
  const title = titleOf(cfg, snap.data());
  const files = await collectDocFiles(deps, ref);
  await deps.db.collection('audit_logs').add(buildAudit(deps, {
    actor, action: `${categoryOf(col, cfg)}.${col}.purge`, category: categoryOf(col, cfg),
    entity: { type: col, id, title, path: `${col}/${id}` },
    summary: `Permanently deleted ${cfg.label}${title ? ` "${title}"` : ''}${reason ? ` (${reason})` : ''}; ${files.length} file(s) removed`, ctx }));
  await deleteStoragePaths(deps, files);
  await deps.db.recursiveDelete(ref); // also removes comments + version history
  return true;
}

export async function purgeItem(deps, caller, path, ctx) {
  const [col, id] = String(path || '').split('/');
  const cfg = collectionConfig(col);
  if (!cfg || !cfg.trash || !id) throw new ApiError(400, 'bad_path', 'Invalid item.');
  if (!can(caller, 'trash.purge')) throw new ApiError(403, 'forbidden', 'Only Super Admins can permanently delete items.');
  const snap = await deps.db.collection(col).doc(id).get();
  if (!snap.exists || !snap.data().trashed) throw new ApiError(409, 'not_trashed', 'Only items in the Trash can be permanently deleted.');
  await purgeOne(deps, caller, col, id, ctx);
  return { ok: true };
}

/** Super Admin: empty everything in the Trash. */
export async function emptyTrash(deps, caller, ctx) {
  if (!can(caller, 'trash.purge')) throw new ApiError(403, 'forbidden', 'Only Super Admins can permanently delete items.');
  const { items } = await listTrash(deps);
  let n = 0;
  for (const it of items) if (await purgeOne(deps, caller, it.collection, it.id, ctx, 'trash emptied')) n += 1;
  return { ok: true, purged: n };
}

/** Anyone signed in can trigger this; it only removes items older than the retention period. */
export async function purgeExpired(deps, ctx = {}) {
  const system = { uid: 'system', email: '', displayName: 'System', role: 'system' };
  const cutoff = deps.now().getTime() - TRASH_DAYS * DAY;
  let n = 0;
  for (const col of trashCols()) {
    const snap = await deps.db.collection(col).where('trashed', '==', true).get();
    for (const d of snap.docs) {
      if (ms(d.data().trashedAt) && ms(d.data().trashedAt) < cutoff) {
        if (await purgeOne(deps, system, col, d.id, ctx, `Trash older than ${TRASH_DAYS} days`)) n += 1;
      }
    }
  }
  return { ok: true, purged: n };
}
