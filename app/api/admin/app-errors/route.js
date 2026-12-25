import { adminRoute } from '@/lib/admin/route';
import { listReports, clearReports } from '@/lib/appErrors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  return adminRoute(request, {}, async ({ deps, caller }) => listReports(deps, caller));
}

export async function POST(request) { // { action: 'clear' }
  return adminRoute(request, {}, async ({ deps, caller }) => clearReports(deps, caller));
}
