import { adminRoute } from '@/lib/admin/route';
import { testPreview } from '@/lib/live/service';
import { facebookConfigured, makeFacebook } from '@/lib/live/facebook';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Private test only: { status, previewUrl, receiving, width, height, kbps, note }.
// previewUrl is a DASH (.mpd) address from Facebook; it is never shown to the public.
export async function GET(request) {
  const facebook = facebookConfigured() ? makeFacebook() : null;
  return adminRoute(request, {}, async ({ deps, caller }) => testPreview({ ...deps, facebook }, caller));
}
