import { adminRoute, readJson } from '@/lib/admin/route';
import { registerAdminDevice, removeAdminDevice } from '@/lib/push/adminAlerts';

export const runtime = 'nodejs';

// The Admin app registers its phone here to get admin alerts (new messages, comments...).
// { action: 'register' | 'remove', token, platform }
export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, {}, async ({ deps, caller }) => (
    body.action === 'remove' ? removeAdminDevice(deps, caller, body) : registerAdminDevice(deps, caller, body)
  ));
}
