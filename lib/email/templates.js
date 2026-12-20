import { ORG_NAME, SITE_URL, emailConfig } from './config';

// HTML-escape anything that came from a visitor before it goes into an email.
export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const GOLD = '#d17600';
const BROWN = '#432e16';
const SAND = '#F8F6F2';

/** Shared branded layout. `body` is trusted HTML built by the functions below. */
export function layout({ preheader = '', body, footerExtra = '' }) {
  const { postalAddress } = emailConfig();
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(ORG_NAME)}</title></head>
<body style="margin:0;padding:0;background:${SAND};font-family:Arial,Helvetica,sans-serif;color:#333;">
<span style="display:none!important;opacity:0;max-height:0;overflow:hidden;">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SAND};padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #eee;">
<tr><td style="background:${BROWN};padding:20px 28px;">
<a href="${SITE_URL}" style="color:#ffffff;text-decoration:none;font-size:18px;font-weight:bold;letter-spacing:.5px;">${esc(ORG_NAME)}</a>
</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6;">${body}</td></tr>
<tr><td style="padding:18px 28px;background:${SAND};font-size:12px;line-height:1.5;color:#777;">
${footerExtra}
<p style="margin:0;">${esc(ORG_NAME)}${postalAddress ? ` · ${esc(postalAddress)}` : ''}<br><a href="${SITE_URL}" style="color:${GOLD};">alasadfoundation.org</a></p>
</td></tr></table></td></tr></table></body></html>`;
}

const p = (html) => `<p style="margin:0 0 14px;">${html}</p>`;
const h = (text) => `<h1 style="margin:0 0 16px;font-size:20px;color:${BROWN};">${esc(text)}</h1>`;
const button = (href, label) =>
  `<p style="margin:22px 0;"><a href="${esc(href)}" style="background:${GOLD};color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold;display:inline-block;">${esc(label)}</a></p>`;
const rows = (pairs) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin:8px 0 18px;font-size:14px;">${pairs
    .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
    .map(([k, v]) => `<tr><td style="padding:6px 10px 6px 0;color:#888;vertical-align:top;white-space:nowrap;">${esc(k)}</td><td style="padding:6px 0;white-space:pre-wrap;">${esc(v)}</td></tr>`)
    .join('')}</table>`;
const textRows = (pairs) => pairs.filter(([, v]) => v && String(v).trim()).map(([k, v]) => `${k}: ${v}`).join('\n');

const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || 'there';

// ----------------------------------------------------------- visitor emails --

export function contactAck({ fullName, subject, message }) {
  return {
    subject: 'We received your message',
    html: layout({
      preheader: 'Thank you for contacting Al-Asad Education Foundation.',
      body: h(`Thank you, ${firstName(fullName)}`) +
        p('We have received your message and a member of our team will reply as soon as possible, usually within a few working days.') +
        p('For your records, here is what you sent:') + rows([['Subject', subject], ['Message', message]]) +
        p('Jazakumullahu khairan.'),
    }),
    text: `Thank you, ${firstName(fullName)}.\n\nWe have received your message and will reply as soon as possible.\n\n${textRows([['Subject', subject], ['Message', message]])}\n\nJazakumullahu khairan.\n${ORG_NAME}`,
  };
}

export function volunteerAck({ fullName, department }) {
  return {
    subject: 'Your volunteer application was received',
    html: layout({
      preheader: 'Jazakumullahu khairan for offering your time.',
      body: h(`Jazakumullahu khairan, ${firstName(fullName)}`) +
        p(`Thank you for applying to volunteer${department ? ` with our <strong>${esc(department)}</strong> team` : ''}. We review every application and will contact you about next steps.`) +
        p('If you need to update anything, simply reply to this email.'),
    }),
    text: `Jazakumullahu khairan, ${firstName(fullName)}.\n\nThank you for applying to volunteer${department ? ` with our ${department} team` : ''}. We review every application and will contact you about next steps.\n\n${ORG_NAME}`,
  };
}

