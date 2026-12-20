import crypto from 'crypto';

/** Cloudflare Turnstile check. Skipped (passes) when TURNSTILE_SECRET_KEY is not configured. */
export async function verifyTurnstile(token, ip, { fetchImpl = fetch } = {}) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token || typeof token !== 'string' || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret, response: token, ...(ip ? { remoteip: ip } : {}) });
    const res = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const json = await res.json();
    return json?.success === true;
  } catch (err) {
    console.error('[forms] Turnstile check failed:', err?.message || err);
    return false;
  }
}

export function clientIp(request) {
  const fwd = request.headers.get('x-forwarded-for') || '';
  return fwd.split(',')[0].trim() || request.headers.get('x-real-ip') || '';
}

/**
 * Fixed-window rate limit stored in Firestore (rate_limits, server-only).
 * The IP is stored only as a salted hash. Returns true when the request is allowed.
 */
export async function rateLimit(db, { key, limit, windowMs, now = Date.now() }) {
  const salt = process.env.EMAIL_TOKEN_SECRET || process.env.FIREBASE_CLIENT_EMAIL || 'aef';
  const id = crypto.createHash('sha256').update(`${salt}:${key}`).digest('hex').slice(0, 40);
  const ref = db.collection('rate_limits').doc(id);
  try {
    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const d = snap.exists ? snap.data() : null;
      const fresh = !d || now - (d.windowStart || 0) > windowMs;
      const count = fresh ? 1 : (d.count || 0) + 1;
      tx.set(ref, { windowStart: fresh ? now : d.windowStart, count, expiresAt: new Date(now + windowMs) });
      return count <= limit;
    });
  } catch (err) {
    // Fail open: a storage hiccup must not block genuine visitors.
    console.error('[forms] rate limit check failed:', err?.message || err);
    return true;
  }
}
