// Tests for push alerts to administrators' phones (lib/push/adminAlerts.js).
import assert from 'node:assert/strict';
import { alertAdmins, adminAlertMessage, formAlert, donationAlert, commentAlert, registerAdminDevice, removeAdminDevice } from '../lib/push/adminAlerts.js';

let passed = 0; let failed = 0;
async function t(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.stack || e}`); }
}

// A tiny in-memory Firestore: collections of docs, sub-collections by path.
function fakeDb(seed = {}) {
  const store = new Map(Object.entries(seed)); // path -> data
  const docRef = (path) => ({
    path,
    id: path.split('/').pop(),
    get: async () => ({ exists: store.has(path), data: () => store.get(path), id: path.split('/').pop(), ref: docRef(path) }),
    set: async (d) => { store.set(path, { ...d }); },
    update: async (d) => { store.set(path, { ...store.get(path), ...d }); },
    delete: async () => { store.delete(path); },
    collection: (name) => col(`${path}/${name}`),
  });
  const docsIn = (prefix) => [...store.keys()].filter((k) => k.startsWith(`${prefix}/`) && k.split('/').length === prefix.split('/').length + 1);
  const col = (prefix, filter = null) => ({
    doc: (id) => docRef(`${prefix}/${id}`),
    where: (f, op, v) => col(prefix, (d) => d[f] === v),
    limit: () => col(prefix, filter),
    get: async () => ({ docs: docsIn(prefix).filter((k) => !filter || filter(store.get(k))).map((k) => ({ id: k.split('/').pop(), ref: docRef(k), data: () => store.get(k) })) }),
  });
  return {
    store,
    collection: (name) => col(name),
    runTransaction: async (fn) => fn({ get: (ref) => ref.get(), update: (ref, d) => ref.update(d) }),
  };
}

const users = {
  'users/sup': { role: 'super_admin', status: 'active' },
  'users/adm': { role: 'admin', status: 'active' },
  'users/off': { role: 'admin', status: 'suspended' },
};
const devices = {
  'admin_devices/d1': { uid: 'sup', token: 'tok-super-aaaaaaaaaaaaaaaa' },
  'admin_devices/d2': { uid: 'adm', token: 'tok-admin-aaaaaaaaaaaaaaaa' },
  'admin_devices/d3': { uid: 'off', token: 'tok-off-aaaaaaaaaaaaaaaaaa' },
};
function world(extra = {}, { fail = [] } = {}) {
  const db = fakeDb({ ...users, ...devices, ...extra });
  const sent = [];
  const deps = {
    db,
    serverTimestamp: () => 'TS',
    sendMulticast: async (m) => {
      sent.push(m);
      return { responses: m.tokens.map((tk) => (fail.includes(tk) ? { success: false, error: { code: 'messaging/registration-token-not-registered' } } : { success: true })) };
    },
  };
  return { db, sent, deps };
}

console.log('Admin alerts');
await t('messages go to every active admin, not suspended ones', async () => {
  const { sent, deps } = world();
  const r = await alertAdmins(deps, formAlert('contact', 'm1', { fullName: 'Musa', subject: 'Hello', message: 'Salam' }));
  assert.equal(r.sent, 2);
  assert.deepEqual(sent[0].tokens.sort(), ['tok-admin-aaaaaaaaaaaaaaaa', 'tok-super-aaaaaaaaaaaaaaaa']);
  assert.equal(sent[0].notification.title, 'New message from Musa');
  assert.equal(sent[0].data.kind, 'message');
  assert.equal(sent[0].data.id, 'm1');
});
await t('donations and volunteers go to Super Admins only', async () => {
  const { sent, deps } = world();
  await alertAdmins(deps, donationAlert('d9', { amount: 5000, donorName: 'Aisha', fundTitle: 'Water' }));
  await alertAdmins(deps, formAlert('volunteer', 'v1', { fullName: 'Ali', state: 'Kano' }));
  assert.deepEqual(sent[0].tokens, ['tok-super-aaaaaaaaaaaaaaaa']);
  assert.equal(sent[0].notification.title, 'New donation: ₦5,000');
  assert.deepEqual(sent[1].tokens, ['tok-super-aaaaaaaaaaaaaaaa']);
});
await t('forgets phones whose app was uninstalled', async () => {
  const { db, deps } = world({}, { fail: ['tok-admin-aaaaaaaaaaaaaaaa'] });
  await alertAdmins(deps, formAlert('partner', 'p1', { organization: 'Org' }));
  assert.equal(db.store.has('admin_devices/d2'), false);
  assert.equal(db.store.has('admin_devices/d1'), true);
});
await t('never throws, even if sending fails', async () => {
  const { deps } = world();
  deps.sendMulticast = async () => { throw new Error('fcm down'); };
  const r = await alertAdmins(deps, formAlert('contact', 'm1', { fullName: 'x', message: 'y' }));
  assert.equal(r.sent, 0);
});
await t('message shape: strings only, admin channel, one per item', () => {
  const m = adminAlertMessage({ kind: 'comment', id: 'audios/a/comments/c', title: 't'.repeat(100), body: 'b' });
  assert.equal(m.android.notification.channelId, 'aef_admin_alerts');
  assert.equal(m.notification.title.length, 80);
  for (const v of Object.values(m.data)) assert.equal(typeof v, 'string');
});
await t('register and remove a phone; only the owner can remove it', async () => {
  const { db, deps } = world();
  await registerAdminDevice(deps, { uid: 'adm' }, { token: 'new-token-aaaaaaaaaaaaaaaaaa', platform: 'android' });
  const mine = [...db.store.entries()].filter(([, v]) => v.token === 'new-token-aaaaaaaaaaaaaaaaaa');
  assert.equal(mine.length, 1);
  await removeAdminDevice(deps, { uid: 'sup' }, { token: 'new-token-aaaaaaaaaaaaaaaaaa' });
  assert.equal([...db.store.values()].some((v) => v.token === 'new-token-aaaaaaaaaaaaaaaaaa'), true);
  await removeAdminDevice(deps, { uid: 'adm' }, { token: 'new-token-aaaaaaaaaaaaaaaaaa' });
  assert.equal([...db.store.values()].some((v) => v.token === 'new-token-aaaaaaaaaaaaaaaaaa'), false);
  await assert.rejects(registerAdminDevice(deps, { uid: 'adm' }, { token: 'short' }));
});
await t('a new comment alerts once; old, unknown or repeated ones do not', async () => {
  const now = 1_800_000_000_000;
  const { sent, deps } = world({
    'audios/a1': { title: 'Tafsir 12' },
    'audios/a1/comments/c1': { author: 'Bello', text: 'Jazakallah', createdAtClient: now - 60_000 },
    'audios/a1/comments/old': { author: 'X', text: 'old', createdAtClient: now - 3_600_000 },
  });
  let r = await commentAlert(deps, { parent: 'audios', parentId: 'a1', commentId: 'c1' }, now);
  assert.equal(r.body.alerted, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].notification.title, 'New comment on Tafsir 12');
  assert.equal(sent[0].tokens.length, 2);
  r = await commentAlert(deps, { parent: 'audios', parentId: 'a1', commentId: 'c1' }, now);
  assert.equal(r.body.alerted, false);
  r = await commentAlert(deps, { parent: 'audios', parentId: 'a1', commentId: 'old' }, now);
  assert.equal(r.body.alerted, false);
  r = await commentAlert(deps, { parent: 'users', parentId: 'a1', commentId: 'c1' }, now);
  assert.equal(r.status, 400);
  r = await commentAlert(deps, { parent: 'audios', parentId: '../x', commentId: 'c1' }, now);
  assert.equal(r.status, 400);
  assert.equal(sent.length, 1);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
