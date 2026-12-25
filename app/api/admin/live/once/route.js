import { adminRoute, readJson } from '@/lib/admin/route';
import { setSessionTargets } from '@/lib/live/service';

export const runtime = 'nodejs';

// { instagram?: {server, key}, tiktok?: {server, key} } — this live's keys, typed on the Go live screen.
export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, {}, async ({ deps, caller, ctx }) => setSessionTargets(deps, caller, body, ctx));
}
