import { SITE_URL } from './config';
import { newsletterIssue } from './templates';
import { writeAudit } from '../admin/audit';
import { ApiError } from '../admin/errors';

/**
 * Newsletter issues written in Admin › Subscribers and sent through Resend.
 * Each issue is stored in newsletter_issues/<id> with the addresses it reached, so a send
 * that stops part-way (daily sending limit, network) can be continued without duplicates.
 *
 * deps: { db, serverTimestamp, arrayUnion(...v), sendBatch(emails, opts), sendEmail(mail),
 *         unsubscribeToken(email), sleep?(ms), now?() }
 */

const LIMITS = { subject: 120, eyebrow: 40, title: 140, intro: 4000, kind: 30, itemTitle: 160, meta: 80, ctaLabel: 40, items: 6 };
const BATCH = 100;
const TIME_BUDGET_MS = 45_000; // stay well inside the serverless time limit; the rest can be continued

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function cleanUrl(v) {
  const s = typeof v === 'string' ? v.trim() : '';
  if (!s) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return `${SITE_URL}${s}`;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u.toString() : '';
  } catch { return ''; }
}

/** Validates what the admin wrote. Throws ApiError(400) with a plain message. */
export function cleanIssue(input = {}) {
  const issue = {
    subject: str(input.subject, LIMITS.subject),
    eyebrow: str(input.eyebrow, LIMITS.eyebrow) || 'Newsletter',
    title: str(input.title, LIMITS.title),
    intro: str(input.intro, LIMITS.intro),
    items: (Array.isArray(input.items) ? input.items : []).slice(0, LIMITS.items).map((i) => ({
      kind: str(i?.kind, LIMITS.kind),
      title: str(i?.title, LIMITS.itemTitle),
      url: cleanUrl(i?.url),
      image: cleanUrl(i?.image),
      meta: str(i?.meta, LIMITS.meta),
    })).filter((i) => i.title && i.url),
    cta: null,
  };
  const ctaUrl = cleanUrl(input.cta?.url);
  if (ctaUrl) issue.cta = { label: str(input.cta?.label, LIMITS.ctaLabel) || 'Read more', url: ctaUrl };
  if (!issue.subject) throw new ApiError(400, 'invalid', 'Write a subject line.');
  if (!issue.title) issue.title = issue.subject;
  if (!issue.intro && !issue.items.length) throw new ApiError(400, 'invalid', 'Write a message or add at least one item.');
  return issue;
}

const unsubUrls = (deps, email) => {
  const q = `e=${encodeURIComponent(email)}&t=${deps.unsubscribeToken(email)}`;
  return { page: `${SITE_URL}/newsletter/unsubscribe?${q}`, oneClick: `${SITE_URL}/api/newsletter/unsubscribe?${q}` };
};

