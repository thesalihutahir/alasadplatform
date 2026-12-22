import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { isLive, toMillis } from '@/lib/visibility';

// A compact list of everything public, for the site search page. Built on the server and
// cached for 10 minutes, so visitors' searches cost no database reads of their own.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic'; // cached at the CDN for 10 minutes (Cache-Control below)

const SOURCES = [
    { col: 'audios', type: 'Audio', href: (id) => `/media/audios/play/${id}`, title: (d) => d.title, sub: (d) => d.series || d.speaker, image: (d) => d.thumbnail },
    { col: 'videos', type: 'Video', href: (id) => `/media/videos/${id}`, title: (d) => d.title, sub: (d) => d.playlist, image: (d) => d.thumbnail },
    { col: 'podcasts', type: 'Podcast', href: (id) => `/media/podcasts/play/${id}`, title: (d) => d.title, sub: (d) => d.show, image: (d) => d.thumbnail },
    { col: 'ebooks', type: 'eBook', href: (id) => `/media/ebooks/read/${id}`, title: (d) => d.title, sub: (d) => d.author, image: (d) => d.coverUrl },
    { col: 'articles', type: 'Article', published: true, href: (id) => `/blogs/read/${id}?type=article`, title: (d) => d.title, sub: (d) => d.excerpt, image: (d) => d.featuredImage },
    { col: 'news', type: 'News', published: true, href: (id) => `/blogs/read/${id}?type=news`, title: (d) => d.headline || d.title, sub: (d) => d.shortDescription, image: (d) => d.featuredImage },
    { col: 'research', type: 'Research', published: true, href: (id) => `/blogs/read/${id}`, title: (d) => d.researchTitle || d.title, sub: (d) => d.authors || d.abstract, image: (d) => d.featuredImage },
    { col: 'audio_series', type: 'Audio series', href: (id) => `/media/audios/series/${id}`, title: (d) => d.title, sub: (d) => d.description, image: (d) => d.cover },
    { col: 'video_playlists', type: 'Video series', href: (id) => `/media/videos/playlists/${id}`, title: (d) => d.title, sub: (d) => d.description, image: (d) => d.cover },
    { col: 'podcast_shows', type: 'Podcast show', href: (id) => `/media/podcasts/shows/${id}`, title: (d) => d.title, sub: (d) => d.description, image: (d) => d.cover },
    { col: 'ebook_collections', type: 'eBook collection', href: (id) => `/media/ebooks/collections/${id}`, title: (d) => d.title, sub: (d) => d.description, image: (d) => d.cover },
    { col: 'programs', type: 'Program', href: (id) => `/programs/${id}`, title: (d) => d.title, sub: (d) => d.excerpt, image: (d) => d.coverImage },
];

const clip = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');

export async function GET() {
    try {
        const db = getAdminDb();
        const now = Date.now();
        const lists = await Promise.all(SOURCES.map(async (s) => {
            try {
                const snap = await db.collection(s.col).orderBy('createdAt', 'desc').limit(500).get();
                return snap.docs.map((doc) => {
                    const d = doc.data();
                    if (!isLive(d, now)) return null;
                    if (s.published && d.status && d.status !== 'Published') return null;
                    const title = clip(s.title(d), 160);
                    if (!title) return null;
                    return {
                        t: s.type,
                        id: doc.id,
                        title,
                        sub: clip(s.sub(d), 120),
                        img: typeof s.image(d) === 'string' ? s.image(d) : null,
                        lang: d.language || d.category || '',
                        at: toMillis(d.createdAt) || 0,
                        href: s.href(doc.id),
                    };
                }).filter(Boolean);
            } catch (e) {
                console.error(`search-index: ${s.col} failed`, e.message);
                return [];
            }
        }));
        const items = lists.flat().sort((a, b) => b.at - a.at);
        return NextResponse.json({ items, builtAt: now }, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600' } });
    } catch (e) {
        console.error('search-index failed', e);
        return NextResponse.json({ items: [], error: 'unavailable' }, { status: 503 });
    }
}
