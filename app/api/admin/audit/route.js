import { adminRoute } from '@/lib/admin/route';
import { listAudit } from '@/lib/admin/auditQuery';

export const runtime = 'nodejs';

export async function GET(request) {
  return adminRoute(request, { capability: 'audit.own' }, async ({ deps, caller }) => {
    const params = Object.fromEntries(new URL(request.url).searchParams.entries());
    return listAudit(deps, caller, params);
  });
}
