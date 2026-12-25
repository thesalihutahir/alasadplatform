import { getMessaging } from 'firebase-admin/messaging';
import { adminRoute, readJson } from '@/lib/admin/route';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { requireLiveCaller } from '@/lib/live/service';
import { saveSchedule } from '@/lib/live/schedule';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// The next planned live: { at, title, orientation, notify? } or { clear: true }. Whoever may go live.
export async function PUT(request) {
  const body = await readJson(request);
  return adminRoute(request, {}, async ({ deps, caller, ctx }) => {
    await requireLiveCaller(deps, caller);
    return saveSchedule({ ...deps, sendPush: async (message) => { getAdminDb(); return getMessaging().send(message); } }, caller, body, ctx);
  });
}
