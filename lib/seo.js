import { cache } from 'react';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { isLive } from '@/lib/visibility';
import { serialize } from '@/lib/serialize';

export const SITE_URL = 'https://www.alasadfoundation.org';
export const SITE_NAME = 'Al-Asad Education Foundation';
export const FALLBACK_IMAGE = `${SITE_URL}/fallback.webp`;

/** Turn a stored image value (absolute URL or site-relative path) into an absolute URL. */
export function absoluteImage(value) {
  if (!value || typeof value !== 'string') return FALLBACK_IMAGE;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/')) return `${SITE_URL}${value}`;
  return FALLBACK_IMAGE;
}

/**
 * Server-side document lookup for generateMetadata.
 * Returns { state: 'ok' | 'missing' | 'error', data? } so callers can tell a
 * genuinely missing record (-> 404) from an infrastructure failure (-> generic metadata).
 */
export const getDocForMeta = cache(async (collectionName, id) => {
  if (!id || typeof id !== 'string' || id.includes('/') || id === '.' || id === '..') {
    return { state: 'missing' };
  }
  try {
    const snap = await getAdminDb().collection(collectionName).doc(id).get();
    // Drafts, scheduled-for-later and trashed items are treated exactly like missing pages.
    return snap.exists && isLive(snap.data()) ? { state: 'ok', data: snap.data() } : { state: 'missing' };
  } catch (err) {
    console.error(`Metadata lookup failed for ${collectionName}/${id}:`, err?.message || err);
    return { state: 'error' };
  }
});

/**
 * The same lookup, shaped for a page component: returns the item as plain data
 * ({ id, ...fields }) for server rendering, or null (missing or lookup failed —
 * the client page then loads it in the browser as before).
 * Calls share one database read with generateMetadata per request.
 */
export async function getInitialItem(collectionName, id) {
  const r = await getDocForMeta(collectionName, id);
  return r.state === 'ok' ? { id, ...serialize(r.data) } : null;
}

/** Finds a blog post in articles, news or research. Returns { collection, item } or null. */
export const findPost = cache(async (id) => {
  for (const col of ['articles', 'news', 'research']) {
    const r = await getDocForMeta(col, id);
    if (r.state === 'ok') return { collection: col, item: { id, ...serialize(r.data) } };
    if (r.state === 'error') return null;
  }
  return null;
});

/**
 * Standard metadata for a public detail page (audio, video, series, playlist, …).
 * Missing, draft, scheduled or trashed items produce a real 404.
 */
export async function detailMetadata({ collection, id, urlPath, suffix, fallbackDescription, imageField = 'thumbnail', ogType = 'website', notFound }) {
  const result = await getDocForMeta(collection, id);
  if (result.state === 'missing') notFound();
  if (result.state === 'error') return { title: SITE_NAME };
  const data = result.data;
  const title = data.title || SITE_NAME;
  const description = data.description || fallbackDescription;
  const image = absoluteImage(data[imageField]);
  const url = `${SITE_URL}${urlPath}/${id}`;
  return {
    title: `${title} | ${suffix}`,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: SITE_NAME, images: [{ url: image }], type: ogType },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

/** Static metadata for a section/index page. */
export function pageMeta({ title, description, path }) {
  const full = `${title} | ${SITE_NAME}`;
  const url = `${SITE_URL}${path}`;
  return {
    title: full,
    description,
    alternates: { canonical: url },
    openGraph: { title: full, description, url, siteName: SITE_NAME, images: [{ url: FALLBACK_IMAGE }], type: 'website' },
    twitter: { card: 'summary_large_image', title: full, description, images: [FALLBACK_IMAGE] },
  };
}

/** Metadata for /blogs/read/[id]: the id may belong to an article, news item or research paper. */
export async function articleMetadata(id, notFound) {
  let state = 'missing';
  let data = null;
  for (const col of ['articles', 'news', 'research']) {
    const r = await getDocForMeta(col, id);
    if (r.state === 'ok') { data = r.data; state = 'ok'; break; }
    if (r.state === 'error') state = 'error';
  }
  if (state === 'missing') notFound();
  if (state === 'error') return { title: SITE_NAME };
  const title = data.seoTitle || data.title || data.headline || data.researchTitle || SITE_NAME;
  const description = String(data.seoDescription || data.excerpt || data.abstract || data.summary || 'Read more from Al-Asad Education Foundation.').slice(0, 200);
  const image = absoluteImage(data.featuredImage);
  const url = `${SITE_URL}/blogs/read/${id}`;
  return {
    title: `${title} | ${SITE_NAME}`,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: SITE_NAME, images: [{ url: image, alt: data.imageAlt || title }], type: 'article' },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}
