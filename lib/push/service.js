import { cleanPush, fcmMessage } from './message';
import { NOTIFY } from './content';
import { writeAudit } from '../admin/audit';
import { ApiError } from '../admin/errors';

const HIDDEN = ['Draft', 'Scheduled', 'Trashed', 'Archived'];

/**
 * Sends one push to everyone who uses the app, and records it.
 * input.item { collection, id } ties it to a published item: the link is worked out here and the
 * item remembers when its notification went out. caller is null for scheduled items.
 * deps: { db, serverTimestamp, sendPush(message) -> messageId }
 */
export async function sendPush(deps, caller, input, ctx = {}) {
  const itemRef = await publishedItem(deps, input?.item);
  let push;
  try { push = cleanPush(itemRef ? { ...input, path: itemRef.path } : input); } catch (e) { throw new ApiError(400, 'invalid', e.message); }
  let messageId;
  try {
    messageId = await deps.sendPush(fcmMessage(push));
  } catch {
    await writeAudit(deps, { actor: caller, action: 'push.send', category: 'content', outcome: 'failed', summary: `Push "${push.title}" failed`, ctx });
    throw new ApiError(502, 'push_failed', 'The notification could not be sent. Check that Firebase Cloud Messaging is enabled for the project, then try again.');
  }
  // It has gone out: a problem while recording it must not look like a failed send, or it would be sent twice.
  let id = null;
  try {
    const ref = await deps.db.collection('push_log').add({
      ...push, messageId, sentAt: deps.serverTimestamp(),
      sentBy: caller ? { uid: caller.uid, name: caller.displayName || caller.email || '' } : { uid: null, name: 'Scheduled' },
    });
    id = ref.id;
    if (itemRef) await itemRef.ref.update({ notifiedAt: deps.serverTimestamp() });
    await writeAudit(deps, { actor: caller, action: 'push.send', category: 'content', entity: { type: 'push', id, title: push.title },
      summary: `Sent app notification "${push.title}" to everyone`, ctx });
  } catch (e) { console.error('push sent but not fully recorded:', e?.message || e); }
  return { ok: true, id };
}

async function publishedItem(deps, item) {
  if (!item) return null;
  const kind = Object.prototype.hasOwnProperty.call(NOTIFY, item.collection) ? NOTIFY[item.collection] : null;
  if (!kind || typeof item.id !== 'string' || !/^[\w-]{1,128}$/.test(item.id)) throw new ApiError(400, 'invalid', 'This item cannot be announced.');
  const ref = deps.db.collection(item.collection).doc(item.id);
  const snap = await ref.get();
  const data = snap.exists ? snap.data() : null;
  if (!data || data.trashed || HIDDEN.includes(data.status)) throw new ApiError(400, 'not_published', 'Publish it first, then notify app users.');
  return { ref, path: kind.path(item.id, data) };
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
