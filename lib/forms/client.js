"use client";

import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { formSpec } from './schema';

/**
 * Sends a public form to /api/forms (which saves it and emails the visitor and staff).
 * If the server itself is unreachable or errors, contact/volunteer/partner forms fall back
 * to saving directly (as before), so a submission is never lost; emails are then skipped.
 * Returns { ok: true } or { ok: false, error, field? }.
 */
export async function submitPublicForm(form, fields, { turnstileToken, website } = {}) {
  try {
    const res = await fetch('/api/forms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ form, fields, turnstileToken, website }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, ...body };
    if (res.status < 500) return { ok: false, error: body.error || 'invalid', field: body.field };
  } catch {
    // network problem: try the direct save below
  }
  const spec = formSpec(form);
  if (!spec) return { ok: false, error: 'server_error' };
  try {
    const clean = Object.fromEntries(Object.entries(fields).filter(([k, v]) => k in spec.fields && typeof v === 'string' && v.trim()).map(([k, v]) => [k, v.trim()]));
    await addDoc(collection(db, spec.collection), { ...clean, status: spec.status, [spec.timeField]: serverTimestamp() });
    return { ok: true, fallback: true };
  } catch {
    return { ok: false, error: 'server_error' };
  }
}

export function formErrorMessage(result) {
  switch (result?.error) {
    case 'too_many': return 'You have sent several submissions in a short time. Please wait a few minutes and try again.';
    case 'verification_failed': return 'We could not verify you are human. Please complete the check and try again.';
    case 'invalid': return result.field === 'email' ? 'Please enter a valid email address.' : 'Please check the form: a field is missing or too long.';
    default: return 'We could not send your form. Please check your connection and try again.';
  }
}
