import { randomBytes } from 'node:crypto';
import { writeAudit } from '../admin/audit';
import { ApiError } from '../admin/errors';
import { can } from '../permissions';
import { ROLE } from '../roles';
import { publicStatus, MAX_LIVE_HOURS } from './status';
import { destinationsPatch, destinationsView, sessionPatch, parsePlatforms, otherTargets } from './platforms';

export { publicStatus, MAX_LIVE_HOURS };

/**
 * Going live on the foundation's Facebook Page from the Admin app.
 *
 * live_config/main (server-only): { streamKey, serverUrl, allowedUids[], speakers[], updatedAt, updatedBy }
 *   The persistent stream key from Facebook Live Producer. Anyone holding it can broadcast on the Page,
 *   so it goes only to Super Admins and the admins they allow, and every hand-out is logged.
 * live_config/state (server-only): { sessionId, state:'idle'|'live', title, logo:{show}, lowerThird:{show,name,topic,lang}, rev, updatedBy, updatedAt }
 *   What is drawn on the picture. A second admin can change it from another phone ("Live control");
 *   the streaming phone reads it every ~2 seconds.
 * general_settings/live (public read): { active, title, videoUrl, orientation:'landscape'|'portrait', startedAt, endedAt, by }
 *   What the website and the public app show ("Live now" banner and the /live page).
 *
 * deps: { db, serverTimestamp, now(), sendPush?(push) }
 */

export const FACEBOOK_RTMPS = 'rtmps://live-api-s.facebook.com:443/rtmp/';
export const LANGS = ['en', 'ha', 'ar'];

const CONFIG = (db) => db.collection('live_config').doc('main');
const STATE = (db) => db.collection('live_config').doc('state');
const AUDIENCE = (db) => db.collection('live_config').doc('audience');
const STATUS = (db) => db.collection('general_settings').doc('live');
const LOGO = (db) => db.collection('live_config').doc('logo');
const YT = (db) => db.collection('live_config').doc('youtube'); // server-only: Google refresh token, current YouTube live
const ytData = async (db) => { const d = await YT(db).get(); return d.exists ? d.data() : {}; };

export const MAX_LOGO_BYTES = 512 * 1024;
const LOGO_MAGIC = { png: [0x89, 0x50, 0x4e, 0x47], jpeg: [0xff, 0xd8, 0xff], webp: [0x52, 0x49, 0x46, 0x46] };

