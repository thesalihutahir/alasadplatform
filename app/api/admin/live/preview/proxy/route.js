import { realDeps } from '@/lib/admin/deps';
import { authenticate } from '@/lib/admin/auth';
import { requestContext } from '@/lib/admin/audit';
import { errorResponse } from '@/lib/admin/route';
import { ApiError } from '@/lib/admin/errors';
import { currentTest, previewUrlAllowed, absolutizeManifest } from '@/lib/live/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Private test only: passes Facebook's preview video (manifest and pieces) through our website, for
// browsers that Facebook does not let play it directly. Signed-in admins who may go live only, and only
// Facebook video addresses. Nothing is stored.
export async function GET(request) {
  try {
    const deps = realDeps();
    const { caller } = await authenticate(deps, request, { ctx: requestContext(request) });
    await currentTest(deps, caller);
    const u = new URL(request.url).searchParams.get('u') || '';
    if (!previewUrlAllowed(u)) throw new ApiError(400, 'invalid', 'Not a Facebook video address.');
    const range = request.headers.get('range');
    const res = await fetch(u, { headers: range ? { Range: range } : {}, cache: 'no-store', redirect: 'follow' });
    const headers = new Headers({ 'Cache-Control': 'no-store' });
    const type = res.headers.get('content-type') || '';
    if (/dash\+xml|xml/.test(type) || /\.mpd$/.test(new URL(u).pathname)) {
      const text = absolutizeManifest(await res.text(), res.url || u);
      headers.set('content-type', type || 'application/dash+xml');
      return new Response(text, { status: res.status, headers });
    }
    for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
      const v = res.headers.get(h);
      if (v) headers.set(h, v);
    }
    return new Response(res.body, { status: res.status, headers });
  } catch (err) {
    return errorResponse(err);
  }
}
