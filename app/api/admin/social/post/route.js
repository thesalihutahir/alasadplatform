import { adminRoute, readJson } from '@/lib/admin/route';
import { postToSocial } from '@/lib/social/post';
import { socialDeps } from '@/lib/social/deps';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300; // a video goes to YouTube through the server

// { media: { kind, url | key }, title, caption, platforms[], item? } -> { results: [{ id, ok, link?, note? }] }
export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, { capability: 'content.write' }, async ({ deps, caller, ctx }) => postToSocial(socialDeps(deps), caller, body, ctx));
}
