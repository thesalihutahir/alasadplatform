import { adminRoute, readJson } from '@/lib/admin/route';
import { sendEmail } from '@/lib/email/send';
import { sendStatusEmail } from '@/lib/email/notices';

export const runtime = 'nodejs';

// Sends the branded status email to a volunteer or partner (Super Admins only).
export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, { capability: 'inbox.write' }, async ({ deps, caller, ctx }) =>
    sendStatusEmail({ ...deps, sendEmail }, caller, body, ctx));
}
