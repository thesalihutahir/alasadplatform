import { adminRoute } from '@/lib/admin/route';
import { currentTest, probePreview } from '@/lib/live/service';
import { makeFacebook, facebookConfigured } from '@/lib/live/facebook';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Private test only: why a browser can or can't play Facebook's preview (no keys, no video).
export async function GET(request) {
  return adminRoute(request, {}, async ({ deps, caller }) => {
    const f = await currentTest(deps, caller);
    if (!facebookConfigured()) return { ok: false, error: 'The Facebook Page is not connected.' };
    const p = await makeFacebook().preview(f.id);
    if (!p.previewUrl) return { ok: false, error: 'Facebook has no preview for this test yet.' };
    return { ok: true, probe: await probePreview(p.previewUrl, { origin: new URL(request.url).origin }) };
  });
}
