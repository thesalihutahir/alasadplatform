import { adminRoute, readJson } from '@/lib/admin/route';
import { liveOverview, updateConfig } from '@/lib/live/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Going live on Facebook from the Admin app. Super Admins, plus the admins they allow.
// ?withKey=1 returns the stream key (logged each time); the app keeps it in memory only.
export async function GET(request) {
  const withKey = new URL(request.url).searchParams.get('withKey') === '1';
  return adminRoute(request, {}, async ({ deps, caller, ctx }) => liveOverview(deps, caller, { withKey }, ctx));
}

// Super Admin: { key?, server?, speakers?, allowed? }
export async function PUT(request) {
  const body = await readJson(request);
  return adminRoute(request, {}, async ({ deps, caller, ctx }) => updateConfig(deps, caller, body, ctx));
}
