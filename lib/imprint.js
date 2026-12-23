"use client";
// The foundation's imprint on uploaded videos: one full-frame picture for wide videos, one for tall ones.
// The Admin app uses the same two pictures and the same rules, so a video looks the same from either place.
const ART = { landscape: '/imprint/landscape.png', portrait: '/imprint/portrait.png' };

/** Recordings made by the Admin app that already carry the imprint say so in their file name. */
export const hasImprint = (name) => /\(AEF imprint\)\s*(\(\d+\))?\.\w+$/i.test(name || '');

const pictures = {};
function load(url) {
    pictures[url] ||= (async () => { const img = new Image(); img.src = url; await img.decode(); return img; })().catch((e) => { delete pictures[url]; throw e; });
    return pictures[url];
}

/**
 * Draws the imprint for a video of this size onto the canvas. On 16:9 and 9:16 it fills the frame exactly.
 * On other shapes each of its three parts keeps its place (top right, middle, bottom left), never stretched.
 */
export async function drawImprint(canvas, width, height) {
    const art = await load(width >= height ? ART.landscape : ART.portrait);
    const aw = art.naturalWidth; const ah = art.naturalHeight;
    const scale = Math.min(width / aw, height / ah);
    const w = aw * scale; const h = ah * scale;
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const band = (from, to, x, y) => ctx.drawImage(art, 0, ah * from, aw, ah * (to - from), x, y, w, h * (to - from));
    band(0, 0.4, width - w, 0); // logo, top right
    band(0.4, 0.8, (width - w) / 2, height * 0.6 - h * 0.2); // faint name, centred
    band(0.8, 1, 0, height - h * 0.2); // bottom left
    return canvas;
}
