import { adminRoute } from '@/lib/admin/route';
import { dashboardStats, publishDue } from '@/lib/admin/maintenanceService';
import { purgeExpired } from '@/lib/admin/trashService';
import { can } from '@/lib/permissions';

export const runtime = 'nodejs';

export async function GET(request) {
  return adminRoute(request, {}, async ({ deps, caller }) => {
    // Housekeeping runs alongside the statistics (scheduled publishing + 30-day trash expiry).
    const [stats] = await Promise.all([
      dashboardStats(deps),
      publishDue(deps).catch(() => {}),
      purgeExpired(deps).catch(() => {}),
    ]);
    // Finance figures are never sent to non-Super admins.
    if (!can(caller, 'finance.read')) { delete stats.donations; delete stats.donation_funds; }
    return { ok: true, stats };
  });
}
