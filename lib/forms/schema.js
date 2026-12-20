// Server-side validation for the public forms. Mirrors firestore.rules so a
// record the server writes would also have been accepted from the browser.
export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

const FORMS = {
  contact: {
    collection: 'contact_messages',
    timeField: 'createdAt',
    status: 'New',
    fields: { fullName: [150, true], email: [200, true], subject: [200, false], message: [5000, true] },
  },
  volunteer: {
    collection: 'volunteers',
    timeField: 'submittedAt',
    status: 'Pending',
    fields: {
      fullName: [150, true], email: [200, true], phone: [40, false], nationality: [100, false], state: [100, false],
      department: [150, false], availability: [150, false], experience: [3000, false],
    },
  },
  partner: {
    collection: 'partners',
    timeField: 'submittedAt',
    status: 'New',
    fields: {
      organization: [200, true], orgType: [100, false], contactPerson: [150, false], email: [200, true], country: [100, false],
      type: [100, false], message: [3000, false], phone: [60, false],
    },
  },
  newsletter: {
    collection: 'newsletter_subscribers',
    timeField: 'createdAt',
    status: 'Subscribed',
    fields: { email: [200, true], source: [40, false] },
  },
};

export function formSpec(name) {
  return Object.prototype.hasOwnProperty.call(FORMS, name) ? FORMS[name] : null;
}

/** Returns { ok: true, data } with only known, trimmed string fields, or { ok: false, field }. */
export function validateForm(name, input) {
  const spec = formSpec(name);
  if (!spec) return { ok: false, field: 'form' };
  const src = input && typeof input === 'object' ? input : {};
  const data = {};
  for (const [key, [max, required]] of Object.entries(spec.fields)) {
    const raw = src[key];
    if (raw !== undefined && raw !== null && typeof raw !== 'string') return { ok: false, field: key };
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (required && !value) return { ok: false, field: key };
    if (value.length > max) return { ok: false, field: key };
    if (value) data[key] = value;
  }
  if (data.email) {
    data.email = data.email.toLowerCase();
    if (!EMAIL_RE.test(data.email)) return { ok: false, field: 'email' };
  }
  return { ok: true, data };
}
