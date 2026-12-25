// npx tsx scripts/test-social.mjs
import assert from 'node:assert/strict';
import { cleanPost, postToSocial } from '../lib/social/post.js';

let passed = 0; let failed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.stack}`); } };
const KEY = 'videos/1766600000000-0123456789abcdef.mp4';
function fakeDb() {
  const added = []; const updated = [];
  return { added, updated, collection: (c) => ({ add: async (d) => { added.push([c, d]); return { id: 'x' }; }, doc: (id) => ({ update: async (p) => updated.push([c, id, p]) }) }) };
}
const caller = { uid: 'u1', displayName: 'Musa', role: 'admin' };

await t('only our own files, at least one place, unknown places dropped', async () => {
  assert.throws(() => cleanPost({ media: { kind: 'image', url: 'https://evil.com/a.jpg' }, platforms: ['facebook'] }));
  assert.throws(() => cleanPost({ media: { kind: 'video', key: '../x' }, platforms: ['youtube'] }));
  assert.throws(() => cleanPost({ media: { kind: 'video', key: KEY }, platforms: ['myspace'] }));
  assert.deepEqual(cleanPost({ media: { kind: 'video', key: KEY }, platforms: ['youtube', 'myspace', 'youtube'] }).platforms, ['youtube']);
});

await t('a video goes to each chosen place; one refusal does not stop the others; item remembers links', async () => {
  const db = fakeDb(); const calls = [];
  const deps = {
    db, now: () => new Date('2026-12-25T10:00:00Z'), serverTimestamp: () => 'ts',
    r2: { signGet: async (k) => `https://r2/${k}?sig` },
    facebook: { pageId: 'P', video: async (a) => { calls.push(['fb', a.fileUrl]); return { id: 'V1' }; },
      instagramId: async () => { const e = new Error('no'); e.fbCode = 10; throw e; } },
    youtube: { upload: async (tok, a) => { calls.push(['yt', tok, a.title]); return { id: 'Y1', link: 'https://www.youtube.com/watch?v=Y1', privacy: 'private' }; } },
    ytToken: async () => 'refresh',
  };
  const r = await postToSocial(deps, caller, { media: { kind: 'video', key: KEY }, title: 'Tafsir', caption: 'Week 3', platforms: ['facebook', 'youtube', 'instagram', 'tiktok'], item: { collection: 'videos', id: 'abc' } });
  const by = Object.fromEntries(r.results.map((x) => [x.id, x]));
  assert.equal(by.facebook.ok, true); assert.match(by.facebook.link, /P\/videos\/V1/);
  assert.equal(by.youtube.ok, true); assert.match(by.youtube.note, /private/);
  assert.equal(by.instagram.ok, false); assert.match(by.instagram.note, /does not allow/);
  assert.equal(by.tiktok.ok, false);
  assert.deepEqual(calls, [['fb', `https://r2/${KEY}?sig`], ['yt', 'refresh', 'Tafsir']]);
  const upd = db.updated.find((u) => u[0] === 'videos');
  assert.deepEqual(Object.keys(upd[2]).sort(), ['social.facebook', 'social.youtube']);
});

await t('YouTube refuses pictures and needs a connection', async () => {
  const deps = { db: fakeDb(), now: () => new Date(), serverTimestamp: () => 'ts', facebook: null, youtube: null, ytToken: async () => '' };
  const r = await postToSocial(deps, caller, { media: { kind: 'image', url: 'https://firebasestorage.googleapis.com/v0/b/x/o/a.jpg' }, platforms: ['youtube', 'facebook'] });
  assert.equal(r.ok, false);
  assert.match(r.results[0].note, /videos only/);
  assert.match(r.results[1].note, /not connected/);
});

await t('Instagram waits for the video, then publishes', async () => {
  let n = 0;
  const deps = { db: fakeDb(), now: () => new Date(), serverTimestamp: () => 'ts', sleep: async () => {}, r2: { signGet: async () => 'https://r2/v' }, youtube: null, ytToken: async () => '',
    facebook: { pageId: 'P', instagramId: async () => 'IG', igContainer: async (id, p) => { assert.equal(p.media_type, 'REELS'); return { id: 'C' }; },
      igStatus: async () => ({ status_code: ++n < 3 ? 'IN_PROGRESS' : 'FINISHED' }), igPublish: async () => ({ id: 'M' }), igLink: async () => 'https://instagram.com/p/M' } };
  const r = await postToSocial(deps, caller, { media: { kind: 'video', key: KEY }, platforms: ['instagram'] });
  assert.deepEqual(r.results[0], { id: 'instagram', ok: true, link: 'https://instagram.com/p/M' });
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
