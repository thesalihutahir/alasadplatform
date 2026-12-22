// Run: npx tsx scripts/test-admin.mjs
import assert from 'node:assert/strict';
import { createFakes } from './fake-firebase.mjs';
import { authenticate } from '../lib/admin/auth.js';
import { inviteAdmin, changeAdmin } from '../lib/admin/usersService.js';
import { executeWrite } from '../lib/admin/writeService.js';
import { listTrash, restoreItem, purgeItem, purgeExpired } from '../lib/admin/trashService.js';
import { listAudit } from '../lib/admin/auditQuery.js';
import { decideUserAction } from '../lib/admin/policy.js';
import { listComments, deleteComment } from '../lib/admin/commentsService.js';
import { publishDue, dashboardStats, runMigration } from '../lib/admin/maintenanceService.js';
import { cleanPayload } from '../lib/admin/sanitize.js';
import { can } from '../lib/permissions.js';
import { videoUpload } from '../lib/admin/videoUploadService.js';
import { scanStorage } from '../lib/admin/maintenanceService.js';
import { contentDisposition, missingR2Settings, r2FromEnv, PART_SIZE } from '../lib/r2.js';
import { PRIMARY_ADMIN_UID } from '../lib/roles.js';

let passed = 0, failed = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log('  ✓', name); }
  catch (e) { failed++; console.log('  ✗', name, '\n     ', e.message); }
};
const rejects = async (p, status, code) => {
  try { await p; } catch (e) { assert.equal(e.status, status, `status ${e.status} (${e.message})`); if (code) assert.equal(e.code, code); return; }
  assert.fail('expected rejection');
};
const reqWith = (token) => ({ headers: { get: (h) => (h.toLowerCase() === 'authorization' ? `Bearer ${token}` : null) } });
const ctx = { ip: '1.1.1.1', ua: 'test', origin: 'https://site.test' };

function world() {
  const f = createFakes();
  const nowS = Math.floor(Date.now() / 1000);
  f.tokens.set('T-primary', { uid: PRIMARY_ADMIN_UID, email: 'realdahirusalihu@gmail.com', auth_time: nowS });
  return f;
}
const as = async (f, token) => (await authenticate(f.deps, reqWith(token), { ctx })).caller;
const actorOf = (uid, role, isPrimary = false) => ({ uid, role, status: 'active', isPrimary, email: uid + '@x.org', displayName: uid });
const addAdmin = (f, uid, role, status = 'active') => {
  f.store.set(`users/${uid}`, { email: `${uid}@x.org`, displayName: uid, role, status, isPrimary: false });
  f.tokens.set('T-' + uid, { uid, email: `${uid}@x.org`, auth_time: Math.floor(Date.now() / 1000) });
};

console.log('\nPolicy');
await t('primary bootstraps from UID with no prior record', async () => {
  const f = world();
  const c = await as(f, 'T-primary');
  assert.equal(c.isPrimary, true); assert.equal(c.role, 'super_admin');
  assert.equal(f.store.get(`users/${PRIMARY_ADMIN_UID}`).isPrimary, true);
});
await t('a record claiming isPrimary on another uid is NOT primary', async () => {
  const f = world(); addAdmin(f, 'mallory', 'super_admin');
  f.store.get('users/mallory').isPrimary = true;
  const c = await as(f, 'T-mallory'); assert.equal(c.isPrimary, false);
  assert.equal(can(c, 'supers.manage'), false);
});
await t('unknown signed-in user is denied and the attempt is audited', async () => {
  const f = world(); f.tokens.set('T-rand', { uid: 'rand', email: 'rand@x.org', auth_time: 1 });
  await rejects(authenticate(f.deps, reqWith('T-rand'), { ctx }), 403, 'not_admin');
  const logs = [...f.store.entries()].filter(([k]) => k.startsWith('audit_logs/'));
  assert.equal(logs.length, 1); assert.equal(logs[0][1].outcome, 'denied');
});
await t('suspended admin cannot authenticate', async () => {
  const f = world(); addAdmin(f, 'sam', 'admin', 'suspended');
  await rejects(authenticate(f.deps, reqWith('T-sam'), { ctx }), 403, 'account_suspended');
});
await t('stale sign-in fails the recent-login requirement', async () => {
  const f = world(); f.tokens.set('T-primary', { uid: PRIMARY_ADMIN_UID, email: 'realdahirusalihu@gmail.com', auth_time: 100 });
  await rejects(authenticate(f.deps, reqWith('T-primary'), { ctx, recentAuth: true }), 403, 'recent_auth');
});
await t('pure policy: nobody can act on the primary', () => {
  const primary = actorOf(PRIMARY_ADMIN_UID, 'super_admin', true);
  const sup = actorOf('s1', 'super_admin');
  for (const action of ['suspend', 'revoke', 'setRole']) {
    const d = decideUserAction({ actor: sup, target: primary, action, newRole: 'admin', counts: { superSeats: 1, adminSeats: 0 } });
    assert.equal(d.ok, false); assert.equal(d.code, 'primary_protected');
    const d2 = decideUserAction({ actor: primary, target: primary, action, newRole: 'admin', counts: { superSeats: 1, adminSeats: 0 } });
    assert.equal(d2.ok, false);
  }
});

