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
const M = 126; // margin: nothing that is read comes closer to an edge than this
const W = 1080 - M * 2;

// ------------------------------------------------------------------ parts ----------
const cache = {};
const path = (d) => (cache[d] ||= new Path2D(d));
function shape(ctx, d, { x, y, scale, color }) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.fillStyle = color; ctx.fill(path(d), 'evenodd'); ctx.restore();
}
/** Lionhead of height h; x, y is the top left of the lion itself. */
const lion = (ctx, x, y, h, color) => shape(ctx, LION.d, { x: x - 1300 * (h / 8760), y: y - 620 * (h / 8760), scale: h / 8760, color });

/** The foundation's leaning block: four slightly hollow sides. Leaves the shape as the current path. */
function slabPath(ctx, { cx, cy, w, h, angle, bow = 0.03 }) {
    const a = w / 2; const b = h / 2; const k = Math.min(w, h) * bow * 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((angle * Math.PI) / 180);
    ctx.beginPath(); ctx.moveTo(-a, -b);
    ctx.quadraticCurveTo(0, -b + k, a, -b); ctx.quadraticCurveTo(a - k, 0, a, b);
    ctx.quadraticCurveTo(0, b - k, -a, b); ctx.quadraticCurveTo(-a + k, 0, -a, -b);
    ctx.closePath(); ctx.restore();
}
function slab(ctx, shapeOf, color) { slabPath(ctx, shapeOf); ctx.fillStyle = color; ctx.fill(); }
/** Opening quote marks, 66 heads and tails, drawn so they look the same everywhere. */
function marks(ctx, x, y, h, color, flip) {
    const d = 'M20 44a20 20 0 1 1-20 20C0 34 14 10 38 0l4 8C29 16 21 28 20 44zM70 44a20 20 0 1 1-20 20C50 34 64 10 88 0l4 8C79 16 71 28 70 44z';
    ctx.save(); ctx.translate(x, y); ctx.scale((flip ? -1 : 1) * (h / 84), h / 84); ctx.fillStyle = color; ctx.fill(path(d)); ctx.restore();
}

const STRIP = { w: 828, h: 98 }; // the size it has on the foundation's own Eid flyer
/** The contact card: lionhead, accounts and web address on the left, the Arabic logo on the right. */
function contact(ctx, S, tone = 'dark') {
    const [bg, ink, inner] = tone === 'dark' ? [C.dark, C.white, C.dark] : [C.white, C.dark, C.white];
    const x0 = (S.w - STRIP.w) / 2; const y = stripTop(S);
    ctx.fillStyle = bg; ctx.fillRect(x0, y, STRIP.w, STRIP.h);
    lion(ctx, x0 + 24, y + 17, STRIP.h - 34, ink);
    const x = x0 + 86;
    Object.values(ICONS).forEach((d, i) => {
        ctx.beginPath(); ctx.arc(x + 12 + i * 28, y + 35, 11.5, 0, Math.PI * 2); ctx.fillStyle = ink; ctx.fill();
        shape(ctx, d, { x: x + 12 + i * 28 - 6.6, y: y + 35 - 6.6, scale: 13.2 / 24, color: inner });
    });
    ctx.font = `400 18px ${FONTS.agency}`; ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.direction = 'ltr'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('www.alasadfoundation.org', x, y + 75);
    const s = 52 / LOGO.h; const at = { x: x0 + STRIP.w - 24 - LOGO.w * s, y: y + (STRIP.h - 52) / 2, scale: s };
    shape(ctx, LOGO.main, { ...at, color: ink }); shape(ctx, LOGO.line, { ...at, color: C.gold });
}
const stripTop = (S) => S.h - STRIP.h - (S.h > 1500 ? 230 : 78);

/** Name and date. Returns its height; with draw false it only measures. */
function credit(ctx, d, { x, y, w, color, sub, rule, size = 38, align = 'start' }, draw = true) {
    const name = (d.name || '').trim(); const date = (d.date || '').trim();
    const ar = isArabic(name);
    const f = headingFont(name);
    const style = { ...f, lh: ar ? 1.35 : 1.16 };
    const m = name ? fit(ctx, name, { w, h: size * 2.6, max: size, min: 20, style }) : { height: 0 };
    const top = rule ? 26 : 0;
    const dateStyle = isArabic(date) ? { family: FONTS.tajawal, lh: 1.4 } : { family: FONTS.lato, lh: 1.4 };
    ctx.font = `400 20px ${dateStyle.family}`;
    const when = ctx.measureText(date).width > w ? date.replace(' | ', '\n') : date; // the two calendars on two lines when narrow
    const dh = date ? (when === date ? 32 : 60) : 0;
    const total = top + m.height + dh;
    if (!draw) return total;
    if (rule) { ctx.fillStyle = rule; ctx.fillRect(ar || align === 'right' ? x + w - 110 : x, y, 110, 3); }
    if (name) drawText(ctx, name, { x, y: y + top, w, h: size * 2.6, max: size, min: 20, style, color, align });
    if (date) drawText(ctx, when, { x, y: y + top + m.height + 4, w, h: dh + 6, max: 20, min: 15, color: sub, align, style: dateStyle });
    return total;
}

