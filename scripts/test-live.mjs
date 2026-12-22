// Tests for going live on Facebook from the Admin app (key hand-out, who may go live,
// public status, live control overlay).
import assert from 'node:assert/strict';
import { liveOverview, updateConfig, setStatus, getState, patchState, cleanVideoUrl, FACEBOOK_RTMPS } from '../lib/live/service.js';
import { publicStatus, facebookEmbed, MAX_LIVE_HOURS } from '../lib/live/status.js';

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

await t('public status: an old "live" flag counts as over; embed picks the video or the Page', () => {
  const now = new Date('2026-12-22T17:00:00Z');
  assert.equal(publicStatus({ active: true, startedAt: new Date(now - 60_000) }, now).active, true);
  assert.equal(publicStatus({ active: true, startedAt: new Date(now - (MAX_LIVE_HOURS * 3600_000 + 1)) }, now).active, false);
  assert.equal(publicStatus({ active: true }, now).active, false);
  assert.equal(publicStatus(null, now).active, false);
  assert.equal(publicStatus({ active: true, startedAt: now }, now).orientation, 'landscape');
  assert.equal(publicStatus({ orientation: 'portrait' }, now).orientation, 'portrait');
  assert.match(facebookEmbed({ videoUrl: 'https://www.facebook.com/a/videos/1/' }), /^https:\/\/www\.facebook\.com\/plugins\/video\.php\?href=https%3A/);
  assert.match(facebookEmbed({ pageUrl: 'https://www.facebook.com/alasad' }), /plugins\/page\.php/);
  assert.equal(facebookEmbed({}), '');
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