console.log('\nAdministrator management');
await t('primary invites 2 extra Super Admins; a 3rd is refused (limit)', async () => {
  const f = world(); const p = await as(f, 'T-primary');
  await inviteAdmin(f.deps, p, { email: 'a@x.org', displayName: 'A', role: 'super_admin' }, ctx);
  await inviteAdmin(f.deps, p, { email: 'b@x.org', displayName: 'B', role: 'super_admin' }, ctx);
  await rejects(inviteAdmin(f.deps, p, { email: 'c@x.org', displayName: 'C', role: 'super_admin' }, ctx), 409, 'limit_super');
  assert.equal(f.calls.emails.length, 2);
});
await t('at most 3 regular Admins', async () => {
  const f = world(); const p = await as(f, 'T-primary');
  for (const n of ['a', 'b', 'c']) await inviteAdmin(f.deps, p, { email: `${n}@x.org`, displayName: n, role: 'admin' }, ctx);
  await rejects(inviteAdmin(f.deps, p, { email: 'd@x.org', displayName: 'D', role: 'admin' }, ctx), 409, 'limit_admin');
});
await t('a suspended admin still occupies a seat (no cap bypass)', async () => {
  const f = world(); const p = await as(f, 'T-primary');
  for (const n of ['a', 'b', 'c']) await inviteAdmin(f.deps, p, { email: `${n}@x.org`, displayName: n, role: 'admin' }, ctx);
  const uid = [...f.authUsers.values()][0].uid;
  await changeAdmin(f.deps, p, { action: 'suspend', uid }, ctx);
  await rejects(inviteAdmin(f.deps, p, { email: 'd@x.org', displayName: 'D', role: 'admin' }, ctx), 409, 'limit_admin');
});
await t('revoking frees the seat and kills sessions + disables the account', async () => {
  const f = world(); const p = await as(f, 'T-primary');
  for (const n of ['a', 'b', 'c']) await inviteAdmin(f.deps, p, { email: `${n}@x.org`, displayName: n, role: 'admin' }, ctx);
  const uid = [...f.authUsers.values()][0].uid;
  await changeAdmin(f.deps, p, { action: 'revoke', uid }, ctx);
  assert.ok(f.calls.revoked.includes(uid)); assert.ok(f.calls.disabled.includes(uid));
  await inviteAdmin(f.deps, p, { email: 'd@x.org', displayName: 'D', role: 'admin' }, ctx);
});
await t('an additional Super Admin may invite Admins but NOT Super Admins', async () => {
  const f = world(); addAdmin(f, 'sup', 'super_admin'); const s = await as(f, 'T-sup');
  await inviteAdmin(f.deps, s, { email: 'a@x.org', displayName: 'A', role: 'admin' }, ctx);
  await rejects(inviteAdmin(f.deps, s, { email: 'z@x.org', displayName: 'Z', role: 'super_admin' }, ctx), 403, 'primary_only');
});
await t('an additional Super Admin cannot suspend/revoke/demote the primary (direct call)', async () => {
  const f = world(); addAdmin(f, 'sup', 'super_admin'); await as(f, 'T-primary'); const s = await as(f, 'T-sup');
  for (const action of ['suspend', 'revoke', 'setRole']) {
    await rejects(changeAdmin(f.deps, s, { action, uid: PRIMARY_ADMIN_UID, role: 'admin' }, ctx), 403, 'primary_protected');
  }
  assert.equal(f.store.get(`users/${PRIMARY_ADMIN_UID}`).status, 'active');
});
await t('an additional Super Admin cannot promote an Admin or demote another Super', async () => {
  const f = world(); addAdmin(f, 'sup', 'super_admin'); addAdmin(f, 'sup2', 'super_admin'); addAdmin(f, 'adm', 'admin');
  const s = await as(f, 'T-sup');
  await rejects(changeAdmin(f.deps, s, { action: 'setRole', uid: 'adm', role: 'super_admin' }, ctx), 403, 'primary_only');
  await rejects(changeAdmin(f.deps, s, { action: 'setRole', uid: 'sup2', role: 'admin' }, ctx), 403, 'primary_only');
  await rejects(changeAdmin(f.deps, s, { action: 'suspend', uid: 'sup2' }, ctx), 403, 'primary_only');
});
await t('a regular Admin cannot manage anyone', async () => {
  const f = world(); addAdmin(f, 'adm', 'admin'); addAdmin(f, 'adm2', 'admin');
  const a = await as(f, 'T-adm');
  await rejects(changeAdmin(f.deps, a, { action: 'suspend', uid: 'adm2' }, ctx), 403, 'forbidden');
  await rejects(inviteAdmin(f.deps, a, { email: 'q@x.org', displayName: 'Q', role: 'admin' }, ctx), 403, 'forbidden');
});
await t('primary promotes Admin -> Super, then demotes back; counts respected', async () => {
  const f = world(); addAdmin(f, 'adm', 'admin'); const p = await as(f, 'T-primary');
  await changeAdmin(f.deps, p, { action: 'setRole', uid: 'adm', role: 'super_admin' }, ctx);
  assert.equal(f.store.get('users/adm').role, 'super_admin');
  await changeAdmin(f.deps, p, { action: 'setRole', uid: 'adm', role: 'admin' }, ctx);
  assert.equal(f.store.get('users/adm').role, 'admin');
});
await t('cannot change your own access', async () => {
  const f = world(); addAdmin(f, 'sup', 'super_admin'); const s = await as(f, 'T-sup');
  await rejects(changeAdmin(f.deps, s, { action: 'revoke', uid: 'sup' }, ctx), 403, 'self_action');
});
await t('denied management attempts are audited', async () => {
  const f = world(); addAdmin(f, 'sup', 'super_admin'); await as(f, 'T-primary'); const s = await as(f, 'T-sup');
  await rejects(changeAdmin(f.deps, s, { action: 'revoke', uid: PRIMARY_ADMIN_UID }, ctx), 403);
  const denied = [...f.store.entries()].filter(([k, v]) => k.startsWith('audit_logs/') && v.outcome === 'denied');
  assert.ok(denied.length >= 1);
});

