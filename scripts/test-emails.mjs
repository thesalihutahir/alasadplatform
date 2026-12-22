// Tests for the branded emails: newsletter sending, status emails and the templates.
import assert from 'node:assert/strict';
import { createFakes } from './fake-firebase.mjs';
import { cleanIssue, sendIssue, resumeIssue, sendTest, previewIssue } from '../lib/email/newsletter.js';
import { sendStatusEmail, sendDonationThanks } from '../lib/email/notices.js';
import * as T from '../lib/email/templates.js';

let passed = 0; let failed = 0;
async function t(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.stack || e}`); }
}

const caller = { uid: 'u1', email: 'boss@example.org', displayName: 'Boss', role: 'super_admin', status: 'active', isPrimary: true };

function world({ subscribers = 3, batchFails = () => false } = {}) {
  const f = createFakes();
  const batches = []; const singles = [];
  let acc = [];
  const deps = {
    ...f.deps,
    sendEmail: async (m) => { singles.push(m); return { sent: true }; },
    sendBatch: async (list) => { const n = batches.length; if (batchFails(n)) return { sent: false, status: 429, error: 'daily_quota' }; batches.push(list); return { sent: true }; },
    unsubscribeToken: (e) => `tok-${e}`,
    arrayUnion: (...v) => { acc = [...acc, ...v]; return acc; },
    sleep: async () => {},
  };
  for (let i = 0; i < subscribers; i++) f.store.set(`newsletter_subscribers/s${i}`, { email: `p${i}@example.com`, status: 'Subscribed', createdAt: new Date(i) });
  f.store.set('newsletter_subscribers/dupe', { email: 'P0@example.com ', status: 'Subscribed' });
  f.store.set('newsletter_subscribers/gone', { email: 'gone@example.com', status: 'Unsubscribed' });
  return { f, deps, batches, singles };
}

const ISSUE = { subject: 'This week', intro: 'Hello\n\nSecond paragraph', items: [{ kind: 'Audio', title: 'Tafseer', url: '/media/audios/play/1' }, { title: 'bad', url: 'javascript:alert(1)' }] };

await t('cleanIssue requires a subject and makes links absolute', () => {
  assert.throws(() => cleanIssue({ intro: 'x' }), /subject/);
  const c = cleanIssue(ISSUE);
  assert.equal(c.title, 'This week');
  assert.equal(c.items.length, 1);
  assert.equal(c.items[0].url, 'https://www.alasadfoundation.org/media/audios/play/1');
});

await t('preview renders the branded layout with the logo', () => {
  const r = previewIssue(ISSUE);
  assert.match(r.html, /email\/logo\.png/);
  assert.match(r.html, /Second paragraph/);
});

await t('send reaches each active address once, with its own unsubscribe link', async () => {
  const w = world({ subscribers: 3 });
  const r = await sendIssue(w.deps, caller, ISSUE);
  assert.equal(r.status, 'sent'); assert.equal(r.sentCount, 3);
  const to = w.batches.flat().map((m) => m.to).sort();
  assert.deepEqual(to, ['p0@example.com', 'p1@example.com', 'p2@example.com']);
  const m = w.batches[0].find((x) => x.to === 'p1@example.com');
  assert.match(m.html, /e=p1%40example\.com&amp;t=tok-p1@example\.com/);
  assert.match(m.headers['List-Unsubscribe'], /api\/newsletter\/unsubscribe\?e=p1%40example\.com/);
  assert.equal(w.f.store.get(`newsletter_issues/${r.id}`).status, 'sent');
});

await t('a limit stop is saved as part sent and Continue sends only the rest', async () => {
  const w = world({ subscribers: 250, batchFails: (n) => n === 1 });
  const r = await sendIssue(w.deps, caller, ISSUE);
  assert.equal(r.status, 'partial'); assert.equal(r.sentCount, 100); assert.match(r.error, /limit/);
  w.deps.sendBatch = async (list) => { w.batches.push(list); return { sent: true }; };
  const r2 = await resumeIssue(w.deps, caller, r.id);
  assert.equal(r2.status, 'sent'); assert.equal(r2.sentCount, 250);
  const all = w.batches.flat().map((m) => m.to);
  assert.equal(new Set(all).size, all.length, 'nobody gets it twice');
});

await t('test send goes only to the admin', async () => {
  const w = world();
  const r = await sendTest(w.deps, caller, ISSUE);
  assert.equal(r.to, 'boss@example.org'); assert.equal(w.singles.length, 1); assert.match(w.singles[0].subject, /^\[Test\]/);
});

await t('status email follows the record status and is logged', async () => {
  const w = world();
  w.f.store.set('volunteers/v1', { fullName: 'Musa Abdullahi', email: 'musa@example.com', status: 'Approved', department: 'Media' });
  const r = await sendStatusEmail(w.deps, caller, { kind: 'volunteers', id: 'v1' });
  assert.equal(r.to, 'musa@example.com');
  assert.match(w.singles[0].subject, /approved/);
  assert.equal(w.f.store.get('volunteers/v1').lastEmail.status, 'Approved');
  w.f.store.set('partners/p1', { organization: 'KYI', email: 'k@example.com', status: 'New' });
  await assert.rejects(() => sendStatusEmail(w.deps, caller, { kind: 'partners', id: 'p1' }), /no email for the status/);
});

await t('donation thanks uses one idempotency key per donation', async () => {
  const sent = [];
  await sendDonationThanks(async (m) => { sent.push(m); return { sent: true }; }, 'd1', { donorEmail: 'a@b.co', donorName: 'Ibrahim Lawal', amount: 25000, fundTitle: 'Ramadan', reference: 'R1' });
  assert.equal(sent[0].idempotencyKey, 'donation-thanks/d1');
  assert.match(sent[0].subject, /₦25,000/);
  const none = await sendDonationThanks(async () => ({ sent: true }), 'd2', { donorName: 'x' });
  assert.equal(none.sent, false);
});

await t('every template escapes visitor text and keeps the logo right-aligned', () => {
  const evil = '<script>x</script>';
  for (const m of [T.contactAck({ fullName: evil, subject: evil, message: evil }), T.volunteerStatus({ fullName: evil, status: 'Rejected', note: evil }),
    T.partnerStatus({ organization: evil, status: 'Declined' }), T.donationThanks({ donorName: evil, amount: 1, reference: evil }), T.passwordReset({ displayName: evil, link: 'https://x' })]) {
    assert.ok(!m.html.includes('<script>x'), 'escaped');
    assert.match(m.html, /align="right"[^>]*>\s*<a href="https:\/\/www\.alasadfoundation\.org"[^>]*><img src="https:\/\/www\.alasadfoundation\.org\/email\/logo\.png"/);
  }
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
