// The flyer designs. Each one is a function that draws on a canvas, so the preview, the download and the
// post are the same picture on the website and in the Admin app.
// A new design (for example next year's Ramadan) is one more entry in DESIGNS; the apps need no new version.

import { LOGO, LION, ICONS } from './art';
import { drawText, fit, quoteStyle, headingFont, isArabic, FONTS } from './text';

const C = { gold: '#d17600', dark: '#432e16', brown: '#655037', sand: '#F8F6F2', white: '#ffffff', night: '#2f200f' };
export const SIZES = {
    square: { label: 'Square', w: 1080, h: 1080, use: 'Facebook, Instagram, website' },
    portrait: { label: 'Portrait', w: 1080, h: 1350, use: 'Instagram' },
    story: { label: 'Status', w: 1080, h: 1920, use: 'WhatsApp Status, stories' },
};
const M = 56; // margin

// ------------------------------------------------------------------ parts ----------
const cache = {};
const path = (d) => (cache[d] ||= new Path2D(d));
function shape(ctx, d, { x, y, scale, color }) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.fillStyle = color; ctx.fill(path(d), 'evenodd'); ctx.restore();
}
/** Lionhead of height h; x, y is the top left of the lion itself. */
const lion = (ctx, x, y, h, color) => shape(ctx, LION.d, { x: x - 1300 * (h / 8760), y: y - 620 * (h / 8760), scale: h / 8760, color });

/** The foundation's leaning block: four slightly hollow sides. */
function slab(ctx, cx, cy, w, h, angle, color, bow = 0.045) {
    const a = w / 2; const b = h / 2; const k = Math.min(w, h) * bow * 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((angle * Math.PI) / 180);
    ctx.beginPath(); ctx.moveTo(-a, -b);
    ctx.quadraticCurveTo(0, -b + k, a, -b); ctx.quadraticCurveTo(a - k, 0, a, b);
    ctx.quadraticCurveTo(0, b - k, -a, b); ctx.quadraticCurveTo(-a + k, 0, -a, -b);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.restore();
}
function box(ctx, x, y, w, h, r, color) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = color; ctx.fill(); }

/** Opening quote marks, 66 heads and tails, drawn so they look the same everywhere. */
function marks(ctx, x, y, h, color, flip) {
    const d = 'M20 44a20 20 0 1 1-20 20C0 34 14 10 38 0l4 8C29 16 21 28 20 44zM70 44a20 20 0 1 1-20 20C50 34 64 10 88 0l4 8C79 16 71 28 70 44z';
    ctx.save(); ctx.translate(x, y); ctx.scale((flip ? -1 : 1) * (h / 84), h / 84); ctx.fillStyle = color; ctx.fill(path(d)); ctx.restore();
}

export const STRIP_H = 118;
/** The contact card: lionhead, accounts and web address on the left, the Arabic logo on the right. */
function contact(ctx, S, tone = 'dark') {
    const [bg, ink, line, inner] = tone === 'dark' ? [C.dark, C.white, C.gold, C.dark] : [C.white, C.dark, C.gold, C.white];
    const w = S.w - M * 2; const y = stripTop(S);
    ctx.fillStyle = bg; ctx.fillRect(M, y, w, STRIP_H);
    lion(ctx, M + 30, y + 20, STRIP_H - 40, ink);
    const x = M + 106;
    Object.values(ICONS).forEach((d, i) => {
        ctx.beginPath(); ctx.arc(x + 15 + i * 36, y + 41, 15, 0, Math.PI * 2); ctx.fillStyle = ink; ctx.fill();
        shape(ctx, d, { x: x + 15 + i * 36 - 8.6, y: y + 41 - 8.6, scale: 17.2 / 24, color: inner });
    });
    ctx.font = `400 23px ${FONTS.agency}`; ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.direction = 'ltr'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('www.alasadfoundation.org', x, y + 92);
    const s = 64 / LOGO.h; const at = { x: M + w - 30 - LOGO.w * s, y: y + (STRIP_H - 64) / 2, scale: s };
    shape(ctx, LOGO.main, { ...at, color: ink }); shape(ctx, LOGO.line, { ...at, color: line });
}
const stripTop = (S) => S.h - STRIP_H - (S.h > 1500 ? 190 : M);

