"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import LogoReveal from '@/components/logo-reveal';
import NewsletterForm from '@/components/NewsletterForm';
// Firebase Imports
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy, limit, doc } from 'firebase/firestore';
import { getDocs, getDoc } from '@/lib/publicReads';

import {
    ArrowRight, Clock, ChevronRight, ClipboardList, MonitorPlay, Newspaper, Users, MapPin,
    GraduationCap, HandHeart, Lightbulb, Mic, Headphones, PlayCircle, BookOpen,
    Library, PenLine, Megaphone, FlaskConical, Eye, Compass
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const toDate = (v) => {
    if (!v) return null;
    if (typeof v.toDate === 'function') return v.toDate();
    if (typeof v.seconds === 'number') return new Date(v.seconds * 1000);
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
};
const shortDate = (v) => {
    const d = toDate(v);
    return d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' }) : '';
};
const isArabicText = (t) => /[\u0600-\u06FF]/.test(t || '');
const dirOf = (t) => (isArabicText(t) ? 'rtl' : 'ltr');
const youTubeThumb = (item) => {
    if (item?.thumbnail) return item.thumbnail;
    const id = item?.videoId || (item?.url || item?.videoUrl || '').match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/)?.[1];
    return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
};
/** First item of a query result that the public may see (publicReads already drops drafts and trash). */
const firstOf = (snap) => (snap && !snap.empty ? { id: snap.docs[0].id, ...snap.docs[0].data() } : null);
const safe = (p) => p.catch((e) => { console.error('Homepage read failed:', e); return null; });

// Latest Updates: one newest item of each content type.
const LATEST_TYPES = [
    { key: 'audio', label: 'Audio', icon: Headphones, col: 'audios', href: (i) => `/media/audios/play/${i.id}`, title: (i) => i.title, image: (i) => i.thumbnail, date: (i) => i.date || i.createdAt },
    { key: 'video', label: 'Video', icon: PlayCircle, col: 'videos', href: (i) => `/media/videos/${i.id}`, title: (i) => i.title, image: youTubeThumb, date: (i) => i.date || i.createdAt },
    { key: 'podcast', label: 'Podcast', icon: Mic, col: 'podcasts', href: (i) => `/media/podcasts/play/${i.id}`, title: (i) => i.title, image: youTubeThumb, date: (i) => i.date || i.createdAt },
    { key: 'ebook', label: 'eBook', icon: BookOpen, col: 'ebooks', href: (i) => `/media/ebooks/read/${i.id}`, title: (i) => i.title, image: (i) => i.coverUrl, date: (i) => i.createdAt },
    { key: 'article', label: 'Article', icon: PenLine, col: 'articles', published: true, href: (i) => `/blogs/read/${i.id}?type=article`, title: (i) => i.title, image: (i) => i.featuredImage, date: (i) => i.createdAt },
    { key: 'news', label: 'News', icon: Megaphone, col: 'news', published: true, href: (i) => `/blogs/read/${i.id}?type=news`, title: (i) => i.headline || i.title, image: (i) => i.featuredImage, date: (i) => i.createdAt },
    { key: 'research', label: 'Research', icon: FlaskConical, col: 'research', published: true, href: (i) => `/blogs/read/${i.id}`, title: (i) => i.researchTitle || i.title, image: (i) => i.featuredImage, date: (i) => i.createdAt },
];

// Featured: the newest series / playlist / show / collection.
const FEATURED_GROUPS = [
    { kind: 'Audio series', icon: Headphones, col: 'audio_series', href: (i) => `/media/audios/series/${i.id}` },
    { kind: 'Video series', icon: PlayCircle, col: 'video_playlists', href: (i) => `/media/videos/playlists/${i.id}` },
    { kind: 'Podcast show', icon: Mic, col: 'podcast_shows', href: (i) => `/media/podcasts/shows/${i.id}` },
    { kind: 'eBook collection', icon: Library, col: 'ebook_collections', href: (i) => `/media/ebooks/collections/${i.id}` },
];

