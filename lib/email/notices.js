import { volunteerStatus, partnerStatus, donationThanks } from './templates';
import { writeAudit } from '../admin/audit';
import { ApiError } from '../admin/errors';

/**
 * Status emails to volunteers and partners, sent by the server in the branded layout
 * (they used to open the admin's own mail app). The record's CURRENT status decides
 * which email goes out, so the email always matches what the dashboard shows.
 * deps: { db, serverTimestamp, sendEmail }
 */
const KINDS = {
  volunteers: { statuses: ['Approved', 'Rejected'], label: 'volunteer', mail: (d, note) => volunteerStatus({ fullName: d.fullName, department: d.department, status: d.status, note }), title: (d) => d.fullName },
  partners: { statuses: ['Contacted', 'Partnered', 'Declined'], label: 'partner', mail: (d, note) => partnerStatus({ organization: d.organization, contactPerson: d.contactPerson, status: d.status, note }), title: (d) => d.organization },
};

export async function sendStatusEmail(deps, caller, input = {}, ctx = {}) {
  const kind = KINDS[input.kind];
  if (!kind) throw new ApiError(400, 'invalid', 'Unknown record type.');
  const id = String(input.id || '');
  if (!id || id.includes('/')) throw new ApiError(400, 'invalid', 'Missing record.');
  const ref = deps.db.collection(input.kind).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, 'not_found', 'That record was not found.');
  const d = snap.data();
  if (!kind.statuses.includes(d.status)) throw new ApiError(409, 'no_email_for_status', `There is no email for the status "${d.status}".`);
  if (!d.email) throw new ApiError(409, 'no_email', 'This record has no email address.');
  const note = typeof input.note === 'string' ? input.note.trim().slice(0, 1000) : '';

  const mail = kind.mail(d, note);
  const r = await deps.sendEmail({ to: d.email, ...mail, tags: [{ name: 'type', value: `${kind.label}_status` }] });
  await writeAudit(deps, { actor: caller, action: `inbox.${input.kind}.email`, category: 'content', outcome: r.sent ? 'success' : 'failed',
    entity: { type: kind.label, id, title: kind.title(d), path: `${input.kind}/${id}` },
    summary: `${r.sent ? 'Emailed' : 'Could not email'} ${kind.title(d)} about status "${d.status}"`, ctx });
  if (!r.sent) {
    throw new ApiError(502, 'send_failed', r.skipped ? 'Email sending is not set up (RESEND_API_KEY is missing).' : `The email could not be sent: ${r.error || 'unknown error'}.`);
  }
  await ref.update({ lastEmail: { status: d.status, at: deps.serverTimestamp(), by: caller.displayName || caller.email || '' } });
  return { ok: true, to: d.email, status: d.status };
}

/** Thank-you receipt after a confirmed donation. Best-effort; never throws. */
export async function sendDonationThanks(sendEmail, id, donation) {
  try {
    const to = donation?.donorEmail;
    if (!to) return { sent: false };
    const at = new Date();
    const date = at.toLocaleString('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    const mail = donationThanks({ donorName: donation.donorName, amount: donation.amount, currency: donation.currency || 'NGN',
      fundTitle: donation.fundTitle, reference: donation.reference, date });
    // Webhook and verify can both confirm the same payment: the key makes Resend send once.
    return await sendEmail({ to, ...mail, idempotencyKey: `donation-thanks/${id}`, tags: [{ name: 'type', value: 'donation_thanks' }] });
  } catch (err) {
    console.error('[email] donation thanks failed:', err?.message || err);
    return { sent: false };
  }
}
