import { adminRoute, readJson } from '@/lib/admin/route';
import { replyToComment } from '@/lib/live/service';
import { facebookConfigured, makeFacebook } from '@/lib/live/facebook';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// { commentId, message } → { ok, id }: replies as the Page to a comment on the current public live.
export async function POST(request) {
  const body = await readJson(request);
  const facebook = facebookConfigured() ? makeFacebook() : null;
  return adminRoute(request, {}, async ({ deps, caller, ctx }) => replyToComment({ ...deps, facebook }, caller, body, ctx));
}