/** Name and date. Returns its height; with draw false it only measures. */
function credit(ctx, d, { x, y, w, color, sub, rule, size = 38, align = 'start' }, draw = true) {
    const name = (d.name || '').trim(); const date = (d.date || '').trim();
    const ar = isArabic(name);
    const f = headingFont(name);
    const style = { ...f, lh: ar ? 1.35 : 1.16 };
    const m = name ? fit(ctx, name, { w, h: size * 2.6, max: size, min: 20, style }) : { height: 0 };
    const top = rule ? 26 : 0;
    const dateStyle = isArabic(date) ? { family: FONTS.tajawal, lh: 1.4 } : { family: FONTS.lato, lh: 1.4 };
    ctx.font = `400 24px ${dateStyle.family}`;
    const when = ctx.measureText(date).width > w ? date.replace(' | ', '\n') : date; // the two calendars on two lines when narrow
    const dh = date ? (when === date ? 38 : 76) : 0;
    const total = top + m.height + dh;
    if (!draw) return total;
    if (rule) { ctx.fillStyle = rule; ctx.fillRect(ar || align === 'right' ? x + w - 150 : x, y, 150, 4); }
    if (name) drawText(ctx, name, { x, y: y + top, w, h: size * 2.6, max: size, min: 20, style, color, align });
    if (date) drawText(ctx, when, { x, y: y + top + m.height + 4, w, h: dh + 6, max: 24, min: 17, color: sub, align, style: dateStyle });
    return total;
}

/** A picture filling a box like "cover", moved and enlarged by the admin. */
function cover(ctx, p, b, d, radius = 0) {
    const s = Math.max(b.w / p.w, b.h / p.h) * (d.zoom || 1);
    const w = p.w * s; const h = p.h * s;
    const x = b.x - (w - b.w) * clamp(0.5 - (d.dx || 0)); const y = b.y - (h - b.h) * clamp((p.cutout ? 0 : p.w > p.h ? 0.5 : 0.08) - (d.dy || 0));
    ctx.save(); ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, radius); ctx.clip();
    if (p.cutout) { ctx.fillStyle = C.gold; ctx.fillRect(b.x, b.y, b.w, b.h); }
    ctx.imageSmoothingQuality = 'high'; ctx.drawImage(p.img, p.x, p.y, p.w, p.h, x, y, w, h); ctx.restore();
}
const clamp = (v) => Math.min(1, Math.max(0, v));

/** A person with the background removed, standing on the bottom of a box. */
function person(ctx, p, b, d) {
    if (!p.cutout) { // a normal photo here gets a frame instead of standing free
        const f = { x: b.x + 90, y: b.y + b.h * 0.12, w: b.w - 180, h: b.h * 0.62 };
        box(ctx, f.x + 14, f.y + 14, f.w, f.h, 34, C.brown); cover(ctx, p, f, d, 34); return;
    }
    const s = Math.min(b.w / p.w, b.h / p.h) * (d.zoom || 1);
    const w = p.w * s; const h = p.h * s;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(p.img, p.x, p.y, p.w, p.h, b.x + (b.w - w) / 2 + (d.dx || 0) * b.w, b.y + b.h - h + (d.dy || 0) * b.h, w, h);
}

/** One or two quotes stacked in a box. The first is larger; the second is its translation. */
function quotes(ctx, d, b, { color, hi, second, max, min = 26, valign = 'middle', align }) {
    const q = d.quote || ''; const t = (d.second || '').trim();
    if (!t) return drawText(ctx, q, { ...b, max: isArabic(q) ? max * 1.12 : max, min, style: quoteStyle(q), color, hiColor: hi, valign, align });
    const gap = 26;
    const up = isArabic(q) ? max * 1.12 : max;
    const one = { w: b.w, h: 1e4, min, style: quoteStyle(q) };
    const two = { w: b.w, h: 1e4, min: min - 2, style: quoteStyle(t) };
    let f1; let f2; let total;
    for (let s = up; s >= min; s -= 1) { // the largest pair that fits together
        f1 = fit(ctx, q, { ...one, max: s }); f2 = fit(ctx, t, { ...two, max: Math.max(min - 2, Math.round(s * (isArabic(t) ? 1 : isArabic(q) ? 0.66 : 0.8))) });
        total = f1.height + gap + f2.height;
        if (total <= b.h) break;
    }
    const y = valign === 'middle' ? b.y + (b.h - total) / 2 : b.y;
    drawText(ctx, q, { ...one, x: b.x, y, h: f1.height + 1, max: f1.size, color, hiColor: hi, align });
    drawText(ctx, t, { ...two, x: b.x, y: y + f1.height + gap, h: f2.height + 1, max: f2.size, color: second, hiColor: hi, align });
    return { fits: total <= b.h && f1.fits && f2.fits, top: y, bottom: y + total, size: Math.min(f1.size, f2.size) };
}

