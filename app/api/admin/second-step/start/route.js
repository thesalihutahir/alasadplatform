import { adminRoute } from '@/lib/admin/route';
import { startSecondStep } from '@/lib/admin/secondStep';

export const runtime = 'nodejs';

// Emails a 6-digit sign-in code to the signed-in Super Admin.
export async function POST(request) {
  return adminRoute(request, { secondStep: 'skip' }, async ({ deps, caller, ctx }) => startSecondStep(deps, caller, ctx));
}
