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
await t('rejects unknown topic, missing or long title, http image, outside links', () => {
  assert.throws(() => cleanPush({ title: 'x', topic: 'everyone' }));
  assert.throws(() => cleanPush({ title: '' }));
  assert.throws(() => cleanPush({ title: 'x'.repeat(66) }));
  assert.throws(() => cleanPush({ title: 'x', image: 'http://a.b/c.jpg' }));
  assert.throws(() => cleanPush({ title: 'x', path: 'https://evil.example' }));
  assert.throws(() => cleanPush({ title: 'x', path: '//evil.example' }));
});
await t('builds an FCM message for the app channel with image and link', () => {
  const m = fcmMessage(cleanPush({ topic: 'audios', title: 'New audio', body: 'b', image: 'https://i.ytimg.com/vi/x/hqdefault.jpg', path: '/media/audios/play/a1' }));
  assert.equal(m.topic, 'audios');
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

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
