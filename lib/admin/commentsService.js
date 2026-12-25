import { ApiError } from './errors';
import { buildAudit } from './audit';
import { collectionConfig } from './collections';
import { titleOf } from './writeService';

const PARENTS = ['podcasts', 'audios', 'ebooks', 'news', 'articles', 'research', 'videos'];
const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : Number(t) || 0);

/** Newest comments across the whole site (no composite index needed: sorted in memory). */
export async function listComments(deps) {
  const snap = await deps.db.collectionGroup('comments').limit(500).get();
  const rows = snap.docs
    .map((d) => {
      const parts = d.ref.path.split('/'); // col/id/comments/cid
      return { path: d.ref.path, parentCollection: parts[0], parentId: parts[1], id: d.id, ...d.data() };
    })
    .filter((r) => PARENTS.includes(r.parentCollection))
    .map((r) => ({ ...r, createdAt: ms(r.createdAt) || ms(r.createdAtClient) }))
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 150);

  const titles = new Map();
  for (const r of rows) {
    const key = `${r.parentCollection}/${r.parentId}`;
    if (titles.has(key)) continue;
    try {
      const p = await deps.db.collection(r.parentCollection).doc(r.parentId).get();
      titles.set(key, p.exists ? titleOf(collectionConfig(r.parentCollection) || {}, p.data()) : '(deleted item)');
    } catch { titles.set(key, ''); }
  }
  return {
    ok: true,
    comments: rows.map((r) => ({
      path: r.path, id: r.id, author: r.author || 'Anonymous', text: r.text || '', createdAt: r.createdAt,
      on: titles.get(`${r.parentCollection}/${r.parentId}`) || '', onType: r.parentCollection,
    })),
  };
}

export async function deleteComment(deps, caller, path, ctx) {
  const parts = String(path || '').split('/');
  if (parts.length !== 4 || parts[2] !== 'comments' || !PARENTS.includes(parts[0])) {
    throw new ApiError(400, 'bad_path', 'Invalid comment.');
  }
  const ref = deps.db.doc ? deps.db.doc(path) : deps.db.collection(parts[0]).doc(parts[1]).collection('comments').doc(parts[3]);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, 'not_found', 'That comment no longer exists.');
  const c = snap.data();
  await deps.db.collection('audit_logs').add(buildAudit(deps, {
    actor: caller, action: 'content.comments.delete', category: 'content',
    entity: { type: 'comment', id: parts[3], title: (c.text || '').slice(0, 80), path },
    summary: `Deleted a comment by ${c.author || 'Anonymous'}`, ctx,
  }));
  await ref.delete();
  return { ok: true };
}
