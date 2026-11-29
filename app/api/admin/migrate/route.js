import { adminRoute } from '@/lib/admin/route';
import { runMigration } from '@/lib/admin/maintenanceService';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Primary account only. Idempotent: safe to run more than once.
export async function POST(request) {
  return adminRoute(request, { capability: 'migrate', primaryOnly: true, recentAuth: true }, async ({ deps, caller, ctx }) =>
    runMigration(deps, caller, ctx));
}
