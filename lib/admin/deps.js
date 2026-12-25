import crypto from 'crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { r2FromEnv } from '@/lib/r2';
import { getAdminDb, getAdminAuth, getAdminBucket } from '@/lib/firebaseAdmin';
import { sendEmail } from '@/lib/email/send';
import { emailConfig } from '@/lib/email/config';
import { adminInvite, signInCode } from '@/lib/email/templates';
import { customPasswordLink } from '@/lib/setPasswordLink';

/** Real dependencies for API routes. Tests inject fakes with the same shape. */
export function realDeps() {
  const db = getAdminDb();
  return {
    db,
    auth: getAdminAuth(),
    // Lazy: routes that never touch Storage keep working even if the bucket setting is missing.
    get bucket() { return getAdminBucket(); },
    get videos() { return r2FromEnv(); }, // uploaded videos (Cloudflare R2); null until configured
    bucketName: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    now: () => new Date(),
    serverTimestamp: () => FieldValue.serverTimestamp(),
    deleteField: () => FieldValue.delete(),
    randomPassword: () => crypto.randomBytes(24).toString('base64url'),
    sendResetEmail,
    // Two-step sign-in codes go by email; without Resend there is no way to send them.
    sendCodeEmail: emailConfig().apiKey
      ? async ({ to, name, code }) => (await sendEmail({ to, ...signInCode({ displayName: name, code }), tags: [{ name: 'type', value: 'signin_code' }] })).sent
      : null,
    generateLink: async (email, continueUrl) => {
      let link = null;
      try { link = await getAdminAuth().generatePasswordResetLink(email, { url: continueUrl }); }
      catch { try { link = await getAdminAuth().generatePasswordResetLink(email); } catch { link = null; } }
      return link ? customPasswordLink(link, { mode: 'invite', email }) : null;
    },
  };
}

async function sendResetEmail(email, continueUrl) {
  // Branded invitation through Resend when configured; otherwise Firebase's own email.
  if (emailConfig().apiKey) {
    let link = null;
    try { link = await getAdminAuth().generatePasswordResetLink(email, { url: continueUrl }); }
    catch { try { link = await getAdminAuth().generatePasswordResetLink(email); } catch { link = null; } }
    if (link) {
      link = customPasswordLink(link, { mode: 'invite', email });
      let displayName = '';
      try { displayName = (await getAdminAuth().getUserByEmail(email)).displayName || ''; } catch { /* greeting falls back */ }
      const sent = await sendEmail({ to: email, ...adminInvite({ displayName, link }), tags: [{ name: 'type', value: 'admin_invite' }] });
      if (sent.sent) return { sent: true };
    }
  }
  const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!key) return { sent: false };
  const call = (withContinue) => fetch(`https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestType: 'PASSWORD_RESET', email, ...(withContinue ? { continueUrl, canHandleCodeInApp: false } : {}) }),
  });
  try {
    let res = await call(true);
    if (!res.ok) res = await call(false); // continue URL may not be an authorised domain
    return { sent: res.ok };
  } catch { return { sent: false }; }
}
