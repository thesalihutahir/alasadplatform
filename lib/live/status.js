// Shared (website, server) view of general_settings/live. No secrets here.

// Facebook ends a live after 8 hours, so an older "live" flag (say the phone lost power
// before it could say "ended") is treated as over.
export const MAX_LIVE_HOURS = 8;

const ms = (t) => (t?.toMillis ? t.toMillis() : t instanceof Date ? t.getTime() : typeof t === 'number' ? t : 0);

export function publicStatus(d, now = new Date()) {
  const started = ms(d?.startedAt);
  const fresh = Boolean(started) && now.getTime() - started < MAX_LIVE_HOURS * 3600_000;
  return { active: Boolean(d?.active && fresh), title: d?.title || '', videoUrl: d?.videoUrl || '', startedAt: started || null,
    orientation: d?.orientation === 'portrait' ? 'portrait' : 'landscape' };
}

/** Facebook's embedded player for a live video link, or its Page timeline when no link is known yet. */
export function facebookEmbed({ videoUrl, pageUrl }) {
  if (videoUrl) return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(videoUrl)}&show_text=false&autoplay=true&mute=true&width=1280`;
  if (pageUrl) return `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(pageUrl)}&tabs=timeline&width=500&height=700&small_header=true&adapt_container_width=true&hide_cover=true`;
  return '';
}
