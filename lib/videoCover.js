"use client";
// Takes a cover picture from a video. Used when an admin does not choose a cover.
// The frame is 10% in (never later than one minute). If it is nearly black or one flat colour
// (a fade-in, a title card), a later frame is used. Both apps follow the same rule.

const once = (v, event, ms = 20000) => new Promise((resolve, reject) => {
    const end = (fn, x) => () => { clearTimeout(id); v.removeEventListener(event, ok); v.removeEventListener('error', bad); fn(x); };
    const ok = end(resolve); const bad = end(reject, new Error('unplayable'));
    const id = setTimeout(end(reject, new Error('timeout')), ms);
    v.addEventListener(event, ok); v.addEventListener('error', bad);
});
export { once as videoEvent };

/** How much there is to see in the current frame: 0 for black or one flat colour. */
function detail(v) {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 18;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(v, 0, 0, 32, 18);
    const px = ctx.getImageData(0, 0, 32, 18).data;
    const light = [];
    for (let i = 0; i < px.length; i += 4) light.push(px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11);
    const mean = light.reduce((a, b) => a + b, 0) / light.length;
    const spread = Math.sqrt(light.reduce((a, b) => a + (b - mean) ** 2, 0) / light.length);
    return mean < 16 ? 0 : spread;
}

function still(v) {
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    return new Promise((r) => { c.toBlob(r, 'image/jpeg', 0.85); });
}

/** A loaded <video> in, a JPG File out. */
export async function pictureFrom(v) {
    const length = Number.isFinite(v.duration) ? v.duration : 0;
    let best = null;
    for (const at of [Math.min(length * 0.1, 60), length * 0.25, length * 0.5]) {
        const ready = once(v, 'seeked');
        v.currentTime = at;
        await ready;
        const score = detail(v);
        if (!best || score > best.score) best = { score, blob: await still(v) };
        if (score >= 12) break;
    }
    return best?.blob ? new File([best.blob], 'cover.jpg', { type: 'image/jpeg' }) : null;
}

/** The same for a video that is already uploaded. Only the parts it needs are downloaded. */
export async function pictureFromUrl(url) {
    const v = document.createElement('video');
    v.crossOrigin = 'anonymous'; v.muted = true; v.playsInline = true; v.preload = 'auto';
    try {
        const ready = once(v, 'loadeddata');
        v.src = url;
        await ready;
        return await pictureFrom(v);
    } finally { v.removeAttribute('src'); v.load(); }
}
