import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { isLive } from '@/lib/visibility';
import { isVideoKey, r2FromEnv } from '@/lib/r2';

export const runtime = 'nodejs';

const COLLECTIONS = new Set(['videos', 'podcasts']);
const NO_STORE = { 'Cache-Control': 'no-store' };
const fail = (status, message) => new NextResponse(message, { status, headers: NO_STORE });

/**
 * The permanent public address of an uploaded video. Sends the player (or the download)
 * to a signed link on R2, so the file itself never passes through this server.
 * Drafts, scheduled and trashed items are not served. ?download=1 saves the file.
 */
export async function GET(request, { params }) {
  const { collection, id } = await params;
  if (!COLLECTIONS.has(collection) || !/^[\w-]{1,128}$/.test(id)) return fail(404, 'Not found');
  const store = r2FromEnv();
  if (!store) return fail(503, 'Video storage is not set up');
  try {
    const snap = await getAdminDb().collection(collection).doc(id).get();
    const item = snap.exists ? snap.data() : null;
    if (!item || !isLive(item) || !isVideoKey(item.videoFile?.key)) return fail(404, 'Not found');
    const download = new URL(request.url).searchParams.get('download') === '1';
    const url = await store.signGet(item.videoFile.key, download ? { fileName: item.title || 'video' } : {});
    return NextResponse.redirect(url, { status: 302, headers: NO_STORE });
  } catch (e) {
    console.error('Video link failed:', e?.message || e);
    return fail(502, 'Video unavailable');
  }
}
