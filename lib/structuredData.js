import { SITE_URL, SITE_NAME, absoluteImage } from '@/lib/seo';

// schema.org builders for detail pages. Each returns a JSON-LD @graph with the
// item itself and a breadcrumb trail. Fields that are missing are left out.

const ORG = { '@type': 'Organization', name: SITE_NAME, url: SITE_URL, logo: { '@type': 'ImageObject', url: `${SITE_URL}/headerlogo.svg` } };
const LANG = { English: 'en', Arabic: 'ar', Hausa: 'ha' };

const clean = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)));
const iso = (v) => {
  if (!v) return undefined;
  const d = new Date(v);
  return isNaN(d.getTime()) ? undefined : d.toISOString();
};
const plain = (text, max = 300) => {
  if (!text) return undefined;
  const t = String(text).replace(/[#*_>`~\[\]()!-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};
const youtubeId = (item) => {
  if (item.videoId && /^[\w-]{11}$/.test(item.videoId)) return item.videoId;
  const m = String(item.url || item.videoUrl || '').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
  return m ? m[1] : undefined;
};

function breadcrumbs(trail) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.filter(Boolean).map(([name, path], i) => clean({ '@type': 'ListItem', position: i + 1, name, item: path ? `${SITE_URL}${path}` : undefined })),
  };
}
const graph = (...nodes) => ({ '@context': 'https://schema.org', '@graph': nodes });

export function postLd(found, id) {
  if (!found) return null;
  const { collection, item } = found;
  const url = `${SITE_URL}/blogs/read/${id}`;
  const title = item.title || item.headline || item.researchTitle;
  const section = { articles: ['Articles', '/blogs/articles'], news: ['News & Updates', '/blogs/updates'], research: ['Research', '/blogs/research-and-publications'] }[collection];
  const node = clean({
    '@type': collection === 'research' ? 'ScholarlyArticle' : collection === 'news' ? 'NewsArticle' : 'Article',
    headline: plain(title, 110),
    description: plain(item.seoDescription || item.excerpt || item.shortDescription || item.abstract || item.body),
    image: [absoluteImage(item.featuredImage)],
    datePublished: iso(item.publishAt || item.createdAt || item.date),
    dateModified: iso(item.updatedAt || item.publishAt || item.createdAt),
    author: item.author || item.authors ? { '@type': 'Person', name: String(item.author || item.authors) } : ORG,
    publisher: ORG,
    inLanguage: LANG[item.language],
    articleSection: item.category,
    mainEntityOfPage: url,
    url,
  });
  return graph(node, breadcrumbs([['Home', '/'], ['Blogs', '/blogs'], section, [plain(title, 80)]]));
}

export function videoLd(item, id) {
  if (!item) return null;
  const vid = youtubeId(item);
  const url = `${SITE_URL}/media/videos/${id}`;
  const node = clean({
    '@type': 'VideoObject',
    name: plain(item.title, 100),
    description: plain(item.description) || `${item.title} — a video from ${SITE_NAME}.`,
    thumbnailUrl: [item.thumbnail ? absoluteImage(item.thumbnail) : vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : absoluteImage(null)],
    uploadDate: iso(item.date || item.publishAt || item.createdAt),
    duration: item.videoFile?.duration ? `PT${Math.round(item.videoFile.duration)}S` : undefined,
    embedUrl: vid ? `https://www.youtube.com/embed/${vid}` : undefined,
    contentUrl: item.videoFile?.key ? `${SITE_URL}/api/video/videos/${id}` : vid ? `https://www.youtube.com/watch?v=${vid}` : undefined,
    publisher: ORG,
    url,
  });
  const crumbs = breadcrumbs([['Home', '/'], ['Media', '/media'], ['Videos', '/media/videos'], [plain(item.title, 80)]]);
  // Google needs an upload date for video results; without one, publish only the breadcrumbs.
  return node.uploadDate ? graph(node, crumbs) : graph(crumbs);
}

export function audioLd(item, id) {
  if (!item) return null;
  const url = `${SITE_URL}/media/audios/play/${id}`;
  const node = clean({
    '@type': 'AudioObject',
    name: plain(item.title, 110),
    description: plain(item.description),
    contentUrl: item.audioUrl,
    encodingFormat: 'audio/mpeg',
    uploadDate: iso(item.date || item.publishAt || item.createdAt),
    image: absoluteImage(item.thumbnail),
    author: item.speaker ? { '@type': 'Person', name: item.speaker } : undefined,
    publisher: ORG,
    inLanguage: LANG[item.language],
    url,
  });
  return graph(node, breadcrumbs([['Home', '/'], ['Media', '/media'], ['Audios', '/media/audios'], [plain(item.title, 80)]]));
}

export function podcastLd(item, id) {
  if (!item) return null;
  const url = `${SITE_URL}/media/podcasts/play/${id}`;
  const node = clean({
    '@type': 'PodcastEpisode',
    name: plain(item.title, 110),
    description: plain(item.description),
    datePublished: iso(item.date || item.publishAt || item.createdAt),
    image: absoluteImage(item.thumbnail),
    associatedMedia: item.audioUrl ? { '@type': 'MediaObject', contentUrl: item.audioUrl } : undefined,
    partOfSeries: item.show ? { '@type': 'PodcastSeries', name: item.show } : undefined,
    publisher: ORG,
    url,
  });
  return graph(node, breadcrumbs([['Home', '/'], ['Media', '/media'], ['Podcasts', '/media/podcasts'], [plain(item.title, 80)]]));
}

export function bookLd(item, id) {
  if (!item) return null;
  const url = `${SITE_URL}/media/ebooks/read/${id}`;
  const node = clean({
    '@type': 'Book',
    name: plain(item.title, 110),
    description: plain(item.description),
    author: item.author ? { '@type': 'Person', name: item.author } : undefined,
    publisher: item.publisher ? { '@type': 'Organization', name: item.publisher } : ORG,
    image: absoluteImage(item.coverUrl),
    inLanguage: LANG[item.language],
    datePublished: item.year ? String(item.year) : undefined,
    bookFormat: 'https://schema.org/EBook',
    url,
  });
  return graph(node, breadcrumbs([['Home', '/'], ['Media', '/media'], ['eBooks', '/media/ebooks'], [plain(item.title, 80)]]));
}

export function programLd(item, id) {
  if (!item) return null;
  return graph(breadcrumbs([['Home', '/'], ['Programs', '/programs'], [plain(item.title, 80)]]));
}
