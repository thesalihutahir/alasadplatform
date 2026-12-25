import { NextResponse } from 'next/server';
import { realDeps } from '@/lib/admin/deps';
import { getMessaging } from 'firebase-admin/messaging';
import { publishDue } from '@/lib/admin/maintenanceService';
import { remindNext } from '@/lib/live/schedule';

export const runtime = 'nodejs';

// Public, idempotent, takes no input. Publishes scheduled content whose time has
// come. Throttled per server instance so it can't be used to generate load.
let lastRun = 0;
export async function GET() {
  const now = Date.now();
  if (now - lastRun < 30_000) return NextResponse.json({ ok: true, skipped: true });
  lastRun = now;
  try {
    const deps = { ...realDeps(), sendPush: (message) => getMessaging().send(message) };
    const result = await publishDue(deps);
    const live = await remindNext(deps).catch((e) => { console.error('live reminder failed:', e?.message || e); return {}; });
    return NextResponse.json({ ok: true, ...result, liveReminder: Boolean(live.reminded) });
  } catch (err) {
    console.error('tick failed:', err?.message || err);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
