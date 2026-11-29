import { ApiError } from '@/lib/admin/errors';
import { adminRoute, readJson } from '@/lib/admin/route';
import { listTrash, restoreItem, purgeItem, emptyTrash, purgeExpired } from '@/lib/admin/trashService';

export const runtime = 'nodejs';

export async function GET(request) {
  return adminRoute(request, { capability: 'trash.restore' }, async ({ deps }) => {
    await purgeExpired(deps).catch(() => {}); // lazy 30-day cleanup
    return listTrash(deps);
  });
}

export async function POST(request) {
  const body = await readJson(request);
  const sensitive = body.action === 'purge' || body.action === 'empty';
  return adminRoute(request, { capability: sensitive ? 'trash.purge' : 'trash.restore', recentAuth: sensitive }, async ({ deps, caller, ctx }) => {
    if (body.action === 'restore') return restoreItem(deps, caller, body.path, ctx);
    if (body.action === 'purge') return purgeItem(deps, caller, body.path, ctx);
    if (body.action === 'empty') return emptyTrash(deps, caller, ctx);
    throw new ApiError(400, 'bad_action', 'Unknown action.');
  });
}
