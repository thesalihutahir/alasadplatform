import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

// Same-origin stream of an eBook / research file from our own Storage bucket, for the
// in-page PDF reader. Browsers only let pdf.js read a cross-origin file when the bucket
// sends CORS headers; serving it from our own domain makes the reader work either way.
// Range requests are passed through so large PDFs load page by page.

function isOwnBucketUrl(u, bucket) {
    if (u.protocol !== 'https:') return false;
    if (u.hostname === 'firebasestorage.googleapis.com') return u.pathname.startsWith(`/v0/b/${bucket}/o/`);
    if (u.hostname === 'storage.googleapis.com') return u.pathname.startsWith(`/${bucket}/`);
    return false;
}

const PASS_HEADERS = ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified'];
const ALLOWED_TYPES = ['application/pdf', 'application/epub+zip', 'application/octet-stream', 'binary/octet-stream'];

async function handle(request, method) {
    const src = new URL(request.url).searchParams.get('src');
    if (!src) return new NextResponse('Missing src parameter', { status: 400 });

    const bucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
    if (!bucket) return new NextResponse('Storage not configured', { status: 500 });

    let u;
    try { u = new URL(src); } catch { return new NextResponse('Invalid src', { status: 400 }); }
    if (!isOwnBucketUrl(u, bucket)) return new NextResponse('URL not allowed', { status: 400 });

    const headers = {};
    const range = request.headers.get('range');
    if (range && /^bytes=\d*-\d*$/.test(range)) headers.Range = range;

    try {
        // No redirects: a redirect could leave the allow-listed bucket.
        const up = await fetch(u.toString(), { method, headers, redirect: 'manual' });
        if (!(up.ok || up.status === 206)) return new NextResponse('Failed to fetch document', { status: 502 });

        const type = (up.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (type && !ALLOWED_TYPES.includes(type)) return new NextResponse('Not a document', { status: 415 });

        const out = new Headers({
            'Cache-Control': 'public, max-age=3600',
            'Content-Disposition': 'inline',
            'X-Content-Type-Options': 'nosniff',
        });
        for (const h of PASS_HEADERS) {
            const v = up.headers.get(h);
            if (v) out.set(h, v);
        }
        if (!out.has('accept-ranges')) out.set('Accept-Ranges', 'bytes');
        return new NextResponse(method === 'HEAD' ? null : up.body, { status: up.status, headers: out });
    } catch (error) {
        console.error('Document proxy error:', error);
        return new NextResponse('Upstream error', { status: 502 });
    }
}

export async function GET(request) { return handle(request, 'GET'); }
export async function HEAD(request) { return handle(request, 'HEAD'); }
