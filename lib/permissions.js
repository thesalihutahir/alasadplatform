import { ROLE, STATUS, isPrimaryUid } from './roles';

/**
 * Capability matrix. "user" is the profile returned by /api/admin/session:
 * { uid, role, status, isPrimary }.
 * UI uses this only for presentation; the server and the security rules
 * enforce the same matrix independently.
 */
const SUPER_ONLY = new Set([
  'inbox.write',
  'directory.write',
  'finance.read',
  'finance.write',
  'settings.read',
  'settings.write',
  'admins.read',
  'admins.manage',
  'trash.purge',
  'storage.health',
  'newsletter.send', // email every subscriber
]);
const PRIMARY_ONLY = new Set(['supers.manage', 'migrate']);
const BOTH = new Set([
  'content.write',
  'push.send', // app notifications (every send is logged)
  'comments.moderate',
  'inbox.read',
  'directory.read',
  'trash.restore',
  'audit.own',
  'audit.read', // every administrator can see everyone's activity (transparency)
  'profile.write',
]);

export function isActive(user) {
  return !!user && (user.isPrimary || user.status === STATUS.ACTIVE);
}

export function isSuper(user) {
  return isActive(user) && (user.isPrimary || user.role === ROLE.SUPER);
}

export function can(user, capability) {
  if (!isActive(user)) return false;
  if (user.isPrimary) return true;
  if (PRIMARY_ONLY.has(capability)) return false;
  if (SUPER_ONLY.has(capability)) return user.role === ROLE.SUPER;
  if (BOTH.has(capability)) return user.role === ROLE.SUPER || user.role === ROLE.ADMIN;
  return false;
}

export function whoIsPrimary(uid) {
  return isPrimaryUid(uid);
}

export const RESTRICTED_MESSAGE =
  'You do not have permission to access this section. This functionality is restricted to Super Admins.';