/** Checks an uploaded broadcast logo: a PNG, WebP or JPEG data URL of at most 512 KB. */
export function cleanLogo(v) {
  if (v === null) return null;
  const m = /^data:image\/(png|webp|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(typeof v?.dataUrl === 'string' ? v.dataUrl : '');
  if (!m) throw new ApiError(400, 'invalid', 'The logo must be a PNG, WebP or JPG picture.');
  const bytes = Buffer.from(m[2], 'base64');
  if (bytes.length > MAX_LOGO_BYTES) throw new ApiError(400, 'invalid', 'The logo is too large (512 KB at most). A PNG about 800 pixels wide is plenty.');
  if (!LOGO_MAGIC[m[1]].every((b, i) => bytes[i] === b)) throw new ApiError(400, 'invalid', 'That file is not a real picture.');
  return { dataUrl: v.dataUrl, chip: v.chip !== false, bytes: bytes.length };
}
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const ENTITY = (title) => ({ type: 'live', id: 'main', title });

export const keyHint = (k) => (k ? `…${k.slice(-4)}` : '');

export function cleanVideoUrl(v) {
  const s = str(v, 500);
  if (!s) return '';
  let u;
  try { u = new URL(s); } catch { u = null; }
  if (!u || u.protocol !== 'https:' || !/(^|\.)facebook\.com$|^fb\.watch$/.test(u.hostname)) {
    throw new ApiError(400, 'invalid', 'Paste the link of the live video on Facebook (facebook.com or fb.watch).');
  }
  return u.toString();
}

export function cleanSpeakers(list) {
  if (!Array.isArray(list)) throw new ApiError(400, 'invalid', 'Speakers must be a list.');
  return list.slice(0, 40).map((s) => ({
    name: str(s?.name, 80), topic: str(s?.topic, 120), lang: LANGS.includes(s?.lang) ? s.lang : 'en',
  })).filter((s) => s.name);
}

export function cleanOverlay(patch, prev = {}) {
  const out = {
    title: patch.title !== undefined ? str(patch.title, 120) : (prev.title || ''),
    logo: { show: patch.logo?.show !== undefined ? patch.logo.show !== false : prev.logo?.show !== false },
    lowerThird: { show: false, name: '', topic: '', lang: 'en', ...(prev.lowerThird || {}) },
    // The small label at the top left (e.g. "Karatun Mako"). Off by default.
    tag: { show: prev.tag?.show === true, text: str(prev.tag?.text, 60) },
  };
  const tg = patch.tag;
  if (tg && typeof tg === 'object') {
    if (tg.text !== undefined) out.tag.text = str(tg.text, 60);
    if (tg.show !== undefined) out.tag.show = tg.show === true;
  }
  if (out.tag.show && !out.tag.text) out.tag.show = false;
  const lt = patch.lowerThird;
  if (lt && typeof lt === 'object') {
    if (lt.show !== undefined) out.lowerThird.show = lt.show === true;
    if (lt.name !== undefined) out.lowerThird.name = str(lt.name, 80);
    if (lt.topic !== undefined) out.lowerThird.topic = str(lt.topic, 120);
    if (lt.lang !== undefined) out.lowerThird.lang = LANGS.includes(lt.lang) ? lt.lang : 'en';
  }
  if (out.lowerThird.show && !out.lowerThird.name) throw new ApiError(400, 'invalid', 'Add a name before showing the lower third.');
  return out;
}

const stateView = (d = {}) => ({
  sessionId: d.sessionId || null, state: d.state === 'live' ? 'live' : 'idle', test: d.state === 'live' && d.test === true, ...cleanOverlay({}, d),
  rev: d.rev || 0, logoRev: d.logoRev || 0, updatedBy: d.updatedByName || '',
});

async function loadConfig(db) {
  const snap = await CONFIG(db).get();
  return snap.exists ? snap.data() : {};
}

export const isSuperCaller = (caller) => caller?.role === ROLE.SUPER && can(caller, 'settings.write');
export const mayGoLive = (caller, cfg) => isSuperCaller(caller) || (Array.isArray(cfg.allowedUids) && cfg.allowedUids.includes(caller.uid));

export async function requireLiveCaller(deps, caller) {
  requireLive(caller, await loadConfig(deps.db));
}

function requireLive(caller, cfg) {
  if (!mayGoLive(caller, cfg)) throw new ApiError(403, 'forbidden', 'You are not allowed to go live. Ask a Super Admin.');
}

/**
 * GET /api/admin/live[?withKey=1]
 * The key itself is returned only with withKey=1 (just before going live), and each hand-out is logged.
 */
const TEST_UNSUPPORTED = 'Private tests need the Facebook Page to be connected (Page mode). With a pasted stream key every live is public.';

export async function liveOverview(deps, caller, { withKey = false, title = '', test = false, platforms: asked } = {}, ctx) {
  const cfg = await loadConfig(deps.db);
  const canGoLive = mayGoLive(caller, cfg);
  const canManage = isSuperCaller(caller);
  if (!canGoLive) return { ok: true, canGoLive: false, canManage: false };
  const [st, ov, lg] = await Promise.all([STATUS(deps.db).get(), STATE(deps.db).get(), LOGO(deps.db).get()]);
  const out = {
    ok: true,
    canGoLive,
    canManage,
    mode: deps.facebook ? 'page' : 'key', // 'page': the server creates each live on the Facebook Page
    keySet: Boolean(deps.facebook || cfg.streamKey),
    keyHint: keyHint(cfg.streamKey || ''),
    server: cfg.serverUrl || FACEBOOK_RTMPS,
    // The uploaded broadcast logo ({ dataUrl, chip, rev }), or null for the built-in one.
    logo: lg.exists && lg.data().dataUrl ? { dataUrl: lg.data().dataUrl, chip: lg.data().chip !== false, rev: lg.data().rev || 0 } : null,
    speakers: Array.isArray(cfg.speakers) ? cfg.speakers : [],
    status: st.exists ? publicStatus(st.data(), deps.now()) : { active: false, title: '', videoUrl: '', startedAt: null, next: null },
    live: stateView(ov.exists ? ov.data() : {}),
    testSupported: Boolean(deps.facebook), // a private test needs the connected Page
    destinations: destinationsView(cfg),
    path: cfg.path === 'relay' ? 'relay' : 'direct',
    relayReady: Boolean(deps.relay),
  };
  const yt = await ytData(deps.db);
  out.youtube = { available: Boolean(deps.youtube), connected: Boolean(deps.youtube && yt.refreshToken), channelTitle: yt.channelTitle || '',
    connectedAt: yt.connectedAt || null, lastError: yt.lastError || null, link: yt.current?.link || '' };
  // A private test stays on the hidden Facebook live only: other platforms would make it public.
  const platforms = test ? ['facebook'] : parsePlatforms(asked, cfg);
  const wantFacebook = platforms.includes('facebook');
  out.next = out.status.next || null; // the planned live, also at the top for the Admin app
  if (withKey && deps.facebook && wantFacebook) {
    // Connected Page: create this live on Facebook now. Its stream key works for this live only.
    // A reconnect ("Try again") during the same live reuses that live instead of starting a second one.
    const nowMs = deps.now().getTime();
    const age = nowMs - (cfg.fbLive?.createdAt || 0);
    const reuse = cfg.fbLive?.key && Boolean(cfg.fbLive.test) === Boolean(test) && age < MAX_LIVE_HOURS * 3600_000 && (out.live.state === 'live' || age < 15 * 60_000);
    let made = reuse ? cfg.fbLive : null;
    if (!made) {
      try { made = await deps.facebook.createLive({ title: str(title, 120), test }); }
      catch (e) { throw new ApiError(502, 'facebook', `Facebook refused to start the live: ${e.message}`); }
      await CONFIG(deps.db).set({ fbLive: { id: made.id, link: made.link, server: made.server, key: made.key, test: Boolean(test), createdAt: nowMs } }, { merge: true });
    }
    out.server = made.server;
    out.key = made.key;
    out.videoUrl = made.link;
    await writeAudit(deps, { actor: caller, action: 'live.key.handout', category: 'security', entity: ENTITY('Facebook live'),
      summary: reuse ? 'Handed the current Facebook live\'s stream key to the Admin app again (reconnect)'
        : test ? 'Created a PRIVATE TEST live on the Facebook Page (not public) and handed its stream key to the Admin app'
          : 'Created a live on the Facebook Page and handed its one-time stream key to the Admin app', ctx });
    out.test = Boolean(test);
  } else if (withKey && test) {
    // Never hand out the public key for a "private" test: the app starts nothing unless test is true.
    out.test = false;
    out.testMessage = TEST_UNSUPPORTED;
  } else if (withKey && wantFacebook) {
    if (!cfg.streamKey) throw new ApiError(409, 'no_key', 'No stream key yet. A Super Admin must paste it in Live settings first.');
    out.key = cfg.streamKey;
    await writeAudit(deps, { actor: caller, action: 'live.key.handout', category: 'security', entity: ENTITY('Facebook stream key'),
      summary: `Facebook stream key (${keyHint(cfg.streamKey)}) handed to the Admin app to go live`, ctx });
  }
  if (withKey && !(test && !deps.facebook)) await addTargets(deps, caller, cfg, out, { platforms, wantFacebook, test, yt, title }, ctx);
  if (canManage) {
    const users = await deps.db.collection('users').get();
    out.allowed = Array.isArray(cfg.allowedUids) ? cfg.allowedUids : [];
    out.admins = users.docs
      .map((d) => ({ uid: d.id, ...d.data() }))
      .filter((a) => a.role !== ROLE.SUPER && (a.status || 'active') === 'active')
      .map((a) => ({ uid: a.uid, name: a.displayName || a.name || a.email || '', photoURL: a.photoURL || '', allowed: out.allowed.includes(a.uid) }));
  }
  return out;
}

/**
 * Builds out.targets [{id, label, server, key}] for the phone: one per platform (direct), or a single
 * 'relay' target with Cloudflare copying to the platforms. out.server/out.key stay what older app
 * versions use: Facebook's, or the relay's in relay mode.
 */
async function addTargets(deps, caller, cfg, out, { platforms, wantFacebook, test, yt = {}, title = '' }, ctx) {
  const list = [];
  if (wantFacebook && out.key) list.push({ id: 'facebook', label: 'Facebook', server: out.server, key: out.key });
  let rest = platforms;
  if (!test && platforms.includes('youtube') && deps.youtube && yt.refreshToken) {
    const made = await youtubeLive(deps, caller, yt, out, title, ctx);
    if (made) { list.push({ id: 'youtube', label: 'YouTube', server: made.server, key: made.key }); rest = platforms.filter((p) => p !== 'youtube'); }
  }
  const { targets, missing } = test ? { targets: [], missing: [] } : otherTargets(cfg, rest, deps.now());
  list.push(...targets);
  out.platforms = platforms;
  out.missing = missing;
  if (test) out.testMessage = 'A private test goes to Facebook only (hidden). Other platforms are skipped.';
  if (!list.length) throw new ApiError(409, 'no_targets', missing[0]?.note || 'Choose at least one platform to go live on.');
  if (out.path === 'relay' && !test) {
    if (!deps.relay) throw new ApiError(409, 'no_relay', 'The Cloudflare relay is not set up on the hosting yet. Switch to Direct in Live settings.');
    let input;
    try {
      input = await deps.relay.ensureInput(cfg.relay?.inputUid);
      const made = await deps.relay.setOutputs(input.uid, list);
      out.outputs = made.map((m) => ({ id: m.id, label: list.find((t) => t.id === m.id)?.label || m.id }));
      await CONFIG(deps.db).set({ relay: { inputUid: input.uid, outputs: made.map((m, i) => ({ ...m, label: out.outputs[i].label })) } }, { merge: true });
    } catch (e) { throw new ApiError(502, 'relay', `The Cloudflare relay did not start: ${String(e.message || e).slice(0, 160)}`); }
    out.targets = [{ id: 'relay', label: 'Relay', server: input.rtmps?.url, key: input.rtmps?.streamKey }];
    out.server = input.rtmps?.url; out.key = input.rtmps?.streamKey;
  } else {
    out.targets = list;
    if (!wantFacebook) { out.server = list[0].server; out.key = list[0].key; }
  }
  if (targets.length) {
    await writeAudit(deps, { actor: caller, action: 'live.key.handout', category: 'security', entity: ENTITY('Live platforms'),
      summary: `Handed out stream keys for ${targets.map((t) => t.label).join(', ')}${out.path === 'relay' ? ' (to the Cloudflare relay)' : ' (to the Admin app)'}`, ctx });
  }
}

/**
 * Connected YouTube channel: create this live on YouTube (or reuse it on a reconnect). On failure the saved
 * YouTube stream key is used instead (the live still goes out, with the stream's usual title) and out.youtubeNote says why.
 */
async function youtubeLive(deps, caller, yt, out, title, ctx) {
  const nowMs = deps.now().getTime();
  const age = nowMs - (yt.current?.createdAt || 0);
  if (yt.current?.key && age < MAX_LIVE_HOURS * 3600_000 && (out.live.state === 'live' || age < 15 * 60_000)) {
    out.youtubeUrl = yt.current.link;
    return yt.current;
  }
  try {
    const made = await deps.youtube.createLive(yt.refreshToken, { title: str(title, 100) || out.live.title || 'Live', streamId: yt.streamId });
    await YT(deps.db).set({ streamId: made.streamId, current: { id: made.id, link: made.link, server: made.server, key: made.key, createdAt: nowMs }, lastError: null }, { merge: true });
    out.youtubeUrl = made.link;
    await writeAudit(deps, { actor: caller, action: 'live.key.handout', category: 'security', entity: ENTITY('YouTube live'),
      summary: 'Created a live on the YouTube channel and handed its stream key to the Admin app', ctx });
    return made;
  } catch (e) {
    const message = String(e.message || e).slice(0, 200);
    await YT(deps.db).set({ lastError: { message, at: nowMs } }, { merge: true });
    out.youtubeNote = `YouTube did not create the live (${message}). The saved YouTube key is used instead, if there is one.`;
    return null;
  }
}

/** POST /api/admin/live/youtube { action:'connect' } -> { url } to Google; { action:'disconnect' }. Super Admins. */
export async function youtubeConnection(deps, caller, body, ctx) {
  if (!isSuperCaller(caller)) throw new ApiError(403, 'forbidden', 'Only Super Admins can connect YouTube.');
  if (!deps.youtube) throw new ApiError(409, 'not_configured', 'The YouTube connection is not set up on the hosting yet (YT_CLIENT_ID and YT_CLIENT_SECRET).');
  if (body?.action === 'disconnect') {
    await YT(deps.db).set({ refreshToken: null, channelId: null, channelTitle: null, connectedAt: null, current: null, pending: null }, { merge: true });
    await writeAudit(deps, { actor: caller, action: 'live.youtube.disconnect', category: 'security', entity: ENTITY('YouTube channel'), summary: 'Disconnected the YouTube channel', ctx });
    return { ok: true };
  }
  const state = randomBytes(24).toString('base64url');
  await YT(deps.db).set({ pending: { state, uid: caller.uid, name: caller.displayName || '', at: deps.now().getTime() } }, { merge: true });
  return { ok: true, url: deps.youtube.authUrl(state) };
}

/** GET /api/youtube/callback?code&state (Google sends the admin back here). Returns { ok, channelTitle } or throws. */
export async function finishYouTubeConnect(deps, { code, state, error }, ctx) {
  const yt = await ytData(deps.db);
  const p = yt.pending;
  if (!p || !state || p.state !== state || deps.now().getTime() - p.at > 10 * 60_000) throw new ApiError(400, 'expired', 'This sign-in link has expired. Press "Connect YouTube" again.');
  await YT(deps.db).set({ pending: null }, { merge: true });
  if (error || !code) throw new ApiError(400, 'cancelled', 'Google sign-in was cancelled.');
  const got = await deps.youtube.connect(code);
  await YT(deps.db).set({ refreshToken: got.refreshToken, channelId: got.channelId, channelTitle: got.channelTitle, connectedAt: deps.now().getTime(), lastError: null }, { merge: true });
  await writeAudit(deps, { actor: { uid: p.uid, displayName: p.name }, action: 'live.youtube.connect', category: 'security', entity: ENTITY('YouTube channel'),
    summary: `Connected the YouTube channel "${got.channelTitle}" for going live`, ctx });
  return { ok: true, channelTitle: got.channelTitle };
}

/** POST /api/admin/live/targets { instagram?:{server,key}, tiktok?:{server,key} } — typed on the Go live screen for this live. */
export async function setSessionTargets(deps, caller, body, ctx) {
  const cfg = await loadConfig(deps.db);
  requireLive(caller, cfg);
  const add = sessionPatch(body, deps.now());
  await CONFIG(deps.db).set({ sessionTargets: add }, { merge: true });
  await writeAudit(deps, { actor: caller, action: 'live.targets.session', category: 'security', entity: ENTITY('Live platforms'),
    summary: `Saved this live's stream key for ${Object.keys(add).join(' and ')}`, ctx });
  return { ok: true, saved: Object.keys(add) };
}

/**
 * GET /api/admin/live/relay — { available, connected, outputs:[{id, label, state}] }.
 * Cloudflare reports only whether the phone's picture reaches the relay, not each platform, so an output's
 * state is read from that: 'connected' (picture arriving, output on), 'connecting' (output on, no picture yet), 'off'.
 */
export async function relayStatus(deps, caller) {
  const cfg = await loadConfig(deps.db);
  requireLive(caller, cfg);
  if (!deps.relay) throw new ApiError(404, 'no_relay', 'The relay is not set up.');
  if (!cfg.relay?.inputUid) return { ok: true, available: true, connected: false, outputs: [] };
  const names = cfg.relay.outputs || [];
  try {
    const st = await deps.relay.status(cfg.relay.inputUid);
    const outputs = st.outputs.map((o) => {
      const n = names.find((x) => x.uid === o.uid);
      return { id: n?.id || o.uid, label: n?.label || 'Output', state: !o.enabled ? 'off' : st.connected ? 'connected' : 'connecting' };
    });
    return { ok: true, available: true, connected: st.connected, outputs, note: 'Cloudflare shows whether the picture reaches the relay; it does not report each platform separately.' };
  } catch (e) {
    return { ok: true, available: true, connected: false, outputs: names.map((n) => ({ id: n.id, label: n.label, state: 'error' })), error: String(e.message || e).slice(0, 160) };
  }
}

/** PUT /api/admin/live (Super Admin): { key?, server?, speakers?, allowed?: [uid], logo?: { dataUrl, chip } | null } */
export async function updateConfig(deps, caller, body, ctx) {
  // The broadcast logo can be changed by anyone who may go live; everything else is for Super Admins.
  const onlyLogo = Object.keys(body || {}).length > 0 && Object.keys(body).every((k) => k === 'logo');
  if (!isSuperCaller(caller) && !(onlyLogo && mayGoLive(caller, await loadConfig(deps.db)))) {
    throw new ApiError(403, 'forbidden', 'Only a Super Admin can change live settings.');
  }
  const patch = {};
  const notes = [];
  if (body.key !== undefined) {
    const streamKey = str(body.key, 300).replace(/\s+/g, '');
    if (streamKey.length < 10) throw new ApiError(400, 'invalid', 'Paste the full stream key from Facebook Live Producer.');
    patch.streamKey = streamKey;
    notes.push(`replaced the stream key (${keyHint(streamKey)})`);
  }
  if (body.server !== undefined) {
    const serverUrl = str(body.server, 300) || FACEBOOK_RTMPS;
    if (!/^rtmps:\/\/[^\s]+$/.test(serverUrl)) throw new ApiError(400, 'invalid', 'The server address must start with rtmps://');
    patch.serverUrl = serverUrl;
    notes.push('changed the server address');
  }
  if (body.speakers !== undefined) {
    patch.speakers = cleanSpeakers(body.speakers);
    notes.push(`saved ${patch.speakers.length} speaker${patch.speakers.length === 1 ? '' : 's'}`);
  }
  if (body.allowed !== undefined) {
    if (!Array.isArray(body.allowed)) throw new ApiError(400, 'invalid', 'allowed must be a list.');
    patch.allowedUids = [...new Set(body.allowed.map((u) => str(u, 128)).filter(Boolean))].slice(0, 50);
    notes.push(`allowed ${patch.allowedUids.length} admin${patch.allowedUids.length === 1 ? '' : 's'} (besides Super Admins) to go live`);
  }
  const dest = destinationsPatch(body, await loadConfig(deps.db));
  Object.assign(patch, dest.patch);
  notes.push(...dest.notes);
  let logo;
  if (body.logo !== undefined) {
    logo = cleanLogo(body.logo);
    notes.push(logo ? `uploaded a new broadcast logo (${Math.round(logo.bytes / 1024)} KB${logo.chip ? ', on a white chip' : ''})` : 'went back to the built-in broadcast logo');
  }
  if (!notes.length) throw new ApiError(400, 'invalid', 'Nothing to change.');
  if (Object.keys(patch).length) await CONFIG(deps.db).set({ ...patch, updatedAt: deps.serverTimestamp(), updatedBy: caller.uid }, { merge: true });
  if (logo !== undefined) {
    const rev = Date.now();
    await LOGO(deps.db).set(logo ? { dataUrl: logo.dataUrl, chip: logo.chip, rev, updatedBy: caller.uid } : { dataUrl: null, rev, updatedBy: caller.uid });
    // Phones that are live pick up the new logo on their next state check.
    await STATE(deps.db).set({ logoRev: rev, rev, updatedAt: deps.serverTimestamp() }, { merge: true });
  }
  await writeAudit(deps, { actor: caller, action: 'live.settings.update', category: 'settings', entity: ENTITY('Live settings'),
    summary: `Live settings: ${notes.join('; ')}`, ctx });
  return { ok: true, keySet: Boolean(patch.streamKey) || undefined, keyHint: patch.streamKey ? keyHint(patch.streamKey) : undefined };
}

/**
 * POST /api/admin/live/status { state: 'live'|'ended', title, showOnSite, notify, startedAt?, videoUrl? }
 * 'live' again while already live updates the title / link without a second notification.
 */
export async function setStatus(deps, caller, body, ctx) {
  const cfg = await loadConfig(deps.db);
  requireLive(caller, cfg);
  const state = body?.state;
  const prevSnap = await STATUS(deps.db).get();
  const prev = prevSnap.exists ? prevSnap.data() : {};
  const wasLive = publicStatus(prev, deps.now()).active;

  // The live made on the Page for this session (connected Page only), if it is recent.
  const fb = cfg.fbLive && deps.now().getTime() - (cfg.fbLive.createdAt || 0) < MAX_LIVE_HOURS * 3600_000 ? cfg.fbLive : null;

  if (state === 'ended') {
    if (cfg.relay?.inputUid && deps.relay) await deps.relay.clearOutputs(cfg.relay.inputUid).catch((e) => console.error('[live] relay stop failed:', e?.message || e));
    if (cfg.sessionTargets) await CONFIG(deps.db).set({ sessionTargets: null }, { merge: true });
    if (deps.youtube) {
      const yt = await ytData(deps.db);
      if (yt.current?.id && yt.refreshToken) await deps.youtube.endLive(yt.refreshToken, yt.current.id).catch((e) => console.error('[live] YouTube end failed:', e?.message || e));
      if (yt.current) await YT(deps.db).set({ current: null }, { merge: true });
    }
    if (fb && deps.facebook) {
      try { await (fb.test ? deps.facebook.deleteLive(fb.id) : deps.facebook.endLive(fb.id)); }
      catch (e) { console.error('[live] Facebook end failed:', e?.message || e); }
      await CONFIG(deps.db).set({ fbLive: null }, { merge: true });
    }
    // A private test never wrote the public record, so it leaves nothing there either.
    if (!fb?.test || wasLive) await STATUS(deps.db).set({ active: false, endedAt: deps.now() }, { merge: true });
    await STATE(deps.db).set({ state: 'idle', test: false, lowerThird: { show: false }, rev: Date.now(), updatedAt: deps.serverTimestamp(), updatedBy: caller.uid, updatedByName: caller.displayName || '' }, { merge: true });
    await writeAudit(deps, { actor: caller, action: 'live.end', category: 'content', entity: ENTITY(prev.title || 'Live'),
      summary: `${body.reason === 'lost' ? 'Live ended (the phone lost the stream)' : 'Ended the live broadcast'}${fb?.test ? ' (private test, deleted from Facebook)' : ''}`, ctx });
    return { ok: true, active: false };
  }
  if (state !== 'live') throw new ApiError(400, 'invalid', 'state must be "live" or "ended".');
  try {
    const out = await goLive(deps, caller, body, ctx, { fb, prev, wasLive });
    if (fb?.statusError) await CONFIG(deps.db).set({ fbLive: { statusError: null } }, { merge: true });
    return out;
  } catch (e) {
    // Keep why the phone's "we are live" report failed, so the private test check can show it.
    if (fb) await CONFIG(deps.db).set({ fbLive: { statusError: { message: String(e?.message || e).slice(0, 200), at: deps.now().getTime() } } }, { merge: true }).catch(() => {});
    throw e;
  }
}

async function goLive(deps, caller, body, ctx, { fb, prev, wasLive }) {

  const stSnap = await STATE(deps.db).get();
  const cur = stSnap.exists ? stSnap.data() : {};
  // A session left "live" by a phone that died is treated as over after MAX_LIVE_HOURS.
  const sessionLive = cur.state === 'live' && (cur.rev || 0) > deps.now().getTime() - MAX_LIVE_HOURS * 3600_000;

  // A private test (connected Page only): nothing public, no notification, no public record.
  const test = Boolean(fb?.test) || body.test === true;
  if (test && !fb?.test) throw new ApiError(409, 'test_unsupported', TEST_UNSUPPORTED);
  const showOnSite = !test && body.showOnSite !== false;
  const title = str(body.title, 120) || (sessionLive ? cur.title || prev.title : '') || '';
  if (!title) throw new ApiError(400, 'invalid', 'Add a title.');
  const videoUrl = body.videoUrl !== undefined && body.videoUrl !== '' ? cleanVideoUrl(body.videoUrl)
    : body.videoUrl === '' ? (fb?.link || '')
      : (wasLive && prev.videoUrl) || fb?.link || '';
  if (fb && deps.facebook && title !== (cur.title || '')) {
    try { await deps.facebook.setTitle(fb.id, title); } catch (e) { console.error('[live] Facebook title failed:', e?.message || e); }
  }
  if (deps.youtube && !test && title !== (cur.title || '')) {
    const yt = await ytData(deps.db);
    if (yt.current?.id && yt.refreshToken) await deps.youtube.setTitle(yt.refreshToken, yt.current.id, title).catch((e) => console.error('[live] YouTube title failed:', e?.message || e));
  }
  const asked = Number(body.startedAt);
  const nowMs = deps.now().getTime();
  const startedAt = wasLive ? prev.startedAt : new Date(asked > nowMs - 3600_000 && asked <= nowMs + 60_000 ? asked : nowMs);

  if (showOnSite) {
    const orientation = body.orientation === 'portrait' || body.orientation === 'landscape' ? body.orientation
      : (wasLive && prev.orientation === 'portrait' ? 'portrait' : 'landscape');
    await STATUS(deps.db).set({ active: true, title, videoUrl, orientation, startedAt, endedAt: null, by: caller.displayName || '' });
  } else if (wasLive) {
    await STATUS(deps.db).set({ active: false, endedAt: deps.now() }, { merge: true });
  }
  if (!sessionLive) {
    // A new session: the overlay starts as the streamer chose it on the Go live screen.
    let start;
    try { start = cleanOverlay({ title, logo: body.logo, lowerThird: body.lowerThird, tag: body.tag }, { lowerThird: { ...(cur.lowerThird || {}), show: false } }); }
    catch { start = cleanOverlay({ title, logo: body.logo, lowerThird: { ...(body.lowerThird || {}), show: false }, tag: body.tag }, { lowerThird: { ...(cur.lowerThird || {}), show: false } }); }
    await STATE(deps.db).set({ sessionId: `${nowMs.toString(36)}-${caller.uid.slice(0, 6)}`, state: 'live', test, ...start, logoRev: cur.logoRev || 0,
      rev: Math.max(nowMs, (cur.rev || 0) + 1), updatedAt: deps.serverTimestamp(), updatedBy: caller.uid, updatedByName: caller.displayName || '' });
  } else if (title !== (cur.title || '')) {
    await STATE(deps.db).set({ title, rev: Math.max(nowMs, (cur.rev || 0) + 1), updatedAt: deps.serverTimestamp(), updatedBy: caller.uid, updatedByName: caller.displayName || '' }, { merge: true });
  }
  await writeAudit(deps, { actor: caller, action: sessionLive ? 'live.update' : 'live.start', category: 'content', entity: ENTITY(title),
    summary: sessionLive ? `Updated the live: "${title}"${videoUrl && videoUrl !== prev.videoUrl ? ' (added the Facebook link)' : ''}`
      : `Went live on Facebook: "${title}"${test ? ' (PRIVATE TEST, not public)' : !showOnSite ? ' (not shown in the app)' : ''}`, ctx });

  let notified = false;
  if (!sessionLive && body.notify && showOnSite && deps.sendPush) {
    try {
      await deps.sendPush({ topic: 'all', title: 'We are live now', body: title, image: null, path: '/live' });
      notified = true;
    } catch (e) { console.error('[live] notify failed:', e?.message || e); }
  }
  const now = await STATE(deps.db).get();
  return { ok: true, active: showOnSite, test, notified, ...stateView(now.data()) };
}

/** GET /api/admin/live/state — what to draw now. Both phones poll this every ~2 s while live. */
export async function getState(deps, caller) {
  const cfg = await loadConfig(deps.db);
  requireLive(caller, cfg);
  const snap = await STATE(deps.db).get();
  return { ok: true, ...stateView(snap.exists ? snap.data() : {}) };
}

/**
 * POST /api/admin/live/state { patch: { title?, logo?:{show}, lowerThird?:{show,name,topic,lang} }, baseRev? }
 * Merges the patch (last change wins), bumps rev, logs what changed. Used by the streaming phone and the control phone.
 */
export async function patchState(deps, caller, body, ctx) {
  const cfg = await loadConfig(deps.db);
  requireLive(caller, cfg);
  const patch = body?.patch && typeof body.patch === 'object' ? body.patch : {};
  const ref = STATE(deps.db);
  const snap = await ref.get();
  const prev = snap.exists ? snap.data() : {};
  const next = cleanOverlay(patch, prev);
  const rev = Math.max(Date.now(), (prev.rev || 0) + 1);
  await ref.set({ ...prev, ...next, state: prev.state === 'live' ? 'live' : 'idle', sessionId: prev.sessionId || null,
    rev, updatedAt: deps.serverTimestamp(), updatedBy: caller.uid, updatedByName: caller.displayName || '' });
  const lt = next.lowerThird;
  const was = prev.lowerThird || {};
  const what = [];
  if (lt.show !== (was.show === true)) what.push(lt.show ? `showed the lower third "${lt.name}"` : 'hid the lower third');
  else if (lt.show && (lt.name !== was.name || lt.topic !== was.topic || lt.lang !== was.lang)) what.push(`changed the lower third to "${lt.name}"`);
  if (next.title !== (prev.title || '')) what.push(`changed the title to "${next.title}"`);
  if (next.logo.show !== (prev.logo?.show !== false)) what.push(next.logo.show ? 'showed the imprint' : 'hid the imprint');
  if (next.tag.show !== (prev.tag?.show === true)) what.push(next.tag.show ? `showed the label "${next.tag.text}"` : 'hid the label');
  else if (next.tag.show && next.tag.text !== (prev.tag?.text || '')) what.push(`changed the label to "${next.tag.text}"`);
  if (what.length) {
    await writeAudit(deps, { actor: caller, action: 'live.control', category: 'content', entity: ENTITY(next.title || 'Live'),
      summary: `Live control: ${what.join('; ')}`, ctx });
  }
  return { ok: true, ...stateView({ ...prev, ...next, rev, updatedByName: caller.displayName || '' }), stale: Number(body?.baseRev) > 0 && Number(body.baseRev) !== (prev.rev || 0) };
}

/**
 * GET /api/admin/live/preview — a private test only: lets the Page's admins check that Facebook is
 * receiving the picture and watch it, without publishing anything. It also says which stage the test
 * reached and what Facebook itself reports, so a failed test can be explained (no keys or tokens).
 */
export async function testPreview(deps, caller) {
  const cfg = await loadConfig(deps.db);
  requireLive(caller, cfg);
  const f = cfg.fbLive;
  const age = f ? deps.now().getTime() - (f.createdAt || 0) : 0;
  if (!deps.facebook) throw new ApiError(404, 'no_test', 'No private test: the Facebook Page is not connected on the website.');
  if (!f) throw new ApiError(404, 'no_test', 'No private test on Facebook right now: none was started, or it has already ended (an ended test is deleted).');
  if (!f.test) throw new ApiError(404, 'no_test', 'The live made on Facebook is a public one, not a private test.');
  if (age >= MAX_LIVE_HOURS * 3600_000) throw new ApiError(404, 'no_test', 'The last private test is too old.');
  const stSnap = await STATE(deps.db).get();
  const st = stSnap.exists ? stSnap.data() : {};
  const base = {
    ok: true, test: true, facebookId: f.id, createdAt: f.createdAt || 0, ageSeconds: Math.round(age / 1000),
    // Stages: 1 created on Facebook (stream address handed to the phone), 2 the app said it went live, 3 Facebook receives the picture.
    appSaidLive: st.state === 'live' && st.test === true,
    statusError: f.statusError?.message || '',
  };
  let p;
  try { p = await deps.facebook.preview(f.id, f.server && f.key ? `${f.server}${f.key}` : ''); }
  catch (e) {
    return { ...base, stage: 'facebook_error', facebookError: String(e.message || e).slice(0, 300), status: '', previewUrl: '', receiving: false, messages: [] };
  }
  const stage = p.receiving ? 'receiving' : base.appSaidLive ? 'waiting_for_picture' : 'created';
  return { ...base, ...p, stage };
}

/** Throws unless a private test is on Facebook now; returns its fbLive record. */
export async function currentTest(deps, caller) {
  const cfg = await loadConfig(deps.db);
  requireLive(caller, cfg);
  const f = cfg.fbLive;
  if (!f || !f.test || deps.now().getTime() - (f.createdAt || 0) >= MAX_LIVE_HOURS * 3600_000) {
    throw new ApiError(404, 'no_test', 'There is no private test on air right now.');
  }
  return f;
}

/** Only Facebook's own video servers may be fetched for the preview (never any other address). */
export function previewUrlAllowed(u) {
  let url;
  try { url = new URL(u); } catch { return false; }
  return url.protocol === 'https:' && !url.username && !url.password && !url.port
    && (/(^|\.)fbcdn\.net$/.test(url.hostname) || /(^|\.)facebook\.com$/.test(url.hostname));
}

/**
 * Checks the preview from the server the way a browser would (Origin header), to show why a browser
 * can or can't play it: Facebook's answer, its cross-origin header, and the servers the video comes from.
 */
export async function probePreview(previewUrl, { fetchImpl = fetch, origin = 'https://www.alasadfoundation.org' } = {}) {
  if (!previewUrlAllowed(previewUrl)) return { ok: false, error: 'The preview address is not a Facebook video address.' };
  try {
    const res = await fetchImpl(previewUrl, { headers: { Origin: origin }, cache: 'no-store' });
    const text = (await res.text()).slice(0, 200_000);
    const hosts = [...new Set([...text.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map((m) => m[1].toLowerCase()))].filter((h) => !/w3\.org|iso\.org|mpeg|dashif/.test(h)).slice(0, 8);
    return {
      ok: true,
      httpStatus: res.status,
      contentType: res.headers.get('content-type') || '',
      allowOrigin: res.headers.get('access-control-allow-origin') || '',
      isManifest: /<MPD[\s>]/.test(text),
      live: /type="dynamic"/.test(text),
      host: new URL(previewUrl).hostname,
      segmentHosts: hosts,
    };
  } catch (e) {
    return { ok: false, error: String(e?.message || e).slice(0, 200) };
  }
}

/**
 * For the preview passed through our website: makes the video list's addresses absolute Facebook
 * addresses, so the player keeps asking for Facebook's pieces (each one then passed through) and never
 * resolves them against our own website's address.
 */
export function absolutizeManifest(text, manifestUrl) {
  const abs = (v) => { try { return new URL(v.trim(), manifestUrl).toString(); } catch { return v; } };
  let out = text.replace(/<(BaseURL|Location)([^>]*)>([^<]*)<\/\1>/g, (m, tag, attrs, v) => `<${tag}${attrs}>${abs(v)}</${tag}>`);
  if (!/<BaseURL[\s>]/.test(out)) {
    const dir = new URL('.', manifestUrl).toString();
    out = out.replace(/(<MPD\b[^>]*>)/, `$1<BaseURL>${dir.replace(/&/g, '&amp;')}</BaseURL>`);
  }
  return out;
}

const AUDIENCE_EVERY_MS = 4000;
const PERMISSION_NOTE = 'Facebook did not share the comments. The Page connection needs one more permission (pages_read_user_content); the viewer count still works.';

/**
 * GET /api/admin/live/audience?after=<commentId> — a public live on the connected Page: viewers now and
 * the comments newer than `after` (the newest 25 when `after` is empty). Facebook is asked at most once
 * every 4 s for everyone; the answer is kept briefly in a server-only doc.
 */
export async function liveAudience(deps, caller, { after = '' } = {}) {
  const cfg = await loadConfig(deps.db);
  requireLive(caller, cfg);
  const none = (note) => ({ ok: true, available: false, viewers: null, comments: [], note });
  if (!deps.facebook) return none('Viewers and comments need the Facebook Page to be connected.');
  const f = cfg.fbLive;
  const nowMs = deps.now().getTime();
  if (!f || nowMs - (f.createdAt || 0) >= MAX_LIVE_HOURS * 3600_000) return none('Nothing is live on the Facebook Page right now.');
  if (f.test) return none('A private test has no audience: nobody else can see it.');
  const ref = AUDIENCE(deps.db);
  const snap = await ref.get();
  let a = snap.exists ? snap.data() : null;
  if (!a || a.liveId !== f.id || nowMs - (a.fetchedAt || 0) >= AUDIENCE_EVERY_MS) {
    let got;
    try { got = await deps.facebook.audience(f.id); }
    catch (e) { return { ...none(`Facebook did not answer: ${String(e.message || e).slice(0, 160)}`), available: true }; }
    a = { liveId: f.id, fetchedAt: nowMs, viewers: got.viewers, comments: got.comments, commentsError: got.commentsError || '' };
    await ref.set(a);
  }
  const all = Array.isArray(a.comments) ? a.comments : [];
  const i = after ? all.findIndex((c) => c.id === after) : -1;
  const comments = after ? (i >= 0 ? all.slice(i + 1) : all) : all.slice(-25);
  const perm = a.commentsError && /permission|pages_read_user_content|\(#10\)|\(#200\)|\(#283\)/i.test(a.commentsError);
  return {
    ok: true, available: true, viewers: a.viewers ?? null, comments,
    ...(a.commentsError ? { note: perm ? PERMISSION_NOTE : `Facebook did not share the comments: ${a.commentsError}` } : {}),
    ...(perm ? { needsPermission: 'pages_read_user_content' } : {}),
  };
}

export const REPLY_PERMISSION_NOTE = 'Facebook did not allow the Page to reply. The Page key needs the "pages_manage_engagement" permission: generate the system user\'s key again with it ticked, then replace FB_PAGE_TOKEN on the hosting.';

/**
 * POST /api/admin/live/comment-reply { commentId, message } — answers a comment on the current public live,
 * as the Page. Only comments we have shown for this live can be answered.
 */
export async function replyToComment(deps, caller, body, ctx) {
  const cfg = await loadConfig(deps.db);
  requireLive(caller, cfg);
  if (!deps.facebook) throw new ApiError(409, 'no_page', 'Replies need the Facebook Page to be connected.');
  const f = cfg.fbLive;
  if (!f || f.test || deps.now().getTime() - (f.createdAt || 0) >= MAX_LIVE_HOURS * 3600_000) throw new ApiError(409, 'not_live', 'Nothing is live on the Facebook Page right now.');
  const commentId = str(body?.commentId, 120);
  const message = str(body?.message, 500);
  if (!message) throw new ApiError(400, 'invalid', 'Write a reply.');
  const snap = await AUDIENCE(deps.db).get();
  const a = snap.exists ? snap.data() : {};
  const target = a.liveId === f.id && Array.isArray(a.comments) ? a.comments.find((c) => c.id === commentId) : null;
  if (!target) throw new ApiError(404, 'not_found', 'That comment is not on the current live.');
  let made;
  try { made = await deps.facebook.reply(commentId, message); }
  catch (e) {
    const m = String(e?.message || e);
    if (/permission|pages_manage_engagement|\(#10\)|\(#200\)/i.test(m)) throw new ApiError(403, 'needs_permission', REPLY_PERMISSION_NOTE, { needsPermission: 'pages_manage_engagement' });
    throw new ApiError(502, 'facebook', `Facebook did not post the reply: ${m.slice(0, 160)}`);
  }
  await AUDIENCE(deps.db).set({ fetchedAt: 0 }, { merge: true }); // show it on the next poll
  await writeAudit(deps, { actor: caller, action: 'live.comment.reply', category: 'content', entity: ENTITY('Facebook live'),
    summary: `Replied as the Page to ${target.name || 'a viewer'}: "${message.slice(0, 80)}"`, ctx });
  return { ok: true, id: made?.id || '' };
}
