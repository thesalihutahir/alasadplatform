import { adminRoute, readJson } from '@/lib/admin/route';
import { recordLogin } from '@/lib/admin/usersService';
import { writeAudit } from '@/lib/admin/audit';

export const runtime = 'nodejs';

// Called right after sign-in (and on page load) to confirm the account is a valid
// administrator, activate accepted invitations, and record the login.
export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, { allowInvited: true }, async ({ deps, caller, ctx }) => {
    let profile = caller;
    if (body.event === 'login') profile = await recordLogin(deps, caller, ctx);
    if (body.event === 'logout') await writeAudit(deps, { actor: caller, action: 'auth.logout', category: 'auth', summary: 'Signed out', ctx });
    return { ok: true, user: {
      uid: profile.uid, email: profile.email, displayName: profile.displayName, photoURL: profile.photoURL,
      role: profile.role, status: profile.status, isPrimary: profile.isPrimary,
    } };
  });
}
