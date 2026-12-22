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
    deleteLive: (id) => call(id, {}, 'DELETE'),
  };
}
