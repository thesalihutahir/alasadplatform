import { adminRoute, readJson } from '@/lib/admin/route';
import { sendToApps } from '@/lib/push/sendToApps';
import { cleanPush, fcmMessage } from '@/lib/push/message';
import { setStatus } from '@/lib/live/service';
import { facebookConfigured, makeFacebook } from '@/lib/live/facebook';
import { relayConfigured, makeRelay } from '@/lib/live/relay';
import { youtubeConfigured, makeYouTube } from '@/lib/live/youtube';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// { state: 'live'|'ended', title, showOnSite, notify, startedAt?, videoUrl?, reason? }
export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, {}, async ({ deps, caller, ctx }) => setStatus({
    ...deps,
    facebook: facebookConfigured() ? makeFacebook() : null,
    relay: relayConfigured() ? makeRelay() : null,
    youtube: youtubeConfigured() ? makeYouTube() : null,
    sendPush: async (push) => sendToApps(fcmMessage(cleanPush(push))),
  }, caller, body, ctx));
}
