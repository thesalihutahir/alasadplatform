import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { rateLimit, clientIp } from '@/lib/forms/protect';
import { commentAlert } from '@/lib/push/adminAlerts';

export const runtime = 'nodejs';

// Public: a page (or the app) reports the comment it has just posted, so admins get
// an alert on their phones. Safe to call with anything: only a real comment posted in
// the last 15 minutes, never reported before, causes an alert.
export async function POST(request) {
  let body;
  try { body = JSON.parse((await request.text()).slice(0, 2000)); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  try {
    const db = getAdminDb();
    if (!(await rateLimit(db, { key: `comment-alert:${clientIp(request) || 'unknown'}`, limit: 10, windowMs: 10 * 60 * 1000 }))) {
      return NextResponse.json({ ok: false, error: 'too_many' }, { status: 429 });
    }
    const deps = { db, serverTimestamp: () => FieldValue.serverTimestamp(), sendMulticast: (m) => getMessaging().sendEachForMulticast(m) };
    const { status, body: out } = await commentAlert(deps, body || {});
    return NextResponse.json(out, { status });
  } catch (err) {
    console.error('[comment-alert] failed:', err?.message || err);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
