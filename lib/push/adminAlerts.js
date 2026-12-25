import crypto from 'crypto';
import { can } from '../permissions';
import { ApiError } from '../admin/errors';

// Push notifications to administrators' phones (the Admin app), for things that
// need their attention. Each kind goes only to admins allowed to see it, using the
// same rules as the bell (lib/adminNotifications.js):
//   message    new contact message     all admins     (inbox.read)
//   partner    new partnership request all admins     (inbox.read)
//   comment    new comment             all admins     (comments.moderate)
//   volunteer  new volunteer           Super Admins   (directory.write)
//   donation   donation received       Super Admins   (finance.read)
// Phones register in admin_devices/<hash of token> { uid, token, platform, updatedAt }
// (server-only: the security rules have no rule for it, so clients can't read it).

export const ADMIN_ALERT_CAP = {
  message: 'inbox.read',
  partner: 'inbox.read',
  comment: 'comments.moderate',
  volunteer: 'directory.write',
  donation: 'finance.read',
};
const DEVICES = 'admin_devices';
const MAX_DEVICES_PER_ADMIN = 10;
const clip = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const deviceId = (token) => crypto.createHash('sha256').update(token).digest('hex').slice(0, 40);
const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : Number(t) || 0);

function cleanToken(token) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 4096 || /\s/.test(token)) {
    throw new ApiError(400, 'bad_token', 'Invalid device.');
  }
  return token;
}

/** The Admin app calls this after sign-in (and when its token changes). */
export async function registerAdminDevice(deps, caller, { token, platform } = {}) {
  const t = cleanToken(token);
  const col = deps.db.collection(DEVICES);
  await col.doc(deviceId(t)).set({ uid: caller.uid, token: t, platform: platform === 'android' ? 'android' : 'other', updatedAt: deps.serverTimestamp() });
  // Keep each admin's list short: drop their oldest phones beyond the limit.
  const mine = await col.where('uid', '==', caller.uid).get();
  const old = mine.docs.sort((a, b) => ms(b.data().updatedAt) - ms(a.data().updatedAt)).slice(MAX_DEVICES_PER_ADMIN);
  await Promise.all(old.map((d) => d.ref.delete()));
  return { ok: true };
}

/** Sign-out: this phone stops getting alerts. */
export async function removeAdminDevice(deps, caller, { token } = {}) {
  const ref = deps.db.collection(DEVICES).doc(deviceId(cleanToken(token)));
  const snap = await ref.get();
  if (snap.exists && snap.data().uid === caller.uid) await ref.delete();
  return { ok: true };
}

/** The FCM message for one alert (data values must be strings). */
export function adminAlertMessage({ kind, title, body, id = '' }) {
  return {
    notification: { title: clip(title, 80), body: clip(body, 160) },
    data: { kind, id: String(id || ''), audience: 'admin' },
    android: { priority: 'high', notification: { channelId: 'aef_admin_alerts', color: '#C8A04A', tag: `${kind}-${id}` } },
  };
}

/**
 * Sends one alert to every registered phone whose admin may see this kind.
 * deps: { db, sendMulticast({ tokens, ...message }) -> { responses: [{ success, error }] } }
 * Never throws: an alert must not break a form, a payment or a comment.
 */
export async function alertAdmins(deps, alert) {
  try {
    const cap = ADMIN_ALERT_CAP[alert?.kind];
    if (!cap || !deps.sendMulticast) return { sent: 0 };
    const devices = (await deps.db.collection(DEVICES).limit(500).get()).docs.map((d) => ({ ref: d.ref, ...d.data() }));
    if (!devices.length) return { sent: 0 };
    const uids = [...new Set(devices.map((d) => d.uid).filter(Boolean))];
    const allowed = new Set();
    await Promise.all(uids.map(async (uid) => {
      const snap = await deps.db.collection('users').doc(uid).get();
      if (!snap.exists) return;
      const p = snap.data();
      if (can({ uid, role: p.role, status: p.status, isPrimary: p.isPrimary === true }, cap)) allowed.add(uid);
    }));
    const targets = devices.filter((d) => allowed.has(d.uid) && d.token);
    if (!targets.length) return { sent: 0 };
    const message = adminAlertMessage(alert);
    let sent = 0;
    for (let i = 0; i < targets.length; i += 500) {
      const batch = targets.slice(i, i + 500);
      const res = await deps.sendMulticast({ tokens: batch.map((d) => d.token), ...message });
      await Promise.all((res?.responses || []).map(async (r, n) => {
        if (r.success) { sent += 1; return; }
        const code = r.error?.code || '';
        // Uninstalled app or old token: forget that phone.
        if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(code)) await batch[n].ref.delete().catch(() => {});
      }));
    }
    return { sent };
  } catch (e) {
    console.error('[admin alerts] not sent:', e?.message || e);
    return { sent: 0, error: true };
  }
}

const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`;

/** Alerts for the public forms (contact, partner, volunteer). */
export function formAlert(form, id, data) {
  if (form === 'contact') return { kind: 'message', id, title: `New message from ${clip(data.fullName, 40) || 'a visitor'}`, body: data.subject ? `${data.subject}: ${data.message || ''}` : data.message };
  if (form === 'partner') return { kind: 'partner', id, title: `Partnership request: ${clip(data.organization || data.contactPerson, 45)}`, body: data.message || data.type || data.orgType || '' };
  if (form === 'volunteer') return { kind: 'volunteer', id, title: `New volunteer: ${clip(data.fullName, 45)}`, body: [data.state, data.nationality].filter(Boolean).join(', ') || 'Tap to review' };
  return null;
}

export function donationAlert(id, d) {
  return { kind: 'donation', id, title: `New donation: ${naira(d.amount)}`, body: `${d.donorName || 'Anonymous'}${d.fundTitle ? ` · ${d.fundTitle}` : ''}` };
}

const COMMENT_PARENTS = ['podcasts', 'audios', 'ebooks', 'news', 'articles', 'research', 'videos'];
const COMMENT_WINDOW_MS = 15 * 60 * 1000;

/**
 * A site page or the app reports a comment it has just posted; the server checks it
 * really is new and alerts the admins once. Input: { parent, parentId, commentId }.
 */
export async function commentAlert(deps, { parent, parentId, commentId } = {}, now = Date.now()) {
  const okId = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(s);
  if (!COMMENT_PARENTS.includes(parent) || !okId(parentId) || !okId(commentId)) return { status: 400, body: { ok: false, error: 'bad_request' } };
  const parentRef = deps.db.collection(parent).doc(parentId);
  const ref = parentRef.collection('comments').doc(commentId);
  const fresh = await deps.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const c = snap.data();
    const at = ms(c.createdAt) || Number(c.createdAtClient) || 0;
    if (c.adminAlertedAt || !at || now - at > COMMENT_WINDOW_MS) return null;
    tx.update(ref, { adminAlertedAt: deps.serverTimestamp() });
    return c;
  });
  if (!fresh) return { status: 200, body: { ok: true, alerted: false } };
  const p = await parentRef.get();
  const title = p.exists ? (p.data().title || p.data().headline || p.data().researchTitle || '') : '';
  await alertAdmins(deps, {
    kind: 'comment',
    id: `${parent}/${parentId}/comments/${commentId}`,
    title: `New comment${title ? ` on ${clip(title, 50)}` : ''}`,
    body: `${clip(fresh.author, 40) || 'Someone'}: ${fresh.text || ''}`,
  });
  return { status: 200, body: { ok: true, alerted: true } };
}
