// Optional YouTube channel connection for going live (server only), like the Facebook Page connection.
// Hosting settings (owner adds them, never in chat): YT_CLIENT_ID, YT_CLIENT_SECRET (a Google Cloud
// OAuth "Web application" client with YouTube Data API v3 on, publishing status "In production").
// A Super Admin then presses "Connect YouTube" once; Google's long-lived sign-in key (refresh token)
// is kept server-only in live_config/youtube, never shown. Each live is then created on the channel
// with its own title; the saved YouTube stream key in Live settings stays as the backup.

export const YT_SCOPE = 'https://www.googleapis.com/auth/youtube';
const API = 'https://www.googleapis.com/youtube/v3';

export function youtubeConfigured(env = process.env) {
  return Boolean(env.YT_CLIENT_ID?.trim() && env.YT_CLIENT_SECRET?.trim());
}

export function youtubeRedirect(env = process.env) {
  const site = (env.NEXT_PUBLIC_SITE_URL || 'https://www.alasadfoundation.org').replace(/\/$/, '');
  return `${site}/api/youtube/callback`;
}

export function makeYouTube({ fetchImpl = fetch, env = process.env } = {}) {
  const clientId = env.YT_CLIENT_ID?.trim();
  const clientSecret = env.YT_CLIENT_SECRET?.trim();
  const redirectUri = youtubeRedirect(env);

  async function token(form) {
    const res = await fetchImpl('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...form }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) {
      const e = new Error(json.error === 'invalid_grant' ? 'Google no longer accepts the YouTube connection. Press "Connect YouTube" again.' : (json.error_description || json.error || `Google answered ${res.status}`));
      e.code = json.error || 'google';
      throw e;
    }
    return json;
  }
  async function call(accessToken, path, { method = 'GET', query = {}, body } = {}) {
    const res = await fetchImpl(`${API}/${path}?${new URLSearchParams(query)}`, {
      method, headers: { Authorization: `Bearer ${accessToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) throw new Error(json.error?.errors?.[0]?.reason === 'liveStreamingNotEnabled'
      ? 'Live streaming is not switched on for this YouTube channel yet (YouTube Studio › Go live; it can take 24 hours).'
      : json.error?.message || `YouTube answered ${res.status}`);
    return json;
  }

  return {
    authUrl(state) {
      return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
        client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: YT_SCOPE,
        access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state,
      })}`;
    },
    /** Exchanges the code from Google for { refreshToken, channelId, channelTitle }. */
    async connect(code) {
      const t = await token({ grant_type: 'authorization_code', code, redirect_uri: redirectUri });
      if (!t.refresh_token) throw new Error('Google did not give a lasting key. Remove the app at myaccount.google.com › Security › Third-party access, then connect again.');
      const ch = await call(t.access_token, 'channels', { query: { part: 'snippet', mine: 'true' } });
      const c = ch.items?.[0];
      if (!c) throw new Error('This Google account has no YouTube channel. Sign in with the account that owns the foundation\'s channel.');
      return { refreshToken: t.refresh_token, channelId: c.id, channelTitle: c.snippet?.title || '' };
    },
    /**
     * Creates a public live on the channel that starts when the picture arrives and stops when it ends.
     * Reuses the channel's reusable stream (streamId) so the key stays the same. Returns { id, link, server, key, streamId }.
     */
    async createLive(refreshToken, { title, streamId }) {
      const { access_token: at } = await token({ grant_type: 'refresh_token', refresh_token: refreshToken });
      let stream = null;
      if (streamId) stream = (await call(at, 'liveStreams', { query: { part: 'cdn', id: streamId } })).items?.[0] || null;
      if (!stream) {
        stream = await call(at, 'liveStreams', { method: 'POST', query: { part: 'snippet,cdn,contentDetails' },
          body: { snippet: { title: 'Al-Asad Admin app' }, cdn: { ingestionType: 'rtmp', resolution: 'variable', frameRate: 'variable' }, contentDetails: { isReusable: true } } });
      }
      const info = stream.cdn?.ingestionInfo || {};
      const b = await call(at, 'liveBroadcasts', { method: 'POST', query: { part: 'snippet,status,contentDetails' },
        body: {
          snippet: { title: (title || 'Live').slice(0, 100), scheduledStartTime: new Date().toISOString() },
          status: { privacyStatus: 'public', selfDeclaredMadeForKids: false },
          contentDetails: { enableAutoStart: true, enableAutoStop: true, enableDvr: true, recordFromStart: true },
        } });
      await call(at, 'liveBroadcasts/bind', { method: 'POST', query: { part: 'id', id: b.id, streamId: stream.id } });
      return {
        id: b.id, link: `https://www.youtube.com/watch?v=${b.id}`, streamId: stream.id,
        server: info.rtmpsIngestionAddress || info.ingestionAddress, key: info.streamName,
      };
    },
    async setTitle(refreshToken, id, title) {
      const { access_token: at } = await token({ grant_type: 'refresh_token', refresh_token: refreshToken });
      const cur = (await call(at, 'liveBroadcasts', { query: { part: 'snippet', id } })).items?.[0];
      if (!cur) return;
      await call(at, 'liveBroadcasts', { method: 'PUT', query: { part: 'snippet' },
        body: { id, snippet: { title: title.slice(0, 100), scheduledStartTime: cur.snippet.scheduledStartTime, description: cur.snippet.description || '' } } });
    },
    /**
     * Uploads a video file (read from fileUrl) to the channel. Returns { id, link, privacy }.
     * Until Google's API audit passes, YouTube keeps uploads from this app private whatever is asked.
     */
    async upload(refreshToken, { fileUrl, title, description = '', privacy = 'public' }) {
      const { access_token: at } = await token({ grant_type: 'refresh_token', refresh_token: refreshToken });
      const src = await fetchImpl(fileUrl);
      if (!src.ok || !src.body) throw new Error(`The video file could not be read (${src.status}).`);
      const size = src.headers.get('content-length');
      const start = await fetchImpl(`https://www.googleapis.com/upload/youtube/v3/videos?${new URLSearchParams({ uploadType: 'resumable', part: 'snippet,status' })}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${at}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'video/mp4', ...(size ? { 'X-Upload-Content-Length': size } : {}) },
        body: JSON.stringify({
          snippet: { title: (title || 'Video').replace(/[<>]/g, '').slice(0, 100), description: description.replace(/[<>]/g, '').slice(0, 4900), categoryId: '27' },
          status: { privacyStatus: privacy, selfDeclaredMadeForKids: false },
        }),
      });
      const where = start.headers.get('location');
      if (!start.ok || !where) { const j = await start.json().catch(() => ({})); throw new Error(j.error?.message || `YouTube answered ${start.status}`); }
      const put = await fetchImpl(where, { method: 'PUT', headers: { 'Content-Type': 'video/mp4', ...(size ? { 'Content-Length': size } : {}) }, body: src.body, duplex: 'half' });
      const v = await put.json().catch(() => ({}));
      if (!put.ok || !v.id) throw new Error(v.error?.message || `YouTube answered ${put.status}`);
      return { id: v.id, link: `https://www.youtube.com/watch?v=${v.id}`, privacy: v.status?.privacyStatus || privacy };
    },
    async endLive(refreshToken, id) {
      const { access_token: at } = await token({ grant_type: 'refresh_token', refresh_token: refreshToken });
      await call(at, 'liveBroadcasts/transition', { method: 'POST', query: { part: 'status', id, broadcastStatus: 'complete' } });
    },
  };
}
