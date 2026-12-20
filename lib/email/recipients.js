import { emailConfig } from './config';

// Form alerts go to every active Super Admin (owner's choice, 20 Dec 2026).
// STAFF_NOTIFY_EMAILS overrides this; the reply-to address is the last resort.
let cache = { at: 0, list: [] };
const TTL = 5 * 60 * 1000;

export async function staffRecipients(db, now = Date.now()) {
  const cfg = emailConfig();
  if (cfg.staffOverride.length) return cfg.staffOverride;
  if (cache.list.length && now - cache.at < TTL) return cache.list;
  try {
    const snap = await db.collection('users').where('role', '==', 'super_admin').get();
    const list = [...new Set(snap.docs
      .map((d) => d.data())
      .filter((u) => u.status === 'active' && typeof u.email === 'string' && u.email.includes('@'))
      .map((u) => u.email.trim().toLowerCase()))];
    if (list.length) {
      cache = { at: now, list };
      return list;
    }
  } catch (err) {
    console.error('[email] could not load Super Admin emails:', err?.message || err);
  }
  return [cfg.replyTo];
}

export function _resetRecipientsCache() { cache = { at: 0, list: [] }; }
