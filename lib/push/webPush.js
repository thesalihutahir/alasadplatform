import { createHash } from 'node:crypto';
import { ApiError } from '../admin/errors';

/**
 * Notifications for the iPhone versions (installable web apps at /app/ and /admin-app/), using standard Web Push.
 * Subscriptions are server-only in web_push_subs/{sha256(endpoint)}: { endpoint, keys, topics[], createdAt, updatedAt }.
 * Keys in Vercel: WEB_PUSH_PUBLIC_KEY, WEB_PUSH_PRIVATE_KEY, WEB_PUSH_SUBJECT (mailto:...). Without them nothing is sent.
 */
const COL = (db) => db.collection('web_push_subs');
const idFor = (endpoint) => createHash('sha256').update(endpoint).digest('hex').slice(0, 40);
const TOPIC_RE = /^[\w-]{1,40}$/;

export const webPushConfigured = () => Boolean(process.env.WEB_PUSH_PUBLIC_KEY && process.env.WEB_PUSH_PRIVATE_KEY);
export const webPushVapid = () => ({
  subject: process.env.WEB_PUSH_SUBJECT || 'mailto:info@alasadfoundation.org',
  publicKey: process.env.WEB_PUSH_PUBLIC_KEY || '', privateKey: process.env.WEB_PUSH_PRIVATE_KEY || '',
});

function cleanEndpoint(v) {
  if (typeof v !== 'string' || v.length > 1000) return '';
  try { const u = new URL(v); return u.protocol === 'https:' ? v : ''; } catch { return ''; }
}

export function cleanSubscription(body) {
  const sub = body?.subscription || {};
  const endpoint = cleanEndpoint(sub.endpoint);
  const p256dh = typeof sub.keys?.p256dh === 'string' ? sub.keys.p256dh.slice(0, 200) : '';
  const auth = typeof sub.keys?.auth === 'string' ? sub.keys.auth.slice(0, 100) : '';
  if (!endpoint || !p256dh || !auth) throw new ApiError(400, 'invalid', 'A push subscription with endpoint and keys is required.');
  const topics = [...new Set((Array.isArray(body.topics) ? body.topics : ['all']).filter((t) => typeof t === 'string' && TOPIC_RE.test(t)))].slice(0, 20);
  if (!topics.includes('all')) topics.unshift('all');
  return { endpoint, keys: { p256dh, auth }, topics };
}

export async function saveSubscription(deps, body) {
  const s = cleanSubscription(body);
  const ref = COL(deps.db).doc(idFor(s.endpoint));
  const old = await ref.get();
  await ref.set({ ...s, updatedAt: deps.now(), ...(old.exists ? {} : { createdAt: deps.now() }) }, { merge: true });
  return { ok: true };
}

export async function removeSubscription(deps, body) {
  const endpoint = cleanEndpoint(body?.endpoint || body?.subscription?.endpoint);
  if (!endpoint) throw new ApiError(400, 'invalid', 'endpoint is required.');
  await COL(deps.db).doc(idFor(endpoint)).delete();
  return { ok: true };
}

/** Turns the FCM message we already build into the web payload { title, body, image, path }. */
export function webPayload(message) {
  const n = message?.notification || {};
  return { title: n.title || '', body: n.body || '', image: message?.data?.image || n.imageUrl || null, path: message?.data?.path || '/' };
}

/**
 * Sends one FCM-shaped message to every web subscription on its topic. Gone subscriptions (404/410) are removed.
 * deps: { db, send(subscription, payloadString, options) } — send is web-push's sendNotification.
 */
export async function sendWebPush(deps, message) {
  const topic = message?.topic || 'all';
  const snap = await COL(deps.db).where('topics', 'array-contains', topic).limit(5000).get();
  const payload = JSON.stringify(webPayload(message));
  let sent = 0; let removed = 0; let failed = 0;
  const docs = snap.docs;
  for (let i = 0; i < docs.length; i += 50) {
    await Promise.all(docs.slice(i, i + 50).map(async (d) => {
      const s = d.data();
      try {
        await deps.send({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: 24 * 3600, urgency: 'high', timeout: 10_000 });
        sent += 1;
      } catch (e) {
        if (e?.statusCode === 404 || e?.statusCode === 410) { removed += 1; await d.ref.delete().catch(() => {}); } else failed += 1;
      }
    }));
  }
  return { sent, removed, failed };
}
