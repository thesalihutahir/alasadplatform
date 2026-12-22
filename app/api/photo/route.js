import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

// Direct download of a gallery photo from our own Storage bucket.
// Served from our domain with "Content-Disposition: attachment", so a plain link
// saves the original file on phones and desktops without depending on bucket CORS.

function isOwnBucketUrl(u, bucket) {
    if (u.protocol !== 'https:') return false;
    if (u.hostname === 'firebasestorage.googleapis.com') return u.pathname.startsWith(`/v0/b/${bucket}/o/`);
    if (u.hostname === 'storage.googleapis.com') return u.pathname.startsWith(`/${bucket}/`);
    return false;
}

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'image/heic': 'heic' };

function safeName(name, type) {
    const base = String(name || 'al-asad-photo').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[^\w\- ]+/g, '').trim().slice(0, 80) || 'al-asad-photo';
    return `${base.replace(/\s+/g, '-')}.${EXT[type] || 'jpg'}`;
}

export async function GET(request) {
    const params = new URL(request.url).searchParams;
    const src = params.get('src');
    if (!src) return new NextResponse('Missing src parameter', { status: 400 });

    const bucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
    if (!bucket) return new NextResponse('Storage not configured', { status: 500 });

    let u;
    try { u = new URL(src); } catch { return new NextResponse('Invalid src', { status: 400 }); }
    if (!isOwnBucketUrl(u, bucket)) return new NextResponse('URL not allowed', { status: 400 });

    try {
        // No redirects: a redirect could leave the allow-listed bucket.
        const up = await fetch(u.toString(), { redirect: 'manual' });
        if (!up.ok) return new NextResponse('Failed to fetch photo', { status: 502 });
        const type = (up.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (!type.startsWith('image/') || type === 'image/svg+xml') return new NextResponse('Not a photo', { status: 415 });

        const out = new Headers({
            'Content-Type': type,
            'Content-Disposition': `attachment; filename="${safeName(params.get('name'), type)}"`,
            'Cache-Control': 'public, max-age=3600',
            'X-Content-Type-Options': 'nosniff',
        });
        const len = up.headers.get('content-length');
        if (len) out.set('Content-Length', len);
        return new NextResponse(up.body, { status: 200, headers: out });
    } catch (error) {
        console.error('Photo download error:', error);
        return new NextResponse('Upstream error', { status: 502 });
    }
}
