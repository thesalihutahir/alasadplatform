import { ApiError } from '../admin/errors';

/**
 * Where a live goes besides (or instead of) the Facebook Page.
 *
 * live_config/main (server-only):
 *   destinations: { facebook:{on}, youtube:{on, server, key}, tiktok:{on, server, key}, instagram:{on} }
 *     `on` = ticked by default on the Go live screen. Keys never leave the server except at hand-out (logged).
 *   path: 'direct' (the phone sends to each platform) | 'relay' (the phone sends once to Cloudflare, which copies it on)
 *   sessionTargets: { instagram:{server,key,at}, tiktok:{server,key,at} }  typed on the Go live screen for one live
 *     (Instagram's Live Producer gives a new key every time); cleared when the live ends, ignored after 8 hours.
 */
export const PLATFORMS = [
  { id: 'facebook', label: 'Facebook' },
  { id: 'youtube', label: 'YouTube', server: 'rtmps://a.rtmps.youtube.com:443/live2' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
];
export const PLATFORM_IDS = PLATFORMS.map((p) => p.id);
const SESSION_HOURS = 8;
const label = (id) => PLATFORMS.find((p) => p.id === id)?.label || id;
const s = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const hint = (k) => (k ? `…${k.slice(-4)}` : '');

export function cleanServer(v, what) {
  const url = s(v, 300);
  if (!/^rtmps?:\/\/[^\s/]+[^\s]*$/i.test(url)) throw new ApiError(400, 'invalid', `${what}: the server address must start with rtmp:// or rtmps://`);
  return url;
}
export function cleanKey(v, what) {
  const key = s(v, 400).replace(/\s+/g, '');
  if (key.length < 6) throw new ApiError(400, 'invalid', `${what}: paste the full stream key.`);
  return key;
}

/** Settings patch from PUT /api/admin/live { destinations?, path? } (Super Admin). Returns { patch, notes }. */
export function destinationsPatch(body, prev = {}) {
  const patch = {}; const notes = [];
  if (body.path !== undefined) {
    if (!['direct', 'relay'].includes(body.path)) throw new ApiError(400, 'invalid', 'Choose direct or relay.');
    patch.path = body.path;
    notes.push(`sending path: ${body.path === 'relay' ? 'through the Cloudflare relay' : 'direct from the phone'}`);
  }
  if (body.destinations !== undefined) {
    const d = body.destinations || {};
    const old = prev.destinations || {};
    const next = {};
    for (const id of PLATFORM_IDS) {
      const inp = d[id] || {};
      const cur = old[id] || {};
      const item = { on: inp.on === undefined ? Boolean(cur.on ?? id === 'facebook') : inp.on === true };
      if (id === 'youtube' || id === 'tiktok') {
        item.server = inp.server !== undefined && inp.server !== '' ? cleanServer(inp.server, label(id)) : (cur.server || (id === 'youtube' ? PLATFORMS[1].server : ''));
        item.key = inp.key !== undefined && inp.key !== '' ? cleanKey(inp.key, label(id)) : (inp.clearKey ? '' : cur.key || '');
        if (inp.key) notes.push(`replaced the ${label(id)} stream key (${hint(item.key)})`);
        if (inp.clearKey) notes.push(`removed the ${label(id)} stream key`);
      }
      next[id] = item;
    }
    patch.destinations = next;
    notes.push(`platforms ticked by default: ${PLATFORM_IDS.filter((id) => next[id].on).map(label).join(', ') || 'none'}`);
  }
  return { patch, notes };
}

/**
 * What admins may see: no keys. { facebook:{on,ready}, youtube:{on,ready,server,keyHint}, instagram:{on,perLive},
 * tiktok:{on,ready,needsKey,server,keyHint} }. ready = a key is saved.
 */
export function destinationsView(cfg = {}) {
  const d = cfg.destinations || {};
  const out = {};
  for (const p of PLATFORMS) {
    const on = Boolean(d[p.id]?.on ?? p.id === 'facebook');
    if (p.id === 'facebook') out.facebook = { on, ready: Boolean(cfg.streamKey) || undefined };
    else if (p.id === 'instagram') out.instagram = { on, perLive: true };
    else {
      const key = d[p.id]?.key || '';
      out[p.id] = { on, ready: Boolean(key), server: d[p.id]?.server || p.server || '', keyHint: hint(key), ...(p.id === 'tiktok' ? { needsKey: !key } : {}) };
    }
  }
  return out;
}

/** POST /api/admin/live/once (also /targets) { instagram?:{server,key}, tiktok?:{server,key} } — keys for this live only. */
export function sessionPatch(body, now) {
  const out = {};
  for (const id of ['instagram', 'tiktok']) {
    if (!body?.[id]) continue;
    out[id] = { server: cleanServer(body[id].server, label(id)), key: cleanKey(body[id].key, label(id)), at: now.getTime() };
  }
  if (!Object.keys(out).length) throw new ApiError(400, 'invalid', 'Paste the server address and stream key for Instagram or TikTok.');
  return out;
}

export function parsePlatforms(v, cfg = {}) {
  if (v === undefined || v === null || v === '') {
    return PLATFORM_IDS.filter((id) => Boolean(cfg.destinations?.[id]?.on ?? id === 'facebook'));
  }
  const list = (Array.isArray(v) ? v : String(v).split(',')).map((x) => String(x).trim()).filter((x) => PLATFORM_IDS.includes(x));
  return [...new Set(list)];
}

/**
 * The places this live goes, other than Facebook (handled by the caller), with keys.
 * Missing settings come back in `missing` so the phone can say what to fill in.
 */
export function otherTargets(cfg, platforms, now) {
  const targets = []; const missing = [];
  const fresh = (t) => t && now.getTime() - (t.at || 0) < SESSION_HOURS * 3600_000;
  for (const id of platforms) {
    if (id === 'facebook') continue;
    const saved = cfg.destinations?.[id] || {};
    const typed = fresh(cfg.sessionTargets?.[id]) ? cfg.sessionTargets[id] : null;
    const server = typed?.server || saved.server || '';
    const key = typed?.key || saved.key || '';
    if (server && key) targets.push({ id, label: label(id), server, key });
    else missing.push({ id, label: label(id), note: id === 'instagram' ? 'Paste this live\'s server and key from Instagram Live Producer.' : `No ${label(id)} stream key saved.` });
  }
  return { targets, missing };
}
