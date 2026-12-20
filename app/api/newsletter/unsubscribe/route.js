import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { verifyUnsubscribeToken } from '@/lib/email/tokens';
import { unsubscribe } from '@/lib/forms/submit';

export const runtime = 'nodejs';

// One-click unsubscribe (RFC 8058): mail apps POST here with ?e=&t= in the URL.
// The unsubscribe page posts here too, with the same values in the JSON body.
export async function POST(request) {
  const url = new URL(request.url);
  let email = url.searchParams.get('e');
  let token = url.searchParams.get('t');
  if (!email || !token) {
    try { const b = await request.json(); email = b?.e; token = b?.t; } catch { /* form-encoded one-click body */ }
  }
  email = String(email || '').trim().toLowerCase();
  if (!verifyUnsubscribeToken(email, token)) return NextResponse.json({ ok: false, error: 'invalid_link' }, { status: 400 });
  try {
    await unsubscribe({ db: getAdminDb(), serverTimestamp: () => FieldValue.serverTimestamp() }, email);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[newsletter] unsubscribe failed:', err?.message || err);
    return NextResponse.json({ ok: false, error: 'server_error' }, { status: 500 });
  }
}
