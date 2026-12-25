import { ApiError } from '../admin/errors';
import { writeAudit } from '../admin/audit';
import { isVideoKey } from '../r2';

/**
 * Posting an uploaded picture or video to the foundation's pages, with a separate switch for each place.
 * Body: { media: { kind: 'image'|'video', url? (image on our storage), key? (our R2 video) }, title?, caption, platforms[],
 *         item?: { collection, id } } -> { results: [{ id, ok, link?, note? }] }
 * deps: { db, now, r2, facebook (makeGraph) | null, youtube (makeYouTube) | null, ytToken() }
 */
export const PLATFORMS = ['facebook', 'youtube', 'instagram', 'tiktok'];
const IMAGE_HOSTS = ['firebasestorage.googleapis.com', 'storage.googleapis.com'];
const VERSION = process.env.FB_GRAPH_VERSION || 'v24.0';
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

export function cleanPost(body) {
  const kind = body?.media?.kind === 'video' ? 'video' : body?.media?.kind === 'image' ? 'image' : '';
  if (!kind) throw new ApiError(400, 'invalid', 'Choose a picture or a video.');
  let url = ''; let key = '';
  if (kind === 'video') {
    key = body.media.key;
    if (!isVideoKey(key)) throw new ApiError(400, 'invalid', 'Upload the video to the website first.');
  } else {
    try { const u = new URL(body.media.url); if (u.protocol !== 'https:' || !IMAGE_HOSTS.includes(u.hostname)) throw new Error(); url = u.toString(); } catch { throw new ApiError(400, 'invalid', 'The picture must be one uploaded to the website.'); }
  }
  const platforms = [...new Set((Array.isArray(body.platforms) ? body.platforms : []).filter((p) => PLATFORMS.includes(p)))];
  if (!platforms.length) throw new ApiError(400, 'invalid', 'Switch on at least one place to post to.');
  const caption = typeof body.caption === 'string' ? body.caption.trim().slice(0, 2200) : '';
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 100) : '';
  const item = body.item && typeof body.item.collection === 'string' && /^[\w-]{1,64}$/.test(body.item.collection) && /^[\w-]{1,128}$/.test(body.item.id || '') ? { collection: body.item.collection, id: body.item.id } : null;
  return { media: { kind, url, key }, platforms, caption, title, item };
}

/** Facebook Graph calls with the Page token already used for lives (FB_PAGE_ID, FB_PAGE_TOKEN). */
export function makeGraph({ fetchImpl = fetch, env = process.env } = {}) {
  const pageId = env.FB_PAGE_ID; const token = env.FB_PAGE_TOKEN;
  async function call(path, params = {}, { method = 'POST', host = 'graph.facebook.com' } = {}) {
    const qs = new URLSearchParams({ ...params, access_token: token });
    const url = `https://${host}/${VERSION}/${path}`;
    const res = method === 'POST' ? await fetchImpl(url, { method, body: qs }) : await fetchImpl(`${url}?${qs}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) { const e = new Error(json.error?.message || `Facebook answered ${res.status}`); e.fbCode = json.error?.code; throw e; }
    return json;
  }
  return {
    pageId,
    photo: ({ url, caption }) => call(`${pageId}/photos`, { url, ...(caption ? { caption } : {}) }),
    video: ({ fileUrl, title, caption }) => call(`${pageId}/videos`, { file_url: fileUrl, ...(title ? { title } : {}), ...(caption ? { description: caption } : {}) }, { host: 'graph-video.facebook.com' }),
    instagramId: async () => (await call(pageId, { fields: 'instagram_business_account' }, { method: 'GET' })).instagram_business_account?.id || '',
    igContainer: (igId, params) => call(`${igId}/media`, params),
    igStatus: (id) => call(id, { fields: 'status_code' }, { method: 'GET' }),
    igPublish: (igId, creationId) => call(`${igId}/media_publish`, { creation_id: creationId }),
    igLink: async (mediaId) => (await call(mediaId, { fields: 'permalink' }, { method: 'GET' })).permalink || '',
  };
}

const plain = (e) => String(e?.message || e).slice(0, 300);
// Facebook error 10 / 200-299 = missing permission.
const permissionNote = (e, what) => (e?.fbCode === 10 || (e?.fbCode >= 200 && e?.fbCode < 300) ? `The Facebook key does not allow ${what} yet.` : plain(e));

async function toFacebook(deps, p, fileUrl) {
  if (!deps.facebook) return { ok: false, note: 'Facebook is not connected on the website.' };
  try {
    if (p.media.kind === 'image') {
      const r = await deps.facebook.photo({ url: p.media.url, caption: p.caption });
      return { ok: true, link: `https://www.facebook.com/${r.post_id || r.id}` };
    }
    const r = await deps.facebook.video({ fileUrl, title: p.title, caption: p.caption });
    return { ok: true, link: `https://www.facebook.com/${deps.facebook.pageId}/videos/${r.id}/`, note: 'Facebook is processing the video; it appears on the Page in a few minutes.' };
  } catch (e) { return { ok: false, note: permissionNote(e, 'posting to the Page') }; }
}

