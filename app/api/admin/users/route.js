import { ApiError } from '@/lib/admin/errors';
import { adminRoute, readJson } from '@/lib/admin/route';
import { inviteAdmin, resendInvite, changeAdmin, updateOwnProfile } from '@/lib/admin/usersService';

export const runtime = 'nodejs';

export async function POST(request) {
  // Read the action first to decide the requirements (profile edits don't need a recent login).
  const body = await readJson(request);
  const action = body.action;
  const own = action === 'updateProfile';
  return adminRoute(request, { capability: own ? 'profile.write' : 'admins.manage', recentAuth: !own }, async ({ deps, caller, ctx }) => {
    switch (action) {
      case 'invite': return inviteAdmin(deps, caller, body, ctx);
      case 'resend': return resendInvite(deps, caller, body, ctx);
      case 'setRole':
      case 'suspend':
      case 'reactivate':
      case 'revoke': return changeAdmin(deps, caller, body, ctx);
      case 'updateProfile': return updateOwnProfile(deps, caller, body, ctx);
      default: throw new ApiError(400, 'bad_action', 'Unknown action.');
    }
  });
}
