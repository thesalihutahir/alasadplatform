// Tests for the public form pipeline (validation, spam checks, emails, newsletter).
import assert from 'node:assert/strict';
import { submitForm, unsubscribe } from '../lib/forms/submit.js';
import { validateForm } from '../lib/forms/schema.js';
import { esc, contactAck } from '../lib/email/templates.js';
import { staffRecipients, _resetRecipientsCache } from '../lib/email/recipients.js';

let passed = 0; let failed = 0;
async function t(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.stack || e}`); }
}

function fakeDb() {
  const rows = new Map(); let n = 0;
  const col = (name) => ({
    add: async (data) => { const id = `${name}-${++n}`; rows.set(id, { col: name, data: { ...data } }); return { id }; },
    where: (field, _op, value) => ({
      limit: () => ({
        get: async () => ({
          docs: [...rows.entries()].filter(([, r]) => r.col === name && r.data[field] === value)
            .map(([id, r]) => ({ id, data: () => r.data, ref: { update: async (u) => Object.assign(r.data, u) } })),
        }),
      }),
    }),
  });
  return { rows, collection: col };
}

function world(over = {}) {
  const db = fakeDb();
  const mails = [];
  const deps = {
    db,
    serverTimestamp: () => 'TS',
    sendEmail: async (m) => { mails.push(m); return { sent: true }; },
    verifyTurnstile: async () => true,
    rateLimit: async () => true,
    unsubscribeToken: (e) => `tok-${e}`,
    staff: ['staff@example.org'],
    ...over,
  };
  return { db, mails, deps };
}
const contact = { fullName: 'Aisha Bello', email: 'Aisha@Example.com ', subject: 'Programmes', message: 'Salam <b>hi</b>' };

console.log('Forms');
await t('contact: saves the record, emails the visitor and alerts staff', async () => {
  const w = world();
  const r = await submitForm(w.deps, { form: 'contact', fields: contact, ip: '1.2.3.4' });
  assert.equal(r.status, 200); assert.equal(r.body.emailed, true);
  const [saved] = [...w.db.rows.values()];
  assert.equal(saved.col, 'contact_messages'); assert.equal(saved.data.status, 'New'); assert.equal(saved.data.email, 'aisha@example.com'); assert.equal(saved.data.createdAt, 'TS');
  assert.equal(w.mails.length, 2);
  assert.equal(w.mails[0].to, 'aisha@example.com');
  assert.deepEqual(w.mails[1].to, ['staff@example.org']); assert.equal(w.mails[1].replyTo, 'aisha@example.com');
});
await t('visitor text is HTML-escaped in emails', async () => {
  const w = world();
  await submitForm(w.deps, { form: 'contact', fields: contact });
  assert.ok(!w.mails[1].html.includes('<b>hi</b>')); assert.ok(w.mails[1].html.includes('&lt;b&gt;hi&lt;/b&gt;'));
  assert.equal(esc(`"'&`), '&quot;&#39;&amp;');
});
await t('honeypot: pretends success and stores nothing', async () => {
  const w = world();
  const r = await submitForm(w.deps, { form: 'contact', fields: contact, honeypot: 'http://spam' });
  assert.equal(r.status, 200); assert.equal(w.db.rows.size, 0); assert.equal(w.mails.length, 0);
});
await t('failed Turnstile check is refused', async () => {
  const w = world({ verifyTurnstile: async () => false });
  const r = await submitForm(w.deps, { form: 'contact', fields: contact });
  assert.equal(r.status, 400); assert.equal(r.body.error, 'verification_failed'); assert.equal(w.db.rows.size, 0);
});
await t('rate limit returns 429 and stores nothing', async () => {
  const w = world({ rateLimit: async () => false });
  const r = await submitForm(w.deps, { form: 'volunteer', fields: { fullName: 'A', email: 'a@b.co' } });
  assert.equal(r.status, 429); assert.equal(w.db.rows.size, 0);
});
await t('validation: missing, too long, bad email, non-string and unknown fields', async () => {
  assert.equal(validateForm('contact', { ...contact, message: '' }).field, 'message');
  assert.equal(validateForm('contact', { ...contact, fullName: 'x'.repeat(151) }).field, 'fullName');
  assert.equal(validateForm('contact', { ...contact, email: 'not-an-email' }).field, 'email');
  assert.equal(validateForm('contact', { ...contact, message: { $gt: '' } }).field, 'message');
  const ok = validateForm('partner', { organization: 'Org', email: 'x@y.org', status: 'Approved', isAdmin: true });
  assert.ok(ok.ok); assert.deepEqual(Object.keys(ok.data).sort(), ['email', 'organization']);
  assert.equal((await submitForm(world().deps, { form: 'users', fields: {} })).status, 400);
});
await t('volunteer and partner records get their own status and time field', async () => {
  const w = world();
  await submitForm(w.deps, { form: 'volunteer', fields: { fullName: 'A', email: 'a@b.co', department: 'Media' } });
  await submitForm(w.deps, { form: 'partner', fields: { organization: 'Org', email: 'o@b.co' } });
  const [v, p] = [...w.db.rows.values()];
  assert.equal(v.data.status, 'Pending'); assert.equal(v.data.submittedAt, 'TS');
  assert.equal(p.data.status, 'New'); assert.equal(p.data.submittedAt, 'TS');
});
await t('a failed email does not fail the submission', async () => {
  const w = world({ sendEmail: async () => ({ sent: false, error: 'x' }) });
  const r = await submitForm(w.deps, { form: 'contact', fields: contact });
  assert.equal(r.status, 200); assert.equal(r.body.emailed, false); assert.equal(w.db.rows.size, 1);
});
await t('newsletter: subscribes once, welcome email has one-click unsubscribe headers', async () => {
  const w = world();
  const r1 = await submitForm(w.deps, { form: 'newsletter', fields: { email: 'N@x.org', source: 'homepage' } });
  const r2 = await submitForm(w.deps, { form: 'newsletter', fields: { email: 'n@x.org', source: 'articles' } });
  assert.equal(r1.status, 200); assert.equal(r2.body.already, true);
  assert.equal(w.db.rows.size, 1); assert.equal(w.mails.length, 1);
  assert.match(w.mails[0].headers['List-Unsubscribe'], /api\/newsletter\/unsubscribe\?e=n%40x\.org&t=tok-n@x\.org/);
  assert.equal(w.mails[0].headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
});
await t('newsletter: unsubscribe then re-subscribe reuses the record', async () => {
  const w = world();
  await submitForm(w.deps, { form: 'newsletter', fields: { email: 'n@x.org', source: 'homepage' } });
  assert.equal(await unsubscribe(w.deps, 'n@x.org'), 1);
  assert.equal([...w.db.rows.values()][0].data.status, 'Unsubscribed');
  await submitForm(w.deps, { form: 'newsletter', fields: { email: 'n@x.org', source: 'homepage' } });
  assert.equal(w.db.rows.size, 1); assert.equal([...w.db.rows.values()][0].data.status, 'Subscribed');
});
await t('acknowledgement greets by first name', () => {
  assert.match(contactAck({ fullName: 'Aisha Bello', subject: 's', message: 'm' }).text, /^Thank you, Aisha\./);
});

await t('staff alerts go to active Super Admins only; override and fallback work', async () => {
  const users = [
    { role: 'super_admin', status: 'active', email: 'Owner@X.org' },
    { role: 'super_admin', status: 'suspended', email: 'old@x.org' },
    { role: 'super_admin', status: 'active', email: 'owner@x.org' },
    { role: 'admin', status: 'active', email: 'editor@x.org' },
  ];
  const db = { collection: () => ({ where: (f, _o, v) => ({ get: async () => ({ docs: users.filter((u) => u[f] === v).map((u) => ({ data: () => u })) }) }) }) };
  _resetRecipientsCache();
  assert.deepEqual(await staffRecipients(db), ['owner@x.org']);
  _resetRecipientsCache();
  const broken = { collection: () => ({ where: () => ({ get: async () => { throw new Error('x'); } }) }) };
  assert.deepEqual(await staffRecipients(broken), ['contact@alasadfoundation.org']);
  process.env.STAFF_NOTIFY_EMAILS = 'a@x.org, b@x.org';
  assert.deepEqual(await staffRecipients(broken), ['a@x.org', 'b@x.org']);
  delete process.env.STAFF_NOTIFY_EMAILS;
});
await t('staff can be resolved lazily by the route', async () => {
  const w = world({ staff: async () => ['sa@x.org'] });
  await submitForm(w.deps, { form: 'contact', fields: contact });
  assert.deepEqual(w.mails[1].to, ['sa@x.org']);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
