import { ORG_NAME, SITE_URL, emailConfig } from './config';

// HTML-escape anything that came from a visitor before it goes into an email.
export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ------------------------------------------------------------------ brand --
// Same colours and fonts as the website. Email apps that block web fonts (Gmail,
// Outlook) fall back to the system fonts at the end of each stack.
const GOLD = '#d17600';
const BROWN = '#432e16';
const BROWN_MID = '#655037';
const SAND = '#F8F6F2';
const LINE = '#eee6da';
const INK = '#3f3a35';
const MUTED = '#8a8178';
const BODY_FONT = "'LatoRegular','Lato',Helvetica,Arial,sans-serif";
const HEAD_FONT = "'AgencyRegular','Agency FB','Arial Narrow',Arial,sans-serif";
const AR_FONT = "'Amiri','Traditional Arabic','Times New Roman',serif";
const CAC = 'CAC/IT/8168079';

const ASSET = `${SITE_URL}/email`;
const LOGO = { src: `${ASSET}/logo.png`, width: 240, height: 32 }; // 720×96 file, shown at 1/3 for sharp phones
const LION = { src: `${ASSET}/lion-gold-centred.png`, width: 38, height: 45 }; // space on the right keeps the lion centred to the eye

const FONTS = `@font-face{font-family:'AgencyRegular';src:url('${SITE_URL}/fonts/AgencyRegular.woff2') format('woff2');}
@font-face{font-family:'LatoRegular';font-weight:400;src:url('${SITE_URL}/fonts/Lato-Regular.woff2') format('woff2');}
@font-face{font-family:'LatoRegular';font-weight:700;src:url('${SITE_URL}/fonts/Lato-Bold.woff2') format('woff2');}
@font-face{font-family:'Amiri';src:url('${SITE_URL}/fonts/Amiri-Regular.woff2') format('woff2');}`;

const CSS = `${FONTS}
body{margin:0;padding:0;-webkit-text-size-adjust:100%;}
a{color:${GOLD};}
.aef-body p{margin:0 0 14px;}
@media (max-width:480px){
 .aef-pad{padding-left:22px!important;padding-right:22px!important;}
 .aef-hero-title{font-size:23px!important;}
 .aef-h1{font-size:19px!important;}
 .aef-amount{font-size:30px!important;}
 .aef-k,.aef-v{display:block!important;width:auto!important;}
 .aef-k{padding-bottom:2px!important;}
 .aef-logo{width:200px!important;}
 .aef-sign{display:block!important;width:auto!important;}
 .aef-sign-ar{padding-top:10px!important;text-align:right!important;}
 .aef-outer{padding:12px 8px 24px!important;}
}`;

/**
 * Shared branded layout. Everything passed in is trusted HTML built by the helpers below.
 *   hero: { eyebrow, title, sub } adds the dark brown band under the logo.
 *   footerExtra: why the reader got this email (and the unsubscribe link for the newsletter).
 */
