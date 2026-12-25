import { adminRoute } from '@/lib/admin/route';
import { ApiError } from '@/lib/admin/errors';
import { ROLE } from '@/lib/roles';
import { webPushConfigured } from '@/lib/push/webPush';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Super Admins: whether the iPhone notification keys are on the hosting, and the public half (safe to show).
export async function GET(request) {
  return adminRoute(request, {}, async ({ caller }) => {
    if (caller?.role !== ROLE.SUPER) throw new ApiError(403, 'forbidden', 'Only Super Admins can see this.');
    return { ok: true, configured: webPushConfigured(), publicKey: process.env.WEB_PUSH_PUBLIC_KEY || '', subjectSet: Boolean(process.env.WEB_PUSH_SUBJECT) };
  });
}