async function toYouTube(deps, p, fileUrl) {
  if (p.media.kind !== 'video') return { ok: false, note: 'YouTube takes videos only.' };
  const refreshToken = await deps.ytToken();
  if (!deps.youtube || !refreshToken) return { ok: false, note: 'YouTube is not connected. Connect it in Live control.' };
  try {
    const r = await deps.youtube.upload(refreshToken, { fileUrl, title: p.title || p.caption.split('\n')[0] || 'Video', description: p.caption });
    return { ok: true, link: r.link, ...(r.privacy !== 'public' ? { note: 'YouTube kept it private until Google approves the website (audit). Make it public in YouTube Studio.' } : {}) };
  } catch (e) { return { ok: false, note: plain(e) }; }
}

async function toInstagram(deps, p, fileUrl) {
  if (!deps.facebook) return { ok: false, note: 'Facebook is not connected on the website, and Instagram goes through it.' };
  try {
    const igId = await deps.facebook.instagramId();
    if (!igId) return { ok: false, note: 'No Instagram account is linked to the Facebook Page, or the key cannot see it yet.' };
    const c = await deps.facebook.igContainer(igId, p.media.kind === 'image'
      ? { image_url: p.media.url, ...(p.caption ? { caption: p.caption } : {}) }
      : { media_type: 'REELS', video_url: fileUrl, ...(p.caption ? { caption: p.caption } : {}) });
    for (let i = 0; i < 40; i += 1) { // up to ~4 minutes for a video
      const s = await deps.facebook.igStatus(c.id);
      if (s.status_code === 'FINISHED') break;
      if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') return { ok: false, note: 'Instagram could not use this file (Reels must be 3 s to 15 min, MP4).' };
      if (i === 39) return { ok: false, note: 'Instagram is taking too long to process the video. Try again later.' };
      await (deps.sleep || sleep)(6000);
    }
    const pub = await deps.facebook.igPublish(igId, c.id);
    return { ok: true, link: await deps.facebook.igLink(pub.id).catch(() => '') };
  } catch (e) { return { ok: false, note: permissionNote(e, 'posting to Instagram (needs instagram_basic and instagram_content_publish)') }; }
}

export async function socialStatus(deps) {
  const yt = deps.youtube ? Boolean(await deps.ytToken()) : false;
  return {
    platforms: [
      { id: 'facebook', label: 'Facebook', ready: Boolean(deps.facebook), kinds: ['image', 'video'] },
      { id: 'youtube', label: 'YouTube', ready: yt, kinds: ['video'], note: yt ? 'Private until Google approves the website.' : 'Connect YouTube in Live control first.' },
      { id: 'instagram', label: 'Instagram', ready: Boolean(deps.facebook), kinds: ['image', 'video'], note: 'Needs the new Facebook key with Instagram permission.' },
      { id: 'tiktok', label: 'TikTok', ready: false, kinds: ['video'], note: 'Waiting for TikTok to approve the website.' },
    ],
  };
}

export async function postToSocial(deps, caller, body, ctx = {}) {
  const p = cleanPost(body);
  let fileUrl = '';
  if (p.media.kind === 'video') {
    if (!deps.r2) throw new ApiError(503, 'no_storage', 'Video storage is not set up.');
    fileUrl = await deps.r2.signGet(p.media.key, { expires: 6 * 3600 });
  }
  const run = { facebook: toFacebook, youtube: toYouTube, instagram: toInstagram, tiktok: async () => ({ ok: false, note: 'TikTok posting opens after TikTok approves the website.' }) };
  const settled = await Promise.all(p.platforms.map(async (id) => ({ id, ...(await run[id](deps, p, fileUrl)) })));
  const at = deps.now();
  await deps.db.collection('social_posts').add({ ...p, results: settled, at, by: { uid: caller.uid, name: caller.displayName || caller.email || '' } }).catch(() => {});
  if (p.item) {
    const patch = {};
    settled.filter((r) => r.ok).forEach((r) => { patch[`social.${r.id}`] = { link: r.link || '', at }; });
    if (Object.keys(patch).length) await deps.db.collection(p.item.collection).doc(p.item.id).update(patch).catch(() => {});
  }
  const okList = settled.filter((r) => r.ok).map((r) => r.id);
  await writeAudit(deps, { actor: caller, action: 'social.post', category: 'content', outcome: okList.length ? 'success' : 'failed',
    entity: p.item ? { type: p.item.collection, id: p.item.id, title: p.title } : undefined,
    summary: `Posted ${p.media.kind} to ${okList.join(', ') || 'nowhere'}${settled.length > okList.length ? ` (failed: ${settled.filter((r) => !r.ok).map((r) => r.id).join(', ')})` : ''}`, ctx });
  return { ok: okList.length > 0, results: settled };
}