export function layout({ preheader = '', hero = null, body, footerExtra = '' }) {
  const { postalAddress } = emailConfig();
  const heroHtml = hero ? `
<tr><td class="aef-pad" style="background:${BROWN};padding:30px 32px 32px;">
  ${hero.eyebrow ? `<div style="font-family:${BODY_FONT};font-size:11px;font-weight:700;letter-spacing:2.4px;text-transform:uppercase;color:${GOLD};margin:0 0 8px;">${esc(hero.eyebrow)}</div>` : ''}
  <div class="aef-hero-title" style="font-family:${HEAD_FONT};font-size:26px;line-height:1.1;color:#ffffff;margin:0;">${esc(hero.title)}</div>
  ${hero.sub ? `<div style="font-family:${BODY_FONT};font-size:14px;line-height:1.6;color:#d9cfc2;margin:10px 0 0;">${esc(hero.sub)}</div>` : ''}
</td></tr>` : '';

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${esc(ORG_NAME)}</title><style>${CSS}</style></head>
<body style="margin:0;padding:0;background:${SAND};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SAND};"><tr><td align="center" class="aef-outer" style="padding:28px 12px 36px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid ${LINE};border-radius:20px;overflow:hidden;">
<tr><td style="height:4px;line-height:4px;font-size:0;background:${GOLD};">&nbsp;</td></tr>
<tr><td class="aef-pad" align="right" style="padding:22px 32px 20px;background:#ffffff;">
  <a href="${SITE_URL}" style="display:inline-block;text-decoration:none;"><img src="${LOGO.src}" width="${LOGO.width}" height="${LOGO.height}" alt="${esc(ORG_NAME)}" class="aef-logo" style="display:block;border:0;width:${LOGO.width}px;max-width:100%;height:auto;"></a>
</td></tr>${heroHtml}
<tr><td class="aef-pad aef-body" style="padding:30px 32px 10px;font-family:${BODY_FONT};font-size:15px;line-height:1.65;color:${INK};">${body}</td></tr>
<tr><td class="aef-pad" style="padding:6px 32px 30px;font-family:${BODY_FONT};">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-top:1px solid ${LINE};"><tr><td class="aef-sign" style="padding-top:18px;">
    <div style="font-size:14px;color:${INK};">Jazakumullahu khairan,</div>
    <div style="font-size:14px;font-weight:700;color:${BROWN};margin-top:2px;">The Al-Asad team</div>
  </td><td class="aef-sign aef-sign-ar" align="right" valign="bottom" style="padding-top:18px;font-family:${AR_FONT};font-size:19px;color:${GOLD};direction:rtl;" dir="rtl" lang="ar">مؤسسة الأسد التعليمية</td></tr></table>
</td></tr>
<tr><td class="aef-pad" align="center" style="background:${BROWN};padding:26px 32px 28px;font-family:${BODY_FONT};">
  <img src="${LION.src}" width="${LION.width}" height="${LION.height}" alt="" style="display:block;border:0;margin:0 auto 12px;">
  <div style="font-size:13px;line-height:1.6;">
    <a href="${SITE_URL}" style="color:#f3e9dc;text-decoration:none;font-weight:700;">Website</a><span style="color:${BROWN_MID};">&nbsp;&nbsp;·&nbsp;&nbsp;</span><a href="${SITE_URL}/media" style="color:#f3e9dc;text-decoration:none;font-weight:700;">Media</a><span style="color:${BROWN_MID};">&nbsp;&nbsp;·&nbsp;&nbsp;</span><a href="${SITE_URL}/get-involved" style="color:#f3e9dc;text-decoration:none;font-weight:700;">Get involved</a><span style="color:${BROWN_MID};">&nbsp;&nbsp;·&nbsp;&nbsp;</span><a href="${SITE_URL}/contact" style="color:#f3e9dc;text-decoration:none;font-weight:700;">Contact</a>
  </div>
  ${footerExtra ? `<div style="font-size:12px;line-height:1.6;color:#bfb2a2;margin-top:14px;">${footerExtra}</div>` : ''}
  <div style="font-size:11px;line-height:1.6;color:#9c8d7b;margin-top:14px;">${esc(ORG_NAME)} · ${CAC}${postalAddress ? `<br>${esc(postalAddress)}` : ''}</div>
</td></tr>
</table></td></tr></table></body></html>`;
}

// ---------------------------------------------------------------- helpers --

const p = (html) => `<p style="margin:0 0 14px;">${html}</p>`;
const h = (text) => `<h1 class="aef-h1" style="margin:0 0 14px;font-family:${HEAD_FONT};font-weight:400;font-size:21px;line-height:1.1;color:${BROWN};">${esc(text)}</h1>`;
const small = (html) => `<p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:${MUTED};">${html}</p>`;
const button = (href, label) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 24px;"><tr><td style="background:${GOLD};border-radius:999px;">
<a href="${esc(href)}" style="display:inline-block;padding:13px 26px;font-family:${BODY_FONT};font-size:14px;font-weight:700;letter-spacing:.3px;color:#ffffff;text-decoration:none;border-radius:999px;">${esc(label)}&nbsp;&rarr;</a></td></tr></table>`;

/** A sand box of label/value rows (values are escaped; line breaks kept). */
const rows = (pairs, title = '') => {
  const list = pairs.filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '');
  if (!list.length) return '';
  return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:${SAND};border:1px solid ${LINE};border-radius:14px;margin:6px 0 20px;">
<tr><td style="padding:16px 18px 6px;">${title ? `<div style="font-size:11px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:${GOLD};margin:0 0 8px;">${esc(title)}</div>` : ''}
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="font-size:14px;line-height:1.55;">${list.map(([k, v]) =>
    `<tr><td class="aef-k" valign="top" style="padding:0 0 10px;width:34%;color:${MUTED};font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;">${esc(k)}</td><td class="aef-v" valign="top" style="padding:0 0 10px;color:${INK};white-space:pre-wrap;word-break:break-word;" dir="auto">${esc(v)}</td></tr>`).join('')}</table>
</td></tr></table>`;
};

