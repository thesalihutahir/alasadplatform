import { adminRoute } from '@/lib/admin/route';
import { liveAudience } from '@/lib/live/service';
import { facebookConfigured, makeFacebook } from '@/lib/live/facebook';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Public live on the connected Page: { available, viewers, comments: [{id, name, message, at, fromPage}], note?, needsPermission? }.
export async function GET(request) {
  const after = new URL(request.url).searchParams.get('after') || '';
  const facebook = facebookConfigured() ? makeFacebook() : null;
  return adminRoute(request, {}, async ({ deps, caller }) => liveAudience({ ...deps, facebook }, caller, { after: after.slice(0, 120) }));
}