export default function HomePage() {
    // --- UI State ---
    const [showSplash, setShowSplash] = useState(false);
    const [fadeOut, setFadeOut] = useState(false);

    // --- Data State ---
    const [featured, setFeatured] = useState([]);
    const [latest, setLatest] = useState([]);
    const [programs, setPrograms] = useState([]);
    const [upcomingEvents, setUpcomingEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [home, setHome] = useState(null); // Homepage settings managed in Admin → Homepage
    const show = (key) => home?.sections?.[key] !== false;

    // --- 1. Smart Splash Logic ---
    // Shows the logo splash on the first visit in a tab, or after 5 minutes of inactivity.
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const INACTIVITY_LIMIT = 5 * 60 * 1000; // 5 minutes
        const timers = [];
        let shouldShow = false;
        try {
            const lastActive = Number(localStorage.getItem('lastActiveTime') || 0);
            const now = Date.now();
            if (!sessionStorage.getItem('sessionActive')) {
                shouldShow = true;
                sessionStorage.setItem('sessionActive', 'true');
            } else if (lastActive && now - lastActive > INACTIVITY_LIMIT) {
                shouldShow = true;
            }
            localStorage.setItem('lastActiveTime', String(now));
        } catch { /* storage unavailable: skip the splash */ }

        if (shouldShow) {
            setShowSplash(true);
            timers.push(setTimeout(() => setFadeOut(true), 3500));
            timers.push(setTimeout(() => setShowSplash(false), 4200));
        }

        // Record activity at most once every 30 seconds instead of on every scroll event.
        let lastWrite = 0;
        const updateActivity = () => {
            const now = Date.now();
            if (now - lastWrite < 30_000) return;
            lastWrite = now;
            try { localStorage.setItem('lastActiveTime', String(now)); } catch { /* ignore */ }
        };
        window.addEventListener('click', updateActivity, { passive: true });
        window.addEventListener('scroll', updateActivity, { passive: true });

        return () => {
            timers.forEach(clearTimeout);
            window.removeEventListener('click', updateActivity);
            window.removeEventListener('scroll', updateActivity);
        };
    }, []);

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

                // A few per query, so a hidden draft at the top never empties a slot.
                const latestQ = (t) => t.published
                    ? query(collection(db, t.col), where('status', '==', 'Published'), orderBy('createdAt', 'desc'), limit(3))
                    : query(collection(db, t.col), orderBy('createdAt', 'desc'), limit(3));

                const [latestSnaps, groupSnaps, programSnap, eventsSnap] = await Promise.all([
                    Promise.all(LATEST_TYPES.map((t) => safe(getDocs(latestQ(t))))),
                    Promise.all(FEATURED_GROUPS.map((g) => safe(getDocs(query(collection(db, g.col), orderBy('createdAt', 'desc'), limit(3)))))),
                    safe(getDocs(query(collection(db, 'programs'), where('status', '==', 'Active'), orderBy('createdAt', 'desc'), limit(4)))),
                    safe(getDocs(query(collection(db, 'events'), where('status', '==', 'Upcoming'), orderBy('date', 'asc'), limit(3)))),
                ]);

                // --- LATEST UPDATES: newest of each type, newest first ---
                const latestItems = LATEST_TYPES.map((t, i) => {
                    const item = firstOf(latestSnaps[i]);
                    if (!item) return null;
                    return { key: t.key, label: t.label, icon: t.icon, id: item.id, href: t.href(item), title: t.title(item) || 'Untitled', image: t.image(item) || null, date: t.date(item), sortAt: toDate(item.createdAt)?.getTime() || toDate(t.date(item))?.getTime() || 0 };
                }).filter(Boolean).sort((a, b) => b.sortAt - a.sortAt);
                setLatest(latestItems);

                // --- FEATURED: admin picks first, then newest series / playlist / show / collection ---
                const cards = [];
                const audioSeriesCovers = {};
                (groupSnaps[0]?.docs || []).forEach((d) => { audioSeriesCovers[d.data().title] = d.data().cover; });
                if (cfg?.featured?.audioId) {
                    const fa = await safe(getDoc(doc(db, 'audios', cfg.featured.audioId)));
                    if (fa?.exists()) {
                        const a = fa.data();
                        cards.push({ id: `fa-${fa.id}`, kind: 'Featured audio', icon: Headphones, title: a.title, image: a.thumbnail || audioSeriesCovers[a.series] || null, href: `/media/audios/play/${fa.id}`, meta: a.series || a.speaker || '' });
                    }
                }
                if (cfg?.featured?.articleId) {
                    let fs = await safe(getDoc(doc(db, 'articles', cfg.featured.articleId)));
                    let type = 'article';
                    if (!fs?.exists()) { fs = await safe(getDoc(doc(db, 'news', cfg.featured.articleId))); type = 'news'; }
                    if (fs?.exists() && fs.data().status === 'Published') {
                        const d = fs.data();
                        cards.push({ id: `fp-${fs.id}`, kind: 'Featured read', icon: Newspaper, title: d.title || d.headline, image: d.featuredImage || null, href: `/blogs/read/${fs.id}?type=${type}`, meta: type === 'news' ? 'News' : (d.category || 'Article') });
                    }
                }
                FEATURED_GROUPS.forEach((g, i) => {
                    const item = firstOf(groupSnaps[i]);
                    if (item) cards.push({ id: `${g.col}-${item.id}`, kind: g.kind, icon: g.icon, title: item.title, image: item.cover || null, href: g.href(item), meta: item.category || '' });
                });
                setFeatured(cards);

                setPrograms(programSnap?.docs?.map((d) => ({ id: d.id, ...d.data() })) || []);
                setUpcomingEvents(eventsSnap?.docs?.map((d) => ({ id: d.id, ...d.data() })) || []);
            } catch (error) {
                console.error("Error fetching homepage data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    return (
        <div className="min-h-screen flex flex-col bg-white font-lato text-brand-brown-dark">
            {showSplash && (
                <div className={`fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center transition-all duration-1000 ease-in-out ${fadeOut ? 'opacity-0 pointer-events-none blur-md' : 'opacity-100 blur-0'}`}>
                    <div className={`w-full max-w-[220px] px-6 transform transition-transform duration-1000 ${fadeOut ? 'scale-105' : 'scale-100'}`}>
                        <LogoReveal />
                    </div>
                    {/* Minimalist Loading Dots */}
                    <div className={`absolute bottom-16 left-1/2 -translate-x-1/2 flex items-center gap-2 transition-opacity duration-500 ${fadeOut ? 'opacity-0' : 'opacity-100'}`}>
                        <div className="w-1.5 h-1.5 bg-brand-gold/40 rounded-full animate-pulse"></div>
                        <div className="w-1.5 h-1.5 bg-brand-gold/70 rounded-full animate-pulse delay-150"></div>
                        <div className="w-1.5 h-1.5 bg-brand-gold rounded-full animate-pulse delay-300"></div>
                    </div>
                </div>
            )}
            <Header />
            <main className="flex-grow">
                {home?.ticker?.enabled && home.ticker.text && (
                    <div role="region" aria-label="Announcement" className="bg-brand-brown-dark text-white text-center text-sm py-2.5 px-4">
                        {home.ticker.link
                            ? <Link href={home.ticker.link} className="font-bold hover:text-brand-gold transition-colors">{home.ticker.text} <span aria-hidden="true">→</span></Link>
                            : <span className="font-bold">{home.ticker.text}</span>}
                    </div>
                )}
                {/* 1. HERO SECTION */}
                <section className="w-full relative bg-white h-[60vh] md:h-[80vh] min-h-[500px]">
                    <div className="relative w-full h-full">
                        <Image src={home?.hero?.image || "/images/heroes/home-main-hero.webp"} alt={home?.hero?.imageAlt || "Al-Asad Education Foundation"} fill className="object-cover object-top" priority />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent md:bg-gradient-to-r md:from-black/90 md:via-black/50 md:to-transparent"></div>
                        <div className="absolute inset-0 flex items-end md:items-center justify-center md:justify-start px-6 md:px-16 lg:px-24 pb-12 md:pb-0 z-10">
                            <div className="text-center md:text-left max-w-3xl">
                                <p className="font-lato text-white md:text-brand-gold text-sm md:text-xl font-bold uppercase tracking-widest mb-2 drop-shadow-md">{home?.hero?.subtext ? home.hero.subtext : <>Welcome to <br /> Al-Asad Education Foundation</>}</p>
                                <h1 className="font-agency text-4xl md:text-7xl lg:text-8xl text-brand-gold md:text-white leading-none drop-shadow-md mb-6">{home?.hero?.headline ? home.hero.headline : <>Where Education <br /><span className="text-brand-gold md:text-brand-gold">Creates Impact</span></>}</h1>
                                <div className="hidden md:flex gap-4 mt-6">
                                    <Link href={home?.hero?.primaryButtonLink || "/get-involved/donate"} className="px-8 py-3 bg-brand-gold text-white font-agency text-xl rounded-full shadow-lg hover:bg-white hover:text-brand-brown-dark transition-all">{home?.hero?.primaryButtonText || "Donate Now"}</Link>
                                    <Link href="/about" className="px-8 py-3 bg-white/10 backdrop-blur-md border border-white text-white font-agency text-xl rounded-full hover:bg-white hover:text-brand-brown-dark transition-all">Learn More</Link>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 2. ICON NAVIGATION */}
                <section className="py-8 md:py-16 px-6 bg-white relative z-20 -mt-6 md:-mt-0 rounded-t-3xl md:rounded-none">
                     <div className="max-w-5xl mx-auto">
                        <div className="grid grid-cols-4 gap-3 md:gap-12 justify-items-center">
                            <Link href="/programs" className="flex flex-col items-center group cursor-pointer"><div className="w-14 h-14 md:w-20 md:h-20 rounded-full bg-[#F0E4D4] flex items-center justify-center mb-3 transition-all duration-300 group-hover:scale-110 group-hover:bg-brand-gold shadow-sm"><ClipboardList className="w-7 h-7 md:w-10 md:h-10 text-brand-brown-dark group-hover:text-white transition-colors" strokeWidth={1.5} /></div><span className="font-agency text-sm md:text-lg text-brand-brown-dark tracking-wide group-hover:text-brand-gold transition-colors">Programs</span></Link>
                            <Link href="/media" className="flex flex-col items-center group cursor-pointer"><div className="w-14 h-14 md:w-20 md:h-20 rounded-full bg-[#F0E4D4] flex items-center justify-center mb-3 transition-all duration-300 group-hover:scale-110 group-hover:bg-brand-gold shadow-sm"><MonitorPlay className="w-7 h-7 md:w-10 md:h-10 text-brand-brown-dark group-hover:text-white transition-colors" strokeWidth={1.5} /></div><span className="font-agency text-sm md:text-lg text-brand-brown-dark tracking-wide group-hover:text-brand-gold transition-colors">Media</span></Link>
                            <Link href="/blogs" className="flex flex-col items-center group cursor-pointer"><div className="w-14 h-14 md:w-20 md:h-20 rounded-full bg-[#F0E4D4] flex items-center justify-center mb-3 transition-all duration-300 group-hover:scale-110 group-hover:bg-brand-gold shadow-sm"><Newspaper className="w-7 h-7 md:w-10 md:h-10 text-brand-brown-dark group-hover:text-white transition-colors" strokeWidth={1.5} /></div><span className="font-agency text-sm md:text-lg text-brand-brown-dark tracking-wide group-hover:text-brand-gold transition-colors">Blogs</span></Link>
                            <Link href="/about" className="flex flex-col items-center group cursor-pointer"><div className="w-14 h-14 md:w-20 md:h-20 rounded-full bg-[#F0E4D4] flex items-center justify-center mb-3 transition-all duration-300 group-hover:scale-110 group-hover:bg-brand-gold shadow-sm"><Users className="w-7 h-7 md:w-10 md:h-10 text-brand-brown-dark group-hover:text-white transition-colors" strokeWidth={1.5} /></div><span className="font-agency text-sm md:text-lg text-brand-brown-dark tracking-wide group-hover:text-brand-gold transition-colors">About</span></Link>
                        </div>
                    </div>
                </section>
                
                <section className="md:hidden py-2 px-8 flex justify-center pb-8">
                    <Link href="/get-involved/donate" className="w-full max-w-xs py-3 text-center font-agency text-xl text-white bg-brand-gold rounded-full shadow-lg transition-transform hover:scale-105 active:scale-95">Make a Donation</Link>
                </section>


                {/* 3. FEATURED (admin picks + newest collections) */}
                {(show('showLectures') || show('showAudios')) && (loading || featured.length > 0) && (
                <section className="pt-6 pb-10 md:py-16 bg-white" aria-labelledby="featured-heading">
                    <div className="max-w-7xl mx-auto">
                        <SectionHead id="featured-heading" title="Featured" href="/media" linkText="Media library" />
                        <div className="flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar px-5 md:px-6 pb-2 scroll-px-5">
                            {loading
                                ? [1, 2, 3].map((i) => (
                                    <div key={i} className="snap-start shrink-0 w-[68%] max-w-[260px] md:w-auto md:max-w-none rounded-[1.75rem] bg-brand-sand p-2" aria-hidden="true">
                                        <div className="aspect-[4/3] rounded-[1.35rem] bg-gray-200/70 animate-pulse" />
                                        <div className="px-2 pt-3 pb-2 space-y-2"><div className="h-2.5 w-20 bg-gray-200 rounded animate-pulse" /><div className="h-4 w-4/5 bg-gray-200 rounded animate-pulse" /></div>
                                    </div>
                                ))
                                : featured.map((card) => <FeatureCard key={card.id} card={card} />)}
                        </div>
                    </div>
                </section>
                )}

                {/* 4. LATEST UPDATES (newest of each: audio, video, podcast, eBook, article, news, research) */}
                {show('showUpdates') && (loading || latest.length > 0) && (
                <section className="py-10 md:py-16 bg-brand-sand" aria-labelledby="latest-heading">
                    <div className="max-w-7xl mx-auto">
                        <SectionHead id="latest-heading" title="Latest Updates" sub="The newest from every part of the library." />
                        <div className="px-5 md:px-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4">
                            {loading
                                ? [1, 2, 3, 4].map((i) => (
                                    <div key={i} className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-gray-100" aria-hidden="true">
                                        <div className="w-16 sm:w-20 aspect-square rounded-xl bg-gray-200/70 animate-pulse shrink-0" />
                                        <div className="flex-1 space-y-2"><div className="h-2.5 w-24 bg-gray-200 rounded animate-pulse" /><div className="h-3.5 w-full bg-gray-200 rounded animate-pulse" /><div className="h-3.5 w-2/3 bg-gray-200 rounded animate-pulse" /></div>
                                    </div>
                                ))
                                : latest.map((item) => <LatestCard key={`${item.key}-${item.id}`} item={item} />)}
                        </div>
                        <div className="px-5 md:px-6 mt-6 flex gap-3">
                            <Link href="/media" className="flex-1 py-3.5 rounded-full border border-dashed border-brand-brown-dark/25 text-center font-agency text-lg text-brand-brown-dark hover:bg-white hover:border-solid transition-all">Media Library</Link>
                            <Link href="/blogs" className="flex-1 py-3.5 rounded-full border border-dashed border-brand-brown-dark/25 text-center font-agency text-lg text-brand-brown-dark hover:bg-white hover:border-solid transition-all">Blogs &amp; Research</Link>
                        </div>
                    </div>
                </section>
                )}

                {/* 5. ACTIVE PROGRAMS: hidden until one is published as Active */}
                {!loading && programs.length > 0 && (
                <section className="py-10 md:py-16 bg-white" aria-labelledby="programs-heading">
                    <div className="max-w-7xl mx-auto">
                        <SectionHead id="programs-heading" title="Active Programs" href="/programs" linkText="All programs" />
                        {programs.length === 1 ? (
                            <div className="px-5 md:px-6"><ProgramCard program={programs[0]} wide /></div>
                        ) : (
                            <div className="flex md:grid md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar px-5 md:px-6 pb-2 scroll-px-5">
                                {programs.map((p) => (
                                    <div key={p.id} className="snap-start shrink-0 w-[82%] max-w-[320px] md:w-auto md:max-w-none"><ProgramCard program={p} /></div>
                                ))}
                            </div>
                        )}
                    </div>
                </section>
                )}

                {/* 6. UPCOMING EVENTS: hidden until one is published as Upcoming */}
                {show('showEvents') && !loading && upcomingEvents.length > 0 && (
                <section className="py-10 md:py-16 bg-brand-sand" aria-labelledby="events-heading">
                    <div className="max-w-3xl mx-auto">
                        <SectionHead id="events-heading" title="Upcoming Events" sub="Join us in our journey of knowledge and community." />
                        <div className="mx-5 md:mx-6 bg-white rounded-3xl border border-gray-100 shadow-sm divide-y divide-gray-100 overflow-hidden">
                            {upcomingEvents.map((event) => <EventRow key={event.id} event={event} />)}
                        </div>
                    </div>
                </section>
                )}

                {/* 7. VISION & MISSION (redesigned) */}
                <section className="py-12 md:py-20 px-5 md:px-6 bg-white" aria-labelledby="vm-heading">
                    <div className="max-w-6xl mx-auto">
                        <div className="text-center mb-8 md:mb-12">
                            <span className="text-brand-gold text-[11px] font-bold tracking-[0.2em] uppercase">Who we are</span>
                            <h2 id="vm-heading" className="font-agency text-3xl md:text-5xl text-brand-brown-dark mt-1">Our Vision &amp; Mission</h2>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                            <div className="relative overflow-hidden rounded-3xl bg-brand-brown-dark text-white p-7 md:p-10">
                                <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full border-[18px] border-brand-gold/15" aria-hidden="true" />
                                <div className="w-11 h-11 rounded-2xl bg-brand-gold/20 flex items-center justify-center mb-5"><Eye className="w-5 h-5 text-brand-gold" /></div>
                                <h3 className="font-agency text-2xl md:text-3xl mb-2">Vision</h3>
                                <p className="font-lato text-[15px] md:text-lg leading-relaxed text-white/80">To be a leading force in transforming education through Qur&apos;an values, excellence in learning, and empowerment of communities.</p>
                            </div>
                            <div className="relative overflow-hidden rounded-3xl bg-brand-sand border border-brand-gold/15 p-7 md:p-10">
                                <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full border-[18px] border-brand-gold/10" aria-hidden="true" />
                                <div className="w-11 h-11 rounded-2xl bg-brand-gold/15 flex items-center justify-center mb-5"><Compass className="w-5 h-5 text-brand-gold" /></div>
                                <h3 className="font-agency text-2xl md:text-3xl text-brand-brown-dark mb-2">Mission</h3>
                                <p className="font-lato text-[15px] md:text-lg leading-relaxed text-brand-brown">Expanding access to knowledge through Qur&apos;an-centered and community driven education that nurtures both mind and soul.</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-3 gap-3 md:gap-6 mt-4 md:mt-6">
                            {[
                                { href: '/programs/educational-support', label: 'Educational Support', icon: GraduationCap },
                                { href: '/programs/community-development', label: 'Community Development', icon: HandHeart },
                                { href: '/programs/training-and-innovation', label: 'Training & Innovation', icon: Lightbulb },
                            ].map(({ href, label, icon: Icon }) => (
                                <Link key={href} href={href} className="group flex flex-col items-center text-center gap-2 rounded-2xl border border-gray-100 bg-white px-2 py-4 md:py-6 hover:border-brand-gold/40 hover:shadow-md transition-all">
                                    <span className="w-11 h-11 md:w-14 md:h-14 rounded-full bg-[#F0E4D4] flex items-center justify-center group-hover:bg-brand-gold transition-colors">
                                        <Icon className="w-5 h-5 md:w-7 md:h-7 text-brand-brown-dark group-hover:text-white transition-colors" strokeWidth={1.6} />
                                    </span>
                                    <span className="font-agency text-[13px] md:text-lg leading-tight text-brand-brown-dark">{label}</span>
                                </Link>
                            ))}
                        </div>
                        <div className="text-center mt-6">
                            <Link href="/about" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-brown-dark hover:text-brand-gold transition-colors">More about the foundation <ArrowRight className="w-4 h-4 text-brand-gold" /></Link>
                        </div>
                    </div>
                </section>

                {/* 8. STAY CONNECTED (redesigned) */}
                <section className="pb-12 md:pb-20 px-5 md:px-6 bg-white" aria-labelledby="newsletter-heading">
                    <div className="relative max-w-5xl mx-auto overflow-hidden rounded-[2rem] bg-brand-brown-dark text-white px-6 py-10 md:px-14 md:py-14">
                        <div className="absolute -left-16 -bottom-16 w-56 h-56 rounded-full border-[28px] border-brand-gold/10" aria-hidden="true" />
                        <div className="absolute -right-8 -top-12 w-40 h-40 rounded-full bg-brand-gold/10 blur-2xl" aria-hidden="true" />
                        <div className="relative grid md:grid-cols-2 gap-6 md:gap-10 items-center">
                            <div className="text-center md:text-left">
                                <span className="text-brand-gold text-[11px] font-bold tracking-[0.2em] uppercase">Newsletter</span>
                                <h2 id="newsletter-heading" className="font-agency text-3xl md:text-5xl mt-1 mb-3">Stay Connected</h2>
                                <p className="font-lato text-white/70 text-sm md:text-base leading-relaxed max-w-md mx-auto md:mx-0">New lectures, programs and ways to get involved, sent to your inbox. Join us in building a future shaped by knowledge and faith.</p>
                            </div>
                            <div>
                                <NewsletterForm source="homepage" />
                                <p className="text-[11px] text-white/40 mt-4 text-center md:text-left">We respect your privacy. No spam, ever.</p>
                            </div>
                        </div>
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    );
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------
function SectionHead({ id, title, sub, href, linkText }) {
    return (
        <div className="px-5 md:px-6 mb-5 md:mb-8 flex items-end justify-between gap-4">
            <div>
                <h2 id={id} className="font-agency text-[1.75rem] md:text-4xl leading-none text-brand-brown-dark">{title}</h2>
                {sub && <p className="text-[13px] md:text-sm text-gray-500 mt-1.5">{sub}</p>}
            </div>
            {href && (
                <Link href={href} className="shrink-0 inline-flex items-center gap-0.5 text-xs md:text-sm font-bold text-gray-500 hover:text-brand-gold transition-colors">
                    {linkText || 'See all'} <ChevronRight className="w-4 h-4" />
                </Link>
            )}
        </div>
    );
}

