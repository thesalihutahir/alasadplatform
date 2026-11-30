import { ApiError } from './errors';
import { buildAudit, writeAudit } from './audit';
import { decideUserAction } from './policy';
import { profileFromDoc } from './auth';
import { PRIMARY_ADMIN_UID, PRIMARY_ADMIN_EMAIL, ROLE, STATUS, SEAT_STATUSES } from '../roles';

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const normalizeEmail = (e) => String(e || '').trim().toLowerCase();

function normalised(data = {}) {
  // Legacy role names (content_admin / finance_admin) count as regular Admins.
  const role = [ROLE.SUPER, ROLE.ADMIN].includes(data.role) ? data.role : ROLE.ADMIN;
  return { ...data, role };
}

export function computeCounts(docs) {
  let superSeats = 0;
  let adminSeats = 0;
  let primarySeen = false;
  for (const d of docs) {
    const data = normalised(d.data());
    if (d.id === PRIMARY_ADMIN_UID) { primarySeen = true; superSeats += 1; continue; }
    if (!SEAT_STATUSES.includes(data.status)) continue;
    if (data.role === ROLE.SUPER) superSeats += 1; else adminSeats += 1;
  }
  if (!primarySeen) superSeats += 1; // the primary always holds a seat
  return { superSeats, adminSeats };
}

const seatQuery = (deps) => deps.db.collection('users').where('status', 'in', SEAT_STATUSES);

const actorRef = (caller) => ({ uid: caller.uid, name: caller.displayName || caller.email });

async function denyAndThrow(deps, caller, action, target, err, ctx) {
  if (err instanceof ApiError && [403, 409].includes(err.status)) {
    await writeAudit(deps, {
      actor: caller, action: `admin.${action}`, category: 'admin', outcome: 'denied',
      entity: { type: 'administrator', id: target?.uid || '', title: target?.email || '' },
      summary: err.message, reason: err.code, ctx,
    });
  }
  throw err;
}

// ---------------------------------------------------------------- invite ------
export async function inviteAdmin(deps, caller, body, ctx) {
  const email = normalizeEmail(body.email);
  const displayName = String(body.displayName || '').trim().slice(0, 80);
  const role = body.role;
  if (!EMAIL_RE.test(email)) throw new ApiError(400, 'bad_email', 'Enter a valid email address.');
  if (!displayName) throw new ApiError(400, 'bad_name', 'Enter the person\u2019s name.');
  if (email === PRIMARY_ADMIN_EMAIL) throw new ApiError(409, 'primary_protected', 'That is the primary Super Admin account.');

  // Fast pre-check (the authoritative check runs again inside the transaction).
  const pre = computeCounts((await seatQuery(deps).get()).docs);
  const preDecision = decideUserAction({ actor: caller, action: 'invite', newRole: role, counts: pre });
  if (!preDecision.ok) {
    await denyAndThrow(deps, caller, 'invite', { email }, new ApiError(preDecision.status, preDecision.code, preDecision.message), ctx);
  }

  let authUser = null;
  let createdNow = false;
  try {
    authUser = await deps.auth.getUserByEmail(email);
  } catch (e) {
    if (e?.code !== 'auth/user-not-found') throw e;
  }
  if (authUser && authUser.uid === PRIMARY_ADMIN_UID) throw new ApiError(409, 'primary_protected', 'That is the primary Super Admin account.');
  if (!authUser) {
    authUser = await deps.auth.createUser({ email, displayName, password: deps.randomPassword(), emailVerified: false, disabled: false });
    createdNow = true;
  } else if (authUser.disabled) {
    await deps.auth.updateUser(authUser.uid, { disabled: false });
  }
  const uid = authUser.uid;
  const ref = deps.db.collection('users').doc(uid);

  try {
    await deps.db.runTransaction(async (tx) => {
      const [existing, seats] = await Promise.all([tx.get(ref), tx.get(seatQuery(deps))]);
      if (existing.exists && SEAT_STATUSES.includes(existing.data().status)) {
        throw new ApiError(409, 'already_admin', 'This person already has administrator access or a pending invitation.');
      }
      const decision = decideUserAction({ actor: caller, action: 'invite', newRole: role, counts: computeCounts(seats.docs) });
      if (!decision.ok) throw new ApiError(decision.status, decision.code, decision.message);
      const doc = {
        email, displayName, role, status: STATUS.INVITED, isPrimary: false,
        invitedBy: actorRef(caller), invitedAt: deps.serverTimestamp(), updatedAt: deps.serverTimestamp(),
        ...(existing.exists ? {} : { createdAt: deps.serverTimestamp() }),
      };
      tx.set(ref, doc, { merge: true });
      tx.set(deps.db.collection('audit_logs').doc(), buildAudit(deps, {
        actor: caller, action: 'admin.invite', category: 'admin',
        entity: { type: 'administrator', id: uid, title: email },
        summary: `Invited ${displayName} (${email}) as ${role === ROLE.SUPER ? 'Super Admin' : 'Admin'}`, ctx,
      }));
    });
  } catch (err) {
    if (createdNow) { try { await deps.auth.deleteUser(uid); } catch { /* best effort */ } }
    await denyAndThrow(deps, caller, 'invite', { uid, email }, err, ctx);
  }

  return sendInvite(deps, email, ctx, { uid });
}

async function sendInvite(deps, email, ctx, base = {}) {
  const continueUrl = `${ctx.origin}/admin/login`;
  const sent = await deps.sendResetEmail(email, continueUrl);
  const result = { ok: true, ...base, emailSent: !!sent.sent };
  if (!sent.sent) {
    // Fallback so the inviter can share the link manually (e.g. via WhatsApp).
    result.inviteLink = await deps.generateLink(email, continueUrl);
  }
  return result;
}

