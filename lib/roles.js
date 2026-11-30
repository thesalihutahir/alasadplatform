// Shared (client + server) role constants. No secrets here.
// The primary account is anchored to an immutable Firebase Auth UID.
// (A UID is not a secret; email alone is never trusted for privilege.)
export const PRIMARY_ADMIN_UID =
  process.env.NEXT_PUBLIC_PRIMARY_ADMIN_UID || 'jwCpMwXGRnetXqehmkzxU3apRPh2';
export const PRIMARY_ADMIN_EMAIL = 'realdahirusalihu@gmail.com';

export const ROLE = Object.freeze({ SUPER: 'super_admin', ADMIN: 'admin' });
export const STATUS = Object.freeze({
  INVITED: 'invited',
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  REVOKED: 'revoked',
});

// Hard limits requested by the owner. Counted by the server in a transaction.
export const LIMITS = Object.freeze({ SUPER_TOTAL: 3, ADMIN_TOTAL: 3 });
// Statuses that occupy a seat toward the limits (prevents bypass via suspension).
export const SEAT_STATUSES = [STATUS.INVITED, STATUS.ACTIVE, STATUS.SUSPENDED];

export const ROLE_LABEL = {
  [ROLE.SUPER]: 'Super Admin',
  [ROLE.ADMIN]: 'Admin',
};

export function isPrimaryUid(uid) {
  return !!uid && uid === PRIMARY_ADMIN_UID;
}
