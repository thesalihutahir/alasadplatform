import { plain } from './text';

// Speakers who are always offered on the flyer page. Everyone else is remembered from earlier flyers.
export const PEOPLE = [
    { name: 'Sheikh Goni Dr. Muneer Ja’afar Katsina', photos: ['/images/flyers/goni-1-cutout.webp', '/images/chairman/sheikh2.webp'] },
];

const same = (a, b) => a.toLowerCase().replace(/['’`]/g, '') === b.toLowerCase().replace(/['’`]/g, '');

/** The fixed speakers, then names and pictures used on saved flyers (newest first). */
export function peopleFrom(flyers) {
    const list = PEOPLE.map((p) => ({ name: p.name, photos: [...p.photos] }));
    flyers.forEach(({ flyer }) => {
        const name = (flyer?.name || '').trim();
        if (!name) return;
        let who = list.find((p) => same(p.name, name));
        if (!who) list.push(who = { name, photos: [] });
        if (flyer.photoUrl && !who.photos.includes(flyer.photoUrl)) who.photos.push(flyer.photoUrl);
    });
    return list.map((p) => ({ ...p, photos: p.photos.slice(0, 11) }));
}

/** Stored pictures go through the site's own image address, so the browser lets the flyer be downloaded. */
export const sameOrigin = (url) => (/^https?:/.test(url || '') ? `/_next/image?url=${encodeURIComponent(url)}&w=1920&q=75` : url);

/** The text that goes with a post. Hashtags follow the foundation's own posts. */
export function captionFor({ quote, second, name, dateLine, ramadan }) {
    const clean = (t) => plain(t).trim();
    return [clean(quote), clean(second), [name, dateLine].filter(Boolean).join('\n'), `${ramadan ? '#Ramadan #RamadanReflections ' : ''}#AlasadMedia\nwww.alasadfoundation.org`].filter(Boolean).join('\n\n');
}
