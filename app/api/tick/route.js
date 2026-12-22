import { NextResponse } from 'next/server';
import { realDeps } from '@/lib/admin/deps';
import { getMessaging } from 'firebase-admin/messaging';
import { publishDue } from '@/lib/admin/maintenanceService';

export const runtime = 'nodejs';

// Public, idempotent, takes no input. Publishes scheduled content whose time has
// come. Throttled per server instance so it can't be used to generate load.
let lastRun = 0;
export async function GET() {
  const now = Date.now();
  if (now - lastRun < 30_000) return NextResponse.json({ ok: true, skipped: true });
  lastRun = now;
  try {
    const result = await publishDue({ ...realDeps(), sendPush: (message) => getMessaging().send(message) });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error('tick failed:', err?.message || err);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
