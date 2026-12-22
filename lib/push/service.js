import { cleanPush, fcmMessage } from './message';
import { writeAudit } from '../admin/audit';
import { ApiError } from '../admin/errors';

/**
 * Sends one push to the app and records it.
 * deps: { db, serverTimestamp, sendPush(message) -> messageId }
 */
export async function sendPush(deps, caller, input, ctx = {}) {
  let push;
  try { push = cleanPush(input); } catch (e) { throw new ApiError(400, 'invalid', e.message); }
  let messageId;
  try {
    messageId = await deps.sendPush(fcmMessage(push));
  } catch (e) {
    await writeAudit(deps, { actor: caller, action: 'push.send', category: 'content', outcome: 'failed', summary: `Push "${push.title}" failed`, ctx });
    throw new ApiError(502, 'push_failed', 'The notification could not be sent. Check that Firebase Cloud Messaging is enabled for the project, then try again.');
  }
  const ref = await deps.db.collection('push_log').add({
    ...push, messageId, sentAt: deps.serverTimestamp(), sentBy: { uid: caller.uid, name: caller.displayName || caller.email || '' },
  });
  await writeAudit(deps, { actor: caller, action: 'push.send', category: 'content', entity: { type: 'push', id: ref.id, title: push.title },
    summary: `Sent app notification "${push.title}" to ${push.topic}`, ctx });
  return { ok: true, id: ref.id };
}

/** Last 30 notifications sent, newest first. */
export async function listPushes(deps) {
  const snap = await deps.db.collection('push_log').orderBy('sentAt', 'desc').limit(30).get();
  return {
    pushes: snap.docs.map((d) => {
      const x = d.data();
      return { id: d.id, topic: x.topic, title: x.title, body: x.body, image: x.image, path: x.path, by: x.sentBy?.name || '', sentAt: x.sentAt?.toMillis ? x.sentAt.toMillis() : null };
    }),
  };
}
