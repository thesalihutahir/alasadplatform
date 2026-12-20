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