/** Any ordinary photo, filling the current clip like "cover". The admin can enlarge and move it. */
function cover(ctx, p, b, d) {
    const s = Math.max(b.w / p.w, b.h / p.h) * Math.max(1, d.zoom || 1);
    const w = p.w * s; const h = p.h * s;
    const x = b.x - (w - b.w) * clamp(0.5 - (d.dx || 0)); const y = b.y - (h - b.h) * clamp((p.w > p.h ? 0.5 : 0.08) - (d.dy || 0));
    if (p.cutout) { ctx.fillStyle = C.gold; ctx.fillRect(b.x, b.y, b.w, b.h); }
    ctx.imageSmoothingQuality = 'high'; ctx.drawImage(p.img, p.x, p.y, p.w, p.h, x, y, w, h);
}
const clamp = (v) => Math.min(1, Math.max(0, v));

const GAP = 24; // between the quote and its translation
const upTo = (t, max) => (isArabic(t) ? Math.round(max * 1.12) : max);
/** The largest size at which the quote, and its translation if there is one, fit this width and height. */
function measure(ctx, d, w, h, { max, min }) {
    const q = d.quote || ''; const t = (d.second || '').trim();
    const one = { w, h: t ? 1e4 : h, min, style: quoteStyle(q) };
    if (!t) { const f = fit(ctx, q, { ...one, max: upTo(q, max) }); return { fits: f.fits, size: f.size, height: f.height, f1: f }; }
    let f1; let f2; let height;
    for (let s = upTo(q, max); s >= min; s -= 1) {
        f1 = fit(ctx, q, { ...one, max: s }); f2 = fit(ctx, t, { w, h: 1e4, min: min - 1, style: quoteStyle(t), max: Math.max(min - 1, Math.round(s * (isArabic(t) ? 1 : isArabic(q) ? 0.72 : 0.86))) });
        height = f1.height + GAP + f2.height;
        if (height <= h) break;
    }
    return { fits: height <= h && f1.fits && f2.fits, size: Math.min(f1.size, f2.size), height, f1, f2 };
}
/** Draws the quote and its translation in a box. The translation is a little smaller. */
function quotes(ctx, d, b, { color, hi, second, max, min, valign, align }) {
    const m = measure(ctx, d, b.w, b.h, { max, min });
    const y = valign === 'middle' ? b.y + Math.max(0, (b.h - m.height) / 2) : b.y;
    drawText(ctx, d.quote, { x: b.x, y, w: b.w, h: m.f1.height + 1, max: m.f1.size, min: m.f1.size, style: quoteStyle(d.quote), color, hiColor: hi, align });
    if (m.f2) drawText(ctx, d.second, { x: b.x, y: y + m.f1.height + GAP, w: b.w, h: m.f2.height + 1, max: m.f2.size, min: m.f2.size, style: quoteStyle(d.second), color: second, hiColor: hi, align });
    return m;
}
const MAX = 42; const MIN = 23;

// ------------------------------------------------------------------ weekly ----------
const MODES = {
    light: { page: C.white, lion: C.sand, text: C.dark, hi: C.gold, second: C.brown, name: C.dark, sub: C.brown, back: C.dark, front: C.gold, strip: 'dark' },
    dark: { page: C.dark, lion: '#4b3419', text: C.white, hi: '#f0a64a', second: '#dccdb8', name: '#f0a64a', sub: '#dccdb8', back: '#6b4d26', front: C.gold, strip: 'light' },
};

