import { ApiError } from './errors';
import { writeAudit } from './audit';
import { PRIMARY_ADMIN_UID, PRIMARY_ADMIN_EMAIL, ROLE, STATUS } from '../roles';
import { hasRecentAuth } from './policy';
import { can } from '../permissions';

const LEGACY_ROLES = ['content_admin', 'finance_admin'];

function bearer(request) {
  const h = request.headers.get('authorization') || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1] : '';
}

export function profileFromDoc(uid, data = {}) {
  return {
    uid,
    email: data.email || '',
    displayName: data.displayName || data.name || '',
    photoURL: data.photoURL || '',
    role: data.role || null,
    status: data.status || null,
    isPrimary: !!data.isPrimary,
    invitedBy: data.invitedBy || null,
    lastLoginAt: data.lastLoginAt || null,
    createdAt: data.createdAt || null,
  };
}

/**
 * Verifies the Firebase ID token and loads the caller's admin record.
 * - The primary account is anchored to PRIMARY_ADMIN_UID (immutable).
 * - Everyone else needs a users/{uid} record with a valid role and an allowed status.
 */
export async function authenticate(deps, request, { allowInvited = false, recentAuth = false, ctx = {} } = {}) {
  const token = bearer(request);
  if (!token) throw new ApiError(401, 'no_token', 'Please sign in again.');

  let decoded;
  try {
    decoded = await deps.auth.verifyIdToken(token, true); // checkRevoked
  } catch {
    throw new ApiError(401, 'bad_token', 'Your session has expired. Please sign in again.');
  }

  const uid = decoded.uid;
  const ref = deps.db.collection('users').doc(uid);

  // ---- Primary account: permanent, UID-anchored ------------------------------
  if (uid === PRIMARY_ADMIN_UID) {
    const snap = await ref.get();
    const data = snap.exists ? snap.data() : {};
    const email = (decoded.email || data.email || PRIMARY_ADMIN_EMAIL).toLowerCase();
    const needsFix =
      !snap.exists || data.role !== ROLE.SUPER || data.status !== STATUS.ACTIVE || data.isPrimary !== true || data.email !== email;
    if (needsFix) {
      const patch = {
        role: ROLE.SUPER, status: STATUS.ACTIVE, isPrimary: true, email,
        displayName: data.displayName || decoded.name || 'Primary Super Admin',
        updatedAt: deps.serverTimestamp(),
      };
      if (!snap.exists) patch.createdAt = deps.serverTimestamp();
      await ref.set(patch, { merge: true });
    }
    const caller = profileFromDoc(uid, { ...data, email, role: ROLE.SUPER, status: STATUS.ACTIVE, isPrimary: true,
      displayName: data.displayName || decoded.name || 'Primary Super Admin' });
    if (recentAuth && !hasRecentAuth(decoded)) {
      throw new ApiError(403, 'recent_auth', 'Please confirm your password to continue.');
    }
    return { caller, decoded };
  }

  // ---- Everyone else ----------------------------------------------------------
  const snap = await ref.get();
  if (!snap.exists) {
    await writeAudit(deps, { actor: { uid, email: decoded.email }, action: 'auth.access_denied', category: 'security', outcome: 'denied',
      summary: 'Signed in but has no administrator record', ctx });
    throw new ApiError(403, 'not_admin', 'This account has not been given administrator access.');
  }
  const data = snap.data();
  let role = data.role;
  let status = data.status;
  // Legacy records written before the two-role model: treat as a regular Admin.
  if (LEGACY_ROLES.includes(role)) { role = ROLE.ADMIN; }
  if (!status) status = data.active === false ? STATUS.SUSPENDED : STATUS.ACTIVE;
  if (![ROLE.SUPER, ROLE.ADMIN].includes(role)) {
    throw new ApiError(403, 'bad_role', 'This account has no valid administrator role.');
  }
  // A non-primary record can never claim to be primary.
  const caller = profileFromDoc(uid, { ...data, role, status, isPrimary: false });

  const okStatus = status === STATUS.ACTIVE || (allowInvited && status === STATUS.INVITED);
  if (!okStatus) {
    await writeAudit(deps, { actor: caller, action: 'auth.access_denied', category: 'security', outcome: 'denied',
      summary: `Sign-in blocked: account is ${status}`, ctx });
    throw new ApiError(403, `account_${status}`, status === STATUS.SUSPENDED
      ? 'Your administrator access has been suspended.'
      : 'Your administrator access is not active.');
  }
  if (recentAuth && !hasRecentAuth(decoded)) {
    throw new ApiError(403, 'recent_auth', 'Please confirm your password to continue.');
  }
  return { caller, decoded };
}

export async function requireCapability(deps, caller, capability, ctx) {
  if (can(caller, capability)) return;
  await writeAudit(deps, { actor: caller, action: `security.denied.${capability}`, category: 'security', outcome: 'denied',
    summary: `Attempted an action requiring "${capability}"`, ctx });
  throw new ApiError(403, 'forbidden', 'You do not have permission to perform this action.');
}
