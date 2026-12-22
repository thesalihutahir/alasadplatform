import { adminRoute, readJson } from '@/lib/admin/route';
import { videoUpload } from '@/lib/admin/videoUploadService';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, { capability: 'content.write' }, async ({ deps }) => videoUpload(deps, body));
}