export async function resendInvite(deps, caller, body, ctx) {
  const snap = await deps.db.collection('users').doc(String(body.uid || '')).get();
  if (!snap.exists) throw new ApiError(404, 'not_found', 'Administrator not found.');
  const target = profileFromDoc(snap.id, normalised(snap.data()));
  const decision = decideUserAction({ actor: caller, target, action: 'resend', counts: { superSeats: 0, adminSeats: 0 } });
  if (!decision.ok) await denyAndThrow(deps, caller, 'resend', target, new ApiError(decision.status, decision.code, decision.message), ctx);
  await writeAudit(deps, { actor: caller, action: 'admin.resend_invite', category: 'admin',
    entity: { type: 'administrator', id: target.uid, title: target.email }, summary: `Re-sent invitation to ${target.email}`, ctx });
  return sendInvite(deps, target.email, ctx, { uid: target.uid });
}

// ------------------------------------------------- role / status changes ------
const ACTION_STATUS = { suspend: STATUS.SUSPENDED, revoke: STATUS.REVOKED };

export async function changeAdmin(deps, caller, body, ctx) {
  const action = body.action;
  const uid = String(body.uid || '');
  const newRole = body.role;
  if (!uid) throw new ApiError(400, 'bad_request', 'Missing administrator.');
  const ref = deps.db.collection('users').doc(uid);
  let targetOut = null;

  try {
    await deps.db.runTransaction(async (tx) => {
      const [tSnap, seats] = await Promise.all([tx.get(ref), tx.get(seatQuery(deps))]);
      if (!tSnap.exists) throw new ApiError(404, 'not_found', 'Administrator not found.');
      const data = normalised(tSnap.data());
      const target = profileFromDoc(uid, { ...data, isPrimary: uid === PRIMARY_ADMIN_UID || data.isPrimary === true });
      targetOut = target;
      const decision = decideUserAction({ actor: caller, target, action, newRole, counts: computeCounts(seats.docs) });
      if (!decision.ok) throw new ApiError(decision.status, decision.code, decision.message);

      const patch = { updatedAt: deps.serverTimestamp(), updatedBy: actorRef(caller) };
      let summary = '';
      if (action === 'setRole') {
        patch.role = newRole;
        summary = `Changed ${target.email} from ${target.role} to ${newRole}`;
      } else if (action === 'reactivate') {
        patch.status = data.activatedAt ? STATUS.ACTIVE : STATUS.INVITED;
        summary = `Reactivated ${target.email}`;
      } else {
        patch.status = ACTION_STATUS[action];
        patch[action === 'revoke' ? 'revokedAt' : 'suspendedAt'] = deps.serverTimestamp();
        summary = `${action === 'revoke' ? 'Revoked access for' : 'Suspended'} ${target.email}`;
      }
      tx.update(ref, patch);
      tx.set(deps.db.collection('audit_logs').doc(), buildAudit(deps, {
        actor: caller, action: `admin.${action}`, category: 'admin',
        entity: { type: 'administrator', id: uid, title: target.email }, summary, ctx,
        changes: action === 'setRole' ? { role: { from: target.role, to: newRole } } : { status: { from: target.status, to: patch.status } },
      }));
    });
  } catch (err) {
    await denyAndThrow(deps, caller, action, targetOut || { uid }, err, ctx);
  }

  // Immediate effect on live sessions (rules already deny access the instant status changes).
  if (action === 'suspend' || action === 'revoke') {
    try { await deps.auth.revokeUserSessions(uid); } catch { /* user may not exist in Auth */ }
    if (action === 'revoke') { try { await deps.auth.updateUser(uid, { disabled: true }); } catch { /* ignore */ } }
  }
  if (action === 'reactivate') { try { await deps.auth.updateUser(uid, { disabled: false }); } catch { /* ignore */ } }
  return { ok: true };
}

// -------------------------------------------------------- own profile ------
export async function updateOwnProfile(deps, caller, body, ctx) {
  const patch = { updatedAt: deps.serverTimestamp() };
  if (typeof body.displayName === 'string') {
    const n = body.displayName.trim().slice(0, 80);
    if (!n) throw new ApiError(400, 'bad_name', 'Name cannot be empty.');
    patch.displayName = n;
  }
  if (typeof body.photoURL === 'string') {
    if (body.photoURL && !/^https?:\/\//i.test(body.photoURL)) throw new ApiError(400, 'bad_url', 'Invalid photo address.');
    patch.photoURL = body.photoURL.slice(0, 600);
  }
  await deps.db.collection('users').doc(caller.uid).set(patch, { merge: true });
  await writeAudit(deps, { actor: caller, action: 'account.profile_updated', category: 'auth',
    entity: { type: 'administrator', id: caller.uid, title: caller.email }, summary: 'Updated own profile', ctx });
  return { ok: true };
}

// ----------------------------------------------------------- session ------
export async function recordLogin(deps, caller, ctx) {
  const ref = deps.db.collection('users').doc(caller.uid);
  const patch = { lastLoginAt: deps.serverTimestamp() };
  let accepted = false;
  if (caller.status === STATUS.INVITED) {
    patch.status = STATUS.ACTIVE;
    patch.activatedAt = deps.serverTimestamp();
    accepted = true;
  }
  await ref.set(patch, { merge: true });
  if (accepted) {
    await writeAudit(deps, { actor: caller, action: 'admin.invite_accepted', category: 'admin',
      entity: { type: 'administrator', id: caller.uid, title: caller.email }, summary: `${caller.email} accepted their invitation`, ctx });
  }
  await writeAudit(deps, { actor: caller, action: 'auth.login', category: 'auth', summary: 'Signed in', ctx });
  return { ...caller, status: accepted ? STATUS.ACTIVE : caller.status };
}
