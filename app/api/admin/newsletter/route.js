import { FieldValue } from 'firebase-admin/firestore';
import { adminRoute, readJson } from '@/lib/admin/route';
import { sendEmail, sendBatch } from '@/lib/email/send';
import { unsubscribeToken } from '@/lib/email/tokens';
import { previewIssue, sendTest, sendIssue, resumeIssue, listIssues, activeSubscribers } from '@/lib/email/newsletter';
import { ApiError } from '@/lib/admin/errors';

export const runtime = 'nodejs';
export const maxDuration = 60;

const withMail = (deps) => ({ ...deps, sendEmail, sendBatch, unsubscribeToken, arrayUnion: (...v) => FieldValue.arrayUnion(...v) });

// Newsletter issues: list past sends and how many people will receive the next one.
export async function GET(request) {
  return adminRoute(request, { capability: 'newsletter.send' }, async ({ deps }) => ({
    ...(await listIssues(deps)), subscribers: (await activeSubscribers(deps.db)).length,
  }));
}

// { action: 'preview' | 'test' | 'send' | 'resume', issue?, id? }
export async function POST(request) {
  const body = await readJson(request);
  return adminRoute(request, { capability: 'newsletter.send' }, async ({ deps, caller, ctx }) => {
    const d = withMail(deps);
    switch (body?.action) {
      case 'preview': return previewIssue(body.issue);
      case 'test': return sendTest(d, caller, body.issue);
      case 'send': return sendIssue(d, caller, body.issue, ctx);
      case 'resume': return resumeIssue(d, caller, body.id, ctx);
      default: throw new ApiError(400, 'invalid', 'Unknown action.');
    }
  });
}