console.log('\nContent writes');
const art = { title: 'Hello', author: 'A', body: 'text', excerpt: 'x', status: 'Draft', featuredImage: '' };
await t('regular Admin creates, edits and trashes an article; everything is audited', async () => {
  const f = world(); addAdmin(f, 'adm', 'admin'); const a = await as(f, 'T-adm');
  const r = await executeWrite(f.deps, a, [{ op: 'create', path: 'articles', data: art }], ctx);
  const id = r.results[0].id;
  assert.equal(f.store.get(`articles/${id}`).createdBy.uid, 'adm');
  await executeWrite(f.deps, a, [{ op: 'update', path: `articles/${id}`, data: { title: 'Hello 2' } }], ctx);
  const revs = [...f.store.keys()].filter((k) => k.startsWith(`articles/${id}/revisions/`));
  assert.equal(revs.length, 1);
  await executeWrite(f.deps, a, [{ op: 'delete', path: `articles/${id}` }], ctx);
  const d = f.store.get(`articles/${id}`); assert.equal(d.trashed, true); assert.equal(d.status, 'Trashed'); assert.equal(d.statusBeforeTrash, 'Draft');
  const actions = [...f.store.entries()].filter(([k]) => k.startsWith('audit_logs/')).map(([, v]) => v.action);
  assert.deepEqual(actions.sort(), ['content.articles.create', 'content.articles.trash', 'content.articles.update']);
});
await t('protected fields and counters cannot be forged by an editor', async () => {
  const f = world(); addAdmin(f, 'adm', 'admin'); const a = await as(f, 'T-adm');
  const r = await executeWrite(f.deps, a, [{ op: 'create', path: 'audios', data: { title: 'T', createdBy: { uid: 'x' }, plays: 999, trashed: true, status: 'Published' } }], ctx);
  const d = f.store.get(r.results[0].path);
  assert.equal(d.createdBy.uid, 'adm'); assert.equal(d.plays, 0); assert.equal(d.trashed, undefined);
  await executeWrite(f.deps, a, [{ op: 'update', path: r.results[0].path, data: { plays: 5000, likes: 1, title: 'T2' } }], ctx);
  assert.equal(f.store.get(r.results[0].path).plays, 0);
});
await t('regular Admin is denied finance, settings, directories and inboxes (audited)', async () => {
  const f = world(); addAdmin(f, 'adm', 'admin'); const a = await as(f, 'T-adm');
  f.store.set('volunteers/v1', { fullName: 'V' });
  for (const op of [
    { op: 'create', path: 'donation_funds', data: { title: 'F' } },
    { op: 'set', path: 'general_settings/contact_info', data: { email: 'x@y.z' } },
    { op: 'create', path: 'team_members', data: { name: 'T' } },
    { op: 'update', path: 'volunteers/v1', data: { status: 'Approved' } },
    { op: 'delete', path: 'volunteers/v1' },
    { op: 'update', path: 'donations/d1', data: { status: 'Success' } },
  ]) await rejects(executeWrite(f.deps, a, [op], ctx), 403, 'forbidden');
  assert.equal(f.store.get('volunteers/v1').status, undefined);
  assert.ok([...f.store.values()].filter((v) => v.outcome === 'denied').length >= 6);
});
await t('Super Admin can change settings; unknown collections are refused', async () => {
  const f = world(); const p = await as(f, 'T-primary');
  await executeWrite(f.deps, p, [{ op: 'set', path: 'general_settings/contact_info', data: { email: 'a@b.co', phone: '1' } }], ctx);
  assert.equal(f.store.get('general_settings/contact_info').email, 'a@b.co');
  await rejects(executeWrite(f.deps, p, [{ op: 'create', path: 'users', data: { role: 'super_admin' } }], ctx), 403, 'forbidden_collection');
  await rejects(executeWrite(f.deps, p, [{ op: 'update', path: `users/${PRIMARY_ADMIN_UID}`, data: { role: 'admin' } }], ctx), 403, 'forbidden_collection');
});
await t('donations can never be deleted', async () => {
  const f = world(); const p = await as(f, 'T-primary'); f.store.set('donations/d1', { reference: 'd1', amount: 100 });
  await rejects(executeWrite(f.deps, p, [{ op: 'delete', path: 'donations/d1' }], ctx), 405, 'no_delete');
});
await t('editing a trashed item is refused; restore returns the previous status', async () => {
  const f = world(); addAdmin(f, 'adm', 'admin'); const a = await as(f, 'T-adm');
  const r = await executeWrite(f.deps, a, [{ op: 'create', path: 'articles', data: { ...art, status: 'Published' } }], ctx);
  const path = r.results[0].path;
  await executeWrite(f.deps, a, [{ op: 'delete', path }], ctx);
  await rejects(executeWrite(f.deps, a, [{ op: 'update', path, data: { title: 'x' } }], ctx), 409, 'trashed');
  await restoreItem(f.deps, a, path, ctx);
  const d = f.store.get(path); assert.equal(d.status, 'Published'); assert.equal(d.trashed, undefined);
});
await t('only Super Admins can permanently delete; files are removed with the record', async () => {
  const f = world(); addAdmin(f, 'adm', 'admin'); const a = await as(f, 'T-adm'); const p = await as(f, 'T-primary');
  const url = 'https://firebasestorage.googleapis.com/v0/b/test-bucket/o/blog_images%2F1_a%20b.png?alt=media&token=t';
  f.files.add('blog_images/1_a b.png');
  const r = await executeWrite(f.deps, a, [{ op: 'create', path: 'articles', data: { ...art, featuredImage: url } }], ctx);
  const path = r.results[0].path;
  await executeWrite(f.deps, a, [{ op: 'delete', path }], ctx);
  await rejects(purgeItem(f.deps, a, path, ctx), 403);
  await purgeItem(f.deps, p, path, ctx);
  assert.equal(f.store.has(path), false); assert.ok(f.deleted.includes('blog_images/1_a b.png'));
});
await t('trash older than 30 days is purged automatically; recent items stay', async () => {
  const f = world(); addAdmin(f, 'adm', 'admin'); const a = await as(f, 'T-adm');
  const r1 = await executeWrite(f.deps, a, [{ op: 'create', path: 'articles', data: art }], ctx);
  const r2 = await executeWrite(f.deps, a, [{ op: 'create', path: 'articles', data: art }], ctx);
  await executeWrite(f.deps, a, [{ op: 'delete', path: r1.results[0].path }, { op: 'delete', path: r2.results[0].path }], ctx);
  f.store.get(r1.results[0].path).trashedAt = new Date(Date.now() - 31 * 864e5);
  const res = await purgeExpired(f.deps, ctx);
  assert.equal(res.purged, 1); assert.equal(f.store.has(r1.results[0].path), false); assert.equal(f.store.has(r2.results[0].path), true);
  const items = (await listTrash(f.deps)).items; assert.equal(items.length, 1); assert.ok(items[0].daysLeft >= 29);
});
await t('relations resolve to ids and a parent rename cascades to children', async () => {
  const f = world(); const p = await as(f, 'T-primary');
  const s = await executeWrite(f.deps, p, [{ op: 'create', path: 'audio_series', data: { title: 'Tafsir' } }], ctx);
  const sid = s.results[0].id;
  const a = await executeWrite(f.deps, p, [{ op: 'create', path: 'audios', data: { title: 'Ep1', series: 'Tafsir' } }], ctx);
  assert.equal(f.store.get(a.results[0].path).seriesId, sid);
  await executeWrite(f.deps, p, [{ op: 'update', path: `audio_series/${sid}`, data: { title: 'Tafsir al-Qur\u2019an' } }], ctx);
  const ep = f.store.get(a.results[0].path); assert.equal(ep.series, 'Tafsir al-Qur\u2019an'); assert.equal(ep.seriesId, sid);
});
await t('revision restore brings back content but never status or counters', async () => {
  const f = world(); const p = await as(f, 'T-primary');
  const r = await executeWrite(f.deps, p, [{ op: 'create', path: 'articles', data: { ...art, title: 'v1', status: 'Published' } }], ctx);
  const path = r.results[0].path;
  await executeWrite(f.deps, p, [{ op: 'update', path, data: { title: 'v2', status: 'Draft' } }], ctx);
  const revId = [...f.store.keys()].find((k) => k.includes('/revisions/')).split('/').pop();
  await executeWrite(f.deps, p, [{ op: 'restoreRevision', path, revisionId: revId }], ctx);
  const d = f.store.get(path); assert.equal(d.title, 'v1'); assert.equal(d.status, 'Draft');
});
await t('the 21st revision prunes the oldest (keeps 20)', async () => {
  const f = world(); const p = await as(f, 'T-primary');
  const r = await executeWrite(f.deps, p, [{ op: 'create', path: 'articles', data: art }], ctx);
  for (let i = 0; i < 23; i++) await executeWrite(f.deps, p, [{ op: 'update', path: r.results[0].path, data: { title: 't' + i } }], ctx);
  const n = [...f.store.keys()].filter((k) => k.includes('/revisions/')).length; assert.equal(n, 20);
});

