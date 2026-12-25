import { adminRoute, readJson } from '@/lib/admin/route';
import { verifySecondStep } from '@/lib/admin/secondStep';

export const runtime = 'nodejs';

// { code, deviceName } → { deviceToken }, sent afterwards as X-Admin-Device.
export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, { secondStep: 'skip' }, async ({ deps, caller, ctx }) => verifySecondStep(deps, caller, body, ctx));
}
