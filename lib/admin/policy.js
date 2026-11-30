import { ROLE, STATUS, LIMITS, isPrimaryUid } from '../roles';
import { can } from '../permissions';

const deny = (status, code, message) => ({ ok: false, status, code, message });
const OK = { ok: true };

/**
 * Pure decision function for every administrator-management action.
 * actor/target are user profiles: { uid, role, status, isPrimary }.
 * counts = { superSeats, adminSeats } (primary counts as a Super seat).
 */
export function decideUserAction({ actor, target, action, newRole, counts }) {
  if (!actor || !can(actor, 'admins.manage')) {
    return deny(403, 'forbidden', 'Only Super Admins can manage administrators.');
  }

  const touchesSuper = (r) => r === ROLE.SUPER;

  if (action === 'invite') {
    if (![ROLE.SUPER, ROLE.ADMIN].includes(newRole)) return deny(400, 'bad_role', 'Choose a valid role.');
    if (touchesSuper(newRole) && !can(actor, 'supers.manage')) {
      return deny(403, 'primary_only', 'Only the primary Super Admin can appoint Super Admins.');
    }
    if (touchesSuper(newRole) && counts.superSeats >= LIMITS.SUPER_TOTAL) {
      return deny(409, 'limit_super', `The platform allows at most ${LIMITS.SUPER_TOTAL} Super Admins (including the primary account).`);
    }
    if (newRole === ROLE.ADMIN && counts.adminSeats >= LIMITS.ADMIN_TOTAL) {
      return deny(409, 'limit_admin', `The platform allows at most ${LIMITS.ADMIN_TOTAL} Admins.`);
    }
    return OK;
  }

  if (!target) return deny(404, 'not_found', 'Administrator not found.');

  // The primary account can never be the subject of any action.
  if (target.isPrimary || isPrimaryUid(target.uid)) {
    return deny(403, 'primary_protected', 'The primary Super Admin account is permanently protected and cannot be changed.');
  }
  if (actor.uid === target.uid) {
    return deny(403, 'self_action', 'You cannot change your own role or access.');
  }

  const targetIsSuper = target.role === ROLE.SUPER;
  if (targetIsSuper && !can(actor, 'supers.manage')) {
    return deny(403, 'primary_only', 'Only the primary Super Admin can manage Super Admins.');
  }

  switch (action) {
    case 'resend':
      return target.status === STATUS.INVITED ? OK : deny(409, 'bad_state', 'Only pending invitations can be re-sent.');

    case 'suspend':
      return target.status === STATUS.ACTIVE || target.status === STATUS.INVITED
        ? OK : deny(409, 'bad_state', 'Only active or invited administrators can be suspended.');

    case 'reactivate':
      return target.status === STATUS.SUSPENDED ? OK : deny(409, 'bad_state', 'Only suspended administrators can be reactivated.');

    case 'revoke':
      return target.status === STATUS.REVOKED ? deny(409, 'bad_state', 'Access is already revoked.') : OK;

    case 'setRole': {
      if (![ROLE.SUPER, ROLE.ADMIN].includes(newRole)) return deny(400, 'bad_role', 'Choose a valid role.');
      if (target.status === STATUS.REVOKED) return deny(409, 'bad_state', 'Re-invite this person before changing their role.');
      if (newRole === target.role) return deny(409, 'no_change', 'That is already their role.');
      if (touchesSuper(newRole) || targetIsSuper) {
        if (!can(actor, 'supers.manage')) {
          return deny(403, 'primary_only', 'Only the primary Super Admin can promote or demote Super Admins.');
        }
      }
      if (touchesSuper(newRole) && counts.superSeats >= LIMITS.SUPER_TOTAL) {
        return deny(409, 'limit_super', `The platform allows at most ${LIMITS.SUPER_TOTAL} Super Admins (including the primary account).`);
      }
      if (newRole === ROLE.ADMIN && counts.adminSeats >= LIMITS.ADMIN_TOTAL) {
        return deny(409, 'limit_admin', `The platform allows at most ${LIMITS.ADMIN_TOTAL} Admins. Remove or revoke one first.`);
      }
      return OK;
    }

    default:
      return deny(400, 'bad_action', 'Unknown action.');
  }
}

/** Sensitive actions require a sign-in within this many seconds. */
export const RECENT_AUTH_SECONDS = 5 * 60;

export function hasRecentAuth(decodedToken, nowSeconds = Math.floor(Date.now() / 1000)) {
  const t = decodedToken && Number(decodedToken.auth_time);
  return Number.isFinite(t) && nowSeconds - t <= RECENT_AUTH_SECONDS;
}