/** A highlighted status pill line, e.g. "Approved". */
const status = (label, tone = 'gold') => {
  const c = { gold: [GOLD, '#fff4e6'], green: ['#1f7a4d', '#e9f6ef'], grey: ['#6b625a', '#f1ede7'] }[tone];
  return `<p style="margin:0 0 16px;"><span style="display:inline-block;padding:6px 14px;border-radius:999px;background:${c[1]};color:${c[0]};font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">${esc(label)}</span></p>`;
};

const textRows = (pairs) => pairs.filter(([, v]) => v && String(v).trim()).map(([k, v]) => `${k}: ${v}`).join('\n');
const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || 'there';
const signOff = `\n\nJazakumullahu khairan,\nThe Al-Asad team\n${ORG_NAME}\n${SITE_URL}`;
const paras = (text) => String(text || '').trim().split(/\n{2,}/).filter(Boolean).map((t) => p(esc(t).replace(/\n/g, '<br>'))).join('');

// ----------------------------------------------------------- visitor emails --

export function contactAck({ fullName, subject, message }) {
  return {
    subject: 'We received your message',
    html: layout({
      preheader: 'Thank you for contacting Al-Asad Education Foundation.',
      hero: { eyebrow: 'Message received', title: `Thank you, ${firstName(fullName)}`, sub: 'A member of our team will reply as soon as possible, usually within a few working days.' },
      body: p('Assalamu alaikum. We have received your message and it is now with our team. You do not need to send it again.') +
        rows([['Subject', subject], ['Message', message]], 'What you sent') +
        small('Need to add something? Simply reply to this email.'),
      footerExtra: 'You received this because you sent us a message on our website.',
    }),
    text: `Thank you, ${firstName(fullName)}.\n\nWe have received your message and will reply as soon as possible.\n\n${textRows([['Subject', subject], ['Message', message]])}${signOff}`,
  };
}

export function volunteerAck({ fullName, department }) {
  return {
    subject: 'Your volunteer application was received',
    html: layout({
      preheader: 'Jazakumullahu khairan for offering your time.',
      hero: { eyebrow: 'Volunteer application', title: `Jazakumullahu khairan, ${firstName(fullName)}`, sub: 'Thank you for offering your time and skills.' },
      body: p(`We have received your application to volunteer${department ? ` with our <strong>${esc(department)}</strong> team` : ''}. We read every application and will contact you about the next steps.`) +
        small('If you need to update anything, simply reply to this email.'),
      footerExtra: 'You received this because you applied to volunteer on our website.',
    }),
    text: `Jazakumullahu khairan, ${firstName(fullName)}.\n\nThank you for applying to volunteer${department ? ` with our ${department} team` : ''}. We read every application and will contact you about the next steps.${signOff}`,
  };
}

export function partnerAck({ organization, contactPerson, type }) {
  return {
    subject: 'Thank you for your partnership inquiry',
    html: layout({
      preheader: 'We have received your partnership inquiry.',
      hero: { eyebrow: 'Partnership inquiry', title: `Thank you, ${firstName(contactPerson || organization)}`, sub: 'We are grateful for your interest in working with us.' },
      body: p(`We have received the partnership inquiry from <strong>${esc(organization)}</strong>${type ? ` (${esc(type)})` : ''}. Our team will review it and get back to you shortly.`) +
        small('You can reply to this email with any documents or further details.'),
      footerExtra: 'You received this because you sent a partnership inquiry on our website.',
    }),
    text: `Thank you.\n\nWe have received the partnership inquiry from ${organization}${type ? ` (${type})` : ''}. Our team will review it and get back to you shortly.${signOff}`,
  };
}

const unsubscribeNote = (url) => `You are receiving this because you subscribed on alasadfoundation.org.<br><a href="${esc(url)}" style="color:#f3e9dc;">Unsubscribe</a> at any time with one click.`;

