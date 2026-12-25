import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { rateLimit, clientIp } from '@/lib/forms/protect';
import { saveSubscription, removeSubscription } from '@/lib/push/webPush';

export const runtime = 'nodejs';

// Public: the iPhone web app turns notifications on ({ subscription, topics }) or off ({ endpoint }).
async function handle(request, fn) {
  let body;
  try { body = JSON.parse((await request.text()).slice(0, 4000)); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  try {
    const db = getAdminDb();
    if (!(await rateLimit(db, { key: `web-push:${clientIp(request) || 'unknown'}`, limit: 30, windowMs: 60 * 60 * 1000 }))) {
      return NextResponse.json({ ok: false, error: 'too_many' }, { status: 429 });
    }
    return NextResponse.json(await fn({ db, now: () => new Date() }, body));
  } catch (err) {
    if (err?.status === 400) return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
    console.error('[web-push] subscribe failed:', err?.message || err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export const POST = (request) => handle(request, saveSubscription);
export const DELETE = (request) => handle(request, removeSubscription);