// ------------------------------------------------------------------ weekly ----------
/** White page, the leaning gold block on the right with the speaker in front of it. */
function drawBlock(ctx, S, d, p) {
    const base = stripTop(S);
    const tall = S.h > 1100;
    ctx.fillStyle = C.white; ctx.fillRect(0, 0, S.w, S.h);
    lion(ctx, -170, S.h * 0.3, S.h * 0.62, C.sand);
    const rtl = isArabic(d.quote);
    let q;
    if (tall) { // the quote above, the speaker below
        const cut = base - (S.h > 1500 ? 860 : 560);
        slab(ctx, S.w * 0.62, S.h + 40, 1500, (S.h - cut) * 1.75, -14, C.dark); slab(ctx, S.w * 0.7, S.h + 90, 1500, (S.h - cut) * 1.75, -9, C.gold);
        const top = S.h > 1500 ? 210 : 74;
        marks(ctx, rtl ? S.w - 72 : 72, top, 84, C.gold, rtl);
        q = quotes(ctx, d, { x: 72, y: top + 116, w: S.w - 144, h: cut - top - 100 }, { color: C.dark, hi: C.gold, second: C.brown, max: 76, valign: 'top' });
        if (p) person(ctx, p, { x: 470, y: cut + 50, w: 640, h: S.h - cut - 50 }, d);
        const w = p ? 400 : S.w - 144; const h = credit(ctx, d, { w, rule: true }, false);
        credit(ctx, d, { x: 72, y: base - 50 - h, w, color: C.white, sub: C.white, rule: C.white });
    } else {
        // Arabic reads from the right, so there the whole page is mirrored: words right, speaker left.
        const w = p ? 500 : S.w - 144 - 90;
        const x = rtl ? S.w - 72 - w : 72;
        const side = (cx, cy, sw, sh, a, c) => slab(ctx, rtl ? S.w - cx : cx, cy, sw, sh, rtl ? -a : a, c);
        if (p) {
            side(1010, 470, 760, 1350, -13, C.dark); side(1050, 440, 760, 1400, -8, C.gold);
            person(ctx, p, { x: rtl ? -60 : 520, y: 120, w: 610, h: S.h - 120 }, d);
        } else { side(1000, -90, 460, 380, 18, C.dark); side(1040, -110, 460, 380, 26, C.gold); }
        marks(ctx, rtl ? x + w : x, 78, 84, C.gold, rtl);
        const align = rtl ? 'right' : 'start';
        const h = credit(ctx, d, { w: p ? (rtl ? 420 : 460) : w, rule: true }, false);
        q = quotes(ctx, d, { x, y: p ? 190 : 206, w, h: base - 44 - h - 30 - (p ? 190 : 206) }, { color: C.dark, hi: C.gold, second: C.brown, max: p ? 66 : 80, valign: 'top' });
        credit(ctx, d, { x: rtl ? x + w - (p ? 420 : w) : x, y: base - 44 - h, w: p ? (rtl ? 420 : 460) : w, color: C.dark, sub: C.brown, rule: C.gold, align });
    }
    contact(ctx, S);
    return q;
}