export function newsletterWelcome({ unsubscribeUrl }) {
  return {
    subject: 'Welcome to the Al-Asad newsletter',
    html: layout({
      preheader: 'You will now receive updates from Al-Asad Education Foundation.',
      hero: { eyebrow: 'Newsletter', title: 'Welcome, and jazakumullahu khairan', sub: 'You are now subscribed to updates from Al-Asad Education Foundation.' },
      body: p('From now on you will hear from us when there is something worth sharing:') +
        `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 6px;">${[
          ['New lectures and Tafseer', 'Audio, video and podcasts in Hausa, Arabic and English.'],
          ['Articles and eBooks', 'Reading from our scholars and researchers.'],
          ['Programmes and events', 'Halaqat, Ramadan activities and community work.'],
          ['Ways to help', 'Volunteering, partnerships and donations.'],
        ].map(([t, d]) => `<tr><td valign="top" style="width:18px;padding:4px 0 10px;"><div style="width:8px;height:8px;border-radius:8px;background:${GOLD};margin-top:7px;"></div></td><td style="padding:0 0 10px;font-size:14px;line-height:1.55;"><strong style="color:${BROWN};">${t}</strong><br><span style="color:${MUTED};">${d}</span></td></tr>`).join('')}</table>` +
        button(`${SITE_URL}/media`, 'Explore our media library'),
      footerExtra: unsubscribeNote(unsubscribeUrl),
    }),
    text: `Welcome!\n\nYou are now subscribed to updates from ${ORG_NAME}: new lectures, articles, programmes and ways to help.\nExplore: ${SITE_URL}/media${signOff}\n\nUnsubscribe: ${unsubscribeUrl}`,
  };
}

/**
 * A newsletter issue sent from Admin › Subscribers.
 * items: [{ kind, title, url, image?, meta? }] (e.g. a new lecture or article), all optional.
 */