function Thumb({ src, alt, icon: Icon, sizes, className = '' }) {
    const [broken, setBroken] = useState(false);
    if (!src || broken) {
        return (
            <div className={`absolute inset-0 bg-gradient-to-br from-[#F0E4D4] to-brand-sand flex items-center justify-center ${className}`}>
                {Icon && <Icon className="w-1/3 h-1/3 max-w-10 max-h-10 text-brand-gold/70" strokeWidth={1.4} />}
            </div>
        );
    }
    return <Image src={src} alt={alt || ''} fill sizes={sizes} className={`object-cover ${className}`} onError={() => setBroken(true)} />;
}

function FeatureCard({ card }) {
    const Icon = card.icon;
    const dir = dirOf(card.title);
    return (
        <Link href={card.href} className="group snap-start shrink-0 w-[68%] max-w-[260px] md:w-auto md:max-w-none rounded-[1.75rem] bg-brand-sand p-2 border border-brand-gold/10 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300">
            <div className="relative aspect-[4/3] rounded-[1.35rem] overflow-hidden bg-[#F0E4D4]">
                <Thumb src={card.image} alt={card.title} icon={Icon} sizes="(min-width: 1024px) 25vw, (min-width: 768px) 50vw, 70vw" className="transition-transform duration-700 group-hover:scale-105" />
                <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/35 to-transparent" aria-hidden="true" />
                <span className="absolute left-3 bottom-3 w-9 h-9 rounded-full bg-white shadow-md flex items-center justify-center">
                    <Icon className="w-4 h-4 text-brand-gold" />
                </span>
            </div>
            <div className="px-2.5 pt-3 pb-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-gold">{card.kind}</p>
                <h3 dir={dir} lang={dir === 'rtl' ? 'ar' : undefined} className={`mt-1 text-brand-brown-dark leading-tight line-clamp-2 min-h-[2.5em] group-hover:text-brand-gold transition-colors ${dir === 'rtl' ? 'font-tajawal font-bold text-base text-right' : 'font-agency text-xl'}`}>{card.title}</h3>
            </div>
        </Link>
    );
}

