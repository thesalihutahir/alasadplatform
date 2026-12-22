"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import NewsletterForm from '@/components/NewsletterForm';
import { DarkHero } from '@/components/site/ui';
// Firebase Imports
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy, limit, doc } from 'firebase/firestore';
import { getDocs, getDoc } from '@/lib/publicReads';
import { mergeAbout } from '@/lib/aboutContent';

import {
    ArrowRight, Clock, ChevronRight, ClipboardList, MonitorPlay, Newspaper, Users, MapPin,
    GraduationCap, HandHeart, Lightbulb, Mic, Headphones, PlayCircle, BookOpen,
    Library, PenLine, Megaphone, FlaskConical, Eye, Compass, Image as ImageIcon, Handshake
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

export default function HomePage({ variant = 'foundation' }) {
    const isMedia = variant === 'media';
    const [about, setAbout] = useState(() => mergeAbout(null));
    // --- Data State ---
    const [featured, setFeatured] = useState([]);
    const [latest, setLatest] = useState([]);
    const [programs, setPrograms] = useState([]);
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
                if (!isMedia) getDoc(doc(db, 'general_settings', 'about')).then((a) => { if (a.exists()) setAbout(mergeAbout(a.data())); }).catch(() => {});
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
    }, [isMedia]);

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato text-brand-brown-dark">
            <Header />
            <main className="flex-grow">
                {home?.ticker?.enabled && home.ticker.text && (
                    <div role="region" aria-label="Announcement" className="bg-brand-brown-dark text-white text-center text-sm py-2.5 px-4">
                        {home.ticker.link
                            ? <Link href={home.ticker.link} className="font-bold hover:text-brand-gold transition-colors">{home.ticker.text} <span aria-hidden="true">→</span></Link>
                            : <span className="font-bold">{home.ticker.text}</span>}
                    </div>
                )}
                {isMedia ? (<>
                <DarkHero image="/images/heroes/media-overview-hero.webp" title="Media Library" subtitle="Lectures, podcasts, videos, eBooks and articles from the foundation." badge="Explore" />

                {/* 2. QUICK ACCESS */}
                <section className="max-w-7xl mx-auto px-5 md:px-8 pt-0" aria-labelledby="quick-heading">
                    <h2 id="quick-heading" className="font-agency text-[23px] md:text-4xl text-brand-brown-dark mb-3 md:mb-6">Browse</h2>
                    <div className="grid grid-cols-3 md:grid-cols-6 gap-2.5 md:gap-6">
                        {[
                            { href: '/media/audios', label: 'Audios', icon: Headphones },
                            { href: '/media/videos', label: 'Videos', icon: PlayCircle },
                            { href: '/media/podcasts', label: 'Podcasts', icon: Mic },
                            { href: '/media/ebooks', label: 'eBooks', icon: BookOpen },
                            { href: '/media/gallery', label: 'Gallery', icon: ImageIcon },
                            { href: '/blogs', label: 'Blogs', icon: PenLine },
                        ].map(({ href, label, icon: Icon }) => (
                            <Link key={href} href={href} className="group flex flex-col items-center gap-[7px]">
                                <span className="w-full h-[66px] md:h-24 rounded-[20px] bg-white flex items-center justify-center group-hover:shadow-md transition-shadow">
                                    <Icon className="w-[26px] h-[26px] md:w-8 md:h-8 text-brand-gold" strokeWidth={1.7} />
                                </span>
                                <span className="text-xs md:text-sm font-bold text-brand-brown-dark">{label}</span>
                            </Link>
                        ))}
                    </div>
                </section>

                {/* 3. FEATURED (admin picks + newest collections) */}
                {(show('showLectures') || show('showAudios')) && (loading || featured.length > 0) && (
                <section className="pt-6 md:pt-14" aria-labelledby="featured-heading">
                    <div className="max-w-7xl mx-auto">
                        <SectionHead id="featured-heading" title="Featured" href="/media/audios/series" linkText="See all" />
                        <div className="flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar px-5 md:px-8 pb-1 scroll-px-5">
                            {loading
                                ? [1, 2, 3].map((i) => (
                                    <div key={i} className="snap-start shrink-0 w-[176px] md:w-auto rounded-[22px] bg-white p-2" aria-hidden="true">
                                        <div className="aspect-[160/166] md:aspect-[4/3] rounded-2xl bg-gray-200/70 animate-pulse" />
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
                <section className="pt-6 md:pt-14" aria-labelledby="latest-heading">
                    <div className="max-w-7xl mx-auto">
                        <SectionHead id="latest-heading" title="Latest Updates" sub="The newest from every part of the library." />
                        <div className="px-5 md:px-8 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4">
                            {loading
                                ? [1, 2, 3, 4].map((i) => (
                                    <div key={i} className="flex items-center gap-3.5 p-3 rounded-xl bg-white" aria-hidden="true">
                                        <div className="w-16 h-16 rounded-lg bg-gray-200/70 animate-pulse shrink-0" />
                                        <div className="flex-1 space-y-2"><div className="h-2.5 w-24 bg-gray-200 rounded animate-pulse" /><div className="h-3.5 w-full bg-gray-200 rounded animate-pulse" /><div className="h-3.5 w-2/3 bg-gray-200 rounded animate-pulse" /></div>
                                    </div>
                                ))
                                : latest.map((item) => <LatestCard key={`${item.key}-${item.id}`} item={item} />)}
                        </div>
                        <div className="px-5 md:px-8 mt-4 flex gap-3">
                            <Link href="/media/gallery" className="flex-1 py-3 rounded-full border border-dashed border-brand-brown-dark/25 text-center font-agency text-[17px] text-brand-brown-dark hover:bg-white hover:border-solid transition-all">Photo Gallery</Link>
                            <Link href="/blogs" className="flex-1 py-3 rounded-full border border-dashed border-brand-brown-dark/25 text-center font-agency text-[17px] text-brand-brown-dark hover:bg-white hover:border-solid transition-all">Blogs &amp; Research</Link>
                        </div>
                    </div>
                </section>
                )}

                <div className="pb-10 md:pb-20" />
                </>) : (<>
                {/* 1. HERO CARD (same layout as the app) */}
                <section className="px-5 md:px-8 pt-4 md:pt-8">
                    <div className="relative max-w-7xl mx-auto h-[230px] md:h-[440px] rounded-[28px] overflow-hidden">
                        <Image src={home?.hero?.image || "/images/heroes/home-main-hero.webp"} alt={home?.hero?.imageAlt || "Al-Asad Education Foundation"} fill sizes="100vw" className="object-cover object-top" priority />
                        <div className="absolute inset-0 bg-gradient-to-b from-[#2B1D0D]/15 via-[#2B1D0D]/55 to-[#2B1D0D]/95" aria-hidden="true" />
                        <span className="absolute top-4 left-4 md:top-6 md:left-6 px-3 py-1.5 rounded-full bg-white/20 backdrop-blur-sm text-white text-[10px] md:text-xs font-bold tracking-[0.14em] uppercase">
                            {home?.hero?.subtext || 'Al-Asad Education Foundation'}
                        </span>
                        <div className="absolute left-5 right-5 bottom-[18px] md:left-10 md:right-10 md:bottom-10">
                            {(() => {
                                const lines = (home?.hero?.headline?.trim() || 'Knowledge that\nServes the Community').split('\n');
                                return (
                                    <h1 className="font-agency text-[31px] md:text-6xl leading-[1.02]">
                                        <span className="block text-white">{lines[0]}</span>
                                        {lines.length > 1 && <span className="block text-brand-gold">{lines.slice(1).join(' ')}</span>}
                                    </h1>
                                );
                            })()}
                            <div className="mt-2.5 md:mt-4 flex items-center gap-3">
                                <p className="flex-1 text-white/70 text-[12.5px] md:text-base">Teaching the Qur&apos;an and Sunnah, and serving families in need, since the {about.established}.</p>
                                <Link href={home?.hero?.primaryButtonLink || '/about'} aria-label={home?.hero?.primaryButtonText || 'Learn more'} className="w-9 h-9 md:w-12 md:h-12 rounded-full bg-brand-gold text-white flex items-center justify-center hover:bg-white hover:text-brand-brown-dark transition-colors shrink-0">
                                    <ArrowRight className="w-[18px] h-[18px] md:w-5 md:h-5" />
                                </Link>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 7. VISION & MISSION (redesigned) */}
                <section className="pt-7 md:pt-16 px-5 md:px-8" aria-labelledby="vm-heading">
                    <div className="max-w-6xl mx-auto">
                        <div data-reveal className="bg-white rounded-[22px] p-5 md:p-8 mb-3 md:mb-6">
                            <span className="text-brand-gold text-[10.5px] font-bold tracking-[0.2em] uppercase">Who we are</span>
                            <h2 id="vm-heading" className="font-agency text-[23px] md:text-4xl text-brand-brown-dark leading-tight mt-1 mb-2">{about.en.tagline}</h2>
                            <p className="font-lato text-[14px] md:text-[16px] leading-[1.7] text-gray-600">{about.en.summary}</p>
                            <div className="mt-4 flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-brand-sand text-[11.5px] font-bold text-brand-brown-dark"><MapPin className="w-3.5 h-3.5 text-brand-gold" />{about.location}</span>
                                <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-brand-sand text-[11.5px] font-bold text-brand-brown-dark">Since the {about.established}</span>
                                <Link href="/about" className="ui-press inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-brand-brown-dark text-white text-[11.5px] font-bold hover:bg-brand-gold transition-colors">Read our story <ArrowRight className="w-3.5 h-3.5" /></Link>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-6">
                            <div className="relative overflow-hidden rounded-[22px] bg-brand-brown-dark text-white p-5 md:p-10">
                                <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full border-[18px] border-brand-gold/15" aria-hidden="true" />
                                <div className="w-9 h-9 rounded-xl bg-brand-gold/20 flex items-center justify-center mb-3"><Eye className="w-[18px] h-[18px] text-brand-gold" /></div>
                                <h3 className="font-agency text-xl md:text-3xl mb-1">Vision</h3>
                                <p className="font-lato text-[13.5px] md:text-lg leading-[1.6] text-white/80">{about.en.vision}</p>
                            </div>
                            <div className="relative overflow-hidden rounded-[22px] bg-white p-5 md:p-10">
                                <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full border-[18px] border-brand-gold/10" aria-hidden="true" />
                                <div className="w-9 h-9 rounded-xl bg-brand-gold/15 flex items-center justify-center mb-3"><Compass className="w-[18px] h-[18px] text-brand-gold" /></div>
                                <h3 className="font-agency text-xl md:text-3xl text-brand-brown-dark mb-1">Mission</h3>
                                <p className="font-lato text-[13.5px] md:text-lg leading-[1.6] text-brand-brown">{about.en.mission}</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2.5 md:gap-6 mt-3 md:mt-6">
                            {[
                                { href: '/programs/educational-support', label: 'Educational Support', icon: GraduationCap },
                                { href: '/programs/community-development', label: 'Community Development', icon: HandHeart },
                                { href: '/programs/training-and-innovation', label: 'Training & Innovation', icon: Lightbulb },
                            ].map(({ href, label, icon: Icon }) => (
                                <Link key={href} href={href} className="group flex flex-col items-center text-center gap-1.5 rounded-[20px] bg-white px-2 py-3.5 md:py-6 hover:border-brand-gold/40 hover:shadow-md transition-all">
                                    <span className="w-10 h-10 md:w-14 md:h-14 rounded-full bg-[#F0E4D4] flex items-center justify-center group-hover:bg-brand-gold transition-colors">
                                        <Icon className="w-5 h-5 md:w-7 md:h-7 text-brand-brown-dark group-hover:text-white transition-colors" strokeWidth={1.6} />
                                    </span>
                                    <span className="text-[11px] md:text-sm font-bold leading-tight text-brand-brown-dark">{label}</span>
                                </Link>
                            ))}
                        </div>
                        <div className="text-center mt-4">
                            <Link href="/about" className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-brand-brown-dark hover:text-brand-gold transition-colors">More about the foundation <ArrowRight className="w-4 h-4 text-brand-gold" /></Link>
                        </div>
                    </div>
                </section>

                {/* 5. ACTIVE PROGRAMS: hidden until one is published as Active */}
                {!loading && programs.length > 0 && (
                <section className="pt-6 md:pt-14" aria-labelledby="programs-heading">
                    <div className="max-w-7xl mx-auto">
                        <SectionHead id="programs-heading" title="Active Programs" href="/programs" linkText="See all" />
                        {programs.length === 1 ? (
                            <div className="px-5 md:px-8"><ProgramCard program={programs[0]} wide /></div>
                        ) : (
                            <div className="flex md:grid md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar px-5 md:px-8 pb-1 scroll-px-5">
                                {programs.map((p) => (
                                    <div key={p.id} className="snap-start shrink-0 w-[82%] max-w-[320px] md:w-auto md:max-w-none"><ProgramCard program={p} /></div>
                                ))}
                            </div>
                        )}
                    </div>
                </section>
                )}

                {/* EXPLORE THE MEDIA LIBRARY */}
                <section className="px-5 md:px-8 pt-7 md:pt-16" aria-labelledby="media-cta-heading">
                    <Link href="/media" className="group relative block max-w-7xl mx-auto overflow-hidden rounded-[28px] min-h-[200px] md:min-h-[320px]">
                        <Image src="/images/heroes/media-overview-hero.webp" alt="" fill sizes="100vw" className="object-cover group-hover:scale-105 transition-transform duration-700" />
                        <div className="absolute inset-0 bg-gradient-to-r from-[#2B1D0D]/95 via-[#2B1D0D]/80 to-[#2B1D0D]/40" aria-hidden="true" />
                        <div className="relative p-5 md:p-12 flex flex-col justify-end min-h-[200px] md:min-h-[320px]">
                            <span className="text-brand-gold text-[10.5px] md:text-xs font-bold tracking-[0.2em] uppercase">Media library</span>
                            <h2 id="media-cta-heading" className="font-agency text-[28px] md:text-5xl leading-none text-white mt-1">Explore our media</h2>
                            <p className="text-white/75 text-[13px] md:text-lg mt-1.5 max-w-md">Lectures, podcasts, videos, eBooks and articles, free to watch, listen to and read.</p>
                            <div className="flex flex-wrap gap-1.5 mt-3">
                                {[['Audios', Headphones], ['Videos', PlayCircle], ['Podcasts', Mic], ['eBooks', BookOpen]].map(([l, I]) => (
                                    <span key={l} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/12 border border-white/15 text-white/85 text-[11px] font-bold"><I className="w-3 h-3 text-brand-gold" />{l}</span>
                                ))}
                            </div>
                            <span className="mt-4 self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-brand-gold text-white text-[13px] md:text-base font-bold group-hover:bg-white group-hover:text-brand-brown-dark transition-colors">Open the library <ArrowRight className="w-4 h-4" /></span>
                        </div>
                    </Link>
                </section>

                {/* 6. UPCOMING EVENTS: hidden until one is published as Upcoming */}
                {show('showEvents') && !loading && upcomingEvents.length > 0 && (
                <section className="pt-6 md:pt-14" aria-labelledby="events-heading">
                    <div className="max-w-3xl mx-auto">
                        <SectionHead id="events-heading" title="Upcoming Events" sub="Join us in our journey of knowledge and community." />
                        <div className="mx-5 md:mx-8 bg-white rounded-[22px] divide-y divide-gray-100 overflow-hidden">
                            {upcomingEvents.map((event) => <EventRow key={event.id} event={event} />)}
                        </div>
                    </div>
                </section>
                )}

                {/* GET INVOLVED */}
                <section className="pt-7 md:pt-16" aria-labelledby="involved-heading">
                    <div className="max-w-7xl mx-auto">
                        <SectionHead id="involved-heading" title="Get Involved" sub="Help us bring learning to more people." href="/get-involved" linkText="See all" />
                        <div className="px-5 md:px-8 grid grid-cols-1 md:grid-cols-3 gap-2.5 md:gap-5">
                            {[
                                { href: '/get-involved/donate', title: 'Donate', text: 'Fund learning and community programs.', icon: HandHeart, cta: 'Give' },
                                { href: '/get-involved/volunteer', title: 'Volunteer', text: 'Give your time and skills.', icon: Users, cta: 'Join' },
                                { href: '/get-involved/partner-with-us', title: 'Partner with us', text: 'Work with us as an organisation.', icon: Handshake, cta: 'Talk' },
                            ].map(({ href, title, text, icon: Icon, cta }) => (
                                <Link key={href} href={href} className="group flex items-center gap-3.5 rounded-[22px] bg-white p-3.5 md:p-6 hover:shadow-md transition-shadow">
                                    <span className="w-11 h-11 md:w-14 md:h-14 rounded-2xl bg-brand-gold/10 flex items-center justify-center shrink-0"><Icon className="w-5 h-5 md:w-7 md:h-7 text-brand-gold" /></span>
                                    <span className="flex-1 min-w-0">
                                        <span className="block font-agency text-lg md:text-2xl leading-tight text-brand-brown-dark">{title}</span>
                                        <span className="block text-[12px] md:text-sm text-gray-500">{text}</span>
                                    </span>
                                    <span className="px-3.5 py-1.5 rounded-full bg-brand-gold text-white text-[12px] md:text-sm font-bold group-hover:bg-brand-brown-dark transition-colors">{cta}</span>
                                </Link>
                            ))}
                        </div>
                    </div>
                </section>

                {/* 8. STAY CONNECTED (redesigned) */}
                <section className="pt-8 pb-10 md:pt-14 md:pb-20 px-5 md:px-8" aria-labelledby="newsletter-heading">
                    <div className="relative max-w-5xl mx-auto overflow-hidden rounded-[22px] bg-brand-brown-dark text-white px-5 py-7 md:px-14 md:py-14">
                        <div className="absolute -left-16 -bottom-16 w-56 h-56 rounded-full border-[28px] border-brand-gold/10" aria-hidden="true" />
                        <div className="absolute -right-8 -top-12 w-40 h-40 rounded-full bg-brand-gold/10 blur-2xl" aria-hidden="true" />
                        <div className="relative grid md:grid-cols-2 gap-6 md:gap-10 items-center">
                            <div className="text-center md:text-left">
                                <span className="text-brand-gold text-[11px] font-bold tracking-[0.2em] uppercase">Newsletter</span>
                                <h2 id="newsletter-heading" className="font-agency text-[26px] md:text-5xl leading-none mt-1 mb-2">Stay Connected</h2>
                                <p className="font-lato text-white/70 text-[13px] md:text-base leading-relaxed max-w-md mx-auto md:mx-0">New lectures, programs and ways to get involved, sent to your inbox. Join us in building a future shaped by knowledge and faith.</p>
                            </div>
                            <div>
                                <NewsletterForm source="homepage" />
                                <p className="text-[11px] text-white/40 mt-4 text-center md:text-left">We respect your privacy. No spam, ever.</p>
                            </div>
                        </div>
                    </div>
                </section>
                </>)}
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
        <div className="px-5 md:px-8 mb-3 md:mb-6 flex items-end justify-between gap-4">
            <div>
                <h2 id={id} className="font-agency text-[23px] md:text-4xl leading-none text-brand-brown-dark">{title}</h2>
                {sub && <p className="text-[12.5px] md:text-sm text-gray-500 mt-1">{sub}</p>}
            </div>
            {href && (
                <Link href={href} className="shrink-0 inline-flex items-center gap-0.5 text-[12.5px] md:text-sm font-bold text-gray-500 hover:text-brand-gold transition-colors">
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
        <Link href={card.href} className="group snap-start shrink-0 w-[176px] md:w-auto rounded-[22px] bg-white p-2 hover:shadow-lg transition-shadow duration-300">
            <div className="relative aspect-[160/166] md:aspect-[4/3] rounded-2xl overflow-hidden bg-[#F0E4D4]">
                <Thumb src={card.image} alt={card.title} icon={Icon} sizes="(min-width: 1024px) 25vw, (min-width: 768px) 50vw, 70vw" className="transition-transform duration-700 group-hover:scale-105" />
                                <span className="absolute left-2 bottom-2 w-[30px] h-[30px] rounded-full bg-white shadow-md flex items-center justify-center">
                    <Icon className="w-4 h-4 text-brand-gold" />
                </span>
            </div>
            <div className="px-1.5 pt-2.5 pb-1.5">
                <p className="text-[9.5px] md:text-[11px] font-bold uppercase tracking-[0.12em] text-brand-gold truncate">{card.kind}</p>
                <h3 dir={dir} lang={dir === 'rtl' ? 'ar' : undefined} className={`mt-0.5 text-brand-brown-dark leading-[1.08] line-clamp-2 min-h-[2.16em] group-hover:text-brand-gold transition-colors ${dir === 'rtl' ? 'font-tajawal font-bold text-[15px] text-right' : 'font-agency text-[17.5px] md:text-xl'}`}>{card.title}</h3>
            </div>
        </Link>
    );
}

function LatestCard({ item }) {
    const Icon = item.icon;
    const dir = dirOf(item.title);
    return (
        <Link href={item.href} className="group flex items-center gap-3.5 p-3 rounded-xl bg-white hover:shadow-md transition-shadow duration-300">
            <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-[#F0E4D4] shrink-0">
                <Thumb src={item.image} alt={item.title} icon={Icon} sizes="80px" className="transition-transform duration-700 group-hover:scale-110" />
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <span className="text-[9.5px] font-bold text-brand-gold border border-brand-gold/30 px-1.5 py-[2px] rounded uppercase tracking-[0.08em]">{item.label}</span>
                    {shortDate(item.date) && <span className="text-[10.5px] text-gray-400">{shortDate(item.date)}</span>}
                </div>
                <h3 dir={dir} lang={dir === 'rtl' ? 'ar' : undefined} className={`text-sm font-bold text-brand-brown-dark leading-[1.25] line-clamp-2 group-hover:text-brand-gold transition-colors ${dir === 'rtl' ? 'font-tajawal text-right' : 'font-lato'}`}>{item.title}</h3>
            </div>
            <span className="w-[34px] h-[34px] rounded-full bg-brand-sand border border-gray-100 flex items-center justify-center shrink-0 group-hover:bg-brand-gold group-hover:border-brand-gold transition-colors" aria-hidden="true">
                <Icon className="w-4 h-4 text-brand-gold group-hover:text-white transition-colors" />
            </span>
        </Link>
    );
}

function ProgramCard({ program: p, wide = false }) {
    const titleDir = dirOf(p.title);
    const excerptDir = dirOf(p.excerpt);
    return (
        <Link href={`/programs/${p.id}`} className={`group flex ${wide ? 'flex-col md:flex-row' : 'flex-col'} h-full rounded-[22px] overflow-hidden bg-white hover:shadow-xl transition-shadow duration-300`}>
            <div className={`relative ${wide ? 'h-[132px] md:h-auto md:w-1/2 md:min-h-[300px]' : 'h-[132px]'} shrink-0 bg-[#F0E4D4]`}>
                <Thumb src={p.coverImage || '/images/heroes/programs-overview-hero.webp'} alt={p.title} icon={ClipboardList} sizes={wide ? '(min-width: 768px) 50vw, 100vw' : '320px'} className="transition-transform duration-700 group-hover:scale-105" />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 bg-white rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider text-brand-brown-dark shadow-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-600" /> ACTIVE
                </span>
            </div>
            <div className={`flex flex-col flex-1 ${wide ? 'px-4 pt-3 pb-3.5 md:p-10 md:justify-center' : 'px-4 pt-3 pb-3.5'}`}>
                {p.category && <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-brand-gold mb-0.5">{p.category}</p>}
                <h3 dir={titleDir} lang={titleDir === 'rtl' ? 'ar' : undefined} className={`text-brand-brown-dark leading-tight mb-2 ${titleDir === 'rtl' ? 'font-tajawal font-bold text-lg text-right' : `font-agency ${wide ? 'text-xl md:text-4xl' : 'text-xl'}`}`}>{p.title}</h3>
                {p.excerpt && <p dir={excerptDir} lang={excerptDir === 'rtl' ? 'ar' : undefined} className={`text-[12.5px] md:text-sm text-gray-500 leading-[1.45] ${wide ? 'line-clamp-2 md:line-clamp-4' : 'line-clamp-2'} mb-3 ${excerptDir === 'rtl' ? 'font-arabic text-right' : 'font-lato'}`}>{p.excerpt}</p>}
                <span className="mt-auto inline-flex items-center gap-1 text-[12.5px] font-bold text-brand-brown-dark group-hover:text-brand-gold transition-colors">View program <ArrowRight className="w-4 h-4 text-brand-gold" /></span>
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
        <div className="flex items-center gap-3.5 p-3.5 md:p-5">
            <div className="w-[54px] shrink-0 rounded-[14px] bg-brand-gold/10 py-2 text-center">
                <div className="font-agency text-2xl leading-none text-brand-gold">{day}</div>
                <div className="text-[9.5px] font-bold tracking-[0.14em] text-brand-brown-dark mt-0.5">{month}</div>
            </div>
            <div className="flex-1 min-w-0">
                {event.category && <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-gray-400">{event.category}</p>}
                <h3 dir={titleDir} lang={titleDir === 'rtl' ? 'ar' : undefined} className={`text-sm md:text-base font-bold text-brand-brown-dark leading-[1.25] ${titleDir === 'rtl' ? 'font-tajawal text-right' : 'font-lato'}`}>{event.title}</h3>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-gray-400">
                    {event.time && <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-brand-gold" /> {event.time}</span>}
                    <span className="inline-flex items-center gap-1 min-w-0"><MapPin className="w-3.5 h-3.5 text-brand-gold shrink-0" /> <span className="break-words">{event.location || 'Venue to be announced'}</span></span>
                </div>
            </div>
        </div>
    );
}
