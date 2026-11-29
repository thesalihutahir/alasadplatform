import { ApiError } from '@/lib/admin/errors';
import { adminRoute, readJson } from '@/lib/admin/route';
import { scanStorage, deleteOrphans } from '@/lib/admin/maintenanceService';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request) {
  return adminRoute(request, { capability: 'storage.health' }, async ({ deps }) => scanStorage(deps));
}

export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, { capability: 'storage.health', recentAuth: true }, async ({ deps, caller, ctx }) => {
    if (body.action !== 'delete') throw new ApiError(400, 'bad_action', 'Unknown action.');
    return deleteOrphans(deps, caller, body.paths, ctx);
  });
}
