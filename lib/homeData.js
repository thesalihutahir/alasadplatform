"use client";
// Homepage data: the same Firestore reads the homepage has always made, moved into a hook
// so the layout can change without touching the data logic.
import { useState, useEffect } from 'react';
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy, limit, doc } from 'firebase/firestore';
import { getDocs, getDoc } from '@/lib/publicReads';

export function useHomeData() {
    const [latestUpdates, setLatestUpdates] = useState([]);
    const [latestAudios, setLatestAudios] = useState([]);
    const [latestVideo, setLatestVideo] = useState(null);
    const [latestPodcast, setLatestPodcast] = useState(null);
    const [featuredProgram, setFeaturedProgram] = useState(null);
    const [upcomingEvents, setUpcomingEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [home, setHome] = useState(null); // Homepage settings managed in Admin → Homepage
    const show = (key) => home?.sections?.[key] !== false;

    // --- 2. Data Fetching ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                // Homepage settings from the admin panel (hero, announcement, sections, featured items)
                let cfg = null;
                try {
                    const homeSnap = await getDoc(doc(db, 'general_settings', 'homepage'));
                    if (homeSnap.exists()) { cfg = homeSnap.data(); setHome(cfg); }
                } catch { /* fall back to the built-in homepage */ }

                // A) Updates (Articles & News)
                const articlesQuery = query(collection(db, 'articles'), where('status', '==', 'Published'), orderBy('createdAt', 'desc'), limit(3));
                const newsQuery = query(collection(db, 'news'), where('status', '==', 'Published'), orderBy('createdAt', 'desc'), limit(3));
                
                // B) Media 
                const videosQuery = query(collection(db, 'videos'), orderBy('createdAt', 'desc'), limit(6));
                const podcastsQuery = query(collection(db, 'podcasts'), orderBy('createdAt', 'desc'), limit(6));
                const audiosQuery = query(collection(db, 'audios'), orderBy('createdAt', 'desc'), limit(9));

                // C) Programs (Active)
                const programQuery = query(collection(db, 'programs'), where('status', '==', 'Active'), orderBy('createdAt', 'desc'), limit(1));

                // D) Events
                const eventsQuery = query(collection(db, 'events'), where('status', '==', 'Upcoming'), orderBy('date', 'asc'), limit(3));

                // Execute all fetches
                const [articlesSnap, newsSnap, videosSnap, podcastsSnap, audiosSnap, programSnap, eventsSnap] = await Promise.all([
                    getDocs(articlesQuery),
                    getDocs(newsQuery),
                    getDocs(videosQuery),
                    getDocs(podcastsQuery),
                    getDocs(audiosQuery),
                    getDocs(programQuery),
                    getDocs(eventsQuery)
                ]);

                // --- PROCESS UPDATES ---
                const articlesData = articlesSnap.docs.map(doc => ({
                    id: doc.id,
                    type: 'article', 
                    displayCategory: 'Article',
                    image: doc.data().featuredImage, 
                    date: doc.data().createdAt,
                    ...doc.data()
                }));

                const newsData = newsSnap.docs.map(doc => ({
                    id: doc.id,
                    type: 'news', 
                    displayCategory: 'News',
                    title: doc.data().headline, 
                    excerpt: doc.data().shortDescription, 
                    image: doc.data().featuredImage,
                    date: doc.data().createdAt,
                    ...doc.data()
                }));

                const combinedUpdates = [...articlesData, ...newsData]
                    .sort((a, b) => (b.date?.seconds || 0) - (a.date?.seconds || 0))
                    .slice(0, 3);
                let updates = combinedUpdates;
                if (cfg?.featured?.articleId) {
                    try {
                        let fs = await getDoc(doc(db, 'articles', cfg.featured.articleId));
                        let type = 'article';
                        if (!fs.exists()) { fs = await getDoc(doc(db, 'news', cfg.featured.articleId)); type = 'news'; }
                        if (fs.exists() && fs.data().status === 'Published') {
                            const d = fs.data();
                            const featured = { id: fs.id, type, displayCategory: type === 'news' ? 'News' : 'Article', image: d.featuredImage, date: d.createdAt, ...d, ...(type === 'news' ? { title: d.headline, excerpt: d.shortDescription } : {}) };
                            updates = [featured, ...combinedUpdates.filter(u => u.id !== featured.id)].slice(0, 3);
                        }
                    } catch { /* optional */ }
                }
                setLatestUpdates(updates);

                // --- PROCESS MEDIA ---
                if (!videosSnap.empty) setLatestVideo({ id: videosSnap.docs[0].id, ...videosSnap.docs[0].data() });
                if (!podcastsSnap.empty) setLatestPodcast({ id: podcastsSnap.docs[0].id, ...podcastsSnap.docs[0].data() });
                let audioList = audiosSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                if (cfg?.featured?.audioId) {
                    try {
                        const fa = await getDoc(doc(db, 'audios', cfg.featured.audioId));
                        if (fa.exists()) audioList = [{ id: fa.id, ...fa.data() }, ...audioList.filter(a => a.id !== fa.id)];
                    } catch { /* optional */ }
                }
                setLatestAudios(audioList.slice(0, 3));

                // --- PROCESS PROGRAM ---
                if (!programSnap.empty) setFeaturedProgram({ id: programSnap.docs[0].id, ...programSnap.docs[0].data() });

                // --- PROCESS EVENTS ---
                setUpcomingEvents(eventsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));

            } catch (error) {
                console.error("Error fetching homepage data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    return { home, show, loading, latestUpdates, latestAudios, latestVideo, latestPodcast, featuredProgram, upcomingEvents };
}

export const getDir = (text) => (text && /[\u0600-\u06FF]/.test(text) ? 'rtl' : 'ltr');

/** Props for a title or body text that may be Arabic. */
export const textProps = (text, latin = 'font-lato') => {
    const dir = getDir(text);
    return { dir, lang: dir === 'rtl' ? 'ar' : undefined, className: dir === 'rtl' ? 'font-tajawal text-right' : `${latin} text-left` };
};

export const toDate = (value) => {
    if (!value) return null;
    const d = value.seconds ? new Date(value.seconds * 1000) : new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
};

export const shortDate = (value) => {
    const d = toDate(value);
    return d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' }) : '';
};
