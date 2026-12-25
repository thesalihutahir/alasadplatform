import { adminRoute } from '@/lib/admin/route';
import { socialStatus } from '@/lib/social/post';
import { socialDeps } from '@/lib/social/deps';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Which places can be posted to right now.
export async function GET(request) {
  return adminRoute(request, { capability: 'content.write' }, async ({ deps }) => socialStatus(socialDeps(deps)));
}
