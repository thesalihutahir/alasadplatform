// Optional Facebook Page connection for going live (server only).
// With FB_PAGE_ID and FB_PAGE_TOKEN set (a Page access token with pages_manage_posts and
// pages_read_engagement), the server creates each live on the Page itself: the phone gets a
// one-time stream address, and the live's Facebook link is known at once (so the app can play it).
// Without them, the saved persistent stream key is used and an admin can paste the link.

const VERSION = process.env.FB_GRAPH_VERSION || 'v24.0';

export function facebookConfigured(env = process.env) {
  return Boolean(env.FB_PAGE_ID && env.FB_PAGE_TOKEN);
}

/** Splits rtmps://host:443/rtmp/<key> into { server, key }. */
export function splitStreamUrl(url) {
  const m = /^(rtmps:\/\/[^/]+\/rtmp\/)(.+)$/.exec(url || '');
  if (!m) throw new Error('Facebook did not return a stream address.');
  return { server: m[1], key: m[2] };
}

export function makeFacebook({ fetchImpl = fetch, env = process.env } = {}) {
  const pageId = env.FB_PAGE_ID;
  const token = env.FB_PAGE_TOKEN;
  async function call(path, params = {}, method = 'POST') {
    const qs = new URLSearchParams({ ...params, access_token: token });
    const url = `https://graph.facebook.com/${VERSION}/${path}`;
    const res = method === 'POST' ? await fetchImpl(url, { method, body: qs }) : await fetchImpl(`${url}?${qs}`, method === 'GET' ? undefined : { method });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) throw new Error(json.error?.message || `Facebook answered ${res.status}`);
    return json;
  }
  return {
    /** Creates a live on the Page that starts as soon as the phone connects. */
    /** test: an unpublished live, hidden from the public; only the Page's admins can reach it (Facebook may delete it after a few hours). */
    async createLive({ title, test = false }) {
      const made = await call(`${pageId}/live_videos`, { status: test ? 'UNPUBLISHED' : 'LIVE_NOW', ...(title ? { title } : {}) });
      const { server, key } = splitStreamUrl(made.secure_stream_url);
      let link = '';
      try {
        const info = await call(made.id, { fields: 'permalink_url,video' }, 'GET');
        if (info.permalink_url) link = new URL(info.permalink_url, 'https://www.facebook.com').toString();
        else if (info.video?.id) link = `https://www.facebook.com/${pageId}/videos/${info.video.id}/`;
      } catch { /* the link is a nice-to-have */ }
      return { id: made.id, server, key, link };
    },
    setTitle: (id, title) => call(id, { title }),
    endLive: (id) => call(id, { end_live_video: 'true' }),
    // Answers a comment as the Page (needs pages_manage_engagement on the Page token).
    reply: (commentId, message) => call(`${commentId}/comments`, { message }),
    deleteLive: (id) => call(id, {}, 'DELETE'),
    /**
     * Viewers now and the newest comments of a live. Asked separately, so one refusal never hides the other;
     * a comments refusal is reported (commentsError), not thrown.
     */
    async audience(id) {
      const fields = 'id,from{id,name},message,created_time';
      const [views, comments] = await Promise.allSettled([
        call(id, { fields: 'live_views' }, 'GET'),
        call(`${id}/comments`, { order: 'reverse_chronological', live_filter: 'filter_low_quality', limit: '25', fields }, 'GET')
          // An older or stricter Graph version may refuse the low-quality filter: ask once more without it.
          .catch(() => call(`${id}/comments`, { order: 'reverse_chronological', limit: '25', fields }, 'GET')),
      ]);
      if (views.status === 'rejected' && comments.status === 'rejected') throw comments.reason;
      const d = {
        live_views: views.status === 'fulfilled' ? views.value.live_views : undefined,
        comments: comments.status === 'fulfilled' ? comments.value : { data: [] },
      };
      return {
        ...readAudience(d, pageId),
        ...(comments.status === 'rejected' ? { commentsError: String(comments.reason?.message || comments.reason).slice(0, 200) } : {}),
      };
    },
    /** What Facebook has for this live: its status, a preview (DASH) address and whether a picture is arriving. */
    async preview(id, handedOut = '') {
      let d; let partial = '';
      try {
        d = await call(id, { fields: 'status,dash_preview_url,ingest_streams{stream_health,secure_stream_url,is_master},errors{error_type,error_code,error_message,creation_time}' }, 'GET');
      } catch (e) {
        // Ask again for the basics, so one unsupported field never hides everything else.
        partial = e.message || 'Facebook refused the detailed check.';
        d = await call(id, { fields: 'status,dash_preview_url' }, 'GET');
      }
      return { ...readPreview(d, handedOut), partial };
    },
  };
}

/**
 * Turns Facebook's answer into { status, previewUrl, receiving, width, height, kbps, fps, note, messages, addressMatches }.
 * addressMatches: whether the stream address handed to the phone is one of this live's ingest addresses
 * (true/false), or null when Facebook did not list them. Keys never leave the server.
 */
export function readPreview(d = {}, handedOut = '') {
  const streams = d.ingest_streams?.data || (Array.isArray(d.ingest_streams) ? d.ingest_streams : []);
  const health = streams.map((x) => x?.stream_health).find((h) => h && (h.video_width || h.video_bitrate));
  const errs = (d.errors?.data || []).slice().sort((a, b) => String(b.creation_time || '').localeCompare(String(a.creation_time || '')));
  const last = errs[0];
  const lost = last && last.error_type === 'stream';
  const urls = streams.map((x) => x?.secure_stream_url).filter(Boolean);
  // Compare the stream name only: Facebook adds or reorders the ?s_… options in the listed address.
  const norm = (u) => String(u || '').split('?')[0].replace(/^rtmps:\/\/([^/]+?)(:443)?\//, 'rtmps://$1/');
  return {
    status: d.status || '',
    previewUrl: typeof d.dash_preview_url === 'string' && /^https:\/\//.test(d.dash_preview_url) ? d.dash_preview_url : '',
    // stream_health is often missing for a hidden live: Facebook's own "received the video signal" notice counts too.
    receiving: (Boolean(health) || Boolean(last && last.error_type !== 'stream' && /received/i.test(last.error_message || ''))) && !lost,
    width: health?.video_width || 0,
    height: health?.video_height || 0,
    kbps: health?.video_bitrate ? Math.round(health.video_bitrate / 1000) : 0,
    fps: health?.video_framerate ? Math.round(health.video_framerate) : 0,
    note: last?.error_message || '',
    messages: errs.slice(0, 5).map((e) => ({ type: e.error_type || '', code: e.error_code || 0, message: String(e.error_message || '').slice(0, 300), at: e.creation_time || '' })),
    ingestCount: streams.length,
    addressMatches: handedOut && urls.length ? urls.some((u) => norm(u) === norm(handedOut)) : null,
  };
}

/** { viewers, comments: [{ id, name, message, at, fromPage }] } with comments oldest first. */
export function readAudience(d = {}, pageId = '') {
  const viewers = Number.isFinite(Number(d.live_views)) && d.live_views !== undefined && d.live_views !== null ? Number(d.live_views) : null;
  const comments = (d.comments?.data || []).map((c) => ({
    id: String(c.id || ''),
    name: typeof c.from?.name === 'string' ? c.from.name.slice(0, 80) : '',
    message: typeof c.message === 'string' ? c.message.slice(0, 500) : '',
    at: Date.parse(c.created_time || '') || 0,
    fromPage: Boolean(pageId) && String(c.from?.id || '') === String(pageId),
  })).filter((c) => c.id && c.message).reverse();
  return { viewers, comments };
}
