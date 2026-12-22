"use client";

import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';

/**
 * Sends the branded reset email through our server; falls back to Firebase's own email
 * when the server can't (sending not set up, or a network problem). Throws only on 'too_many'.
 */
export async function requestPasswordReset(email) {
  const value = String(email || '').trim();
  try {
    const res = await fetch('/api/password-reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: value }) });
    const body = await res.json().catch(() => ({}));
    if (res.status === 429) throw new Error('Too many requests. Please wait a few minutes and try again.');
    if (body.ok) return;
  } catch (err) {
    if (err?.message?.startsWith('Too many')) throw err;
  }
  await sendPasswordResetEmail(auth, value);
}
