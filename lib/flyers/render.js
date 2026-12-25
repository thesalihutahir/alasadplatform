"use client";
// Draws a flyer. Used by the page in the web admin and, through /flyer-render, by the Admin app.
import { DESIGNS, SIZES, designOf } from './designs';
import { FONTS } from './text';

let fonts;
/** Every font fully loaded, including the Arabic and Hausa letters, before anything is drawn. */
export function loadFonts() {
    fonts ||= Promise.all([
        ['400 40px LatoRegular', 'Aɗƙɓ'], ['700 40px LatoRegular', 'Aɗƙɓ'], ['400 40px AgencyRegular', 'A1'],
        ['400 40px Amiri', 'اﷺ'], ['400 40px Tajawal', 'ا'], ['700 40px Tajawal', 'ا'],
    ].map(([f, t]) => document.fonts.load(f, t))).then((r) => { if (r.some((x) => !x.length)) throw new Error('The flyer fonts did not load. Check your connection and try again.'); })
        .catch((e) => { fonts = null; throw e; });
    return fonts;
}

/** Reads a picture (File, Blob or address): is the background removed, and where is the person? */
export async function readPhoto(source) {
    if (!source) return null;
    const own = typeof source !== 'string';
    const url = own ? URL.createObjectURL(source) : source;
    const img = new Image();
    if (!own && /^https?:/.test(url)) img.crossOrigin = 'anonymous';
    img.src = url;
    try { await img.decode(); } catch { throw new Error('This picture could not be opened. Please use a JPG, PNG or WebP picture.'); }
    const W = img.naturalWidth; const H = img.naturalHeight;
    const k = Math.min(1, 240 / Math.max(W, H));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k));
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
    const px = x.getImageData(0, 0, c.width, c.height).data;
    let clear = 0; let l = c.width; let r = 0; let t = c.height; let b = 0;
    for (let i = 3, n = 0; i < px.length; i += 4, n++) {
        if (px[i] < 40) { clear++; continue; }
        const cx = n % c.width; const cy = (n / c.width) | 0;
        if (cx < l) l = cx; if (cx > r) r = cx; if (cy < t) t = cy; if (cy > b) b = cy;
    }
    const cutout = clear > px.length / 4 * 0.05 && r > l && b > t;
    return cutout ? { img, cutout, x: l / k, y: t / k, w: Math.min(W, (r + 1) / k) - l / k, h: Math.min(H, (b + 1) / k) - t / k } : { img, cutout, x: 0, y: 0, w: W, h: H };
}

/**
 * data: { quote, second, name, date, ramadanDay, zoom, dx, dy }. photo: from readPhoto, or null.
 * Returns { fits }: false when the words are too long for this design and size.
 */
export function drawFlyer(canvas, { design, size = 'square', data, photo, scale = 1 }) {
    const S = SIZES[size];
    canvas.width = Math.round(S.w * scale); canvas.height = Math.round(S.h * scale);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.letterSpacing = '0px';
    const r = designOf(design).draw(ctx, S, data, photo);
    return { fits: !r || r.fits !== false };
}

export async function flyerBlob(options, type = 'image/jpeg') {
    await loadFonts();
    const c = document.createElement('canvas');
    const { fits } = drawFlyer(c, options);
    if (!fits) throw new Error('The words are too long for this design. Shorten the quote or choose another design.');
    return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The flyer could not be made.'))), type, 0.94));
}
export { DESIGNS, SIZES, FONTS };
