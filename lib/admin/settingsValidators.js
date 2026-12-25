import { ValidationError } from './sanitize';
import { ABOUT_LANGS, ABOUT_LIMITS as L } from '../aboutContent';
import { CHAIRMAN_LIMITS as CL } from '../chairmanContent';

const URL_RE = /^https?:\/\/[^\s]+$/i;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

const str = (v) => (typeof v === 'string' ? v.trim() : v);
function needUrl(d, key, label) {
  if (d[key] && !URL_RE.test(str(d[key]))) throw new ValidationError(`${label} must be a full web address starting with https://`);
}

/** Extra checks for specific settings documents. Throws ValidationError. */
const okLink = (v) => !v || /^\/(?!\/)[^\s]*$/.test(String(v).trim()) || URL_RE.test(String(v).trim());

export const SETTINGS_VALIDATORS = {
  homepage(d) {
    if (d.hero) {
      if (d.hero.headline && String(d.hero.headline).length > 160) throw new ValidationError('The hero headline is too long (160 characters maximum).');
      for (const k of ['headlineAr', 'headlineHa']) {
        if (d.hero[k] && String(d.hero[k]).length > 160) throw new ValidationError('A translated headline is too long (160 characters maximum).');
      }
      if (d.hero.subtext && String(d.hero.subtext).length > 400) throw new ValidationError('The hero text is too long (400 characters maximum).');
      if (!okLink(d.hero.primaryButtonLink)) throw new ValidationError('The hero button link must start with / or https://');
    }
    if (d.ticker) {
      if (d.ticker.text && String(d.ticker.text).length > 200) throw new ValidationError('The announcement text is too long (200 characters maximum).');
      if (!okLink(d.ticker.link)) throw new ValidationError('The announcement link must start with / or https://');
    }
  },
  contact_info(d) {
    if (d.email && !EMAIL_RE.test(str(d.email))) throw new ValidationError('Enter a valid contact email address.');
    ['facebook', 'twitter', 'instagram', 'youtube', 'tiktok'].forEach((k) => needUrl(d, k, k[0].toUpperCase() + k.slice(1)));
    for (const k of ['mapLatitude', 'mapLongitude']) {
      if (d[k] !== '' && d[k] != null && !Number.isFinite(Number(d[k]))) throw new ValidationError('Map coordinates must be numbers.');
    }
    if (d.mapLatitude !== '' && d.mapLatitude != null && Math.abs(Number(d.mapLatitude)) > 90) throw new ValidationError('Latitude must be between -90 and 90.');
    if (d.mapLongitude !== '' && d.mapLongitude != null && Math.abs(Number(d.mapLongitude)) > 180) throw new ValidationError('Longitude must be between -180 and 180.');
  },
  integrations(d) {
    if (d.gaMeasurementId && !/^G-[A-Z0-9]{6,14}$/.test(str(d.gaMeasurementId))) throw new ValidationError('Google Analytics IDs look like G-XXXXXXXXXX.');
    if (d.metaPixelId && !/^\d{8,20}$/.test(str(d.metaPixelId))) throw new ValidationError('A Meta Pixel ID is a number of 8 to 20 digits.');
  },
  about(d) {
    const tooLong = (v, max, label) => { if (v != null && String(v).length > max) throw new ValidationError(`${label} is too long (${max} characters maximum).`); };
    tooLong(d.established, L.established, 'Established');
    tooLong(d.location, L.location, 'Location');
    tooLong(d.registration, L.registration, 'Registration number');
    if (d.photos != null) {
      if (!Array.isArray(d.photos) || d.photos.length > L.photos) throw new ValidationError(`Add at most ${L.photos} photos.`);
      d.photos.forEach((p) => { if (!p || !URL_RE.test(String(p.url || ''))) throw new ValidationError('Each photo needs a valid image address.'); tooLong(p.caption, L.caption, 'A photo caption'); });
    }
    for (const { id, label } of ABOUT_LANGS) {
      const v = d[id];
      if (v == null) continue;
      if (typeof v !== 'object' || Array.isArray(v)) throw new ValidationError('Invalid About text.');
      for (const k of ['tagline', 'summary', 'story', 'mission', 'vision', 'closing']) tooLong(v[k], L[k], `${label} ${k}`);
      tooLong(v.established, L.established, `${label} established`);
      tooLong(v.location, L.location, `${label} location`);
      if (v.pillars != null) {
        if (!Array.isArray(v.pillars) || v.pillars.length > L.pillars) throw new ValidationError(`Add at most ${L.pillars} areas of work.`);
        v.pillars.forEach((p) => { tooLong(p?.title, L.pillarTitle, 'An area title'); tooLong(p?.text, L.pillarText, 'An area description'); });
      }
    }
  },
  chairman(d) {
    const tooLong = (v, max, label) => { if (v != null && String(v).length > max) throw new ValidationError(`${label} is too long (${max} characters maximum).`); };
    if (d.photo != null && d.photo !== '' && !URL_RE.test(String(d.photo)) && !/^\/images\/[\w./-]+$/.test(String(d.photo))) throw new ValidationError('The photo must be an uploaded image.');
    tooLong(d.name, CL.name, 'The name');
    tooLong(d.role, CL.role, 'The title');
    tooLong(d.signature, CL.signature, 'The signature');
    for (const { id, label } of ABOUT_LANGS) {
      const v = d[id];
      if (v == null) continue;
      if (typeof v !== 'object' || Array.isArray(v)) throw new ValidationError('Invalid message text.');
      tooLong(v.quote, CL.quote, `${label} highlighted quote`);
      tooLong(v.message, CL.message, `${label} message`);
    }
  },
  partners(d) {
    if (d.items == null) return;
    if (!Array.isArray(d.items) || d.items.length > 60) throw new ValidationError('Add at most 60 partners.');
    d.items.forEach((p) => {
      if (!p || !String(p.name || '').trim()) throw new ValidationError('Each partner needs a name.');
      if (String(p.name).length > 100) throw new ValidationError('A partner name is too long (100 characters maximum).');
      if (p.logo && !URL_RE.test(String(p.logo))) throw new ValidationError('A partner logo must be an uploaded image.');
      if (p.url && !URL_RE.test(String(p.url).trim())) throw new ValidationError('A partner website must start with https://');
      if (p.description && String(p.description).length > 240) throw new ValidationError('A partner description is too long (240 characters maximum).');
    });
  },
  site_status(d) {
    if ('maintenanceMode' in d && typeof d.maintenanceMode !== 'boolean') throw new ValidationError('Invalid maintenance setting.');
    if ('donationsEnabled' in d && typeof d.donationsEnabled !== 'boolean') throw new ValidationError('Invalid donations setting.');
    if (d.maintenanceMessage && String(d.maintenanceMessage).length > 400) throw new ValidationError('The maintenance message is too long.');
  },
};