/** Dark page where the words are the picture; the speaker is small beside the name. */
function drawWords(ctx, S, d, p) {
    const base = stripTop(S);
    ctx.fillStyle = C.dark; ctx.fillRect(0, 0, S.w, S.h);
    lion(ctx, S.w * 0.36, S.h * 0.04, S.h * (S.h > 1500 ? 0.62 : 0.86), '#4b3419');
    const rtl = isArabic(d.quote);
    slab(ctx, rtl ? 10 : S.w - 10, -20, 330, 330, rtl ? -28 : 28, C.gold);
    const top = S.h > 1500 ? 250 : 84;
    const face = p ? (S.h > 1100 ? 210 : 168) : 0;
    const foot = base - 48 - Math.max(face, 100);
    const y = top + 106;
    const q = quotes(ctx, d, { x: 72, y, w: S.w - 144, h: foot - 44 - y }, { color: C.white, hi: '#f0a64a', second: '#d9c9b4', max: S.h > 1500 ? 96 : 84 });
    marks(ctx, rtl ? S.w - 72 : 72, q.top - 106, 78, C.gold, rtl);
    const ar = rtl || isArabic(d.name);
    const w = S.w - 144 - (face ? face + 30 : 0);
    if (p) {
        const x = ar ? S.w - 72 - face : 72;
        ctx.fillStyle = C.gold; ctx.beginPath(); ctx.roundRect(x - 8, foot + 8, face, face, 26); ctx.fill();
        cover(ctx, p, { x, y: foot, w: face, h: face }, { ...d, zoom: (p.cutout ? 1.55 : 1) * (d.zoom || 1), dy: d.dy || 0 }, 26);
    }
    const h = credit(ctx, d, { w, size: 42 }, false);
    credit(ctx, d, { x: ar || !face ? 72 : 72 + face + 30, y: foot + (Math.max(face, 100) - h) / 2, w, color: C.white, sub: '#d9c9b4', size: 42, align: ar ? 'right' : 'start' });
    contact(ctx, S, 'light');
    return q;
}

/** A normal photograph, uncut, with the words on a white sheet that has a curved, layered edge. */
function drawPhoto(ctx, S, d, p) {
    const base = stripTop(S);
    const rtl = isArabic(d.quote);
    ctx.fillStyle = C.gold; ctx.fillRect(0, 0, S.w, S.h);
    const tall = S.h > 1100;
    const cut = S.h > 1500 ? 900 : 610;
    const b = tall ? { x: 0, y: 0, w: S.w, h: cut + 90 } : { x: rtl ? 0 : 500, y: 0, w: 580, h: S.h };
    if (p) cover(ctx, p, b, d);
    else lion(ctx, b.x + b.w / 2 - 170, b.y + b.h / 2 - 250, 500, C.dark);
    // Tall sizes: the sheet rises from below. Square: it comes in from the side, so the face is never cut.
    const sheet = (at, end, color) => {
        ctx.save(); if (!tall && rtl) { ctx.translate(S.w, 0); ctx.scale(-1, 1); }
        ctx.beginPath();
        if (tall) { ctx.moveTo(0, cut + at); ctx.quadraticCurveTo(S.w * 0.55, cut + at + 34, S.w, cut + at - end); ctx.lineTo(S.w, S.h); ctx.lineTo(0, S.h); } else { ctx.moveTo(660 - at, 0); ctx.quadraticCurveTo(570 - at, S.h * 0.5, 610 - at + end, S.h); ctx.lineTo(0, S.h); ctx.lineTo(0, 0); }
        ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.restore();
    };
    sheet(8, 96, C.dark); sheet(26, 60, C.gold); sheet(44, 24, C.white);
    const w = tall ? S.w - 144 : 460;
    const x = rtl ? S.w - 72 - w : 72;
    const h = credit(ctx, d, { w, size: tall ? 38 : 34 }, false);
    const y = tall ? cut + 146 : 176;
    marks(ctx, rtl ? S.w - 72 : 72, y - (tall ? 68 : 94), tall ? 56 : 74, C.gold, rtl);
    const q = quotes(ctx, d, { x, y, w, h: base - 34 - h - 22 - y }, { color: C.dark, hi: C.gold, second: C.brown, max: 62, valign: 'top' });
    credit(ctx, d, { x, y: base - 34 - h, w, size: tall ? 38 : 34, color: C.gold, sub: C.brown, align: rtl ? 'right' : 'start' });
    contact(ctx, S);
    return q;
}

// ------------------------------------------------------------------ Ramadan ----------
/** The moon as it stands on that night of the month: thin on day 1, full in the middle, thin again at the end. */
function moon(ctx, cx, cy, r, day, lit, unlit) {
    const phase = 0.07 + ((day - 1) / 29) * 0.86; // 0 new, 0.5 full, 1 new; never thinner than can be seen
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = unlit; ctx.fill();
    const waxing = phase <= 0.5;
    const k = Math.cos(phase * 2 * Math.PI); // 1 new, -1 full
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, !waxing);
    ctx.ellipse(cx, cy, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, waxing ? k > 0 : k < 0);
    ctx.closePath(); ctx.fillStyle = lit; ctx.fill();
}
const dayOf = (d) => Math.min(30, Math.max(1, Number(d.ramadanDay) || 1));

