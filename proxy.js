import { NextResponse } from 'next/server';

// Maintenance mode (Admin → Site Status). Runs for public pages only: /admin, /api,
// static files and the maintenance page itself are never affected. It FAILS OPEN:
// if the setting can't be read for any reason, the website simply stays up.
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const TTL = 30_000;

let cache = { at: 0, value: { on: false, message: '' } };

async function readStatus() {
  if (process.env.MAINTENANCE_FORCE === '1') return { on: true, message: '' }; // for testing
  if (!PROJECT || !API_KEY) return { on: false, message: '' };
  const now = Date.now();
  if (now - cache.at < TTL) return cache.value;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/general_settings/site_status?key=${API_KEY}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(1500), cache: 'no-store' });
    if (res.status === 404) { cache = { at: now, value: { on: false, message: '' } }; return cache.value; }
    if (!res.ok) return cache.value; // keep the last known value
    const json = await res.json();
    const f = json.fields || {};
    cache = { at: now, value: { on: f.maintenanceMode?.booleanValue === true, message: String(f.maintenanceMessage?.stringValue || '').slice(0, 400) } };
    return cache.value;
  } catch {
    return cache.value; // fail open (last known value, default: site up)
  }
}

export async function proxy(request) {
  // The installable apps at /app/ and /admin-app/ are served from Cloudflare Pages; they handle their own state.
  if (/^\/(app|admin-app)(\/|$)/.test(request.nextUrl.pathname)) return NextResponse.next();
  const status = await readStatus();
  if (!status.on) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = '/maintenance';
  url.search = status.message ? `?m=${encodeURIComponent(status.message)}` : '';
  return NextResponse.rewrite(url, { status: 503, headers: { 'Retry-After': '3600', 'Cache-Control': 'no-store' } });
}

export const config = {
  // Everything except admin, API, Next internals, the maintenance page and files with an extension.
  matcher: ['/((?!admin|api|_next|maintenance|app-check|.*\\..*).*)'],
};
