import { adminRoute, readJson } from '@/lib/admin/route';
import { executeWrite } from '@/lib/admin/writeService';

export const runtime = 'nodejs';

// The ONLY way the admin panel changes content. Every change is permission-checked,
// validated, revision-tracked and audit-logged here, in one atomic batch.
export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, {}, async ({ deps, caller, ctx }) => executeWrite(deps, caller, body.ops, ctx));
}