console.log('\nValidation');
const cfg = { publishState: true };
await t('javascript: and data: URLs are rejected', () => {
  assert.throws(() => cleanPayload(cfg, { featuredImage: 'javascript:alert(1)' }, { mode: 'create' }), /web address/);
  assert.throws(() => cleanPayload(cfg, { coverImage: 'data:text/html,x' }, { mode: 'create' }), /web address/);
  assert.doesNotThrow(() => cleanPayload(cfg, { featuredImage: 'https://x.org/a.png', url: '/images/a.png' }, { mode: 'create' }));
});
await t('dotted / prototype keys are rejected', () => {
  assert.throws(() => cleanPayload(cfg, { 'a.b': 1 }, { mode: 'update' }));
  assert.throws(() => cleanPayload(cfg, { ['__proto__']: 1, '__bad key': 1 }, { mode: 'update' }));
});
await t('scheduling needs a future time; non-scheduled clears publishAt', () => {
  assert.throws(() => cleanPayload(cfg, { status: 'Scheduled' }, { mode: 'update' }), /date and time/);
  assert.throws(() => cleanPayload(cfg, { status: 'Scheduled', publishAt: { __ts: Date.now() - 3600e3 } }, { mode: 'update' }), /future/);
  assert.equal(cleanPayload(cfg, { status: 'Scheduled', publishAt: { __ts: Date.now() + 3600e3 } }, { mode: 'update' }).data.status, 'Scheduled');
  assert.equal(cleanPayload(cfg, { status: 'Published', publishAt: { __ts: 1 } }, { mode: 'update' }).data.publishAt, null);
  assert.throws(() => cleanPayload(cfg, { status: 'Trashed' }, { mode: 'update' }), /Draft, Published or Scheduled/);
});