/** The photo inside the foundation's leaning block, with two more blocks fanned out behind it. */
function photoBlock(ctx, p, b, d, c, flip) {
    const k = flip ? -1 : 1;
    const at = { cx: b.x + b.w / 2, cy: b.y + b.h / 2, w: b.w, h: b.h };
    slab(ctx, { ...at, cx: at.cx - 20 * k, cy: at.cy + 12, angle: -9 * k }, c.back);
    slab(ctx, { ...at, cx: at.cx - 6 * k, cy: at.cy + 16, angle: -2 * k }, c.front);
    ctx.save(); slabPath(ctx, { ...at, angle: 4 * k }); ctx.clip();
    cover(ctx, p, { x: b.x - 26, y: b.y - 26, w: b.w + 52, h: b.h + 52 }, d); ctx.restore();
}

function drawWeekly(ctx, S, d, p) {
    const c = MODES[d.mode] || MODES.light;
    const base = stripTop(S); const rtl = isArabic(d.quote);
    const align = rtl ? 'right' : 'start';
    ctx.fillStyle = c.page; ctx.fillRect(0, 0, S.w, S.h);
    const lh = S.w * 0.74;
    lion(ctx, rtl ? S.w - lh * 0.62 : -lh * 0.2, S.h - lh * 0.98, lh, c.lion);
    const words = { color: c.text, hi: c.hi, second: c.second, max: MAX, min: MIN, valign: 'top', align };
    const by = { color: c.name, sub: c.sub, rule: C.gold, size: 30, align };
    let q;
    if (S.h > 1100 && p) { // photo and name across the top, the words below at full width
        const top = S.h > 1500 ? 220 : 96; const floor = base - 56;
        let ph; let y;
        for (ph of S.h > 1500 ? [620, 520, 420, 330] : [430, 370, 310]) { // a long quote takes room from the photo before it takes it from the letters
            y = top + ph + 84;
            q = measure(ctx, d, W, floor - y, words);
            if (q.fits && q.size >= 32) break;
        }
        const pw = Math.min(400, ph * 0.94);
        photoBlock(ctx, p, { x: rtl ? M : S.w - M - pw, y: top, w: pw, h: ph }, d, c, rtl);
        const cw = W - pw - 74; const h = credit(ctx, d, { ...by, w: cw }, false);
        const x = rtl ? S.w - M - cw : M;
        marks(ctx, rtl ? S.w - M : M, top + 8, 66, C.gold, rtl);
        credit(ctx, d, { ...by, x, y: top + ph - h, w: cw });
        q = quotes(ctx, d, { x: M, y, w: W, h: floor - y }, { ...words, valign: 'middle' });
    } else {
        const pw = p ? 356 : 0; const w = p ? W - pw - 78 : W;
        const x = rtl ? S.w - M - w : M;
        if (p) photoBlock(ctx, p, { x: rtl ? M + 10 : S.w - M - pw - 10, y: 160, w: pw, h: 540 }, d, c, rtl);
        else { const k = rtl ? -1 : 1; const cx = rtl ? 0 : S.w; slab(ctx, { cx: cx - 60 * k, cy: -70, w: 330, h: 300, angle: 14 * k }, c.back); slab(ctx, { cx: cx - 10 * k, cy: -70, w: 330, h: 300, angle: 24 * k }, C.gold); }
        const h = credit(ctx, d, { ...by, w }, false);
        const top = S.h > 1500 ? 230 : 118; const floor = base - 60;
        const room = { x, y: top + 92, w, h: floor - h - 36 - top - 92 };
        const f = measure(ctx, d, w, room.h, words);
        const y = top + Math.max(0, (floor - top - (92 + f.height + 36 + h)) / 2); // the whole group sits in the middle
        marks(ctx, rtl ? S.w - M : M, y, 62, C.gold, rtl);
        q = quotes(ctx, d, { ...room, y: y + 92 }, words);
        credit(ctx, d, { ...by, x, y: y + 92 + f.height + 36, w });
    }
    contact(ctx, S, c.strip);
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

/** Night page: the photo is the moon, with a gold crescent round it, and all thirty nights run above the contact card. */
function drawRamadan(ctx, S, d, p) {
    const base = stripTop(S); const day = dayOf(d); const rtl = isArabic(d.quote);
    const align = rtl ? 'right' : 'start'; const amber = '#f0a64a'; const soft = '#dccdb8';
    ctx.fillStyle = C.night; ctx.fillRect(0, 0, S.w, S.h);
    lion(ctx, rtl ? S.w - 520 : -170, S.h - 800, 780, '#38270f');
    const row = base - 62; const step = W / 30;
    for (let i = 1; i <= 30; i++) {
        const x = M + step * (rtl ? 30.5 - i : i - 0.5);
        if (i === day) { ctx.beginPath(); ctx.arc(x, row, 20, 0, Math.PI * 2); ctx.strokeStyle = amber; ctx.lineWidth = 2.5; ctx.stroke(); moon(ctx, x, row, 13, i, amber, '#5b4321'); } else moon(ctx, x, row, 8, i, i < day ? C.gold : '#6d5431', '#443115');
    }
    const photo = (cx, cy, r) => {
        const k = rtl ? -1 : 1;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = C.gold; ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.arc(cx + r * 0.1 * k, cy - r * 0.05, r * 0.885, 0, Math.PI * 2); ctx.clip();
        cover(ctx, p, { x: cx + r * 0.1 * k - r * 0.885, y: cy - r * 0.05 - r * 0.885, w: r * 1.77, h: r * 1.77 }, d); ctx.restore();
    };
    /** 21, رمضان كريم, Ramadan Day. 104 high. */
    const title = (y) => {
        const n = String(day);
        ctx.save(); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.direction = 'ltr';
        ctx.font = `400 132px ${FONTS.agency}`; const nw = ctx.measureText(n).width;
        ctx.font = `400 31px ${FONTS.agency}`; const lw = ctx.measureText('Ramadan Day').width;
        const x = rtl ? S.w - M - nw - 16 - lw : M - 4;
        ctx.fillStyle = amber; ctx.fillText('Ramadan Day', x + nw + 16, y + 92);
        ctx.font = `400 36px ${FONTS.tajawal}`; ctx.direction = 'rtl'; ctx.fillText('رمضان كريم', x + nw + 16, y + 44);
        ctx.direction = 'ltr'; ctx.fillStyle = C.white; ctx.font = `400 132px ${FONTS.agency}`; ctx.fillText(n, x, y + 97);
        ctx.restore();
    };
    const words = { color: C.white, hi: amber, second: soft, max: MAX, min: MIN, align, valign: 'top' };
    const by = { color: amber, sub: soft, size: 30, align };
    const floor = row - 62;
    let q;
    if (S.h > 1100 && p) {
        const top = S.h > 1500 ? 210 : 92;
        let r; let y;
        for (r of S.h > 1500 ? [222, 190, 160] : [205, 180, 155]) {
            y = top + r * 2 + 54;
            q = measure(ctx, d, W, floor - y, words);
            if (q.fits && q.size >= 32) break;
        }
        photo(rtl ? M + r : S.w - M - r, top + r, r);
        const cw = W - r * 2 - 40; const h = credit(ctx, d, { ...by, w: cw }, false);
        title(top + 14);
        credit(ctx, d, { ...by, x: rtl ? S.w - M - cw : M, y: top + r * 2 - h - 6, w: cw });
        q = quotes(ctx, d, { x: M, y, w: W, h: floor - y }, { ...words, valign: 'middle' });
    } else {
        const r = 190; const w = p ? W - r * 2 - 58 : W; const x = rtl ? S.w - M - w : M;
        const top = S.h > 1500 ? 220 : 104;
        if (p) photo(rtl ? M + r : S.w - M - r, top + 330, r);
        title(top);
        const h = credit(ctx, d, { ...by, w }, false);
        const y = top + 104 + 46;
        const f = measure(ctx, d, w, floor - h - 30 - y, words);
        const at = y + Math.max(0, (floor - y - f.height - 30 - h) / 2);
        q = quotes(ctx, d, { x, y: at, w, h: floor - h - 30 - y }, words);
        credit(ctx, d, { ...by, x, y: at + f.height + 30, w });
    }
    contact(ctx, S, 'light');
    return q;
}

// ------------------------------------------------------------------ list ----------
/** Every design takes any ordinary photo, or none. modes: the looks an admin can choose between. */
export const DESIGNS = [
    { id: 'weekly', kind: 'weekly', label: 'Weekly quote', modes: [{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }], draw: drawWeekly },
    { id: 'ramadan1448', kind: 'ramadan', year: 1448, label: 'Ramadan 1448', modes: [], draw: drawRamadan },
];
/** The design with this id. A design that is no longer offered becomes the current one of its kind. */
export const designOf = (id, kind) => DESIGNS.find((x) => x.id === id) || DESIGNS.find((x) => x.kind === kind) || DESIGNS[0];

/** Square, unless the words need the taller Instagram size: two languages, or a quote that would become small. */
export function sizeFor(ctx, { design, data, photo }) {
    if ((data.second || '').trim()) return 'portrait';
    const r = designOf(design, data.kind).draw(ctx, SIZES.square, data, photo);
    return r.fits && r.size >= (isArabic(data.quote) ? 38 : 34) ? 'square' : 'portrait';
}