function LatestCard({ item }) {
    const Icon = item.icon;
    const dir = dirOf(item.title);
    return (
        <Link href={item.href} className="group flex items-center gap-3 p-3 rounded-2xl bg-white border border-gray-100 hover:shadow-md hover:border-brand-gold/25 transition-all duration-300">
            <div className="relative w-16 sm:w-20 aspect-square rounded-xl overflow-hidden bg-[#F0E4D4] shrink-0">
                <Thumb src={item.image} alt={item.title} icon={Icon} sizes="80px" className="transition-transform duration-700 group-hover:scale-110" />
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <span className="text-[9px] font-bold text-brand-gold border border-brand-gold/25 px-1.5 py-0.5 rounded uppercase tracking-wider">{item.label}</span>
                    {shortDate(item.date) && <span className="text-[10px] text-gray-400">{shortDate(item.date)}</span>}
                </div>
                <h3 dir={dir} lang={dir === 'rtl' ? 'ar' : undefined} className={`text-sm font-bold text-brand-brown-dark leading-snug line-clamp-2 group-hover:text-brand-gold transition-colors ${dir === 'rtl' ? 'font-tajawal text-right' : 'font-lato'}`}>{item.title}</h3>
            </div>
            <span className="w-9 h-9 rounded-full bg-brand-sand border border-gray-100 flex items-center justify-center shrink-0 group-hover:bg-brand-gold group-hover:border-brand-gold transition-colors" aria-hidden="true">
                <Icon className="w-4 h-4 text-brand-gold group-hover:text-white transition-colors" />
            </span>
        </Link>
    );
}

