import { ApiError } from '@/lib/admin/errors';
import { adminRoute } from '@/lib/admin/route';
import { collectionConfig } from '@/lib/admin/collections';
import { can } from '@/lib/permissions';

export const runtime = 'nodejs';
const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);

export async function GET(request) {
  return adminRoute(request, {}, async ({ deps, caller }) => {
    const path = new URL(request.url).searchParams.get('path') || '';
    const [col, id] = path.split('/');
    const cfg = collectionConfig(col);
    if (!cfg || !cfg.revisions || !id) throw new ApiError(400, 'bad_path', 'No version history for this item.');
    if (!can(caller, cfg.cap)) throw new ApiError(403, 'forbidden', 'You do not have permission to perform this action.');
    const snap = await deps.db.collection(col).doc(id).collection('revisions').orderBy('savedAt', 'desc').limit(20).get();
    const revisions = snap.docs.map((d) => {
      const x = d.data();
      const data = x.data || {};
      return { id: d.id, savedAt: ms(x.savedAt), savedBy: x.savedBy?.name || '', action: x.action,
        title: data[cfg.titleField] || data.title || '', status: data.status || '' };
    });
    return { ok: true, revisions };
  });
}
