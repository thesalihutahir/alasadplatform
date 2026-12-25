import { adminRoute, readJson } from '@/lib/admin/route';
import { recordLogin } from '@/lib/admin/usersService';
import { writeAudit } from '@/lib/admin/audit';
import { forgetDevice } from '@/lib/admin/secondStep';

export const runtime = 'nodejs';

// Called right after sign-in (and on page load) to confirm the account is a valid
// administrator, activate accepted invitations, and record the login.
export async function POST(request) {
  const body = await readJson(request);
  // Two-step sign-in is reported, not enforced, here: the dashboard then asks for the emailed code.
  return adminRoute(request, { allowInvited: true, secondStep: 'report' }, async ({ deps, caller, ctx, secondStep }) => {
    let profile = caller;
    if (body.event === 'login') profile = await recordLogin(deps, caller, ctx);
    if (body.event === 'logout') {
      await forgetDevice(deps, caller, request).catch(() => {});
      await writeAudit(deps, { actor: caller, action: 'auth.logout', category: 'auth', summary: 'Signed out', ctx });
    }
    return { ok: true, secondStep: secondStep.required && !secondStep.ok ? 'needed' : 'ok', user: {
      uid: profile.uid, email: profile.email, displayName: profile.displayName, photoURL: profile.photoURL,
      role: profile.role, status: profile.status, isPrimary: profile.isPrimary,
    } };
  });
}
