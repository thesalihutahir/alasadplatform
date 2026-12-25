import crypto from 'crypto';
import { ApiError } from './errors';
import { writeAudit } from './audit';
import { ROLE } from '../roles';

/**
 * Two-step sign-in for Super Admins. OFF until a Super Admin turns it on.
 *
 * When on, every Super Admin request must carry X-Admin-Device: a token this browser or phone got
 * by entering a 6-digit code emailed to the admin. Each token lasts 90 days and is removed on sign-out.
 *
 * Server-only (rules deny everything not listed):
 *   security_config/second_step       { enabled, changedAt, changedBy }
 *   admin_second_step/{uid}            { codeHash, expiresAt, tries, sentAt }
 *   admin_trusted_devices/{sha256}     { uid, name, createdAt, expiresAt, lastUsedAt }
 */
export const CODE_MINUTES = 10;
export const MAX_TRIES = 5;
export const DEVICE_DAYS = 90;
const RESEND_SECONDS = 45;

const CONFIG = (db) => db.collection('security_config').doc('second_step');
const CODES = (db, uid) => db.collection('admin_second_step').doc(uid);
const DEVICES = 'admin_trusted_devices';
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const ms = (t) => (t?.toMillis ? t.toMillis() : t instanceof Date ? t.getTime() : Number(t) || 0);
export const deviceHeader = (request) => (request?.headers?.get('x-admin-device') || '').trim();

// Per server instance: the on/off switch is read at most every 30 s, and known devices every 60 s.
let cfgCache = { at: 0, enabled: false };
const seen = new Map();
export function _resetSecondStepCache() { cfgCache = { at: 0, enabled: false }; seen.clear(); }

export async function secondStepEnabled(deps) {
  const now = deps.now().getTime();
  if (now - cfgCache.at < 30_000) return cfgCache.enabled;
  const snap = await CONFIG(deps.db).get();
  cfgCache = { at: now, enabled: snap.exists && snap.data().enabled === true };
  return cfgCache.enabled;
}

const applies = (caller) => caller?.role === ROLE.SUPER;

async function deviceFor(deps, uid, token) {
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(token || '')) return null;
  const id = sha(token);
  const now = deps.now().getTime();
  const hit = seen.get(id);
  if (hit && hit.uid === uid && now - hit.at < 60_000 && hit.expiresAt > now) return { id, ...hit };
  const snap = await deps.db.collection(DEVICES).doc(id).get();
  if (!snap.exists) return null;
  const d = snap.data();
  if (d.uid !== uid || ms(d.expiresAt) <= now) return null;
  seen.set(id, { uid, at: now, expiresAt: ms(d.expiresAt) });
  // Note use about once a day, so the list can show when each device was last used.
  if (now - ms(d.lastUsedAt) > 24 * 3600_000) await snap.ref.set({ lastUsedAt: deps.now() }, { merge: true }).catch(() => {});
  return { id, ...d };
}

/** { required, ok } for this request. */
export async function secondStepStatus(deps, caller, request) {
  if (!applies(caller) || !(await secondStepEnabled(deps))) return { required: false, ok: true };
  return { required: true, ok: Boolean(await deviceFor(deps, caller.uid, deviceHeader(request))) };
}

export function secondStepError() {
  return new ApiError(403, 'second_step', 'Enter the code we emailed you to continue.');
}

/** POST /api/admin/second-step/start — emails a fresh code to the signed-in Super Admin. */
export async function startSecondStep(deps, caller, ctx) {
  if (!applies(caller)) throw new ApiError(403, 'forbidden', 'Only Super Admins use two-step sign-in.');
  if (!caller.email) throw new ApiError(400, 'no_email', 'Your account has no email address.');
  if (!deps.sendCodeEmail) throw new ApiError(503, 'no_email', 'Email is not set up on the website, so codes cannot be sent.');
  const now = deps.now().getTime();
  const prev = await CODES(deps.db, caller.uid).get();
  if (prev.exists && now - ms(prev.data().sentAt) < RESEND_SECONDS * 1000) {
    throw new ApiError(429, 'too_soon', 'A code was just sent. Please wait a moment before asking for another.');
  }
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await CODES(deps.db, caller.uid).set({ codeHash: sha(`${caller.uid}:${code}`), expiresAt: new Date(now + CODE_MINUTES * 60_000), tries: 0, sentAt: deps.now() });
  const sent = await deps.sendCodeEmail({ to: caller.email, name: caller.displayName, code });
  if (!sent) throw new ApiError(502, 'not_sent', 'The code could not be emailed. Please try again.');
  await writeAudit(deps, { actor: caller, action: 'auth.second_step.code', category: 'security', summary: 'Sign-in code emailed', ctx });
  return { ok: true, email: maskEmail(caller.email), minutes: CODE_MINUTES };
}

