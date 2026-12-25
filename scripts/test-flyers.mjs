// Quote flyers: dates, words exactly as typed, highlights, captions and remembered speakers.
import assert from 'node:assert/strict';
import { dateLine, hijriDay, ordinal, ramadanDay } from '../lib/flyers/dates.js';
import { fit, headingFont, isArabic, parse, plain, FONTS } from '../lib/flyers/text.js';
import { captionFor, peopleFrom, sameOrigin, PEOPLE } from '../lib/flyers/people.js';
import { DESIGNS, SIZES, designOf } from '../lib/flyers/designs.js';

let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log(`✓ ${name}`); };

t('dates match the foundation\'s earlier flyers', () => {
    assert.equal(dateLine('2026-04-10'), '22nd Shawwal, 1447 | 10th April, 2026');
    assert.equal(dateLine('2026-03-01'), '12th Ramadan, 1447 | 1st March, 2026');
    assert.equal(dateLine(''), '');
    assert.match(dateLine('2026-04-10', { arabic: true }), /شوال/);
});
t('the Hijri date can move by a day, over a month end too', () => {
    assert.equal(hijriDay('2026-04-10', -1), '21st Shawwal');
    assert.equal(ramadanDay('2026-03-01'), 12);
    assert.equal(ramadanDay('2026-03-01', 1), 13);
    assert.equal(ramadanDay('2026-04-10'), 0);
    assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 30].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '30th']);
});
t('words stay exactly as typed and only the stars go', () => {
    const quote = 'Duk wanda bai jin raɗaɗi akan ƙasashen musulmi, to *ya binciki imanin shi.*';
    const words = parse(quote)[0];
    assert.equal(words.map((w) => w.map((p) => p.t).join('')).join(' '), plain(quote));
    assert.equal(words.filter((w) => w.some((p) => p.hi)).length, 4);
    assert.equal(plain('5 * 3 and a lone * star'), '5 * 3 and a lone * star');
    assert.equal(parse('one\n\ntwo').length, 2);
});
t('Arabic marks are kept and a highlight covers whole joined words', () => {
    const quote = 'تَقَبَّلَ *الله* مِنَّا';
    const words = parse(quote)[0];
    assert.equal(words.map((w) => w[0].t).join(' '), plain(quote));
    assert.deepEqual(parse('ال*له* منا')[0].map((w) => w.length), [1, 1]);
});
t('one ﷺ does not turn a Hausa quote round', () => {
    assert.equal(isArabic('Manzon Allah ﷺ shine shugaban arifai'), false);
    assert.equal(isArabic('تقبل الله منا'), true);
});
t('names with Hausa letters use a font that has them', () => {
    assert.equal(headingFont('Sheikh Ɗan Ƙaura').family, FONTS.lato);
    assert.equal(headingFont('Sheikh Goni Dr. Muneer Ja’afar Katsina').family, FONTS.agency);
});
t('words that cannot fit are reported, never cut', () => {
    const ctx = { font: '', measureText(s) { return { width: s.length * parseInt(this.font.split(' ')[1], 10) * 0.5 }; } };
    const box = { w: 500, h: 300, max: 60, min: 26, style: { family: 'x', lh: 1.3 } };
    assert.equal(fit(ctx, 'Short words', box).fits, true);
    const long = fit(ctx, 'many words '.repeat(200), box);
    assert.equal(long.fits, false);
    assert.equal(long.lines.reduce((n, l) => n + l.words.length, 0), 400);
});
t('captions carry the words, the name and no stars', () => {
    const c = captionFor({ quote: '*Ya Rabb*, forgive us', second: '', name: 'Sheikh', dateLine: 'x', ramadan: true });
    assert.ok(c.startsWith('Ya Rabb, forgive us\n\nSheikh\nx') && c.includes('#Ramadan ') && !c.includes('*'));
});
t('earlier speakers and their pictures are offered again, once', () => {
    const url = 'https://firebasestorage.googleapis.com/a.png';
    const list = peopleFrom([{ flyer: { name: 'Sheikh A', photoUrl: url } }, { flyer: { name: 'sheikh a', photoUrl: url } }, { flyer: { name: PEOPLE[0].name.replace('’', "'"), photoUrl: '' } }, {}]);
    assert.equal(list.length, 2);
    assert.deepEqual(list[1].photos, [url]);
    assert.ok(sameOrigin(url).startsWith('/_next/image?'));
    assert.equal(sameOrigin('/images/x.webp'), '/images/x.webp');
});
t('designs are listed once each, with a safe default', () => {
    assert.equal(new Set(DESIGNS.map((d) => d.id)).size, DESIGNS.length);
    assert.equal(designOf('gone').id, DESIGNS[0].id);
    assert.equal(designOf('night1448', 'ramadan').kind, 'ramadan'); // flyers saved with an earlier design still open
    assert.deepEqual(designOf('weekly').modes.map((m) => m.id), ['light', 'dark']);
    assert.ok(DESIGNS.some((d) => d.kind === 'ramadan') && Object.values(SIZES).every((s) => s.w === 1080));
});
console.log(`\n${passed} flyer tests passed`);
