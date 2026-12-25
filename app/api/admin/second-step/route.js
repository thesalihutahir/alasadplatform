import { adminRoute, readJson } from '@/lib/admin/route';
import { secondStepOverview, updateSecondStep } from '@/lib/admin/secondStep';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Two-step sign-in: on/off and this admin's trusted devices.
export async function GET(request) {
  return adminRoute(request, { secondStep: 'report' }, async ({ deps, caller }) => secondStepOverview(deps, caller, request));
}

// { enabled } needs a recent password; { removeDevice: id } removes one of your own devices.
export async function PUT(request) {
  const body = await readJson(request);
  return adminRoute(request, { recentAuth: typeof body.enabled === 'boolean', secondStep: body.enabled === true ? 'report' : 'enforce' },
    async ({ deps, caller, ctx }) => updateSecondStep(deps, caller, body, request, ctx));
}
