import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { r2FromEnv } from '@/lib/r2';
import { runBackup } from '@/lib/backup';
import { purgeOld } from '@/lib/appErrors';
import { sendEmail } from '@/lib/email/send';
import { staffRecipients } from '@/lib/email/recipients';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Called once a day by Vercel Cron (vercel.json), which sends "Authorization: Bearer <CRON_SECRET>".
// Without CRON_SECRET set on the hosting, it does nothing.
function allowed(request) {
  const secret = process.env.CRON_SECRET || '';
  const got = request.headers.get('authorization') || '';
  const want = `Bearer ${secret}`;
  return secret.length >= 16 && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

export async function GET(request) {
  if (!allowed(request)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = getAdminDb();
  const status = db.collection('system_status').doc('backup');
  await purgeOld({ db, now: () => new Date() }).catch((e) => console.error('[cron] app error purge failed:', e?.message || e));
  try {
    const r = await runBackup({ db, r2: r2FromEnv(), now: () => new Date() });
    await status.set({ lastOkAt: new Date(), key: r.key, docs: r.docs, bytes: r.bytes, lastError: null }, { merge: true });
    return NextResponse.json({ ok: true, key: r.key, docs: r.docs, bytes: r.bytes, removed: r.removed });
  } catch (e) {
    const message = String(e?.message || e).slice(0, 300);
    console.error('[backup] failed:', message);
    await status.set({ lastError: { at: new Date(), message } }, { merge: true }).catch(() => {});
    try {
      const to = await staffRecipients(db);
      await sendEmail({ to, subject: 'Daily website backup failed', text: `Today's copy of the website database could not be made.\n\n${message}\n\nIt will try again tomorrow. If this repeats, ask for help.`,
        html: `<p>Today's copy of the website database could not be made.</p><p style="color:#888">${message.replace(/[<>&]/g, '')}</p><p>It will try again tomorrow. If this repeats, ask for help.</p>` });
    } catch { /* the log above is enough */ }
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
