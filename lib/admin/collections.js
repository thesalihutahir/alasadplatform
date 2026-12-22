// Server-side registry of everything the admin API may write.
// Each entry is the single source of truth for: who may write, soft-delete
// behaviour, revision tracking, publish-state handling and relations.

const CONTENT = 'content.write';

const PUBLISH = {
  publishState: true, // Draft / Published / Scheduled supported in `status`
  trash: true,
  revisions: true,
  cap: CONTENT,
};
const RECORD = { trash: true, revisions: true, cap: CONTENT };

export const COLLECTIONS = {
  // ---- Written content -------------------------------------------------
  articles: { ...PUBLISH, label: 'Article', titleField: 'title', counters: ['likes'], path: '/admin/blogs' },
  news: { ...PUBLISH, label: 'News item', titleField: 'headline', counters: ['likes'], path: '/admin/blogs' },
  research: { ...PUBLISH, label: 'Research paper', titleField: 'researchTitle', counters: ['likes'], path: '/admin/blogs' },
  programs: { ...RECORD, label: 'Program', titleField: 'title', path: '/admin/programs' },
  events: { ...RECORD, label: 'Event', titleField: 'title', path: '/admin/events' },
  // ---- Media -----------------------------------------------------------
  audios: {
    ...PUBLISH, label: 'Audio', titleField: 'title', counters: ['plays', 'downloads', 'likes'], path: '/admin/audios',
    relations: [{ field: 'series', idField: 'seriesId', parent: 'audio_series' }],
  },
  audio_series: {
    ...RECORD, label: 'Audio series', titleField: 'title', path: '/admin/audios',
    children: [{ collection: 'audios', field: 'series', idField: 'seriesId' }],
  },
  videos: {
    ...PUBLISH, label: 'Video', titleField: 'title', counters: ['views'], path: '/admin/videos',
    relations: [{ field: 'playlist', idField: 'playlistId', parent: 'video_playlists' }],
  },
  video_playlists: {
    ...RECORD, label: 'Video playlist', titleField: 'title', path: '/admin/videos',
    children: [{ collection: 'videos', field: 'playlist', idField: 'playlistId' }],
  },
  podcasts: {
    ...PUBLISH, label: 'Podcast episode', titleField: 'title', counters: ['plays', 'downloads', 'likes'], path: '/admin/podcasts',
    relations: [{ field: 'show', idField: 'showId', parent: 'podcast_shows' }],
  },
  podcast_shows: {
    ...RECORD, label: 'Podcast show', titleField: 'title', path: '/admin/podcasts',
    children: [{ collection: 'podcasts', field: 'show', idField: 'showId' }],
  },
  ebooks: {
    ...PUBLISH, label: 'eBook', titleField: 'title', counters: ['likes', 'reads', 'downloads'], path: '/admin/ebooks',
    relations: [{ field: 'collection', idField: 'collectionId', parent: 'ebook_collections' }],
  },
  ebook_collections: {
    ...RECORD, label: 'eBook collection', titleField: 'title', path: '/admin/ebooks',
    children: [{ collection: 'ebooks', field: 'collection', idField: 'collectionId' }],
  },
  gallery_albums: { ...RECORD, label: 'Gallery album', titleField: 'title', path: '/admin/gallery' },
  gallery_photos: { ...PUBLISH, label: 'Gallery photo', titleField: 'caption', path: '/admin/gallery' },

  // ---- Inboxes (Super Admin writes; statuses and removal) ---------------
  volunteers: { cap: 'inbox.write', label: 'Volunteer application', titleField: 'fullName', path: '/admin/volunteers' },
  partners: { cap: 'inbox.write', label: 'Partnership inquiry', titleField: 'organization', path: '/admin/partners' },
  contact_messages: { cap: 'inbox.write', label: 'Contact message', titleField: 'subject', path: '/admin/messages' },
  newsletter_subscribers: { cap: 'inbox.write', label: 'Newsletter subscriber', titleField: 'email', path: '/admin/subscribers' },

  // ---- Directories (Super Admin writes) --------------------------------
  team_members: { cap: 'directory.write', label: 'Media team member', titleField: 'name', path: '/admin/settings/team' },
  leadership_members: { cap: 'directory.write', label: 'Leadership member', titleField: 'name', path: '/admin/settings/leadership' },

  // ---- Finance (Super Admin; records are voided, never deleted) --------
  donations: { cap: 'finance.write', label: 'Donation', titleField: 'reference', noDelete: true, path: '/admin/donations' },
  donation_funds: { ...RECORD, cap: 'finance.write', label: 'Donation fund', titleField: 'title', path: '/admin/donations' },

  // ---- Settings (Super Admin) ------------------------------------------
  general_settings: { cap: 'settings.write', label: 'Site setting', settings: true, path: '/admin/settings' },
  settings: { cap: 'settings.write', label: 'Private setting', settings: true, path: '/admin/settings' },
};

export const COUNTER_FIELDS = ['likes', 'plays', 'downloads', 'reads', 'views'];

// Fields that clients can never set directly.
export const PROTECTED_FIELDS = [
  'id', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'trashed', 'trashedAt',
  'trashedBy', 'statusBeforeTrash', 'publishedAt', 'seoLocked', 'notifiedAt',
];

export const PUBLISH_STATES = ['Draft', 'Published', 'Scheduled'];
export const TRASH_DAYS = 30;
export const MAX_REVISIONS = 20;

export function collectionConfig(name) {
  return Object.prototype.hasOwnProperty.call(COLLECTIONS, name) ? COLLECTIONS[name] : null;
}