console.log('\nAudit access');
await t('every administrator can see everyone\u2019s activity and filter it', async () => {
  const f = world(); addAdmin(f, 'adm', 'admin'); addAdmin(f, 'adm2', 'admin');
  const a = await as(f, 'T-adm'); const b = await as(f, 'T-adm2');
  await executeWrite(f.deps, a, [{ op: 'create', path: 'articles', data: art }], ctx);
  await executeWrite(f.deps, b, [{ op: 'create', path: 'articles', data: art }], ctx);
  const seen = await listAudit(f.deps, a, {}); assert.equal(seen.scope, 'all');
  assert.ok(seen.entries.some((e) => e.actorUid === 'adm2') && seen.entries.some((e) => e.actorUid === 'adm'));
  const filtered = await listAudit(f.deps, a, { actor: 'adm2' }); assert.ok(filtered.entries.length >= 1 && filtered.entries.every((e) => e.actorUid === 'adm2'));
});

console.log('\nMaintenance + moderation');
await t('regular Admin can moderate comments; the deletion is audited', async () => {
  const f = world(); addAdmin(f, 'adm', 'admin'); const a = await as(f, 'T-adm');
  f.store.set('podcasts/p1', { title: 'Ep' });
  f.store.set('podcasts/p1/comments/c1', { author: 'X', text: 'spam', createdAt: new Date() });
  f.store.set('users/zzz/comments/bad', { author: 'Y', text: 'ignored', createdAt: new Date() });
  const list = await listComments(f.deps);
  assert.equal(list.comments.length, 1); assert.equal(list.comments[0].on, 'Ep');
  await deleteComment(f.deps, a, 'podcasts/p1/comments/c1', ctx);
  assert.equal(f.store.has('podcasts/p1/comments/c1'), false);
  await rejects(deleteComment(f.deps, a, 'users/zzz/comments/bad', ctx), 400);
  assert.ok([...f.store.values()].some((v) => v.action === 'content.comments.delete'));
});
await t('scheduled items publish only once their time has come', async () => {
  const f = world(); const p = await as(f, 'T-primary');
  f.store.set('articles/due', { title: 'D', status: 'Scheduled', publishAt: new Date(Date.now() - 1000) });
  f.store.set('articles/later', { title: 'L', status: 'Scheduled', publishAt: new Date(Date.now() + 3600e3) });
  const r = await publishDue(f.deps);
  assert.equal(r.published, 1); assert.equal(f.store.get('articles/due').status, 'Published'); assert.equal(f.store.get('articles/later').status, 'Scheduled');
  assert.equal(f.store.get('articles/due').publishedAt instanceof Date, true);
});
await t('dashboard statistics count real documents by state', async () => {
  const f = world();
  f.store.set('articles/a', { status: 'Published' }); f.store.set('articles/b', { status: 'Draft' }); f.store.set('articles/c', { status: 'Trashed', trashed: true });
  const s = await dashboardStats(f.deps);
  assert.deepEqual([s.articles.total, s.articles.published, s.articles.draft, s.articles.trashed], [3, 1, 1, 1]);
});
await t('migration is idempotent, backfills status, links ids and upgrades legacy roles', async () => {
  const f = world(); const p = await as(f, 'T-primary');
  f.store.set('audio_series/s1', { title: 'Tafsir' });
  f.store.set('audios/a1', { title: 'A', series: 'Tafsir' }); f.store.set('audios/a2', { title: 'B', status: 'Draft' });
  f.store.set('settings/homepage', { hero: { headline: 'Hi' } });
  f.store.set('users/old', { email: 'o@x.org', role: 'content_admin', active: true });
  const r1 = await runMigration(f.deps, p, ctx);
  assert.equal(f.store.get('audios/a1').status, 'Published'); assert.equal(f.store.get('audios/a1').seriesId, 's1'); assert.equal(f.store.get('audios/a2').status, 'Draft');
  assert.ok(f.store.has('general_settings/homepage')); assert.equal(f.store.get('users/old').role, 'admin'); assert.equal(f.store.get('users/old').status, 'active');
  const r2 = await runMigration(f.deps, p, ctx);
  assert.deepEqual([r2.report.statusBackfilled, r2.report.relationsLinked, r2.report.legacyAdmins], [0, 0, 0]);
});
await t('a large cascade (100 items to Trash in one request) succeeds atomically', async () => {
  const f = world(); const p = await as(f, 'T-primary');
  const ops = []; for (let i = 0; i < 100; i++) { f.store.set('audios/x' + i, { title: 't' + i, status: 'Published' }); ops.push({ op: 'delete', path: 'audios/x' + i }); }
  const r = await executeWrite(f.deps, p, ops, ctx);
  assert.equal(r.results.length, 100); assert.equal(f.store.get('audios/x99').trashed, true);
});

