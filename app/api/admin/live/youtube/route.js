import { adminRoute, readJson } from '@/lib/admin/route';
import { youtubeConnection } from '@/lib/live/service';
import { youtubeConfigured, makeYouTube } from '@/lib/live/youtube';

export const runtime = 'nodejs';

// Super Admin: { action: 'connect' } -> { url } (open it to sign in with Google), or { action: 'disconnect' }.
export async function POST(request) {
  const body = await readJson(request);
  const youtube = youtubeConfigured() ? makeYouTube() : null;
  return adminRoute(request, {}, async ({ deps, caller, ctx }) => youtubeConnection({ ...deps, youtube }, caller, body, ctx));
}
