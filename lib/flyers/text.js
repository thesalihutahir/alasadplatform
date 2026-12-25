// Setting a quote on a flyer: exactly the words that were typed, broken into even lines at the largest size that fits.
// Words between *stars* are highlighted. The stars themselves are never drawn.

export const FONTS = {
    lato: 'LatoRegular, Amiri, sans-serif',      // has the Hausa letters ɓ ɗ ƙ ƴ
    agency: 'AgencyRegular, LatoRegular, Tajawal, sans-serif', // headings; has no Hausa hooked letters
    amiri: 'Amiri, LatoRegular, serif',          // long Arabic text
    tajawal: 'Tajawal, Amiri, LatoRegular, sans-serif', // short Arabic lines
};
/** Mostly Arabic letters? One ﷺ or a single Arabic word inside a Hausa quote does not turn it round. */
export const isArabic = (t) => ((t || '').match(/[\u0621-\u064A\u0671-\u06D3]/g) || []).length > ((t || '').match(/[A-Za-z\u00C0-\u024F\u0253\u0257]/g) || []).length;
/** The heading font only when it can draw every letter, otherwise Lato, so a word never mixes two fonts. */
export const headingFont = (t) => (isArabic(t) ? { family: FONTS.tajawal, weight: 700 } : /^[\u0020-\u007E\u00A0-\u00FF\u2018\u2019\u201C\u201D\u2013\u2014]*$/.test(t) ? { family: FONTS.agency, weight: 400 } : { family: FONTS.lato, weight: 700 });

// A pair of stars touching the words. A lone star, or one with spaces around it, is just a star.
const STARS = /\*([^\s*](?:[^*\n]*[^\s*])?)\*/g;
export const plain = (t) => (t || '').replace(STARS, '$1');

/** [[word, word], [word]]: paragraphs of words, a word being [{ t, hi }] pieces. */
export function parse(text) {
    const rtl = isArabic(text);
    return (text || '').replace(/\r/g, '').trim().split(/\n+/).map((line) => {
        const words = [[]];
        line.split(STARS).forEach((part, i) => {
            const hi = i % 2 === 1; // every second piece is what stood between stars
            part.split(/([ \t]+)/).forEach((bit) => {
                if (/^[ \t]+$/.test(bit)) words.push([]);
                else if (bit) words[words.length - 1].push({ t: bit, hi });
            });
        });
        const full = words.filter((w) => w.length);
        // Arabic letters join, so a highlight always covers the whole word there.
        return rtl ? full.map((w) => [{ t: w.map((p) => p.t).join(''), hi: w.some((p) => p.hi) }]) : full;
    }).filter((p) => p.length);
}

const fontOf = (size, style, hi) => `${hi && style.hiWeight ? style.hiWeight : style.weight || 400} ${size}px ${style.family}`;

/** Neighbouring pieces of the same kind become one run, so spacing and Arabic joining stay natural. */
function runs(words) {
    const out = [];
    words.forEach((w, i) => w.forEach((p, j) => {
        const lead = i && !j ? ' ' : '';
        const last = out[out.length - 1];
        if (last && last.hi === p.hi) last.t += lead + p.t;
        else if (last && lead) { last.t += ' '; out.push({ ...p }); } else out.push({ ...p });
    }));
    return out;
}
function widthOf(ctx, words, size, style) {
    return runs(words).reduce((sum, r) => { ctx.font = fontOf(size, style, r.hi); return sum + ctx.measureText(r.t).width; }, 0);
}
function wrap(ctx, paras, size, style, width) {
    const lines = [];
    let tooWide = false;
    paras.forEach((words, p) => {
        let line = [];
        words.forEach((w) => {
            if (line.length && widthOf(ctx, [...line, w], size, style) > width) { lines.push({ words: line, first: false, p }); line = []; }
            line.push(w);
            if (line.length === 1 && widthOf(ctx, line, size, style) > width) tooWide = true;
        });
        lines.push({ words: line, p });
    });
    return { lines, tooWide };
}

/** Largest size between min and max at which the text fits the box, with evenly filled lines. */
export function fit(ctx, text, { w, h, max, min, style }) {
    const paras = parse(text);
    const lh = style.lh || 1.3;
    const gap = 0.35; // extra space between paragraphs, in lines
    const heightOf = (lines, size) => (lines.length + gap * (paras.length - 1)) * size * lh;
    let size = max; let best = null;
    for (; size >= min; size -= 1) {
        best = wrap(ctx, paras, size, style, w);
        if (!best.tooWide && heightOf(best.lines, size) <= h) break;
    }
    const fits = size >= min;
    size = Math.max(size, min);
    // Even lines: the narrowest width that still gives the same number of lines.
    let lo = w * 0.55; let hi = w;
    for (let i = 0; i < 7 && fits && best.lines.length > 1; i++) {
        const mid = (lo + hi) / 2;
        const t = wrap(ctx, paras, size, style, mid);
        if (!t.tooWide && t.lines.length === best.lines.length) { hi = mid; best = t; } else lo = mid;
    }
    return { lines: best.lines, size, fits, height: heightOf(best.lines, size), lh, gap };
}

/** Draws text in a box. valign: top | middle | bottom. align: start | center | right. Returns what was drawn. */
export function drawText(ctx, text, box) {
    if (!text || !text.trim()) return { fits: true, height: 0, top: box.y, bottom: box.y, size: 0 };
    const { x, y, w, h, style, color, hiColor = color, valign = 'top', align = 'start' } = box;
    const rtl = isArabic(text);
    const f = fit(ctx, text, box);
    const top = valign === 'bottom' ? y + h - f.height : valign === 'middle' ? y + (h - f.height) / 2 : y;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.direction = rtl ? 'rtl' : 'ltr';
    ctx.textAlign = 'left';
    const step = f.size * f.lh;
    f.lines.forEach((line, i) => {
        const base = top + step * (i + f.gap * line.p) + step / 2 + f.size * (rtl ? 0.26 : 0.35);
        const parts = runs(line.words);
        const widths = parts.map((r) => { ctx.font = fontOf(f.size, style, r.hi); return ctx.measureText(r.t).width; });
        const total = widths.reduce((a, b) => a + b, 0);
        let at = align === 'center' ? x + (w - total) / 2 : rtl || align === 'right' ? x + w - total : x;
        if (rtl) at += total;
        parts.forEach((r, k) => {
            ctx.font = fontOf(f.size, style, r.hi);
            ctx.fillStyle = r.hi ? hiColor : color;
            if (rtl) at -= widths[k];
            ctx.fillText(r.t, at, base);
            if (!rtl) at += widths[k];
        });
    });
    ctx.restore();
    return { ...f, top, bottom: top + f.height };
}

/** How a quote is set: Lato, or Amiri for Arabic. */
export const quoteStyle = (t, opts = {}) => (isArabic(t) ? { family: FONTS.amiri, weight: 400, lh: 1.72 } : { family: FONTS.lato, weight: 400, hiWeight: 700, lh: 1.32, ...opts });
