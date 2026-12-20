import { getAdminDb } from '@/lib/firebaseAdmin';
import { isLive, toMillis } from '@/lib/visibility';
import { SITE_URL } from '@/lib/seo';

// Regenerated at most once an hour; new content appears without a redeploy.
export const revalidate = 3600;
export const runtime = 'nodejs';

const STATIC_PATHS = [
  ['/', 1.0, 'daily'],
  ['/about', 0.8, 'monthly'],
  ['/programs', 0.8, 'weekly'],
  ['/programs/educational-support', 0.6, 'monthly'],
  ['/programs/community-development', 0.6, 'monthly'],
  ['/programs/training-and-innovation', 0.6, 'monthly'],
  ['/media', 0.8, 'daily'],
  ['/media/videos', 0.8, 'daily'],
  ['/media/videos/playlists', 0.6, 'weekly'],
  ['/media/audios', 0.8, 'daily'],
  ['/media/audios/series', 0.6, 'weekly'],
  ['/media/podcasts', 0.8, 'daily'],
  ['/media/podcasts/shows', 0.6, 'weekly'],
  ['/media/ebooks', 0.7, 'weekly'],
  ['/media/ebooks/collections', 0.6, 'weekly'],
  ['/media/gallery', 0.6, 'weekly'],
  ['/media/gallery/albums', 0.5, 'weekly'],
  ['/blogs', 0.8, 'daily'],
  ['/blogs/articles', 0.8, 'daily'],
  ['/blogs/updates', 0.8, 'daily'],
  ['/blogs/research-and-publications', 0.7, 'weekly'],
  ['/get-involved', 0.7, 'monthly'],
  ['/get-involved/donate', 0.8, 'weekly'],
  ['/get-involved/volunteer', 0.6, 'monthly'],
  ['/get-involved/partner-with-us', 0.6, 'monthly'],
  ['/contact', 0.6, 'yearly'],
  ['/faq', 0.5, 'monthly'],
  ['/terms-and-policies', 0.3, 'yearly'],
];

// Collection → public detail route.
const DYNAMIC = [
  ['articles', '/blogs/read'],
  ['news', '/blogs/read'],
  ['research', '/blogs/read'],
  ['videos', '/media/videos'],
  ['video_playlists', '/media/videos/playlists'],
  ['audios', '/media/audios/play'],
  ['audio_series', '/media/audios/series'],
  ['podcasts', '/media/podcasts/play'],
  ['podcast_shows', '/media/podcasts/shows'],
  ['ebooks', '/media/ebooks/read'],
  ['ebook_collections', '/media/ebooks/collections'],
  ['gallery_albums', '/media/gallery/albums'],
  ['programs', '/programs'],
  ['donation_funds', '/get-involved/donate'],
];

const lastModified = (d) => {
  const t = toMillis(d.updatedAt) || toMillis(d.publishedAt) || toMillis(d.createdAt);
  return t ? new Date(t) : undefined;
};

export default async function sitemap() {
  const entries = STATIC_PATHS.map(([path, priority, changeFrequency]) => ({
    url: `${SITE_URL}${path === '/' ? '' : path}`, changeFrequency, priority,
  }));

  let db;
  try { db = getAdminDb(); } catch { return entries; } // no server credentials: static pages only

  const results = await Promise.allSettled(DYNAMIC.map(async ([col, base]) => {
    const snap = await db.collection(col).select('status', 'trashed', 'publishAt', 'updatedAt', 'publishedAt', 'createdAt').get();
    return snap.docs
      .filter((doc) => isLive(doc.data()))
      .map((doc) => ({ url: `${SITE_URL}${base}/${encodeURIComponent(doc.id)}`, lastModified: lastModified(doc.data()), changeFrequency: 'monthly', priority: 0.6 }));
  }));
  for (const r of results) {
    if (r.status === 'fulfilled') entries.push(...r.value);
    else console.error('sitemap: collection read failed:', r.reason?.message || r.reason);
  }
  return entries;
}