function ProgramCard({ program: p, wide = false }) {
    const titleDir = dirOf(p.title);
    const excerptDir = dirOf(p.excerpt);
    return (
        <Link href={`/programs/${p.id}`} className={`group flex ${wide ? 'flex-col md:flex-row' : 'flex-col'} h-full rounded-3xl overflow-hidden bg-white border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300`}>
            <div className={`relative ${wide ? 'h-44 md:h-auto md:w-1/2 md:min-h-[300px]' : 'h-40'} shrink-0 bg-[#F0E4D4]`}>
                <Thumb src={p.coverImage || '/images/heroes/programs-overview-hero.webp'} alt={p.title} icon={ClipboardList} sizes={wide ? '(min-width: 768px) 50vw, 100vw' : '320px'} className="transition-transform duration-700 group-hover:scale-105" />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 bg-white rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider text-brand-brown-dark shadow-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-600" /> ACTIVE
                </span>
            </div>
            <div className={`flex flex-col flex-1 ${wide ? 'p-5 md:p-10 md:justify-center' : 'p-5'}`}>
                {p.category && <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-gold mb-1">{p.category}</p>}
                <h3 dir={titleDir} lang={titleDir === 'rtl' ? 'ar' : undefined} className={`text-brand-brown-dark leading-tight mb-2 ${titleDir === 'rtl' ? 'font-tajawal font-bold text-xl text-right' : `font-agency ${wide ? 'text-2xl md:text-4xl' : 'text-2xl'}`}`}>{p.title}</h3>
                {p.excerpt && <p dir={excerptDir} lang={excerptDir === 'rtl' ? 'ar' : undefined} className={`text-sm text-gray-500 leading-relaxed ${wide ? 'line-clamp-3 md:line-clamp-4' : 'line-clamp-2'} mb-4 ${excerptDir === 'rtl' ? 'font-arabic text-right' : 'font-lato'}`}>{p.excerpt}</p>}
                <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-bold text-brand-brown-dark group-hover:text-brand-gold transition-colors">View program <ArrowRight className="w-4 h-4 text-brand-gold" /></span>
            </div>
        </Link>
    );
}

function EventRow({ event }) {
    const d = toDate(event.date);
    const day = d ? d.getDate() : '--';
    const month = d ? d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase() : '';
    const titleDir = dirOf(event.title);
    return (
        <div className="flex items-start gap-4 p-4 md:p-5">
            <div className="w-14 shrink-0 rounded-2xl bg-brand-gold/10 py-2 text-center">
                <div className="font-agency text-2xl leading-none text-brand-gold">{day}</div>
                <div className="text-[10px] font-bold tracking-widest text-brand-brown-dark mt-1">{month}</div>
            </div>
            <div className="flex-1 min-w-0">
                {event.category && <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-gray-400">{event.category}</p>}
                <h3 dir={titleDir} lang={titleDir === 'rtl' ? 'ar' : undefined} className={`text-[15px] md:text-base font-bold text-brand-brown-dark leading-snug ${titleDir === 'rtl' ? 'font-tajawal text-right' : 'font-lato'}`}>{event.title}</h3>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                    {event.time && <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-brand-gold" /> {event.time}</span>}
                    <span className="inline-flex items-center gap-1 min-w-0"><MapPin className="w-3.5 h-3.5 text-brand-gold shrink-0" /> <span className="break-words">{event.location || 'Venue to be announced'}</span></span>
                </div>
            </div>
        </div>
    );
}
