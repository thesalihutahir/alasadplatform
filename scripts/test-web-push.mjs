// npx tsx scripts/test-web-push.mjs
import assert from 'node:assert/strict';
import { cleanSubscription, saveSubscription, removeSubscription, sendWebPush, webPayload } from '../lib/push/webPush.js';
import { fcmMessage, cleanPush } from '../lib/push/message.js';

let passed = 0; let failed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.stack}`); } };

function fakeDb() {
  const docs = new Map();
  const ref = (id) => ({ id, get: async () => ({ exists: docs.has(id), data: () => docs.get(id) }), set: async (d, o) => { docs.set(id, o?.merge ? { ...(docs.get(id) || {}), ...d } : d); }, delete: async () => { docs.delete(id); } });
  const col = { doc: ref, where: (f, op, v) => ({ limit: () => ({ get: async () => ({ docs: [...docs.entries()].filter(([, d]) => d[f].includes(v)).map(([id, d]) => ({ data: () => d, ref: ref(id) })) }) }) }) };
  return { docs, collection: () => col };
}
const sub = (n) => ({ endpoint: `https://web.push.apple.com/${n}`, keys: { p256dh: 'p', auth: 'a' } });

await t('a subscription needs an https endpoint and keys; topics always include all', async () => {
  assert.throws(() => cleanSubscription({ subscription: { endpoint: 'http://x', keys: { p256dh: 'p', auth: 'a' } } }));
  assert.throws(() => cleanSubscription({ subscription: { endpoint: 'https://x' } }));
  assert.deepEqual(cleanSubscription({ subscription: sub(1), topics: ['live', 'bad topic!', 'live'] }).topics, ['all', 'live']);
});

await t('saving the same endpoint again updates its topics; DELETE removes it', async () => {
  const db = fakeDb(); const deps = { db, now: () => new Date() };
  await saveSubscription(deps, { subscription: sub(1), topics: ['all'] });
  await saveSubscription(deps, { subscription: sub(1), topics: ['all', 'live'] });
  assert.equal(db.docs.size, 1);
  assert.deepEqual([...db.docs.values()][0].topics, ['all', 'live']);
  await removeSubscription(deps, { endpoint: sub(1).endpoint });
  assert.equal(db.docs.size, 0);
});

await t('sends only to the push topic, removes gone subscriptions, payload is title/body/image/path', async () => {
  const db = fakeDb(); const deps0 = { db, now: () => new Date() };
  await saveSubscription(deps0, { subscription: sub(1), topics: ['all', 'live'] });
  await saveSubscription(deps0, { subscription: sub(2), topics: ['all'] });
  await saveSubscription(deps0, { subscription: sub(3), topics: ['all', 'live'] });
  const got = [];
  const send = async (s, payload) => { if (s.endpoint.endsWith('/3')) { const e = new Error('gone'); e.statusCode = 410; throw e; } got.push([s.endpoint, JSON.parse(payload)]); };
  const msg = { ...fcmMessage(cleanPush({ title: 'We are live now', body: 'Tafsir', path: '/live' })), topic: 'live' };
  const r = await sendWebPush({ db, send }, msg);
  assert.deepEqual(r, { sent: 1, removed: 1, failed: 0 });
  assert.deepEqual(got, [['https://web.push.apple.com/1', { title: 'We are live now', body: 'Tafsir', image: null, path: '/live' }]]);
  assert.equal(db.docs.size, 2);
  assert.deepEqual(webPayload(fcmMessage({ topic: 'all', title: 'T', body: '', image: 'https://i/x.jpg', path: '/' })), { title: 'T', body: '', image: 'https://i/x.jpg', path: '/' });
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
