import { NextResponse } from 'next/server';
import { getAdminAuth, getAdminDb } from '@/lib/firebaseAdmin';
import { rateLimit, clientIp } from '@/lib/forms/protect';
import { sendEmail } from '@/lib/email/send';
import { emailConfig, SITE_URL } from '@/lib/email/config';
import { passwordReset } from '@/lib/email/templates';
import { customPasswordLink } from '@/lib/setPasswordLink';

export const runtime = 'nodejs';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Branded "reset your password" email for admin accounts.
// Always answers { ok: true } for a valid request, so nobody can test which emails have accounts.
// { fallback: true } tells the page to use Firebase's own email instead (sending not set up).
export async function POST(request) {
  let email = '';
  try { email = String((await request.json())?.email || '').trim().toLowerCase(); } catch { /* bad body */ }
  if (!EMAIL_RE.test(email) || email.length > 200) return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });
  if (!emailConfig().apiKey) return NextResponse.json({ ok: false, fallback: true });
  try {
    const db = getAdminDb();
    const allowed = await rateLimit(db, { key: `reset:${clientIp(request) || 'unknown'}`, limit: 5, windowMs: 15 * 60 * 1000 });
    if (!allowed) return NextResponse.json({ ok: false, error: 'too_many' }, { status: 429 });
    let user = null;
    try { user = await getAdminAuth().getUserByEmail(email); } catch { user = null; }
    if (user && !user.disabled) {
      let link = null;
      try { link = await getAdminAuth().generatePasswordResetLink(email, { url: `${SITE_URL}/admin/login` }); }
      catch { try { link = await getAdminAuth().generatePasswordResetLink(email); } catch { link = null; } }
      if (!link) return NextResponse.json({ ok: false, fallback: true });
      link = customPasswordLink(link, { mode: 'resetPassword', email });
      const r = await sendEmail({ to: email, ...passwordReset({ displayName: user.displayName || '', link }), tags: [{ name: 'type', value: 'password_reset' }] });
      if (!r.sent) return NextResponse.json({ ok: false, fallback: true });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[password-reset] failed:', err?.message || err);
    return NextResponse.json({ ok: false, fallback: true });
  }
}
