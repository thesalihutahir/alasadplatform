import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { rateLimit, clientIp } from '@/lib/forms/protect';
import { saveReport } from '@/lib/appErrors';

export const runtime = 'nodejs';

// Public: the apps send a short error report { app:'public'|'admin', version, android, message, stack }. No personal data.
export async function POST(request) {
  let body;
  try { body = JSON.parse((await request.text()).slice(0, 6000)); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  try {
    const db = getAdminDb();
    if (!(await rateLimit(db, { key: `app-error:${clientIp(request) || 'unknown'}`, limit: 20, windowMs: 60 * 60 * 1000 }))) {
      return NextResponse.json({ ok: false, error: 'too_many' }, { status: 429 });
    }
    return NextResponse.json(await saveReport({ db, now: () => new Date() }, body));
  } catch (err) {
    const status = err?.status === 400 ? 400 : 200;
    if (status !== 400) console.error('[app-error] failed:', err?.message || err);
    return NextResponse.json({ ok: false }, { status });
  }
}
