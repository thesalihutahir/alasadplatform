"use client";
// Every image the admin uploads is saved as a lightweight JPG:
// - longest side at most 2048 px (never enlarged), which is sharper than any screen shows it;
// - JPEG quality 0.85, visually the same as the original for photos;
// - the photo's rotation is applied, other camera data (EXIF, GPS location) is dropped;
// - transparent images (PNG/WebP logos) are placed on white, because JPG has no transparency.
// The Admin app uses the same settings, so both produce the same files.

export const JPEG_MAX_SIDE = 2048;
export const JPEG_QUALITY = 0.85;

function jpgName(name = 'image') {
    const dot = name.lastIndexOf('.');
    return `${(dot > 0 ? name.slice(0, dot) : name) || 'image'}.jpg`;
}

async function decode(file) {
    if (typeof createImageBitmap === 'function') {
        try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* fall back below */ }
    }
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        await img.decode();
        return img;
    } finally {
        URL.revokeObjectURL(url);
    }
}

/** Converts an image File to an optimised JPG File. Anything that is not an image is returned as it is. */
export async function toJpeg(file) {
    if (!file || !file.type || !file.type.startsWith('image/') || file.type === 'image/svg+xml') return file;
    let src;
    try {
        src = await decode(file);
    } catch {
        throw new Error('This image could not be read. Please use a JPG, PNG or WebP picture.');
    }
    const w0 = src.width || src.naturalWidth;
    const h0 = src.height || src.naturalHeight;
    const scale = Math.min(1, JPEG_MAX_SIDE / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * scale));
    const h = Math.max(1, Math.round(h0 * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, w, h);
    if (typeof src.close === 'function') src.close();

    const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not convert the image.'))), 'image/jpeg', JPEG_QUALITY));
    return new File([blob], jpgName(file.name), { type: 'image/jpeg', lastModified: Date.now() });
}
