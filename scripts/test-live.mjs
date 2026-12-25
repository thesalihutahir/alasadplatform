// Tests for going live on Facebook from the Admin app (key hand-out, who may go live,
// public status, live control overlay).
import assert from 'node:assert/strict';
import { liveOverview, updateConfig, setStatus, getState, patchState, cleanVideoUrl, testPreview, currentTest, previewUrlAllowed, probePreview, absolutizeManifest, liveAudience, replyToComment, setSessionTargets, relayStatus, youtubeConnection, finishYouTubeConnect, FACEBOOK_RTMPS } from '../lib/live/service.js';
import { publicStatus, MAX_LIVE_HOURS } from '../lib/live/status.js';
import { saveSchedule, remindNext, cleanNext, whenText } from '../lib/live/schedule.js';
import { splitStreamUrl, makeFacebook, readPreview, readAudience } from '../lib/live/facebook.js';

let passed = 0; let failed = 0;
async function t(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.stack || e}`); }
}

function world(now = new Date('2026-12-22T17:00:00Z')) {
  const docs = new Map(); const audits = []; const pushes = [];
  const ref = (col, id) => ({
    get: async () => ({ exists: docs.has(`${col}/${id}`), data: () => docs.get(`${col}/${id}`) }),
    set: async (data, opt) => { const k = `${col}/${id}`; docs.set(k, opt?.merge ? deepMerge(docs.get(k) || {}, data) : { ...data }); },
  });
  const db = {
    runTransaction: async (fn) => fn({ get: (r) => r.get(), set: (r, d, o) => r.set(d, o) }),
    collection: (col) => ({
      doc: (id) => ref(col, id),
      add: async (data) => { if (col === 'audit_logs') audits.push(data); return { id: 'x' }; },
      get: async () => ({ docs: [...docs.entries()].filter(([k]) => k.startsWith(`${col}/`)).map(([k, v]) => ({ id: k.split('/')[1], data: () => v })) }),
    }),
  };
  const deps = { db, serverTimestamp: () => 'TS', now: () => now, sendPush: async (p) => { pushes.push(p); } };
  return { docs, audits, pushes, deps };
}
function deepMerge(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) ? deepMerge(a[k] || {}, v) : v;
  return out;
}

const SUPER = { uid: 's1', displayName: 'Sheikh', role: 'super_admin', status: 'active' };
const ADMIN = { uid: 'a1', displayName: 'Aisha', role: 'admin', status: 'active' };
const OTHER = { uid: 'a2', displayName: 'Musa', role: 'admin', status: 'active' };
const KEY = 'FB-1234567890-ABCD7Q2K';
const fails = async (p, code) => { await assert.rejects(p, (e) => e.code === code); };

console.log('Live');
await t('only Super Admins change settings; key, speakers and allowed admins are saved and logged', async () => {
  const w = world();
  await fails(updateConfig(w.deps, ADMIN, { key: KEY }), 'forbidden');
  await fails(updateConfig(w.deps, SUPER, { key: 'short' }), 'invalid');
  await fails(updateConfig(w.deps, SUPER, { server: 'rtmp://insecure' }), 'invalid');
  const r = await updateConfig(w.deps, SUPER, { key: ` ${KEY} `, speakers: [{ name: 'Sheikh Goni', topic: 'Tafsir', lang: 'ha' }, { name: '' }], allowed: ['a1', 'a1'] });
  assert.equal(r.keyHint, '…7Q2K');
  const cfg = w.docs.get('live_config/main');
  assert.equal(cfg.streamKey, KEY);
  assert.deepEqual(cfg.allowedUids, ['a1']);
  assert.equal(cfg.speakers.length, 1);
  assert.equal(w.audits.length, 1);
  assert.ok(!w.audits[0].summary.includes(KEY), 'the full key never goes into the log');
});

await t('overview: hides everything from admins who may not go live; key only with withKey, and logged', async () => {
  const w = world();
  await updateConfig(w.deps, SUPER, { key: KEY, allowed: ['a1'] });
  w.docs.set('users/a1', { role: 'admin', status: 'active', displayName: 'Aisha' });
  w.docs.set('users/s1', { role: 'super_admin', status: 'active' });
  assert.deepEqual(await liveOverview(w.deps, OTHER), { ok: true, canGoLive: false, canManage: false });
  const plain = await liveOverview(w.deps, ADMIN);
  assert.equal(plain.canGoLive, true); assert.equal(plain.canManage, false);
  assert.equal(plain.key, undefined); assert.equal(plain.keyHint, '…7Q2K'); assert.equal(plain.server, FACEBOOK_RTMPS);
  assert.equal(plain.admins, undefined);
  const before = w.audits.length;
  const withKey = await liveOverview(w.deps, ADMIN, { withKey: true });
  assert.equal(withKey.key, KEY);
  assert.equal(w.audits.length, before + 1);
  assert.equal(w.audits.at(-1).action, 'live.key.handout');
  const sup = await liveOverview(w.deps, SUPER);
  assert.deepEqual(sup.admins.map((a) => [a.uid, a.allowed]), [['a1', true]]);
});

await t('no key yet: withKey answers no_key', async () => {
  const w = world();
  await fails(liveOverview(w.deps, SUPER, { withKey: true }), 'no_key');
});

await t('going live sets the public status, notifies once, and ending clears it', async () => {
  const w = world();
  await updateConfig(w.deps, SUPER, { key: KEY, allowed: ['a1'] });
  await fails(setStatus(w.deps, OTHER, { state: 'live', title: 'x' }), 'forbidden');
  await fails(setStatus(w.deps, ADMIN, { state: 'live', title: '' }), 'invalid');
  const r = await setStatus(w.deps, ADMIN, { state: 'live', title: 'Tafsir night', notify: true });
  assert.equal(r.notified, true);
  assert.deepEqual(w.pushes, [{ topic: 'all', title: 'We are live now', body: 'Tafsir night', image: null, path: '/live' }]);
  const pub = w.docs.get('general_settings/live');
  assert.equal(pub.orientation, 'landscape');
  assert.equal(pub.active, true); assert.equal(pub.title, 'Tafsir night');
  assert.ok(!JSON.stringify(pub).includes(KEY), 'the key never reaches the public doc');
  // again (reconnect / add link): no second notification
  const r2 = await setStatus(w.deps, ADMIN, { state: 'live', notify: true, videoUrl: 'https://www.facebook.com/alasad/videos/123/' });
  assert.equal(r2.notified, false); assert.equal(w.pushes.length, 1);
  assert.equal(w.docs.get('general_settings/live').videoUrl, 'https://www.facebook.com/alasad/videos/123/');
  assert.equal(w.docs.get('general_settings/live').title, 'Tafsir night');
  await setStatus(w.deps, ADMIN, { state: 'ended', reason: 'lost' });
  assert.equal(w.docs.get('general_settings/live').active, false);
  assert.match(w.audits.at(-1).summary, /lost the stream/);
});

await t('showOnSite false: nothing on the website and no notification', async () => {
  const w = world();
  await updateConfig(w.deps, SUPER, { key: KEY });
  const r = await setStatus(w.deps, SUPER, { state: 'live', title: 'Private test', notify: true, showOnSite: false });
  assert.equal(r.notified, false); assert.equal(w.pushes.length, 0);
  assert.equal(w.docs.has('general_settings/live'), false);
});

await t('only Facebook links are accepted for the live video', () => {
  assert.equal(cleanVideoUrl(''), '');
  assert.equal(cleanVideoUrl('https://fb.watch/abc/'), 'https://fb.watch/abc/');
  assert.throws(() => cleanVideoUrl('http://www.facebook.com/x'));
  assert.throws(() => cleanVideoUrl('https://evil.com/facebook.com'));
  assert.throws(() => cleanVideoUrl('https://facebook.com.evil.com/x'));
});

await t('live control: a second allowed admin changes the lower third; both phones see a newer rev', async () => {
  const w = world();
  await updateConfig(w.deps, SUPER, { key: KEY, allowed: ['a1'] });
  assert.equal((await getState(w.deps, SUPER)).state, 'idle');
  const go = await setStatus(w.deps, SUPER, { state: 'live', title: 'Tafsir', logo: { show: true }, lowerThird: { show: true, name: 'Sheikh Goni', topic: 'Tafsir', lang: 'ha' } });
  assert.equal(go.state, 'live'); assert.ok(go.sessionId);
  assert.equal(go.lowerThird.show, true); assert.equal(go.title, 'Tafsir');
  await fails(patchState(w.deps, OTHER, { patch: { lowerThird: { show: true, name: 'x' } } }), 'forbidden');
  await fails(patchState(w.deps, ADMIN, { patch: { lowerThird: { show: true, name: '' } } }), 'invalid');
  const a = await getState(w.deps, SUPER);
  const put = await patchState(w.deps, ADMIN, { baseRev: a.rev, patch: { lowerThird: { name: 'الشيخ الدكتور منير جعفر', lang: 'ar' } } });
  assert.equal(put.stale, false);
  const b = await getState(w.deps, SUPER);
  assert.ok(b.rev > a.rev); assert.equal(b.rev, put.rev); assert.equal(b.sessionId, go.sessionId); assert.equal(b.updatedBy, 'Aisha');
  assert.deepEqual(b.lowerThird, { show: true, name: 'الشيخ الدكتور منير جعفر', topic: 'Tafsir', lang: 'ar' });
  assert.match(w.audits.at(-1).summary, /changed the lower third/);
  await patchState(w.deps, ADMIN, { patch: { lowerThird: { show: false }, logo: { show: false } } });
  const c = await getState(w.deps, SUPER);
  assert.equal(c.lowerThird.show, false); assert.equal(c.lowerThird.name, 'الشيخ الدكتور منير جعفر'); assert.equal(c.logo.show, false);
  const n = w.audits.length;
  await patchState(w.deps, ADMIN, { patch: {} });
  assert.equal(w.audits.length, n, 'no log entry when nothing changed');
  await setStatus(w.deps, SUPER, { state: 'ended' });
  const d = await getState(w.deps, ADMIN);
  assert.equal(d.state, 'idle'); assert.equal(d.lowerThird.show, false);
});

await t('connected Page: the live is created on Facebook, its link fills in by itself, and ending ends it there', async () => {
  const w = world();
  const calls = [];
  w.deps.facebook = {
    createLive: async ({ title }) => { calls.push(['create', title]); return { id: 'LV1', server: 'rtmps://live-api-s.facebook.com:443/rtmp/', key: 'FB-ONE-TIME', link: 'https://www.facebook.com/alasad/videos/987/' }; },
    setTitle: async (id, title) => { calls.push(['title', id, title]); },
    endLive: async (id) => { calls.push(['end', id]); },
  };
  await updateConfig(w.deps, SUPER, { allowed: ['a1'] });
  const ov = await liveOverview(w.deps, ADMIN);
  assert.equal(ov.mode, 'page'); assert.equal(ov.keySet, true);
  const got = await liveOverview(w.deps, ADMIN, { withKey: true, title: 'Tafsir' });
  const again = await liveOverview(w.deps, ADMIN, { withKey: true, title: 'Tafsir' });
  assert.equal(again.key, 'FB-ONE-TIME'); assert.equal(calls.filter((c) => c[0] === 'create').length, 1, 'a reconnect reuses the same Facebook live');
  assert.equal(got.key, 'FB-ONE-TIME'); assert.equal(got.videoUrl, 'https://www.facebook.com/alasad/videos/987/');
  await setStatus(w.deps, ADMIN, { state: 'live', title: 'Tafsir night' });
  assert.equal(w.docs.get('general_settings/live').videoUrl, 'https://www.facebook.com/alasad/videos/987/');
  assert.deepEqual(calls.at(-1), ['title', 'LV1', 'Tafsir night']);
  await setStatus(w.deps, SUPER, { state: 'ended' });
  assert.deepEqual(calls.at(-1), ['end', 'LV1']);
  assert.equal(w.docs.get('live_config/main').fbLive, null);
  await liveOverview(w.deps, ADMIN, { withKey: true, title: 'Next' });
  assert.equal(calls.filter((c) => c[0] === 'create').length, 2, 'after ending, the next Go live makes a new one');
});

await t('private test: unpublished on Facebook, no notification, nothing public, deleted at the end', async () => {
  const w = world();
  const calls = [];
  w.deps.facebook = {
    createLive: async ({ title, test }) => { calls.push(['create', title, test]); return { id: 'LV2', server: 'rtmps://x/rtmp/', key: 'FB-TEST', link: 'https://www.facebook.com/alasad/videos/222/' }; },
    setTitle: async () => {},
    endLive: async (id) => { calls.push(['end', id]); },
    deleteLive: async (id) => { calls.push(['delete', id]); },
  };
  await updateConfig(w.deps, SUPER, { allowed: ['a1'] });
  assert.equal((await liveOverview(w.deps, ADMIN)).testSupported, true);
  const got = await liveOverview(w.deps, ADMIN, { withKey: true, title: 'Mic check', test: true });
  assert.equal(got.test, true); assert.equal(got.key, 'FB-TEST');
  assert.deepEqual(calls[0], ['create', 'Mic check', true]);
  // A public Go live straight after must not reuse the hidden test live.
  const r = await setStatus(w.deps, ADMIN, { state: 'live', title: 'Mic check', test: true, notify: true, showOnSite: true });
  assert.equal(r.test, true); assert.equal(r.active, false); assert.equal(r.notified, false);
  assert.equal(w.pushes.length, 0, 'no app notification');
  assert.equal(w.docs.has('general_settings/live'), false, 'nothing public written');
  assert.equal((await getState(w.deps, ADMIN)).test, true);
  assert.match(w.audits.at(-1).summary, /PRIVATE TEST/);
  await setStatus(w.deps, ADMIN, { state: 'ended' });
  assert.deepEqual(calls.at(-1), ['delete', 'LV2']);
  assert.equal(w.docs.has('general_settings/live'), false, 'ending leaves nothing public');
  assert.equal((await getState(w.deps, ADMIN)).test, false);
  const pub = await liveOverview(w.deps, ADMIN, { withKey: true, title: 'Real' });
  assert.equal(pub.test, false); assert.deepEqual(calls.at(-1), ['create', 'Real', false]);
});

await t('private test with a pasted key: refused, and the public key is not handed out', async () => {
  const w = world();
  await updateConfig(w.deps, SUPER, { key: KEY });
  assert.equal((await liveOverview(w.deps, SUPER)).testSupported, false);
  const got = await liveOverview(w.deps, SUPER, { withKey: true, title: 'x', test: true });
  assert.equal(got.test, false); assert.equal(got.key, undefined); assert.match(got.testMessage, /Page/);
  await fails(setStatus(w.deps, SUPER, { state: 'live', title: 'x', test: true }), 'test_unsupported');
  assert.equal(w.docs.has('general_settings/live'), false);
});

await t('private test preview: only during a test, shows whether Facebook gets the picture', async () => {
  const w = world();
  w.deps.facebook = {
    createLive: async ({ test }) => ({ id: test ? 'T1' : 'P1', server: 'rtmps://x/rtmp/', key: 'K', link: '' }),
    setTitle: async () => {}, endLive: async () => {}, deleteLive: async () => {},
    preview: async (id) => ({ ...readPreview({ status: 'UNPUBLISHED', dash_preview_url: 'https://video.xx.fbcdn.net/p.mpd', ingest_streams: [{ stream_health: { video_width: 1280, video_height: 720, video_bitrate: 3000000 } }] }), id }),
  };
  await updateConfig(w.deps, SUPER, { allowed: ['a1'] });
  await fails(testPreview(w.deps, ADMIN), 'no_test');
  await fails(testPreview(w.deps, OTHER), 'forbidden');
  await liveOverview(w.deps, ADMIN, { withKey: true, title: 'Public' });
  await fails(testPreview(w.deps, ADMIN), 'no_test');
  await liveOverview(w.deps, ADMIN, { withKey: true, title: 'Mic', test: true });
  const p = await testPreview(w.deps, ADMIN);
  assert.equal(p.receiving, true); assert.equal(p.width, 1280); assert.equal(p.kbps, 3000); assert.equal(p.previewUrl, 'https://video.xx.fbcdn.net/p.mpd');
  assert.equal(readPreview({ status: 'UNPUBLISHED' }).receiving, false);
  assert.equal(readPreview({ ingest_streams: [{ stream_health: { video_width: 1 } }], errors: { data: [{ error_type: 'stream', error_message: 'Video signal lost', creation_time: '2' }, { error_type: 'info', creation_time: '1' }] } }).receiving, false);
});

await t('private test check: says which stage was reached and what Facebook reports, never the key', async () => {
  const w = world();
  let answer = { status: 'UNPUBLISHED', ingest_streams: [{ secure_stream_url: 'rtmps://live-api-s.facebook.com:443/rtmp/FB-T?s=1' }], errors: { data: [{ error_type: 'stream', error_message: 'Video signal lost', creation_time: '2026-12-22T17:01:00+0000' }] } };
  let fail = '';
  w.deps.facebook = {
    createLive: async () => ({ id: 'T9', server: 'rtmps://live-api-s.facebook.com:443/rtmp/', key: 'FB-T?s=1', link: '' }),
    setTitle: async () => {}, endLive: async () => {}, deleteLive: async () => {},
    preview: async (id, handedOut) => { if (fail) throw new Error(fail); return readPreview(answer, handedOut); },
  };
  await updateConfig(w.deps, SUPER, { allowed: ['a1'] });
  await assert.rejects(testPreview(w.deps, ADMIN), (e) => e.code === 'no_test' && /none was started/.test(e.message));
  await liveOverview(w.deps, ADMIN, { withKey: true, title: 'Mic', test: true });
  let p = await testPreview(w.deps, ADMIN);
  assert.equal(p.stage, 'created'); assert.equal(p.appSaidLive, false); assert.equal(p.addressMatches, true);
  assert.equal(p.messages[0].message, 'Video signal lost'); assert.equal(JSON.stringify(p).includes('FB-T'), false, 'no key in the answer');
  await setStatus(w.deps, ADMIN, { state: 'live', title: 'Mic', test: true });
  p = await testPreview(w.deps, ADMIN);
  assert.equal(p.stage, 'waiting_for_picture'); assert.equal(p.receiving, false);
  answer = { ingest_streams: [{ secure_stream_url: 'rtmps://other/rtmp/X', stream_health: { video_width: 1280, video_height: 720, video_bitrate: 2500000 } }] };
  p = await testPreview(w.deps, ADMIN);
  assert.equal(p.stage, 'receiving'); assert.equal(p.addressMatches, false);
  fail = '(#100) Tried accessing nonexisting field';
  p = await testPreview(w.deps, ADMIN);
  assert.equal(p.stage, 'facebook_error'); assert.match(p.facebookError, /nonexisting/);
  await setStatus(w.deps, ADMIN, { state: 'ended' });
  await assert.rejects(testPreview(w.deps, ADMIN), (e) => e.code === 'no_test');
});

await t('private test check: Facebook\'s "received the video signal" counts, extra ?options still match, refused reports are kept', async () => {
  const r = readPreview({ ingest_streams: [{ secure_stream_url: 'rtmps://live-api-s.facebook.com:443/rtmp/FB-9?s_bl=1&s_sw=0' }], errors: { data: [{ error_type: 'info', error_message: 'Live Service received the video signal', creation_time: '2026-12-22T22:59:21+0000' }] } }, 'rtmps://live-api-s.facebook.com:443/rtmp/FB-9?s_bl=1&a=x');
  assert.equal(r.receiving, true); assert.equal(r.addressMatches, true);
  const w = world();
  w.deps.facebook = { createLive: async () => ({ id: 'T5', server: 'rtmps://x/rtmp/', key: 'K', link: '' }), setTitle: async () => {}, endLive: async () => {}, deleteLive: async () => {}, preview: async () => readPreview({}) };
  await updateConfig(w.deps, SUPER, { allowed: ['a1'] });
  await liveOverview(w.deps, ADMIN, { withKey: true, title: 'T', test: true });
  await fails(setStatus(w.deps, ADMIN, { state: 'live', title: '', test: true }), 'invalid');
  assert.match((await testPreview(w.deps, ADMIN)).statusError, /title/);
  // A lower third switched on without a name no longer stops the live.
  const ok = await setStatus(w.deps, ADMIN, { state: 'live', title: 'T', test: true, lowerThird: { show: true, name: '' } });
  assert.equal(ok.state, 'live'); assert.equal(ok.lowerThird.show, false);
  const p = await testPreview(w.deps, ADMIN);
  assert.equal(p.appSaidLive, true); assert.equal(p.statusError, '');
});

await t('preview through the website: only Facebook video addresses, absolute addresses, and a clear check', async () => {
  assert.equal(previewUrlAllowed('https://video.xx.fbcdn.net/v/p.mpd?oh=1'), true);
  assert.equal(previewUrlAllowed('https://scontent.xx.facebook.com/a'), true);
  for (const bad of ['http://video.fbcdn.net/a', 'https://evil.com/fbcdn.net', 'https://fbcdn.net.evil.com/a', 'https://u:p@video.fbcdn.net/a', 'https://video.fbcdn.net:8443/a', 'file:///etc/passwd', 'nonsense']) {
    assert.equal(previewUrlAllowed(bad), false, bad);
  }
  const m = absolutizeManifest('<?xml version="1.0"?><MPD type="dynamic"><Period><AdaptationSet><SegmentTemplate media="seg-$Number$.m4s"/></AdaptationSet></Period></MPD>', 'https://video.xx.fbcdn.net/live/abc/preview.mpd?oh=1');
  assert.match(m, /<MPD type="dynamic"><BaseURL>https:\/\/video\.xx\.fbcdn\.net\/live\/abc\/<\/BaseURL>/);
  const m2 = absolutizeManifest('<MPD><BaseURL>../x/</BaseURL><Location>p.mpd</Location></MPD>', 'https://video.xx.fbcdn.net/live/abc/preview.mpd');
  assert.match(m2, /<BaseURL>https:\/\/video\.xx\.fbcdn\.net\/live\/x\/<\/BaseURL>/); assert.match(m2, /<Location>https:\/\/video\.xx\.fbcdn\.net\/live\/abc\/p\.mpd<\/Location>/);
  const seen = [];
  const pr = await probePreview('https://video.xx.fbcdn.net/p.mpd', { origin: 'https://www.alasadfoundation.org', fetchImpl: async (u, o) => { seen.push(o.headers.Origin); return { status: 200, headers: new Map([['content-type', 'application/dash+xml']]), text: async () => '<MPD type="dynamic"><BaseURL>https://video-2.xx.fbcdn.net/x/</BaseURL></MPD>' }; } });
  assert.equal(seen[0], 'https://www.alasadfoundation.org');
  assert.equal(pr.allowOrigin, ''); assert.equal(pr.isManifest, true); assert.equal(pr.live, true); assert.deepEqual(pr.segmentHosts, ['video-2.xx.fbcdn.net']);
  assert.equal((await probePreview('https://evil.com/a')).ok, false);
  const w = world();
  w.deps.facebook = { createLive: async () => ({ id: 'T', server: 's/', key: 'k', link: '' }), setTitle: async () => {}, endLive: async () => {}, deleteLive: async () => {} };
  await updateConfig(w.deps, SUPER, { allowed: ['a1'] });
  await fails(currentTest(w.deps, ADMIN), 'no_test');
  await liveOverview(w.deps, ADMIN, { withKey: true, title: 'T', test: true });
  assert.equal((await currentTest(w.deps, ADMIN)).id, 'T');
  await fails(currentTest(w.deps, OTHER), 'forbidden');
});

await t('label (top left): stored like the lower third, hidden without text, unknown keys ignored', async () => {
  const w = world();
  await updateConfig(w.deps, SUPER, { key: KEY, allowed: ['a1'] });
  let r = await setStatus(w.deps, ADMIN, { state: 'live', title: 'Tafsir', tag: { show: true, text: 'Karatun Mako' }, somethingNew: { x: 1 } });
  assert.deepEqual(r.tag, { show: true, text: 'Karatun Mako' });
  r = await patchState(w.deps, ADMIN, { patch: { tag: { show: false } }, baseRev: r.rev });
  assert.deepEqual(r.tag, { show: false, text: 'Karatun Mako' });
  assert.match(w.audits.at(-1).summary, /hid the label/);
  r = await patchState(w.deps, ADMIN, { patch: { tag: { show: true, text: '  ' }, futureKey: 1 } });
  assert.equal(r.tag.show, false);
  r = await patchState(w.deps, ADMIN, { patch: { tag: { show: true, text: 'x'.repeat(80) } } });
  assert.equal(r.tag.text.length, 60);
  assert.deepEqual((await getState(w.deps, ADMIN)).tag, r.tag);
});

await t('viewers and comments: public Page lives only, Facebook asked at most every 4 s, new comments only', async () => {
  let now = new Date('2026-12-23T10:00:00Z');
  const w = world(); w.deps.now = () => now;
  let calls = 0; let answer = { live_views: 12, comments: { data: [
    { id: 'c3', from: { id: 'PAGE', name: 'Al-Asad' }, message: 'Welcome all', created_time: '2026-12-23T10:00:03+0000' },
    { id: 'c2', from: { id: 'u2', name: 'Musa' }, message: 'Salam', created_time: '2026-12-23T10:00:02+0000' },
    { id: 'c1', message: 'Hi', created_time: '2026-12-23T10:00:01+0000' },
  ] } };
  let fail = '';
  w.deps.facebook = {
    createLive: async ({ test }) => ({ id: test ? 'T' : 'L1', server: 's/', key: 'k', link: '' }), setTitle: async () => {}, endLive: async () => {}, deleteLive: async () => {},
    audience: async () => { calls++; const r = readAudience(answer, 'PAGE'); return fail ? { viewers: r.viewers, comments: [], commentsError: fail } : r; },
  };
  await updateConfig(w.deps, SUPER, { allowed: ['a1'] });
  assert.equal((await liveAudience(w.deps, ADMIN)).available, false);
  await fails(liveAudience(w.deps, OTHER), 'forbidden');
  await liveOverview(w.deps, ADMIN, { withKey: true, title: 'T', test: true });
  assert.match((await liveAudience(w.deps, ADMIN)).note, /private test/);
  await setStatus(w.deps, ADMIN, { state: 'ended' });
  await liveOverview(w.deps, ADMIN, { withKey: true, title: 'Tafsir' });
  let r = await liveAudience(w.deps, ADMIN);
  assert.equal(r.available, true); assert.equal(r.viewers, 12);
  assert.deepEqual(r.comments.map((c) => [c.id, c.name, c.fromPage]), [['c1', '', false], ['c2', 'Musa', false], ['c3', 'Al-Asad', true]]);
  r = await liveAudience(w.deps, SUPER, { after: 'c2' });
  assert.deepEqual(r.comments.map((c) => c.id), ['c3']); assert.equal(calls, 1, 'second caller within 4 s uses the shared answer');
  now = new Date(now.getTime() + 5000);
  answer = { live_views: 15, comments: { data: [{ id: 'c4', from: { id: 'u4', name: 'Aisha' }, message: 'x'.repeat(900), created_time: '2026-12-23T10:00:06+0000' }, ...answer.comments.data] } };
  r = await liveAudience(w.deps, ADMIN, { after: 'c3' });
  assert.equal(calls, 2); assert.equal(r.viewers, 15); assert.deepEqual(r.comments.map((c) => c.id), ['c4']); assert.equal(r.comments[0].message.length, 500);
  now = new Date(now.getTime() + 5000); fail = '(#10) This endpoint requires the pages_read_user_content permission';
  r = await liveAudience(w.deps, ADMIN, { after: 'c4' });
  assert.equal(r.needsPermission, 'pages_read_user_content'); assert.equal(r.viewers, 15); assert.match(r.note, /one more permission/);
});

await t('Facebook helper: viewers and comments asked separately; a refused filter is retried; a comments refusal keeps viewers', async () => {
  const seen = [];
  let mode = 'ok';
  const fb = makeFacebook({ env: { FB_PAGE_ID: 'PAGE', FB_PAGE_TOKEN: 'T' }, fetchImpl: async (url) => {
    const u = new URL(url); seen.push(u.pathname + '?' + [...u.searchParams.keys()].filter((k) => k !== 'access_token').join(','));
    const bad = (m) => ({ ok: false, status: 400, json: async () => ({ error: { message: m } }) });
    const good = (j) => ({ ok: true, status: 200, json: async () => j });
    if (u.pathname.endsWith('/comments')) {
      if (mode === 'perm') return bad('(#10) Requires pages_read_user_content permission');
      if (mode === 'filter' && u.searchParams.has('live_filter')) return bad('(#100) live_filter is not valid');
      return good({ data: [{ id: 'c2', from: { id: 'PAGE', name: 'Al-Asad' }, message: 'Two', created_time: '2026-12-24T10:00:02+0000' }, { id: 'c1', message: 'One', created_time: '2026-12-24T10:00:01+0000' }] });
    }
    return good({ live_views: 7 });
  } });
  let r = await fb.audience('LV');
  assert.equal(r.viewers, 7); assert.deepEqual(r.comments.map((c) => [c.id, c.name, c.fromPage]), [['c1', '', false], ['c2', 'Al-Asad', true]]);
  assert.ok(seen.some((x) => x.startsWith('/v24.0/LV/comments?') && x.includes('live_filter') && x.includes('order')));
  mode = 'filter'; seen.length = 0; r = await fb.audience('LV');
  assert.equal(r.comments.length, 2); assert.equal(r.commentsError, undefined); assert.equal(seen.filter((x) => x.includes('/comments')).length, 2);
  mode = 'perm'; r = await fb.audience('LV');
  assert.equal(r.viewers, 7); assert.deepEqual(r.comments, []); assert.match(r.commentsError, /pages_read_user_content/);
});

await t('Facebook helper: a refused detailed check falls back to the basics', async () => {
  const fb = makeFacebook({ env: { FB_PAGE_ID: 'P', FB_PAGE_TOKEN: 'T' }, fetchImpl: async (url) => {
    if (String(url).includes('ingest_streams')) return { ok: false, status: 400, json: async () => ({ error: { message: 'bad field' } }) };
    return { ok: true, json: async () => ({ status: 'UNPUBLISHED', dash_preview_url: 'https://video.xx.fbcdn.net/a.mpd' }) };
  } });
  const r = await fb.preview('L1', '');
  assert.equal(r.partial, 'bad field'); assert.equal(r.status, 'UNPUBLISHED'); assert.equal(r.previewUrl, 'https://video.xx.fbcdn.net/a.mpd');
});

await t('Facebook helper: splits the stream address and reads the link', async () => {
  assert.deepEqual(splitStreamUrl('rtmps://live-api-s.facebook.com:443/rtmp/FB-123?s_bl=1&a=b'), { server: 'rtmps://live-api-s.facebook.com:443/rtmp/', key: 'FB-123?s_bl=1&a=b' });
  assert.throws(() => splitStreamUrl('https://x'));
  const seen = [];
  const fetchImpl = async (url, opt) => {
    seen.push([String(url).split('?')[0], opt?.method || 'GET']);
    if (opt?.method === 'POST') return { ok: true, json: async () => ({ id: 'LV9', secure_stream_url: 'rtmps://live-api-s.facebook.com:443/rtmp/KEY9' }) };
    return { ok: true, json: async () => ({ permalink_url: '/alasad/videos/555/' }) };
  };
  const fb = makeFacebook({ fetchImpl, env: { FB_PAGE_ID: 'P1', FB_PAGE_TOKEN: 'T' } });
  const r = await fb.createLive({ title: 'x' });
  assert.deepEqual(r, { id: 'LV9', server: 'rtmps://live-api-s.facebook.com:443/rtmp/', key: 'KEY9', link: 'https://www.facebook.com/alasad/videos/555/' });
  assert.match(seen[0][0], /graph\.facebook\.com\/v\d+\.\d+\/P1\/live_videos$/);
  const bodies = [];
  const fb2 = makeFacebook({ env: { FB_PAGE_ID: 'P1', FB_PAGE_TOKEN: 'T' }, fetchImpl: async (url, opt) => {
    bodies.push([opt?.method || 'GET', String(opt?.body || '')]);
    return { ok: true, json: async () => ({ id: 'LV8', secure_stream_url: 'rtmps://h/rtmp/K' }) };
  } });
  await fb2.createLive({ title: 't', test: true });
  assert.match(bodies[0][1], /status=UNPUBLISHED/);
  await fb2.deleteLive('LV8');
  assert.equal(bodies.at(-1)[0], 'DELETE');
});

await t('broadcast logo: allowed admins upload a real picture; phones see the change', async () => {
  const w = world();
  await updateConfig(w.deps, SUPER, { key: KEY, allowed: ['a1'] });
  const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  await fails(updateConfig(w.deps, OTHER, { logo: { dataUrl } }), 'forbidden');
  await fails(updateConfig(w.deps, ADMIN, { logo: { dataUrl }, key: KEY }), 'forbidden');
  await fails(updateConfig(w.deps, ADMIN, { logo: { dataUrl: 'data:image/png;base64,' + Buffer.from('not a png').toString('base64') } }), 'invalid');
  await fails(updateConfig(w.deps, ADMIN, { logo: { dataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' } }), 'invalid');
  await fails(updateConfig(w.deps, ADMIN, { logo: { dataUrl: 'data:image/png;base64,' + Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(600 * 1024)]).toString('base64') } }), 'invalid');
  const before = (await getState(w.deps, ADMIN)).logoRev;
  await updateConfig(w.deps, ADMIN, { logo: { dataUrl, chip: false } });
  const ov = await liveOverview(w.deps, ADMIN);
  assert.equal(ov.logo.dataUrl, dataUrl); assert.equal(ov.logo.chip, false);
  assert.ok((await getState(w.deps, ADMIN)).logoRev > before);
  await updateConfig(w.deps, SUPER, { logo: null });
  assert.equal((await liveOverview(w.deps, SUPER)).logo, null);
});

await t('public status: an old "live" flag counts as over; orientation defaults to landscape', () => {
  const now = new Date('2026-12-22T17:00:00Z');
  assert.equal(publicStatus({ active: true, startedAt: new Date(now - 60_000) }, now).active, true);
  assert.equal(publicStatus({ active: true, startedAt: new Date(now - (MAX_LIVE_HOURS * 3600_000 + 1)) }, now).active, false);
  assert.equal(publicStatus({ active: true }, now).active, false);
  assert.equal(publicStatus(null, now).active, false);
  assert.equal(publicStatus({ active: true, startedAt: now }, now).orientation, 'landscape');
  assert.equal(publicStatus({ orientation: 'portrait' }, now).orientation, 'portrait');
});

await t('scheduled live: saved in public status, checked, cleared by going live; reminder once, 15 minutes before', async () => {
  const now = new Date('2026-12-25T10:00:00Z');
  const w = world(now);
  await fails(saveSchedule(w.deps, SUPER, { at: now.getTime() - 1000, title: 'Tafsir' }), 'invalid');
  await fails(saveSchedule(w.deps, SUPER, { at: now.getTime() + 3600_000, title: ' ' }), 'invalid');
  assert.throws(() => cleanNext({ at: now.getTime() + 100 * 86400_000, title: 'x' }, now));
  const at = now.getTime() + 2 * 3600_000;
  const r = await saveSchedule(w.deps, SUPER, { at: new Date(at).toISOString(), title: 'Tafsir', orientation: 'portrait', notify: true });
  assert.deepEqual(r.next, { at, title: 'Tafsir', orientation: 'portrait' });
  assert.equal(r.notified, true);
  assert.equal(w.pushes[0].notification.title, 'Coming up live');
  assert.match(w.pushes[0].notification.body, /Tafsir · Fri 25 Dec, 1:00 PM/);
  assert.deepEqual(publicStatus(w.docs.get('general_settings/live'), now).next, r.next);
  assert.deepEqual((await liveOverview(w.deps, SUPER)).next, r.next);
  // Too early for the reminder.
  assert.equal((await remindNext(w.deps)).reminded, false);
  const soon = world(new Date(at - 10 * 60_000)); soon.docs.set('general_settings/live', w.docs.get('general_settings/live'));
  assert.equal((await remindNext(soon.deps)).reminded, true);
  assert.equal((await remindNext(soon.deps)).reminded, false, 'only once');
  assert.equal(soon.pushes.length, 1);
  assert.equal(soon.pushes[0].notification.title, 'Live starting soon');
  // Going live replaces the public record, so the plan goes.
  await updateConfig(soon.deps, SUPER, { key: KEY });
  await setStatus(soon.deps, SUPER, { state: 'live', title: 'Tafsir' });
  assert.equal(publicStatus(soon.docs.get('general_settings/live'), soon.deps.now()).next, null);
  // Clear by hand.
  await saveSchedule(w.deps, SUPER, { clear: true });
  assert.equal(w.docs.get('general_settings/live').next, null);
  assert.equal(whenText(Date.parse('2026-12-28T19:00:00Z')), 'Mon 28 Dec, 8:00 PM');
});

await t('reply to a comment: only on the current public live, only comments we showed, permission explained', async () => {
  const w = world();
  const replies = [];
  let refuse = false;
  const facebook = { reply: async (id, m) => { if (refuse) throw new Error('(#200) Requires pages_manage_engagement permission'); replies.push([id, m]); return { id: 'r1' }; } };
  const d = { ...w.deps, facebook };
  await fails(replyToComment(d, OTHER, { commentId: 'c1', message: 'hi' }), 'forbidden');
  await fails(replyToComment(d, SUPER, { commentId: 'c1', message: 'hi' }), 'not_live');
  w.docs.set('live_config/main', { fbLive: { id: 'L1', createdAt: w.deps.now().getTime() - 60_000 } });
  w.docs.set('live_config/audience', { liveId: 'L1', fetchedAt: 1, comments: [{ id: 'c1', name: 'Musa', message: 'Salam' }] });
  await fails(replyToComment(d, SUPER, { commentId: 'c9', message: 'hi' }), 'not_found');
  await fails(replyToComment(d, SUPER, { commentId: 'c1', message: ' ' }), 'invalid');
  const r = await replyToComment(d, SUPER, { commentId: 'c1', message: 'Wa alaikum salam' });
  assert.equal(r.id, 'r1');
  assert.deepEqual(replies, [['c1', 'Wa alaikum salam']]);
  assert.equal(w.docs.get('live_config/audience').fetchedAt, 0);
  refuse = true;
  await assert.rejects(replyToComment(d, SUPER, { commentId: 'c1', message: 'x' }), (e) => e.code === 'needs_permission' && e.extra.needsPermission === 'pages_manage_engagement');
  w.docs.set('live_config/main', { fbLive: { id: 'L1', test: true, createdAt: w.deps.now().getTime() } });
  await fails(replyToComment(d, SUPER, { commentId: 'c1', message: 'x' }), 'not_live');
});

await t('platforms: saved keys stay hidden; per-live choice; Instagram key per live; direct targets; tests stay Facebook-only', async () => {
  const w = world();
  await fails(updateConfig(w.deps, ADMIN, { destinations: {} }), 'forbidden');
  await fails(updateConfig(w.deps, SUPER, { destinations: { youtube: { on: true, key: 'short' } } }), 'invalid');
  await fails(updateConfig(w.deps, SUPER, { destinations: { tiktok: { server: 'http://x', key: 'abcdefgh' } } }), 'invalid');
  await updateConfig(w.deps, SUPER, { key: KEY, allowed: ['a1'], destinations: { youtube: { on: true, key: 'yt-key-123456' }, tiktok: { server: 'rtmp://push.tiktok.example/game/', key: 'tt-key-9999' } } });
  const view = await liveOverview(w.deps, SUPER);
  assert.ok(!JSON.stringify(view).includes('yt-key-123456'), 'keys never shown');
  assert.deepEqual(Object.entries(view.destinations).map(([id, d]) => [id, d.on]), [['facebook', true], ['youtube', true], ['instagram', false], ['tiktok', false]]);
  assert.equal(view.destinations.youtube.keyHint, '…3456');
  assert.equal(view.destinations.youtube.ready, true);
  assert.equal(view.destinations.tiktok.needsKey, false);
  assert.equal(view.path, 'direct');
  // Default platforms = ticked ones.
  const def = await liveOverview(w.deps, ADMIN, { withKey: true });
  assert.deepEqual(def.targets.map((t) => t.id), ['facebook', 'youtube']);
  assert.equal(def.targets[1].server, 'rtmps://a.rtmps.youtube.com:443/live2');
  assert.equal(def.key, KEY, 'older app versions still get Facebook');
  // Instagram needs this live's key.
  const noIg = await liveOverview(w.deps, ADMIN, { withKey: true, platforms: 'facebook,instagram' });
  assert.deepEqual(noIg.targets.map((t) => t.id), ['facebook']);
  assert.equal(noIg.missing[0].id, 'instagram');
  await fails(setSessionTargets(w.deps, OTHER, { instagram: { server: 'rtmps://ig.example:443/rtmp/', key: 'ig-key-1234' } }), 'forbidden');
  await setSessionTargets(w.deps, ADMIN, { instagram: { server: 'rtmps://ig.example:443/rtmp/', key: 'ig-key-1234' } });
  const all = await liveOverview(w.deps, ADMIN, { withKey: true, platforms: 'youtube,instagram,tiktok' });
  assert.deepEqual(all.targets.map((t) => t.id), ['youtube', 'instagram', 'tiktok']);
  assert.equal(all.key, 'yt-key-123456', 'no Facebook: the first target fills the old fields');
  await fails(liveOverview(w.deps, ADMIN, { withKey: true, platforms: 'instagram' }).then(() => setStatus(w.deps, ADMIN, { state: 'ended' })).then(() => liveOverview(w.deps, ADMIN, { withKey: true, platforms: 'instagram' })), 'no_targets');
  // A private test never goes to the other platforms.
  const fb = { createLive: async ({ test }) => ({ id: 'L1', link: 'https://www.facebook.com/x', server: FACEBOOK_RTMPS, key: test ? 'TESTKEY123' : 'LIVEKEY123' }) };
  const t1 = await liveOverview({ ...w.deps, facebook: fb }, ADMIN, { withKey: true, test: true, platforms: 'facebook,youtube' });
  assert.deepEqual(t1.targets.map((t) => t.id), ['facebook']);
  assert.match(t1.testMessage, /Facebook only/);
});

await t('relay: one target for the phone, Cloudflare outputs per platform, cleared at the end, status', async () => {
  const w = world();
  const calls = [];
  const relay = {
    ensureInput: async (uid) => { calls.push(['ensure', uid]); return { uid: uid || 'IN1', rtmps: { url: 'rtmps://live.cloudflare.com:443/live/', streamKey: 'CFKEY' } }; },
    setOutputs: async (uid, targets) => { calls.push(['set', uid, targets.map((t) => t.id)]); return targets.map((t, i) => ({ id: t.id, uid: `o${i}` })); },
    clearOutputs: async (uid) => { calls.push(['clear', uid]); },
    status: async () => ({ connected: true, outputs: [{ uid: 'o0', enabled: true }] }),
  };
  await updateConfig(w.deps, SUPER, { key: KEY, path: 'relay', destinations: { youtube: { on: true, key: 'yt-key-123456' } } });
  await fails(liveOverview(w.deps, SUPER, { withKey: true }), 'no_relay');
  const d = { ...w.deps, relay };
  const r = await liveOverview(d, SUPER, { withKey: true });
  assert.deepEqual(r.targets, [{ id: 'relay', label: 'Relay', server: 'rtmps://live.cloudflare.com:443/live/', key: 'CFKEY' }]);
  assert.equal(r.key, 'CFKEY');
  assert.deepEqual(r.outputs.map((o) => o.id), ['facebook', 'youtube']);
  assert.equal(w.docs.get('live_config/main').relay.inputUid, 'IN1');
  await liveOverview(d, SUPER, { withKey: true });
  assert.deepEqual(calls[2], ['ensure', 'IN1'], 'the same input is reused');
  const st = await relayStatus(d, SUPER);
  assert.deepEqual(st.outputs, [{ id: 'facebook', label: 'Facebook', state: 'connected' }]);
  await fails(relayStatus(w.deps, SUPER), 'no_relay');
  await setStatus(d, SUPER, { state: 'live', title: 'Tafsir' });
  await setStatus(d, SUPER, { state: 'ended' });
  assert.deepEqual(calls.at(-1), ['clear', 'IN1']);
});

await t('YouTube connection: Super Admin connects once; each live made on the channel; reconnect reuses; falls back to the saved key; ended at the end', async () => {
  const w = world();
  const calls = [];
  let fail = false;
  const youtube = {
    authUrl: (state) => `https://accounts.google.com/x?state=${state}`,
    connect: async (code) => { calls.push(['connect', code]); return { refreshToken: 'RT', channelId: 'UC1', channelTitle: 'Al-Asad Foundation' }; },
    createLive: async (rt, { title, streamId }) => { calls.push(['create', rt, title, streamId]); if (fail) throw new Error('quota'); return { id: 'B1', link: 'https://www.youtube.com/watch?v=B1', streamId: 'S1', server: 'rtmps://a.rtmps.youtube.com/live2', key: 'yt-live-key' }; },
    setTitle: async (rt, id, title) => { calls.push(['title', id, title]); },
    endLive: async (rt, id) => { calls.push(['end', id]); },
  };
  const d = { ...w.deps, youtube };
  await fails(youtubeConnection(d, ADMIN, { action: 'connect' }), 'forbidden');
  await fails(youtubeConnection(w.deps, SUPER, { action: 'connect' }), 'not_configured');
  const { url } = await youtubeConnection(d, SUPER, { action: 'connect' });
  const state = new URL(url).searchParams.get('state');
  await fails(finishYouTubeConnect(d, { code: 'C', state: 'wrong' }), 'expired');
  const { url: url2 } = await youtubeConnection(d, SUPER, { action: 'connect' });
  const state2 = new URL(url2).searchParams.get('state');
  assert.notEqual(state, state2);
  assert.equal((await finishYouTubeConnect(d, { code: 'C', state: state2 })).channelTitle, 'Al-Asad Foundation');
  await fails(finishYouTubeConnect(d, { code: 'C', state: state2 }), 'expired'); // one use only
  const view = await liveOverview(d, SUPER);
  assert.deepEqual([view.youtube.connected, view.youtube.channelTitle], [true, 'Al-Asad Foundation']);
  assert.ok(!JSON.stringify(view).includes('RT"'), 'the Google key is never shown');
  await updateConfig(d, SUPER, { key: KEY, destinations: { youtube: { on: true, key: 'yt-saved-123456' } } });
  const r = await liveOverview(d, SUPER, { withKey: true, title: 'Tafsir' });
  assert.deepEqual(r.targets.map((x) => [x.id, x.key]), [['facebook', KEY], ['youtube', 'yt-live-key']]);
  assert.equal(r.youtubeUrl, 'https://www.youtube.com/watch?v=B1');
  assert.deepEqual(calls.at(-1), ['create', 'RT', 'Tafsir', undefined]);
  await liveOverview(d, SUPER, { withKey: true, title: 'Tafsir' });
  assert.equal(calls.filter((c) => c[0] === 'create').length, 1, 'a reconnect reuses the YouTube live');
  await setStatus(d, SUPER, { state: 'live', title: 'Tafsir' });
  await setStatus(d, SUPER, { state: 'live', title: 'Tafsir Surah Al-Kahf' });
  assert.deepEqual(calls.at(-1), ['title', 'B1', 'Tafsir Surah Al-Kahf']);
  await setStatus(d, SUPER, { state: 'ended' });
  assert.deepEqual(calls.at(-1), ['end', 'B1']);
  // Next live: the reusable stream is kept; if YouTube refuses, the saved key goes out instead.
  fail = true;
  const r2 = await liveOverview(d, SUPER, { withKey: true, title: 'Darasi' });
  assert.deepEqual(calls.at(-1), ['create', 'RT', 'Darasi', 'S1']);
  assert.deepEqual(r2.targets.map((x) => [x.id, x.key]), [['facebook', KEY], ['youtube', 'yt-saved-123456']]);
  assert.match(r2.youtubeNote, /quota/);
  assert.match((await liveOverview(d, SUPER)).youtube.lastError.message, /quota/);
  await youtubeConnection(d, SUPER, { action: 'disconnect' });
  assert.equal((await liveOverview(d, SUPER)).youtube.connected, false);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
