import { getMessaging } from 'firebase-admin/messaging';
import { sendNotification } from 'web-push';
import { getAdminDb } from '../firebaseAdmin';
import { sendWebPush, webPushConfigured, webPushVapid } from './webPush';

/**
 * Sends one FCM message to the Android apps, then the same notification to the iPhone web versions.
 * Returns the FCM message id. A web push problem never fails the send.
 */
export async function sendToApps(message) {
  const db = getAdminDb();
  const id = await getMessaging().send(message);
  if (webPushConfigured()) {
    const vapidDetails = webPushVapid();
    try {
      const r = await sendWebPush({ db, send: (sub, payload, opts) => sendNotification(sub, payload, { ...opts, vapidDetails }) }, message);
      if (r.failed) console.error(`[web-push] ${r.failed} failed, ${r.sent} sent`);
    } catch (e) { console.error('[web-push] failed:', e?.message || e); }
  }
  return id;
}
