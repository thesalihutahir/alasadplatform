import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { submitForm } from '@/lib/forms/submit';
import { verifyTurnstile, rateLimit, clientIp } from '@/lib/forms/protect';
import { sendEmail } from '@/lib/email/send';
import { unsubscribeToken } from '@/lib/email/tokens';
import { emailConfig } from '@/lib/email/config';

export const runtime = 'nodejs';

// Public endpoint for the contact, volunteer, partner and newsletter forms.
export async function POST(request) {
  let payload;
  try {
    const raw = await request.text();
    if (raw.length > 20_000) return NextResponse.json({ ok: false, error: 'too_large' }, { status: 413 });
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, error: 'bad_request' }, { status: 400 });
  }
  try {
    const deps = {
      db: getAdminDb(),
      serverTimestamp: () => FieldValue.serverTimestamp(),
      sendEmail,
      verifyTurnstile,
      rateLimit,
      unsubscribeToken,
      staff: emailConfig().staff,
    };
    const { status, body } = await submitForm(deps, {
      form: String(payload?.form || ''),
      fields: payload?.fields,
      honeypot: payload?.website,
      turnstileToken: payload?.turnstileToken,
      ip: clientIp(request),
    });
    return NextResponse.json(body, { status });
  } catch (err) {
    console.error('[forms] submission failed:', err?.message || err);
    return NextResponse.json({ ok: false, error: 'server_error' }, { status: 500 });
  }
}
