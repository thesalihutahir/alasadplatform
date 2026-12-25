import { NextResponse } from 'next/server';
import { realDeps } from '@/lib/admin/deps';
import { requestContext } from '@/lib/admin/audit';
import { finishYouTubeConnect } from '@/lib/live/service';
import { youtubeConfigured, makeYouTube } from '@/lib/live/youtube';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Google sends the Super Admin back here after "Connect YouTube". Checked by the one-time state saved when they pressed it.
export async function GET(request) {
  const q = new URL(request.url).searchParams;
  const back = new URL('/admin/live', request.url);
  if (!youtubeConfigured()) { back.searchParams.set('youtube', 'error'); back.searchParams.set('msg', 'The YouTube connection is not set up on the hosting.'); return NextResponse.redirect(back); }
  try {
    const r = await finishYouTubeConnect({ ...realDeps(), youtube: makeYouTube() }, { code: q.get('code'), state: q.get('state'), error: q.get('error') }, requestContext(request));
    back.searchParams.set('youtube', 'connected');
    back.searchParams.set('channel', r.channelTitle.slice(0, 80));
  } catch (e) {
    back.searchParams.set('youtube', 'error');
    back.searchParams.set('msg', String(e.message || 'YouTube was not connected.').slice(0, 200));
  }
  return NextResponse.redirect(back);
}
