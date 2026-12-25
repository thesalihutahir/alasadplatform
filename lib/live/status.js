// Shared view of general_settings/live (read by the apps; written only by the server). No secrets here.

// Facebook ends a live after 8 hours, so an older "live" flag (say the phone lost power
// before it could say "ended") is treated as over.
export const MAX_LIVE_HOURS = 8;

const ms = (t) => (t?.toMillis ? t.toMillis() : t instanceof Date ? t.getTime() : typeof t === 'number' ? t : 0);

// The next planned live (same shape as lib/live/schedule.js nextView), or null once it is 3 hours past.
function nextOf(n, now) {
  const at = ms(n?.at);
  if (!at || at < now.getTime() - 3 * 3600_000) return null;
  return { at, title: n.title || '', orientation: n.orientation === 'portrait' ? 'portrait' : 'landscape' };
}

export function publicStatus(d, now = new Date()) {
  const started = ms(d?.startedAt);
  const fresh = Boolean(started) && now.getTime() - started < MAX_LIVE_HOURS * 3600_000;
  return { active: Boolean(d?.active && fresh), title: d?.title || '', videoUrl: d?.videoUrl || '', startedAt: started || null,
    orientation: d?.orientation === 'portrait' ? 'portrait' : 'landscape', next: nextOf(d?.next, now) };
}