/** "Ramadan Day 12 رمضان كريم" on one line. */
function dayLine(ctx, S, d, { x, y, w, number, word, size = 46, num = 150 }) {
    const n = String(dayOf(d));
    ctx.save(); ctx.textBaseline = 'alphabetic'; ctx.direction = 'ltr'; ctx.textAlign = 'left';
    ctx.font = `400 ${num}px ${FONTS.agency}`; const nw = ctx.measureText(n).width;
    ctx.font = `400 ${size}px ${FONTS.agency}`; const lw = ctx.measureText('Ramadan Day').width;
    ctx.font = `400 ${size * 1.12}px ${FONTS.tajawal}`; ctx.direction = 'rtl'; const rw = ctx.measureText('رمضان كريم').width;
    const gap = size * 0.55; const total = lw + nw + rw + gap * 2;
    const k = Math.min(1, w / total);
    ctx.translate(x + (w - total * k) / 2, y); ctx.scale(k, k);
    ctx.fillStyle = word; ctx.fillText('رمضان كريم', lw + nw + gap * 2, -num * 0.2);
    ctx.direction = 'ltr'; ctx.font = `400 ${size}px ${FONTS.agency}`; ctx.fillText('Ramadan Day', 0, -num * 0.2);
    ctx.font = `400 ${num}px ${FONTS.agency}`; ctx.fillStyle = number; ctx.fillText(n, lw + gap, 0);
    ctx.restore();
}

/** Night: the speaker in front of that night's moon. */
function drawNight(ctx, S, d, p) {
    const base = stripTop(S); const day = dayOf(d);
    ctx.fillStyle = C.night; ctx.fillRect(0, 0, S.w, S.h);
    const tall = S.h > 1100; const story = S.h > 1500;
    const put = (x, y) => { // 12, Ramadan Day, رمضان كريم
        ctx.save(); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.direction = 'ltr';
        ctx.fillStyle = C.white; ctx.font = `400 172px ${FONTS.agency}`; const n = String(day); ctx.fillText(n, x - 6, y + 128); const nw = ctx.measureText(n).width;
        ctx.fillStyle = '#f0a64a'; ctx.font = `400 42px ${FONTS.agency}`; ctx.fillText('Ramadan Day', x + nw + 18, y + 118);
        ctx.font = `400 48px ${FONTS.tajawal}`; ctx.direction = 'rtl'; ctx.textAlign = 'left'; ctx.fillText('رمضان كريم', x + nw + 18, y + 52);
        ctx.restore();
    };
    let q;
    if (tall) {
        const r = story ? 400 : 255; const cy = base - r * (story ? 0.98 : 0.92);
        moon(ctx, 690, cy, r, day, C.gold, '#4a341a');
        if (p) person(ctx, p, { x: 370, y: cy - r * 0.72, w: 660, h: S.h - cy + r * 0.72 }, d);
        const top = story ? 210 : 70;
        put(72, top);
        q = quotes(ctx, d, { x: 72, y: top + 190, w: S.w - 144, h: cy - r - 40 - top - 190 }, { color: C.white, hi: '#f0a64a', second: '#d9c9b4', max: 66, valign: 'top' });
        const h = credit(ctx, d, { w: 330, size: 34 }, false);
        credit(ctx, d, { x: 72, y: base - 40 - h, w: 330, size: 34, color: C.white, sub: '#d9c9b4' });
    } else {
        const rtl = isArabic(d.quote); // mirrored for Arabic, like the gold block
        const w = p ? 500 : 936; const x = rtl ? S.w - 72 - w : 72;
        const cx = p ? 890 : 900;
        moon(ctx, rtl && p ? S.w - cx : cx, p ? 380 : 146, p ? 305 : 92, day, C.gold, '#4a341a');
        if (p) person(ctx, p, { x: rtl ? -60 : 560, y: 190, w: 580, h: S.h - 190 }, d);
        put(x, 66);
        const cw = p && rtl ? 420 : w;
        const h = credit(ctx, d, { w: cw, size: 36 }, false);
        q = quotes(ctx, d, { x, y: 250, w, h: base - 40 - h - 30 - 250 }, { color: C.white, hi: '#f0a64a', second: '#d9c9b4', max: p ? 60 : 78, valign: 'top' });
        credit(ctx, d, { x: rtl ? x + w - cw : x, y: base - 40 - h, w: cw, size: 36, color: '#f0a64a', sub: '#d9c9b4', align: rtl ? 'right' : 'start' });
    }
    contact(ctx, S, 'light');
    return q;
}

