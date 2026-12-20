import crypto from 'crypto';

// Signed, non-expiring unsubscribe tokens: HMAC(email). The secret is
// EMAIL_TOKEN_SECRET, or (if unset) derived from the server-only Firebase key.
function secret() {
  const s = process.env.EMAIL_TOKEN_SECRET || process.env.FIREBASE_PRIVATE_KEY || '';
  if (!s) throw new Error('No secret available for email tokens');
  return crypto.createHash('sha256').update(`aef-unsub:${s}`).digest();
}

export function unsubscribeToken(email) {
  return crypto.createHmac('sha256', secret()).update(String(email).toLowerCase()).digest('base64url');
}

export function verifyUnsubscribeToken(email, token) {
  if (!email || !token || typeof token !== 'string') return false;
  const expected = Buffer.from(unsubscribeToken(email));
  const given = Buffer.from(token);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}