export function newsletterIssue({ subject, preheader = '', eyebrow = 'Newsletter', title, intro = '', items = [], cta = null, unsubscribeUrl }) {
  const cards = items.filter((i) => i && i.title && i.url).slice(0, 6).map((i) => `
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border:1px solid ${LINE};border-radius:14px;margin:0 0 12px;"><tr>
${i.image ? `<td width="96" valign="top" style="padding:12px 0 12px 12px;"><a href="${esc(i.url)}"><img src="${esc(i.image)}" width="84" height="84" alt="" style="display:block;width:84px;height:84px;object-fit:cover;border-radius:10px;border:0;"></a></td>` : ''}
<td valign="middle" style="padding:12px 14px;">
  ${i.kind ? `<div style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${GOLD};">${esc(i.kind)}</div>` : ''}
  <a href="${esc(i.url)}" style="display:block;font-size:15px;line-height:1.35;font-weight:700;color:${BROWN};text-decoration:none;margin-top:2px;" dir="auto">${esc(i.title)}</a>
  ${i.meta ? `<div style="font-size:12px;color:${MUTED};margin-top:3px;" dir="auto">${esc(i.meta)}</div>` : ''}
</td></tr></table>`).join('');
  return {
    subject,
    html: layout({
      preheader: preheader || subject,
      hero: { eyebrow, title: title || subject },
      body: paras(intro) + (cards ? `<div style="margin:6px 0 8px;">${cards}</div>` : '') + (cta?.url ? button(cta.url, cta.label || 'Read more') : ''),
      footerExtra: unsubscribeNote(unsubscribeUrl),
    }),
    text: `${title || subject}\n\n${String(intro || '').trim()}\n\n${items.filter((i) => i?.title && i?.url).map((i) => `- ${i.title}: ${i.url}`).join('\n')}${cta?.url ? `\n\n${cta.label || 'Read more'}: ${cta.url}` : ''}${signOff}\n\nUnsubscribe: ${unsubscribeUrl}`,
  };
}

/** Sent when an admin approves or declines a volunteer application. */
export function volunteerStatus({ fullName, department, status: s, note = '' }) {
  const ok = s === 'Approved';
  return {
    subject: ok ? 'Your volunteer application was approved' : 'An update on your volunteer application',
    html: layout({
      preheader: ok ? 'Welcome to the Al-Asad volunteer team.' : 'Thank you for your interest in volunteering with us.',
      hero: { eyebrow: 'Volunteer application', title: ok ? `Welcome to the team, ${firstName(fullName)}` : `Thank you, ${firstName(fullName)}` },
      body: status(ok ? 'Approved' : 'Not this time', ok ? 'green' : 'grey') +
        (ok
          ? p(`Assalamu alaikum. We are pleased to tell you that your application to volunteer${department ? ` with our <strong>${esc(department)}</strong> team` : ''} has been approved. A coordinator will contact you shortly with the next steps.`)
          : p(`Assalamu alaikum. Thank you for applying to volunteer${department ? ` with our <strong>${esc(department)}</strong> team` : ''}. We are not able to take your application forward at this time, but we are grateful for your offer and hope you will stay connected with our work.`)) +
        (note ? rows([['Note from our team', note]]) : '') +
        small('Questions? Simply reply to this email.'),
      footerExtra: 'You received this because you applied to volunteer on our website.',
    }),
    text: `${ok ? `Welcome to the team, ${firstName(fullName)}.` : `Thank you, ${firstName(fullName)}.`}\n\n${ok ? 'Your volunteer application has been approved. A coordinator will contact you shortly with the next steps.' : 'We are not able to take your volunteer application forward at this time, but we are grateful for your offer.'}${note ? `\n\nNote from our team: ${note}` : ''}${signOff}`,
  };
}

/** Sent when an admin moves a partnership inquiry to Contacted, Partnered or Declined. */
export function partnerStatus({ organization, contactPerson, status: s, note = '' }) {
  const copy = {
    Contacted: ['We are reviewing your inquiry', 'In review', 'gold', `Our team has started reviewing the partnership inquiry from <strong>${esc(organization)}</strong>. We will be in touch to discuss it further.`],
    Partnered: ['Welcome, partner', 'Partnership confirmed', 'green', `We are delighted to confirm our partnership with <strong>${esc(organization)}</strong>. Jazakumullahu khairan for your trust. Our team will share the next steps with you.`],
    Declined: ['Thank you for reaching out', 'Not this time', 'grey', `Thank you for the partnership inquiry from <strong>${esc(organization)}</strong>. After careful review we are not able to take it forward at this time. We truly appreciate your interest and hope to stay in touch.`],
  }[s] || ['An update on your inquiry', s || 'Update', 'gold', `There is an update on the partnership inquiry from <strong>${esc(organization)}</strong>.`];
  return {
    subject: s === 'Partnered' ? 'Our partnership is confirmed' : 'An update on your partnership inquiry',
    html: layout({
      preheader: `Partnership inquiry: ${copy[1]}`,
      hero: { eyebrow: 'Partnership inquiry', title: copy[0] },
      body: p(`Assalamu alaikum${contactPerson ? ` ${esc(firstName(contactPerson))}` : ''},`) + status(copy[1], copy[2]) + p(copy[3]) +
        (note ? rows([['Note from our team', note]]) : '') + small('You can reply to this email at any time.'),
      footerExtra: 'You received this because you sent a partnership inquiry on our website.',
    }),
    text: `${copy[0]}\n\n${copy[3].replace(/<[^>]+>/g, '')}${note ? `\n\nNote from our team: ${note}` : ''}${signOff}`,
  };
}

/** Thank-you and receipt after a confirmed online donation. */
export function donationThanks({ donorName, amount, currency = 'NGN', fundTitle, reference, date }) {
  const money = `${currency === 'NGN' ? '₦' : `${currency} `}${Number(amount || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
  const name = donorName && donorName !== 'Anonymous' ? firstName(donorName) : '';
  return {
    subject: `Thank you for your donation of ${money}`,
    html: layout({
      preheader: `Your donation of ${money} has been received.`,
      hero: { eyebrow: 'Donation received', title: name ? `Jazakumullahu khairan, ${name}` : 'Jazakumullahu khairan', sub: 'May Allah accept it from you and reward you abundantly.' },
      body: `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 18px;"><tr><td align="center" style="padding:18px;border:1px solid ${LINE};border-radius:14px;">
<div style="font-size:11px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:${MUTED};">Amount</div>
<div class="aef-amount" style="font-family:${HEAD_FONT};font-size:34px;line-height:1.1;color:${GOLD};margin-top:4px;">${esc(money)}</div>
${fundTitle ? `<div style="font-size:14px;color:${BROWN};font-weight:700;margin-top:4px;">${esc(fundTitle)}</div>` : ''}
</td></tr></table>` +
        rows([['Reference', reference], ['Date', date], ['Paid with', 'Paystack']], 'Receipt') +
        p('Your gift supports Qur’anic education, da’wah and community support in Katsina and beyond.') +
        small('Please keep this email as your receipt. If anything looks wrong, reply with your reference and we will help.'),
      footerExtra: 'You received this because you made a donation on our website.',
    }),
    text: `Jazakumullahu khairan${name ? `, ${name}` : ''}.\n\nWe have received your donation.\n\n${textRows([['Amount', money], ['Fund', fundTitle], ['Reference', reference], ['Date', date]])}${signOff}`,
  };
}

// ------------------------------------------------------------- admin emails --

export function adminInvite({ displayName, link }) {
  return {
    subject: 'Your Al-Asad admin invitation',
    html: layout({
      preheader: 'Set your password to access the admin dashboard.',
      hero: { eyebrow: 'Admin invitation', title: `Assalamu alaikum, ${firstName(displayName)}`, sub: 'You have been invited to help manage the Al-Asad website.' },
      body: p('Use the button below to set your password, then sign in to the admin dashboard.') +
        button(link, 'Set my password') +
        small('This link expires after a while. If it no longer works, ask the administrator who invited you to send the invitation again. If you were not expecting this email, you can ignore it.'),
      footerExtra: 'You received this because an administrator invited you to the dashboard.',
    }),
    text: `Assalamu alaikum, ${firstName(displayName)}.\n\nYou have been invited to manage the ${ORG_NAME} website. Set your password here:\n${link}\n\nIf you were not expecting this, ignore this email.`,
  };
}

/** Branded replacement for Firebase's plain password reset email. */
export function passwordReset({ displayName, link }) {
  return {
    subject: 'Reset your Al-Asad admin password',
    html: layout({
      preheader: 'Use this link to choose a new password.',
      hero: { eyebrow: 'Account security', title: 'Reset your password', sub: displayName ? `For ${displayName}` : '' },
      body: p('We received a request to reset the password for your Al-Asad admin account. Choose a new password with the button below.') +
        button(link, 'Choose a new password') +
        small('For your safety this link works only once and expires after one hour. If you did not ask for this, you can ignore this email: your password will not change.'),
      footerExtra: 'You received this because a password reset was requested for your admin account.',
    }),
    text: `Reset your password\n\nChoose a new password here:\n${link}\n\nIf you did not ask for this, ignore this email.`,
  };
}

/** Two-step sign-in code for a Super Admin. */
export function signInCode({ displayName, code }) {
  const big = `<p style="margin:8px 0 18px;font-family:Consolas,Menlo,monospace;font-size:34px;letter-spacing:10px;font-weight:700;color:#432e16;text-align:center">${esc(code)}</p>`;
  return {
    subject: `${code} is your Al-Asad sign-in code`,
    html: layout({
      preheader: 'Enter this code to finish signing in. It works for 10 minutes.',
      hero: { eyebrow: 'Account security', title: 'Your sign-in code', sub: displayName ? `For ${displayName}` : '' },
      body: p('Enter this code on the admin sign-in screen to finish signing in.') + big +
        small('The code works once, for 10 minutes. If you did not just sign in, someone may know your password: change it now and tell the other Super Admins.'),
      footerExtra: 'You received this because two-step sign-in is on for your admin account.',
    }),
    text: `Your Al-Asad sign-in code is ${code}\n\nIt works once, for 10 minutes. If you did not just sign in, change your password now.`,
  };
}

// ------------------------------------------------------------- staff alerts --

const ADMIN = `${SITE_URL}/admin`;
const alert = (title, pairs, path, preheader, eyebrow) => ({
  subject: title,
  html: layout({
    preheader,
    hero: { eyebrow: `Dashboard alert · ${eyebrow}`, title },
    body: rows(pairs, 'Details') + button(`${ADMIN}${path}`, 'Open in the dashboard') + small('Reply to this email to answer the sender directly.'),
    footerExtra: 'Sent to the foundation’s Super Admins.',
  }),
  text: `${title}\n\n${textRows(pairs)}\n\n${ADMIN}${path}`,
});

export const contactAlert = (d) => alert(`New message: ${d.subject || 'General'}`,
  [['From', d.fullName], ['Email', d.email], ['Subject', d.subject], ['Message', d.message]], '/messages', `From ${d.fullName}`, 'Message');

export const volunteerAlert = (d) => alert(`New volunteer application: ${d.fullName}`,
  [['Name', d.fullName], ['Email', d.email], ['Phone', d.phone], ['Country', d.nationality], ['State', d.state],
   ['Department', d.department], ['Availability', d.availability], ['Experience', d.experience]], '/volunteers', d.department || '', 'Volunteer');

export const partnerAlert = (d) => alert(`New partnership inquiry: ${d.organization}`,
  [['Organisation', d.organization], ['Type of organisation', d.orgType], ['Contact person', d.contactPerson], ['Email', d.email],
   ['Phone', d.phone], ['Country', d.country], ['Partnership type', d.type], ['Message', d.message]], '/partners', d.type || '', 'Partnership');
