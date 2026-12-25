import { adminRoute, readJson } from '@/lib/admin/route';
import { sendToApps } from '@/lib/push/sendToApps';
import { sendPush, listPushes } from '@/lib/push/service';

export const runtime = 'nodejs';

// App notifications: list what was sent, and send a new one.
export async function GET(request) {
  return adminRoute(request, { capability: 'push.send' }, async ({ deps }) => listPushes(deps));
}

export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, { capability: 'push.send' }, async ({ deps, caller, ctx }) => {
    return sendPush({ ...deps, sendPush: sendToApps }, caller, body, ctx);
  });
}
