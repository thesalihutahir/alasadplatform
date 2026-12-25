import { SITE_URL } from '@/lib/email/config';

/**
 * Turns Firebase's password link into our own set-password page, keeping its one-time code:
 * /admin/set-password?mode=invite|resetPassword&oobCode=…&email=…
 * The Admin app opens the same address when installed (Android App Links).
 * Returns the original link if it has no code (never a broken link).
 */
export function customPasswordLink(firebaseLink, { mode = 'resetPassword', email = '' } = {}) {
  if (!firebaseLink) return firebaseLink;
  let code = '';
  try { code = new URL(firebaseLink).searchParams.get('oobCode') || ''; } catch { return firebaseLink; }
  if (!/^[A-Za-z0-9_-]{10,}$/.test(code)) return firebaseLink;
  const q = new URLSearchParams({ mode: mode === 'invite' ? 'invite' : 'resetPassword', oobCode: code });
  if (email) q.set('email', String(email).toLowerCase());
  return `${SITE_URL}/admin/set-password?${q}`;
}
