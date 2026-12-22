// Builds and validates the push notifications the Admin sends to the mobile app.
// Pure functions (no Firebase), so they are easy to test.

/** Topics the app subscribes to. "all" reaches everyone with notifications on. */
export const PUSH_TOPICS = {
  all: 'Everyone (announcement)',
  audios: 'Audio listeners',
  videos: 'Video viewers',
  podcasts: 'Podcast listeners',
  ebooks: 'eBook readers',
  blogs: 'Blog readers',
  programs: 'Programs followers',
  events: 'Events followers',
};

export const LIMITS = { title: 65, body: 240 };

export class PushError extends Error {}

/**
 * Checks the admin's input and returns a clean { topic, title, body, image, path }.
 * Throws PushError with a readable message when something is wrong.
 */
export function cleanPush(input) {
  const src = input && typeof input === 'object' ? input : {};
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const topic = str(src.topic) || 'all';
  if (!Object.prototype.hasOwnProperty.call(PUSH_TOPICS, topic)) throw new PushError('Choose who should receive this notification.');
  const title = str(src.title);
  const body = str(src.body);
  if (!title) throw new PushError('Add a title.');
  if (title.length > LIMITS.title) throw new PushError(`Keep the title under ${LIMITS.title} characters.`);
  if (body.length > LIMITS.body) throw new PushError(`Keep the message under ${LIMITS.body} characters.`);
  const image = str(src.image);
  if (image && !/^https:\/\/[^\s]+$/i.test(image)) throw new PushError('The image must be an https link.');
  const path = str(src.path) || '/';
  if (!path.startsWith('/') || path.startsWith('//') || /\s/.test(path) || path.length > 300) throw new PushError('The link must be a page on this website, such as /media/audios.');
  return { topic, title, body, image: image || null, path };
}

/** The FCM HTTP v1 message for firebase-admin's messaging().send(). */
export function fcmMessage({ topic, title, body, image, path }) {
  const notification = { title, ...(body ? { body } : {}), ...(image ? { imageUrl: image } : {}) };
  return {
    topic,
    notification,
    data: { path, ...(image ? { image } : {}) },
    android: {
      priority: 'high',
      notification: { channelId: 'aef_updates', icon: 'ic_notification', color: '#D17600', ...(image ? { imageUrl: image } : {}) },
    },
  };
}
