// Email settings. Everything has a safe default except RESEND_API_KEY:
// without it, emails are skipped (logged) and forms keep working.
export const SITE_URL = 'https://www.alasadfoundation.org';
export const ORG_NAME = 'Al-Asad Education Foundation';

export function emailConfig() {
  const list = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
  return {
    apiKey: process.env.RESEND_API_KEY || '',
    from: process.env.EMAIL_FROM || `${ORG_NAME} <no-reply@alasadfoundation.org>`,
    replyTo: process.env.EMAIL_REPLY_TO || 'contact@alasadfoundation.org',
    // Explicit override only; by default alerts go to the active Super Admins (see recipients.js).
    staffOverride: list(process.env.STAFF_NOTIFY_EMAILS),
    postalAddress: process.env.EMAIL_POSTAL_ADDRESS || '',
  };
}
