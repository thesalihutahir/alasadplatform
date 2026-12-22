// Tests for app push notifications (validation, FCM message shape, logging).
import assert from 'node:assert/strict';
import { cleanPush, fcmMessage } from '../lib/push/message.js';
import { sendPush } from '../lib/push/service.js';
import { can } from '../lib/permissions.js';

let passed = 0; let failed = 0;
async function t(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.stack || e}`); }
}

function world({ fail = false } = {}) {
  const rows = []; const sent = [];
  const db = { collection: (name) => ({ add: async (data) => { rows.push({ name, data }); return { id: `${name}-${rows.length}` }; } }) };
  const deps = { db, serverTimestamp: () => 'TS', sendPush: async (m) => { if (fail) throw new Error('fcm down'); sent.push(m); return 'msg-1'; } };
  return { rows, sent, deps };
}
const caller = { uid: 'u1', email: 'a@x.org', displayName: 'Aisha', role: 'admin', status: 'active' };

console.log('Push');
await t('cleans input and defaults topic and path', () => {
  const p = cleanPush({ title: '  New audio  ', body: ' Listen now ' });
  assert.deepEqual(p, { topic: 'all', title: 'New audio', body: 'Listen now', image: null, path: '/' });
});
await t('always goes to everyone; rejects a missing or long title, http image, outside links', () => {
  assert.equal(cleanPush({ title: 'x', topic: 'audios' }).topic, 'all');
  assert.equal(cleanPush({ title: 'x', topic: 'everyone' }).topic, 'all');
  assert.throws(() => cleanPush({ title: '' }));
  assert.throws(() => cleanPush({ title: 'x'.repeat(66) }));
  assert.throws(() => cleanPush({ title: 'x', image: 'http://a.b/c.jpg' }));
  assert.throws(() => cleanPush({ title: 'x', path: 'https://evil.example' }));
  assert.throws(() => cleanPush({ title: 'x', path: '//evil.example' }));
});
await t('builds an FCM message for the app channel with image and link', () => {
  const m = fcmMessage(cleanPush({ topic: 'audios', title: 'New audio', body: 'b', image: 'https://i.ytimg.com/vi/x/hqdefault.jpg', path: '/media/audios/play/a1' }));
  assert.equal(m.topic, 'all');
  assert.equal(m.notification.imageUrl, 'https://i.ytimg.com/vi/x/hqdefault.jpg');
  assert.equal(m.android.notification.channelId, 'aef_updates');
  assert.equal(m.data.path, '/media/audios/play/a1');
  for (const v of Object.values(m.data)) assert.equal(typeof v, 'string');
});
await t('sends, logs to push_log and writes an audit entry', async () => {
  const w = world();
  const r = await sendPush(w.deps, caller, { title: 'Hello', topic: 'events', path: '/events' });
  assert.equal(r.ok, true); assert.equal(w.sent.length, 1);
  const log = w.rows.find((x) => x.name === 'push_log');
  assert.equal(log.data.title, 'Hello'); assert.equal(log.data.messageId, 'msg-1'); assert.equal(log.data.sentBy.uid, 'u1');
  assert.ok(w.rows.find((x) => x.name === 'audit_logs' && x.data.action === 'push.send' && x.data.outcome === 'success'));
});
await t('a failed send is reported and logged as failed, not saved', async () => {
  const w = world({ fail: true });
  await assert.rejects(() => sendPush(w.deps, caller, { title: 'Hello' }), (e) => e.status === 502);
  assert.equal(w.rows.filter((x) => x.name === 'push_log').length, 0);
  assert.ok(w.rows.find((x) => x.name === 'audit_logs' && x.data.outcome === 'failed'));
});
await t('invalid input is a 400 and sends nothing', async () => {
  const w = world();
  await assert.rejects(() => sendPush(w.deps, caller, { title: '' }), (e) => e.status === 400);
  assert.equal(w.sent.length, 0);
});
await t('active admins and super admins can send; inactive cannot', () => {
  assert.equal(can({ role: 'admin', status: 'active' }, 'push.send'), true);
  assert.equal(can({ role: 'super_admin', status: 'active' }, 'push.send'), true);
  assert.equal(can({ role: 'admin', status: 'suspended' }, 'push.send'), false);
});

const { createFakes } = await import('./fake-firebase.mjs');
const { publishDue } = await import('../lib/admin/maintenanceService.js');
const { NOTIFY, notifyTitle } = await import('../lib/push/content.js');
const itemWorld = () => { const f = createFakes(); const sent = []; return { f, sent, deps: { ...f.deps, sendPush: async (m) => { sent.push(m); return 'm'; } } }; };
await t('announcing an item works out its link and remembers when', async () => {
  const { f, sent, deps } = itemWorld();
  f.store.set('audio_series/s1', { title: 'S', status: 'Active' });
  await sendPush(deps, caller, { title: 'New series: S', path: '/somewhere-else', item: { collection: 'audio_series', id: 's1' } });
  assert.equal(sent[0].data.path, '/media/audios/series/s1');
  assert.ok(f.store.get('audio_series/s1').notifiedAt);
});
await t('drafts, trashed, missing and unknown items cannot be announced', async () => {
  const { f, sent, deps } = itemWorld();
  f.store.set('videos/d', { status: 'Draft' }); f.store.set('videos/x', { status: 'Published', trashed: true });
  for (const item of [{ collection: 'videos', id: 'd' }, { collection: 'videos', id: 'x' }, { collection: 'videos', id: 'none' }, { collection: 'users', id: 'u' }, { collection: 'videos', id: 'a/b' }]) {
    await assert.rejects(() => sendPush(deps, caller, { title: 'Hi', item }), (e) => e.status === 400);
  }
  assert.equal(sent.length, 0);
});
await t('a scheduled item is announced once, when it goes live', async () => {
  const { f, sent, deps } = itemWorld();
  f.store.set('articles/a', { title: 'A', status: 'Scheduled', publishAt: new Date(Date.now() - 1000), notifyOnPublish: { title: 'New article: A', body: 'b', image: '' } });
  f.store.set('articles/quiet', { title: 'Q', status: 'Scheduled', publishAt: new Date(Date.now() - 1000), notifyOnPublish: null });
  await Promise.all([publishDue(deps), publishDue(deps)]); await publishDue(deps);
  assert.equal(sent.length, 1); assert.equal(sent[0].data.path, '/blogs/read/a?type=article');
  const a = f.store.get('articles/a'); assert.equal(a.status, 'Published'); assert.equal(a.notifyOnPublish, null); assert.ok(a.notifiedAt);
});
await t('ready-made titles always fit, and every kind has a link', () => {
  assert.ok(notifyTitle('audios', 'x'.repeat(200)).length <= 65);
  for (const k of Object.values(NOTIFY)) assert.ok(k.path('id1', {}).startsWith('/'));
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
