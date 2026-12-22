// What the "Notify app users" switch says and opens for each kind of content.
// Shared by the admin forms, the App Notifications page and the server, so they never disagree.
import { LIMITS } from './message';

export const NOTIFY = {
  audios: { label: 'Audio', prefix: 'New audio', path: (id) => `/media/audios/play/${id}` },
  videos: { label: 'Video', prefix: 'New video', path: (id) => `/media/videos/${id}` },
  podcasts: { label: 'Podcast', prefix: 'New episode', path: (id) => `/media/podcasts/play/${id}` },
  ebooks: { label: 'eBook', prefix: 'New eBook', path: (id) => `/media/ebooks/read/${id}` },
  articles: { label: 'Article', prefix: 'New article', path: (id) => `/blogs/read/${id}?type=article` },
  news: { label: 'News', prefix: 'News', path: (id) => `/blogs/read/${id}?type=news` },
  research: { label: 'Research', prefix: 'New research', path: (id) => `/blogs/read/${id}?type=research` },
  programs: { label: 'Program', prefix: 'Program', path: (id) => `/programs/${id}` },
  events: { label: 'Event', prefix: 'Event', path: () => '/events' },
  audio_series: { label: 'Audio series', prefix: 'New series', path: (id) => `/media/audios/series/${id}` },
  video_playlists: { label: 'Playlist', prefix: 'New playlist', path: (id) => `/media/videos/playlists/${id}` },
  podcast_shows: { label: 'Show', prefix: 'New show', path: (id) => `/media/podcasts/shows/${id}` },
  ebook_collections: { label: 'Collection', prefix: 'New collection', path: (id) => `/media/ebooks/collections/${id}` },
  gallery_albums: { label: 'Album', prefix: 'New album', path: (id) => `/media/gallery/albums/${id}` },
  gallery_photos: { label: 'Photos', prefix: 'New photos', path: (id, d) => (d?.albumId && d.albumId !== 'uncategorized' ? `/media/gallery/albums/${d.albumId}` : '/media/gallery') },
};

const cut = (text, max) => { const s = String(text || '').replace(/\s+/g, ' ').trim(); return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s; };

/** The ready-made wording, which the admin can still change. */
export const notifyTitle = (kind, title) => cut(`${NOTIFY[kind].prefix}: ${String(title || '').trim()}`, LIMITS.title);
export const notifyBody = (text) => cut(text, 200);
