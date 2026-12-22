import { adminRoute, readJson } from '@/lib/admin/route';
import { getState, patchState } from '@/lib/live/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Live control: both phones poll GET every ~2 s while live and redraw when rev changes.
export async function GET(request) {
  return adminRoute(request, {}, async ({ deps, caller }) => getState(deps, caller));
}

// { patch: { title?, logo?: { show }, lowerThird?: { show?, name?, topic?, lang? } }, baseRev? }
export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, {}, async ({ deps, caller, ctx }) => patchState(deps, caller, body, ctx));
}