/** POST /api/admin/second-step/verify { code, deviceName } → { deviceToken } */
export async function verifySecondStep(deps, caller, body, ctx) {
  if (!applies(caller)) throw new ApiError(403, 'forbidden', 'Only Super Admins use two-step sign-in.');
  const code = String(body?.code || '').replace(/\D/g, '');
  const ref = CODES(deps.db, caller.uid);
  const result = await deps.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return 'none';
    const d = snap.data();
    if (ms(d.expiresAt) <= deps.now().getTime()) { tx.delete(ref); return 'expired'; }
    if ((d.tries || 0) >= MAX_TRIES) { tx.delete(ref); return 'locked'; }
    const right = code.length === 6 && crypto.timingSafeEqual(Buffer.from(sha(`${caller.uid}:${code}`)), Buffer.from(d.codeHash));
    if (!right) { tx.set(ref, { tries: (d.tries || 0) + 1 }, { merge: true }); return (d.tries || 0) + 1 >= MAX_TRIES ? 'locked' : 'wrong'; }
    tx.delete(ref);
    return 'ok';
  });
  if (result !== 'ok') {
    await writeAudit(deps, { actor: caller, action: 'auth.second_step.failed', category: 'security', outcome: 'denied', summary: `Wrong or expired sign-in code (${result})`, ctx });
    const msg = result === 'wrong' ? 'That code is not right. Please check it and try again.'
      : result === 'locked' ? 'Too many wrong tries. Ask for a new code.'
        : 'That code has expired. Ask for a new one.';
    throw new ApiError(400, result === 'wrong' ? 'wrong_code' : 'code_expired', msg);
  }
  const token = crypto.randomBytes(32).toString('base64url');
  const name = String(body?.deviceName || '').trim().slice(0, 60) || 'Unnamed device';
  await deps.db.collection(DEVICES).doc(sha(token)).set({ uid: caller.uid, name, createdAt: deps.now(), lastUsedAt: deps.now(),
    expiresAt: new Date(deps.now().getTime() + DEVICE_DAYS * 86400_000) });
  await writeAudit(deps, { actor: caller, action: 'auth.second_step.device', category: 'security', summary: `Trusted a new device: ${name}`, ctx });
  return { ok: true, deviceToken: token, days: DEVICE_DAYS };
}

/** Sign-out: forget this device's token. */
export async function forgetDevice(deps, caller, request) {
  const token = deviceHeader(request);
  if (!token) return { ok: true };
  const id = sha(token);
  const ref = deps.db.collection(DEVICES).doc(id);
  const snap = await ref.get();
  if (snap.exists && snap.data().uid === caller.uid) await ref.delete();
  seen.delete(id);
  return { ok: true };
}

/** GET /api/admin/second-step — on/off, and this admin's trusted devices. */
export async function secondStepOverview(deps, caller, request) {
  const enabled = await secondStepEnabled(deps);
  const mine = deviceHeader(request) ? sha(deviceHeader(request)) : '';
  const snap = applies(caller) ? await deps.db.collection(DEVICES).where('uid', '==', caller.uid).get() : { docs: [] };
  const now = deps.now().getTime();
  const devices = snap.docs.map((d) => ({ id: d.id, name: d.data().name, createdAt: ms(d.data().createdAt), lastUsedAt: ms(d.data().lastUsedAt),
    expiresAt: ms(d.data().expiresAt), current: d.id === mine })).filter((d) => d.expiresAt > now).sort((a, b) => b.lastUsedAt - a.lastUsedAt);
  return { ok: true, enabled, applies: applies(caller), emailReady: Boolean(deps.sendCodeEmail), devices };
}

/**
 * PUT /api/admin/second-step { enabled } (Super Admin, recent password) or { removeDevice: id }.
 * Turning it on needs this device to be trusted first, so nobody locks themselves out.
 */
export async function updateSecondStep(deps, caller, body, request, ctx) {
  if (!applies(caller)) throw new ApiError(403, 'forbidden', 'Only Super Admins can change this.');
  if (typeof body?.removeDevice === 'string') {
    const ref = deps.db.collection(DEVICES).doc(body.removeDevice.slice(0, 80));
    const snap = await ref.get();
    if (!snap.exists || snap.data().uid !== caller.uid) throw new ApiError(404, 'not_found', 'That device is not in your list.');
    await ref.delete();
    seen.delete(body.removeDevice);
    await writeAudit(deps, { actor: caller, action: 'auth.second_step.remove_device', category: 'security', summary: `Removed trusted device: ${snap.data().name}`, ctx });
    return { ok: true };
  }
  if (typeof body?.enabled !== 'boolean') throw new ApiError(400, 'invalid', 'Say whether to turn it on or off.');
  if (body.enabled) {
    if (!deps.sendCodeEmail) throw new ApiError(503, 'no_email', 'Email is not set up on the website, so codes cannot be sent.');
    if (!(await deviceFor(deps, caller.uid, deviceHeader(request)))) throw secondStepError();
  }
  await CONFIG(deps.db).set({ enabled: body.enabled, changedAt: deps.now(), changedBy: caller.uid });
  cfgCache = { at: 0, enabled: false };
  await writeAudit(deps, { actor: caller, action: body.enabled ? 'auth.second_step.on' : 'auth.second_step.off', category: 'security',
    summary: body.enabled ? 'Turned ON two-step sign-in for Super Admins' : 'Turned OFF two-step sign-in for Super Admins', ctx });
  return { ok: true, enabled: body.enabled };
}

export function maskEmail(e) {
  const [u, d] = String(e).split('@');
  if (!d) return '';
  return `${u.slice(0, 2)}${'•'.repeat(Math.max(1, Math.min(6, u.length - 2)))}@${d}`;
}
