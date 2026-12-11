import { ValidationError } from './sanitize';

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
  site_status(d) {
    if ('maintenanceMode' in d && typeof d.maintenanceMode !== 'boolean') throw new ValidationError('Invalid maintenance setting.');
    if ('donationsEnabled' in d && typeof d.donationsEnabled !== 'boolean') throw new ValidationError('Invalid donations setting.');
    if (d.maintenanceMessage && String(d.maintenanceMessage).length > 400) throw new ValidationError('The maintenance message is too long.');
  },
};
