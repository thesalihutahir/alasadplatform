// The date line on a flyer: "22nd Shawwal, 1447 | 10th April, 2026", or the same in Arabic.
// The Hijri date follows the Umm al-Qura calendar. Sightings in Nigeria can differ by a day, so it can be moved by one.

const MONTHS = ['Muharram', 'Safar', "Rabi'ul Awwal", "Rabi'ul Thani", 'Jumadal Ula', 'Jumadal Akhirah', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhul Qa'adah", 'Dhul Hijjah'];
const MONTHS_AR = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];

/** iso: "2026-04-10". shift: -1, 0 or 1 day. */
export function hijri(iso, shift = 0) {
    const [y, m, d] = String(iso || '').split('-').map(Number);
    if (!y || !m || !d) return null;
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' })
        .formatToParts(new Date(Date.UTC(y, m - 1, d + shift)));
    const get = (t) => parseInt(parts.find((p) => p.type === t)?.value, 10);
    return { day: get('day'), month: get('month'), year: get('year') };
}
/** "16th Rajab" */
export const hijriDay = (iso, shift = 0) => { const h = hijri(iso, shift); return h ? `${ordinal(h.day)} ${MONTHS[h.month - 1]}` : ''; };
export const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;

export function dateLine(iso, { shift = 0, arabic = false } = {}) {
    const h = hijri(iso, shift);
    if (!h) return '';
    const date = new Date(`${iso}T00:00:00Z`);
    if (arabic) {
        const n = (v) => new Intl.NumberFormat('ar-EG', { useGrouping: false }).format(v);
        const g = new Intl.DateTimeFormat('ar-EG', { month: 'long', timeZone: 'UTC' }).format(date);
        return `${n(h.day)} ${MONTHS_AR[h.month - 1]} ${n(h.year)} هـ | ${n(date.getUTCDate())} ${g} ${n(date.getUTCFullYear())} م`;
    }
    const month = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(date);
    return `${ordinal(h.day)} ${MONTHS[h.month - 1]}, ${h.year} | ${ordinal(date.getUTCDate())} ${month}, ${date.getUTCFullYear()}`;
}
/** 1 to 30 when the date is in Ramadan, otherwise 0. */
export const ramadanDay = (iso, shift = 0) => { const h = hijri(iso, shift); return h?.month === 9 ? h.day : 0; };
