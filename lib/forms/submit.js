import { formSpec, validateForm } from './schema';
import * as T from '../email/templates';
import { SITE_URL } from '../email/config';

const ACK = { contact: T.contactAck, volunteer: T.volunteerAck, partner: T.partnerAck };
const ALERT = { contact: T.contactAlert, volunteer: T.volunteerAlert, partner: T.partnerAlert };

/**
 * Handles one public form submission.
 * deps: { db, serverTimestamp, sendEmail, verifyTurnstile, rateLimit, unsubscribeToken, staff (array or async fn), alertAdmins? }
 * Returns { status, body } for the route to send.
 */
export async function submitForm(deps, { form, fields, honeypot, turnstileToken, ip }) {
  const spec = formSpec(form);
  if (!spec) return { status: 400, body: { ok: false, error: 'unknown_form' } };

  // Bots fill every field, including the hidden one. Pretend success, store nothing.
  if (honeypot) return { status: 200, body: { ok: true } };

  const checked = validateForm(form, fields);
  if (!checked.ok) return { status: 400, body: { ok: false, error: 'invalid', field: checked.field } };
  const data = checked.data;

  if (!(await deps.verifyTurnstile(turnstileToken, ip))) {
    return { status: 400, body: { ok: false, error: 'verification_failed' } };
  }
  const allowed = await deps.rateLimit(deps.db, { key: `${form}:${ip || 'unknown'}`, limit: form === 'newsletter' ? 5 : 4, windowMs: 10 * 60 * 1000 });
  if (!allowed) return { status: 429, body: { ok: false, error: 'too_many' } };

  if (form === 'newsletter') return subscribe(deps, data);

  const ref = await deps.db.collection(spec.collection).add({
    ...data, status: spec.status, [spec.timeField]: deps.serverTimestamp(),
  });

  // Emails are best-effort: the record is already saved.
  const staff = typeof deps.staff === 'function' ? await deps.staff() : deps.staff;
  const ack = ACK[form](data);
  const alert = ALERT[form](data);
  const [sentAck] = await Promise.all([
    deps.sendEmail({ to: data.email, ...ack, idempotencyKey: `ack-${form}/${ref.id}`, tags: [{ name: 'type', value: `${form}_ack` }] }),
    deps.sendEmail({ to: staff, ...alert, replyTo: data.email, idempotencyKey: `alert-${form}/${ref.id}`, tags: [{ name: 'type', value: `${form}_alert` }] }),
    // Push to the admins' phones (Admin app); best-effort, never fails the form.
    deps.alertAdmins ? Promise.resolve(deps.alertAdmins(form, ref.id, data)).catch(() => {}) : null,
  ]);
  return { status: 200, body: { ok: true, emailed: Boolean(sentAck?.sent) } };
}

async function subscribe(deps, data) {
  const col = deps.db.collection('newsletter_subscribers');
  const existing = await col.where('email', '==', data.email).limit(5).get();
  const active = existing.docs.find((d) => d.data().status === 'Subscribed');
  if (active) return { status: 200, body: { ok: true, already: true } };

  if (existing.docs.length) {
    await existing.docs[0].ref.update({ status: 'Subscribed', resubscribedAt: deps.serverTimestamp() });
  } else {
    await col.add({ email: data.email, source: data.source || 'website', status: 'Subscribed', createdAt: deps.serverTimestamp() });
  }

  const unsubscribeUrl = `${SITE_URL}/newsletter/unsubscribe?e=${encodeURIComponent(data.email)}&t=${deps.unsubscribeToken(data.email)}`;
  const mail = T.newsletterWelcome({ unsubscribeUrl });
  const sent = await deps.sendEmail({
    to: data.email, ...mail,
    headers: {
      'List-Unsubscribe': `<${SITE_URL}/api/newsletter/unsubscribe?e=${encodeURIComponent(data.email)}&t=${deps.unsubscribeToken(data.email)}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
    tags: [{ name: 'type', value: 'newsletter_welcome' }],
  });
  return { status: 200, body: { ok: true, emailed: Boolean(sent?.sent) } };
}

/** Marks every sign-up for this email as unsubscribed. Returns the number of records changed. */
export async function unsubscribe(deps, email) {
  const snap = await deps.db.collection('newsletter_subscribers').where('email', '==', email).limit(20).get();
  let changed = 0;
  for (const d of snap.docs) {
    if (d.data().status !== 'Unsubscribed') {
      await d.ref.update({ status: 'Unsubscribed', unsubscribedAt: deps.serverTimestamp() });
      changed++;
    }
  }
  return changed;
}
