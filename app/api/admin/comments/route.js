import { ApiError } from '@/lib/admin/errors';
import { adminRoute, readJson } from '@/lib/admin/route';
import { listComments, deleteComment } from '@/lib/admin/commentsService';

export const runtime = 'nodejs';

export async function GET(request) {
  return adminRoute(request, { capability: 'comments.moderate' }, async ({ deps }) => listComments(deps));
}

export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, { capability: 'comments.moderate' }, async ({ deps, caller, ctx }) => {
    if (body.action !== 'delete') throw new ApiError(400, 'bad_action', 'Unknown action.');
    return deleteComment(deps, caller, body.path, ctx);
  });
}
