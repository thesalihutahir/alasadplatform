import { getMessaging } from 'firebase-admin/messaging';
import { adminRoute, readJson } from '@/lib/admin/route';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { sendPush, listPushes } from '@/lib/push/service';

export const runtime = 'nodejs';

// App notifications: list what was sent, and send a new one.
export async function GET(request) {
  return adminRoute(request, { capability: 'push.send' }, async ({ deps }) => listPushes(deps));
}

export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, { capability: 'push.send' }, async ({ deps, caller, ctx }) => {
    getAdminDb(); // makes sure the Admin app is initialised before messaging is used
    return sendPush({ ...deps, sendPush: (message) => getMessaging().send(message) }, caller, body, ctx);
  });
}
