import { adminRoute, readJson } from '@/lib/admin/route';
import { liveOverview, updateConfig } from '@/lib/live/service';
import { facebookConfigured, makeFacebook } from '@/lib/live/facebook';
import { relayConfigured, makeRelay } from '@/lib/live/relay';
import { youtubeConfigured, makeYouTube } from '@/lib/live/youtube';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Going live on Facebook from the Admin app. Super Admins, plus the admins they allow.
// ?withKey=1[&title=…] returns the stream key (logged each time); the app keeps it in memory only.
// With the Facebook Page connected (FB_PAGE_ID + FB_PAGE_TOKEN), that call creates the live on the Page.
export async function GET(request) {
  const q = new URL(request.url).searchParams;
  const facebook = facebookConfigured() ? makeFacebook() : null;
  const relay = relayConfigured() ? makeRelay() : null;
  const youtube = youtubeConfigured() ? makeYouTube() : null;
  // &platforms=facebook,youtube,... for this live (default: the ones ticked in Live settings).
  return adminRoute(request, {}, async ({ deps, caller, ctx }) =>
    liveOverview({ ...deps, facebook, relay, youtube }, caller, { withKey: q.get('withKey') === '1', title: q.get('title') || '', test: q.get('test') === '1',
      platforms: q.get('platforms') ?? undefined }, ctx));
}

// Super Admin: { key?, server?, speakers?, allowed?, destinations?, path? }
export async function PUT(request) {
  const body = await readJson(request);
  return adminRoute(request, {}, async ({ deps, caller, ctx }) => updateConfig(deps, caller, body, ctx));
}