export function partnerAck({ organization, contactPerson, type }) {
  return {
    subject: 'Thank you for your partnership inquiry',
    html: layout({
      preheader: 'We have received your partnership inquiry.',
      body: h(`Thank you, ${firstName(contactPerson || organization)}`) +
        p(`We have received the partnership inquiry from <strong>${esc(organization)}</strong>${type ? ` (${esc(type)})` : ''}. Our team will review it and get back to you shortly.`) +
        p('You can reply to this email with any documents or further details.'),
    }),
    text: `Thank you.\n\nWe have received the partnership inquiry from ${organization}${type ? ` (${type})` : ''}. Our team will review it and get back to you shortly.\n\n${ORG_NAME}`,
  };
}

export function newsletterWelcome({ unsubscribeUrl }) {
  return {
    subject: 'Welcome to the Al-Asad newsletter',
    html: layout({
      preheader: 'You will now receive updates from Al-Asad Education Foundation.',
      body: h('Welcome, and jazakumullahu khairan') +
        p('You are now subscribed to updates from Al-Asad Education Foundation: new lectures, articles, programmes and ways to help.') +
        button(`${SITE_URL}/media`, 'Explore our media library'),
      footerExtra: `<p style="margin:0 0 8px;">You received this because you subscribed on our website. <a href="${esc(unsubscribeUrl)}" style="color:#777;">Unsubscribe</a></p>`,
    }),
    text: `Welcome!\n\nYou are now subscribed to updates from ${ORG_NAME}.\nExplore: ${SITE_URL}/media\n\nUnsubscribe: ${unsubscribeUrl}`,
  };
}

export function adminInvite({ displayName, link }) {
  return {
    subject: 'Your Al-Asad admin invitation',
    html: layout({
      preheader: 'Set your password to access the admin dashboard.',
      body: h(`Assalamu alaikum, ${firstName(displayName)}`) +
        p('You have been invited to manage the Al-Asad Education Foundation website. Use the button below to set your password, then sign in.') +
        button(link, 'Set my password') +
        p('<span style="font-size:13px;color:#777;">This link expires after a while. If it no longer works, ask the administrator who invited you to re-send the invitation. If you were not expecting this, you can ignore this email.</span>'),
    }),
    text: `Assalamu alaikum, ${firstName(displayName)}.\n\nYou have been invited to manage the ${ORG_NAME} website. Set your password here:\n${link}\n\nIf you were not expecting this, ignore this email.`,
  };
}

// ------------------------------------------------------------- staff alerts --

const ADMIN = `${SITE_URL}/admin`;
const alert = (title, pairs, path, preheader) => ({
  subject: title,
  html: layout({ preheader, body: h(title) + rows(pairs) + button(`${ADMIN}${path}`, 'Open in the dashboard') }),
  text: `${title}\n\n${textRows(pairs)}\n\n${ADMIN}${path}`,
});

export const contactAlert = (d) => alert(`New message: ${d.subject || 'General'}`,
  [['From', d.fullName], ['Email', d.email], ['Subject', d.subject], ['Message', d.message]], '/messages', `From ${d.fullName}`);

export const volunteerAlert = (d) => alert(`New volunteer application: ${d.fullName}`,
  [['Name', d.fullName], ['Email', d.email], ['Phone', d.phone], ['Country', d.nationality], ['State', d.state],
   ['Department', d.department], ['Availability', d.availability], ['Experience', d.experience]], '/volunteers', d.department || '');

export const partnerAlert = (d) => alert(`New partnership inquiry: ${d.organization}`,
  [['Organisation', d.organization], ['Type of organisation', d.orgType], ['Contact person', d.contactPerson], ['Email', d.email],
   ['Phone', d.phone], ['Country', d.country], ['Partnership type', d.type], ['Message', d.message]], '/partners', d.type || '');
