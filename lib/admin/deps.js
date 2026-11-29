import crypto from 'crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb, getAdminAuth, getAdminBucket } from '@/lib/firebaseAdmin';

/** Real dependencies for API routes. Tests inject fakes with the same shape. */
export function realDeps() {
  const db = getAdminDb();
  return {
    db,
    auth: getAdminAuth(),
    // Lazy: routes that never touch Storage keep working even if the bucket setting is missing.
    get bucket() { return getAdminBucket(); },
    bucketName: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    now: () => new Date(),
    serverTimestamp: () => FieldValue.serverTimestamp(),
    deleteField: () => FieldValue.delete(),
    randomPassword: () => crypto.randomBytes(24).toString('base64url'),
    sendResetEmail,
    generateLink: async (email, continueUrl) => {
      try { return await getAdminAuth().generatePasswordResetLink(email, { url: continueUrl }); }
      catch { try { return await getAdminAuth().generatePasswordResetLink(email); } catch { return null; } }
    },
  };
}

async function sendResetEmail(email, continueUrl) {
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