function mailFor(deps, issue, email, tagId) {
  const u = unsubUrls(deps, email);
  const m = newsletterIssue({ ...issue, unsubscribeUrl: u.page });
  return {
    to: email, subject: m.subject, html: m.html, text: m.text,
    headers: { 'List-Unsubscribe': `<${u.oneClick}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    tags: [{ name: 'type', value: 'newsletter' }, ...(tagId ? [{ name: 'issue', value: tagId }] : [])],
  };
}

/** HTML preview for the editor (with a sample unsubscribe link). */
export function previewIssue(input) {
  const issue = cleanIssue(input);
  return { ok: true, subject: issue.subject, html: newsletterIssue({ ...issue, unsubscribeUrl: `${SITE_URL}/newsletter/unsubscribe` }).html };
}

/** Active subscribers, one entry per address. */
export async function activeSubscribers(db) {
  const snap = await db.collection('newsletter_subscribers').where('status', '==', 'Subscribed').get();
  const seen = new Set();
  for (const d of snap.docs) {
    const e = String(d.data().email || '').trim().toLowerCase();
    if (e && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) seen.add(e);
  }
  return [...seen];
}

/** Sends the issue to the signed-in admin only. */
export async function sendTest(deps, caller, input) {
  const issue = cleanIssue(input);
  if (!caller.email) throw new ApiError(400, 'no_email', 'Your account has no email address.');
  const r = await deps.sendEmail({ ...mailFor(deps, issue, caller.email), subject: `[Test] ${issue.subject}` });
  if (!r.sent) throw new ApiError(502, 'send_failed', r.skipped ? 'Email sending is not set up (RESEND_API_KEY is missing).' : `The test email could not be sent: ${r.error || 'unknown error'}.`);
  return { ok: true, to: caller.email };
}

/** Creates the issue and starts sending it to every active subscriber. */
export async function sendIssue(deps, caller, input, ctx = {}) {
  const issue = cleanIssue(input);
  const total = (await activeSubscribers(deps.db)).length;
  if (!total) throw new ApiError(409, 'no_subscribers', 'There are no active subscribers yet.');
  const ref = await deps.db.collection('newsletter_issues').add({
    ...issue, status: 'sending', total, sentCount: 0, delivered: [], lastError: '',
    createdAt: deps.serverTimestamp(), sentBy: { uid: caller.uid, name: caller.displayName || caller.email || '' },
  });
  const result = await deliver(deps, ref, issue, []);
  await writeAudit(deps, { actor: caller, action: 'newsletter.send', category: 'content', outcome: result.status === 'failed' ? 'failed' : 'success',
    entity: { type: 'newsletter', id: ref.id, title: issue.subject, path: `newsletter_issues/${ref.id}` },
    summary: `Sent newsletter "${issue.subject}" to ${result.sentCount} of ${total} subscribers`, ctx });
  return { ok: true, id: ref.id, ...result };
}

/** Continues an issue that stopped part-way (only to addresses it has not reached yet). */
export async function resumeIssue(deps, caller, id, ctx = {}) {
  const ref = deps.db.collection('newsletter_issues').doc(String(id || ''));
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, 'not_found', 'That newsletter was not found.');
  const data = snap.data();
  if (data.status === 'sent') return { ok: true, id: ref.id, status: 'sent', sentCount: data.sentCount, total: data.total, remaining: 0 };
  const issue = cleanIssue(data);
  const result = await deliver(deps, ref, issue, data.delivered || []);
  await writeAudit(deps, { actor: caller, action: 'newsletter.resume', category: 'content', outcome: result.status === 'failed' ? 'failed' : 'success',
    entity: { type: 'newsletter', id: ref.id, title: issue.subject, path: `newsletter_issues/${ref.id}` },
    summary: `Continued newsletter "${issue.subject}": ${result.sentCount} sent so far`, ctx });
  return { ok: true, id: ref.id, ...result };
}

async function deliver(deps, ref, issue, alreadyDelivered) {
  const now = deps.now || (() => Date.now());
  const sleep = deps.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const started = now();
  const done = new Set(alreadyDelivered);
  const all = await activeSubscribers(deps.db);
  const todo = all.filter((e) => !done.has(e));
  let sentCount = done.size;
  let lastError = '';
  let stopped = false;

  for (let i = 0; i < todo.length; i += BATCH) {
    if (i > 0) {
      if (now() - started > TIME_BUDGET_MS) { stopped = true; lastError = 'Paused to stay within the time limit. Press Continue to send the rest.'; break; }
      await sleep(600); // Resend allows a few requests per second
    }
    const chunk = todo.slice(i, i + BATCH);
    const r = await deps.sendBatch(chunk.map((e) => mailFor(deps, issue, e, ref.id)), { idempotencyKey: `newsletter/${ref.id}/${chunk[0]}/${chunk.length}` });
    if (!r.sent) {
      stopped = true;
      lastError = r.skipped ? 'Email sending is not set up (RESEND_API_KEY is missing).'
        : r.status === 429 ? 'Resend’s sending limit was reached. Press Continue later (the free plan allows 100 emails a day).'
          : `Resend refused the send: ${r.error || 'unknown error'}.`;
      break;
    }
    sentCount += chunk.length;
    await ref.update({ delivered: deps.arrayUnion(...chunk), sentCount });
  }

  const remaining = Math.max(0, all.filter((e) => !done.has(e)).length - (sentCount - done.size));
  const status = remaining === 0 ? 'sent' : sentCount > 0 ? 'partial' : 'failed';
  await ref.update({ status, sentCount, total: Math.max(all.length, sentCount), lastError: stopped ? lastError : '', updatedAt: deps.serverTimestamp(),
    ...(status === 'sent' ? { sentAt: deps.serverTimestamp() } : {}) });
  return { status, sentCount, total: Math.max(all.length, sentCount), remaining, error: stopped ? lastError : '' };
}

/** Last 20 issues, newest first (without the address lists). */
export async function listIssues(deps) {
  const snap = await deps.db.collection('newsletter_issues').orderBy('createdAt', 'desc').limit(20).get();
  return {
    issues: snap.docs.map((d) => {
      const x = d.data();
      const ms = (t) => (t?.toMillis ? t.toMillis() : null);
      return { id: d.id, subject: x.subject, title: x.title, status: x.status, sentCount: x.sentCount || 0, total: x.total || 0,
        error: x.lastError || '', by: x.sentBy?.name || '', createdAt: ms(x.createdAt), sentAt: ms(x.sentAt) };
    }),
  };
}
