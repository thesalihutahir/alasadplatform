import { emailConfig } from './config';

/**
 * Sends one email through the Resend REST API (no SDK, so nothing extra to bundle).
 * Never throws: returns { sent, id?, skipped?, error? } so a mail problem can't break a form.
 */
export async function sendEmail({ to, subject, html, text, replyTo, headers, tags, idempotencyKey }, { fetchImpl = fetch } = {}) {
  const cfg = emailConfig();
  if (!cfg.apiKey) {
    console.warn(`[email] RESEND_API_KEY not set; skipped "${subject}"`);
    return { sent: false, skipped: true };
  }
  try {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: cfg.from,
        to: Array.isArray(to) ? to : [to],
        subject,
        html,
        text,
        reply_to: replyTo || cfg.replyTo,
        ...(headers ? { headers } : {}),
        ...(tags ? { tags } : {}),
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error(`[email] Resend refused "${subject}": ${res.status} ${body?.message || ''}`);
      return { sent: false, error: body?.message || `HTTP ${res.status}` };
    }
    return { sent: true, id: body?.id };
  } catch (err) {
    console.error(`[email] send failed "${subject}":`, err?.message || err);
    return { sent: false, error: 'network' };
  }
}

/**
 * Sends up to 100 emails in one Resend call (POST /emails/batch). Never throws.
 * Each email: { to, subject, html, text, headers?, tags? }. Returns { sent, ids?, error?, status? }.
 */
export async function sendBatch(emails, { idempotencyKey, fetchImpl = fetch } = {}) {
  const cfg = emailConfig();
  if (!cfg.apiKey) return { sent: false, skipped: true, error: 'not_configured' };
  if (!emails.length) return { sent: true, ids: [] };
  try {
    const res = await fetchImpl('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify(emails.slice(0, 100).map((m) => ({
        from: cfg.from,
        to: Array.isArray(m.to) ? m.to : [m.to],
        subject: m.subject,
        html: m.html,
        text: m.text,
        reply_to: m.replyTo || cfg.replyTo,
        ...(m.headers ? { headers: m.headers } : {}),
        ...(m.tags ? { tags: m.tags } : {}),
      }))),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error(`[email] Resend refused a batch of ${emails.length}: ${res.status} ${body?.message || ''}`);
      return { sent: false, status: res.status, error: body?.message || `HTTP ${res.status}` };
    }
    return { sent: true, ids: (body?.data || []).map((d) => d.id) };
  } catch (err) {
    console.error('[email] batch send failed:', err?.message || err);
    return { sent: false, error: 'network' };
  }
}
