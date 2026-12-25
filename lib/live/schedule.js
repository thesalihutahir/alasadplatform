import { writeAudit } from '../admin/audit';
import { ApiError } from '../admin/errors';
import { cleanPush, fcmMessage } from '../push/message';

/**
 * The next planned live, so the apps can say "Coming up" before it starts.
 *
 * general_settings/live.next (public read): { at: Timestamp, title, orientation:'landscape'|'portrait' } | null
 * live_config/schedule (server-only): { remindedFor: <at ms> } — the 15-minute reminder goes out once.
 * Going live writes general_settings/live afresh, which clears next.
 */
export const REMIND_BEFORE_MS = 15 * 60_000;
const KEEP_AFTER_MS = 3 * 3600_000; // a plan nobody went live for is dropped 3 hours after its time
const MAX_AHEAD_MS = 90 * 24 * 3600_000;

const STATUS = (db) => db.collection('general_settings').doc('live');
const SCHEDULE = (db) => db.collection('live_config').doc('schedule');
const ms = (t) => (t?.toMillis ? t.toMillis() : t instanceof Date ? t.getTime() : typeof t === 'number' ? t : 0);

/** The public view of next, or null. */
export function nextView(next, now = new Date()) {
  const at = ms(next?.at);
  if (!at || at < now.getTime() - KEEP_AFTER_MS) return null;
  return { at, title: next.title || '', orientation: next.orientation === 'portrait' ? 'portrait' : 'landscape' };
}

export function cleanNext(body, now = new Date()) {
  const raw = body?.at;
  const at = typeof raw === 'number' ? raw : Date.parse(typeof raw === 'string' ? raw : '');
  if (!Number.isFinite(at)) throw new ApiError(400, 'invalid', 'Choose the date and time of the live.');
  if (at < now.getTime() + 60_000) throw new ApiError(400, 'invalid', 'Choose a time in the future.');
  if (at > now.getTime() + MAX_AHEAD_MS) throw new ApiError(400, 'invalid', 'Choose a time within the next 90 days.');
  const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 120) : '';
  if (!title) throw new ApiError(400, 'invalid', 'Add a title.');
  return { at: new Date(at), title, orientation: body?.orientation === 'portrait' ? 'portrait' : 'landscape' };
}

/** "Sun 28 Dec, 8:00 PM" in Nigeria's time, for notifications. */
export function whenText(at) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
    .format(new Date(at)).replace(/\bam\b/, 'AM').replace(/\bpm\b/, 'PM');
}

/**
 * PUT /api/admin/live/schedule { at, title, orientation, notify? } or { clear: true }.
 * Only people allowed to go live (checked by the caller via mayGoLive).
 */
export async function saveSchedule(deps, caller, body, ctx) {
  if (body?.clear === true) {
    await STATUS(deps.db).set({ next: null }, { merge: true });
    await writeAudit(deps, { actor: caller, action: 'live.schedule.clear', category: 'content', entity: { type: 'live', id: 'next', title: 'Next live' },
      summary: 'Removed the planned live', ctx });
    return { ok: true, next: null };
  }
  const next = cleanNext(body, deps.now());
  await STATUS(deps.db).set({ next }, { merge: true });
  await SCHEDULE(deps.db).set({ remindedFor: null }, { merge: true });
  let notified = false;
  if (body.notify === true && deps.sendPush) {
    try {
      await deps.sendPush(fcmMessage(cleanPush({ title: 'Coming up live', body: `${next.title} · ${whenText(next.at)}`, path: '/live' })));
      notified = true;
    } catch (e) { console.error('[live] schedule notice failed:', e?.message || e); }
  }
  await writeAudit(deps, { actor: caller, action: 'live.schedule', category: 'content', entity: { type: 'live', id: 'next', title: next.title },
    summary: `Planned a live for ${whenText(next.at)}: "${next.title}"${notified ? ' (app users notified)' : ''}`, ctx });
  return { ok: true, notified, next: nextView(next, deps.now()) };
}

/**
 * Run by /api/tick: sends "starting soon" once, about 15 minutes before, and drops a plan that has passed.
 * deps.sendPush takes a ready FCM message.
 */
export async function remindNext(deps) {
  const snap = await STATUS(deps.db).get();
  const d = snap.exists ? snap.data() : {};
  const at = ms(d.next?.at);
  if (!at) return { reminded: false };
  const now = deps.now().getTime();
  if (at < now - KEEP_AFTER_MS) { await STATUS(deps.db).set({ next: null }, { merge: true }); return { reminded: false, dropped: true }; }
  if (d.active || at - now > REMIND_BEFORE_MS || at < now - 5 * 60_000 || !deps.sendPush) return { reminded: false };
  // Two visits at once: only the one that marks it sends.
  const mine = await deps.db.runTransaction(async (tx) => {
    const s = await tx.get(SCHEDULE(deps.db));
    if (s.exists && s.data().remindedFor === at) return false;
    tx.set(SCHEDULE(deps.db), { remindedFor: at }, { merge: true });
    return true;
  });
  if (!mine) return { reminded: false };
  try {
    await deps.sendPush(fcmMessage(cleanPush({ title: 'Live starting soon', body: d.next.title || 'Join us live in the app', path: '/live' })));
    return { reminded: true };
  } catch (e) { console.error('[live] reminder failed:', e?.message || e); return { reminded: false }; }
}