/** Day: white page, all thirty moons across the top with today's marked, framed picture beside the words. */
function drawMoons(ctx, S, d, p) {
    const base = stripTop(S); const day = dayOf(d);
    const story = S.h > 1500;
    ctx.fillStyle = C.white; ctx.fillRect(0, 0, S.w, S.h);
    lion(ctx, S.w * 0.52, S.h * 0.2, S.h * (story ? 0.5 : 0.7), C.sand);
    const top = story ? 230 : 84;
    const step = 936 / 30; // the row, 30 nights
    for (let i = 1; i <= 30; i++) {
        const x = 72 + step * (i - 0.5);
        if (i === day) { box(ctx, x - 25, top - 34, 50, 68, 25, C.dark); moon(ctx, x, top, 17, i, C.gold, '#6d5431'); } else moon(ctx, x, top, 10.5, i, i < day ? C.gold : '#d8ccb9', i < day ? '#f3dcbc' : '#f0eae0');
    }
    const line = base - 52; // baseline of the day line
    dayLine(ctx, S, d, { x: 72, y: line, w: 936, number: C.dark, word: C.gold });
    const areaTop = top + 78; const areaBottom = line - 150;
    let q;
    if (story) {
        const ph = p ? 620 : 0;
        if (p) {
            const b = { x: 72, y: areaTop, w: 936, h: ph };
            box(ctx, b.x + 14, b.y + 14, b.w - 14, b.h, 34, C.gold); cover(ctx, p, { ...b, w: b.w - 14 }, d, 34);
        }
        const y = areaTop + ph + (p ? 50 : 0); const h = credit(ctx, d, { w: 936 }, false);
        q = quotes(ctx, d, { x: 72, y, w: 936, h: areaBottom - h - 24 - y }, { color: C.dark, hi: C.gold, second: C.brown, max: 60 });
        credit(ctx, d, { x: 72, y: areaBottom - h, w: 936, color: C.gold, sub: C.brown, align: isArabic(d.quote) ? 'right' : 'start' });
    } else {
        const w = p ? 380 : 0;
        if (p) {
            const b = { x: 72, y: areaTop, w, h: areaBottom - areaTop - 16 };
            box(ctx, b.x + 14, b.y + 14, b.w, b.h, 34, C.gold); cover(ctx, p, b, d, 34);
        }
        const x = 72 + (p ? w + 54 : 0); const cw = 1008 - x;
        const h = credit(ctx, d, { w: cw, size: 32 }, false);
        q = quotes(ctx, d, { x, y: areaTop, w: cw, h: areaBottom - h - 22 - areaTop }, { color: C.dark, hi: C.gold, second: C.brown, max: p ? 56 : 72, valign: 'top' });
        credit(ctx, d, { x, y: areaBottom - h, w: cw, size: 32, color: C.gold, sub: C.brown, align: isArabic(d.quote) ? 'right' : 'start' });
    }
    contact(ctx, S);
    return q;
}

// ------------------------------------------------------------------ list ----------
/** cutout: true when the design needs a picture with the background removed; false when a normal photo is best. */
export const DESIGNS = [
    { id: 'block', kind: 'weekly', label: 'Gold block', about: 'Speaker with the background removed', cutout: true, draw: drawBlock },
    { id: 'words', kind: 'weekly', label: 'Big words', about: 'Any photo, or none', draw: drawWords },
    { id: 'photo', kind: 'weekly', label: 'Photo sheet', about: 'A normal photo from an event', draw: drawPhoto },
    { id: 'night1448', kind: 'ramadan', year: 1448, label: 'Night moon', about: 'Speaker with the background removed', cutout: true, draw: drawNight },
    { id: 'moons1448', kind: 'ramadan', year: 1448, label: 'Thirty nights', about: 'Any photo, or none', draw: drawMoons },
];
export const designOf = (id) => DESIGNS.find((x) => x.id === id) || DESIGNS[0];