console.log('\nUploaded videos');
const KEY = 'videos/1797939424000-d622a5697fede58e.mp4';
const KEY2 = 'videos/1797939424001-d622a5697fede58e.mp4';
const fakeStore = () => {
  const s = { parts: [], removed: [], completed: null };
  return Object.assign(s, {
    startUpload: async () => 'UP1', signPart: async (k, u, n) => `https://r2/${k}?n=${n}`, listParts: async () => s.parts,
    completeUpload: async (k, u, p) => { s.completed = p.map((x) => x.number); }, abortUpload: async () => {},
    signGet: async (k) => `https://r2/${k}`, remove: async (k) => { s.removed.push(k); },
    list: async () => [{ key: KEY, size: 5, created: 1 }, { key: KEY2, size: 7, created: 1 }],
  });
};
await t('uploads report a clear error until storage is configured', async () => {
  assert.equal(r2FromEnv({}), null);
  assert.deepEqual(missingR2Settings({ R2_ACCOUNT_ID: 'a', R2_ACCESS_KEY_ID: ' ' }), ['R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY']);
  assert.ok(r2FromEnv({ R2_ACCOUNT_ID: 'a', R2_ACCESS_KEY_ID: 'b', R2_SECRET_ACCESS_KEY: 'c' }));
  await rejects(videoUpload({ videos: null }, { action: 'start', size: 1 }), 503, 'videos_not_configured');
});
await t('an interrupted upload continues with only the missing parts', async () => {
  const s = fakeStore(); const size = PART_SIZE * 2 + 10; s.parts = [{ number: 2, size: PART_SIZE, etag: 'b' }];
  const r = await videoUpload({ videos: s }, { action: 'resume', key: KEY, uploadId: 'UP1', size });
  assert.deepEqual(r.parts.map((p) => p.number), [1, 3]); assert.deepEqual(r.done, [2]);
});
await t('an upload cannot be completed while parts are missing or short', async () => {
  const s = fakeStore(); const size = PART_SIZE + 10; const body = { action: 'complete', key: KEY, uploadId: 'UP1', size };
  s.parts = [{ number: 1, size: PART_SIZE, etag: 'a' }];
  await rejects(videoUpload({ videos: s }, body), 409, 'incomplete');
  s.parts.unshift({ number: 2, size: 10, etag: 'b' });
  assert.equal((await videoUpload({ videos: s }, body)).size, size); assert.deepEqual(s.completed, [1, 2]);
});
await t('an expired upload asks the browser to start again; bad keys and sizes are refused', async () => {
  const s = fakeStore(); s.listParts = async () => { throw Object.assign(new Error('x'), { status: 404, code: 'NoSuchUpload' }); };
  await rejects(videoUpload({ videos: s }, { action: 'resume', key: KEY, uploadId: 'U', size: 5 }), 410, 'upload_expired');
  await rejects(videoUpload({ videos: s }, { action: 'preview', key: 'videos/../secret' }), 400);
  await rejects(videoUpload({ videos: s }, { action: 'start', size: 5 * 1024 ** 3 }), 400, 'too_large');
});
await t('a video can be saved with a file and no YouTube link, but not with a made-up file', async () => {
  const f = world(); const p = await as(f, 'T-primary');
  const r = await executeWrite(f.deps, p, [{ op: 'create', path: 'videos', data: { title: 'V', videoFile: { key: KEY, size: 5 } } }], ctx);
  assert.equal(f.store.get(r.results[0].path).videoFile.key, KEY);
  await assert.rejects(executeWrite(f.deps, p, [{ op: 'create', path: 'videos', data: { title: 'V', videoFile: { key: 'https://evil' } } }], ctx));
});
await t('permanently deleting a video removes its file, and unused files are found', async () => {
  const f = world(); const p = await as(f, 'T-primary'); const videos = fakeStore();
  const deps = Object.assign(Object.create(null), f.deps, { videos, bucket: { ...f.deps.bucket, getFiles: async () => [[]] } });
  f.store.set('videos/v1', { title: 'V', videoFile: { key: KEY } });
  if (!deps.db.collectionGroup) deps.db.collectionGroup = () => ({ get: async () => ({ docs: [] }) });
  assert.deepEqual((await scanStorage(deps)).orphans.map((o) => o.path), [`r2:${KEY2}`]);
  f.store.set('videos/v1', { title: 'V', videoFile: { key: KEY }, trashed: true });
  await purgeItem(deps, p, 'videos/v1', ctx);
  assert.deepEqual(videos.removed, [KEY]);
});
await t('download names keep Arabic and stay header-safe', async () => {
  const h = contentDisposition('تفسير "x"\r\n: it\'s');
  assert.ok(!/[\r\n]/.test(h)); assert.ok(h.includes("filename*=UTF-8''%D8%AA")); assert.ok(h.includes('%27s.mp4'));
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
