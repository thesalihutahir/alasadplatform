"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import NewsletterForm from '@/components/NewsletterForm';
// Firebase Imports
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy, limit, doc } from 'firebase/firestore';
import { getDocs, getDoc } from '@/lib/publicReads';

import {
    Play, ArrowRight, Clock, ChevronRight,
    ClipboardList, MonitorPlay, Newspaper, Users, MapPin,
    GraduationCap, HandHeart, Lightbulb, Mic
} from 'lucide-react';

export default function HomePage() {
    // --- Data State ---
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

    // --- HELPERS ---
    const getDir = (text) => {
        if (!text) return 'ltr';
        const arabicPattern = /[\u0600-\u06FF]/;
        return arabicPattern.test(text) ? 'rtl' : 'ltr';
    };

    const formatDayMonth = (timestamp) => {
        if (!timestamp) return { day: '01', month: 'JAN' };
        const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
        return {
            day: date.getDate(),
            month: date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()
        };
    };

    const formatSimpleDate = (dateStr) => {
        if (!dateStr) return '';
        return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const hasMedia = latestVideo || latestPodcast || latestAudios.length > 0;
    const showMediaBlock = (show('showLectures') || show('showAudios')) && (loading || hasMedia);
    const showUpdatesBlock = show('showUpdates') && (loading || latestUpdates.length > 0);
    const showProgramBlock = loading || !!featuredProgram;
    const showEventsBlock = show('showEvents') && (loading || upcomingEvents.length > 0);

    const quickLinks = [
        { href: '/programs', label: 'Programs', Icon: ClipboardList },
        { href: '/media', label: 'Media', Icon: MonitorPlay },
        { href: '/blogs', label: 'Blogs', Icon: Newspaper },
        { href: '/about', label: 'About', Icon: Users },
    ];

    const pillars = [
        { href: '/programs/educational-support', label: 'Educational Support', Icon: GraduationCap },
        { href: '/programs/community-development', label: 'Community Development', Icon: HandHeart },
        { href: '/programs/training-and-innovation', label: 'Training & Innovation', Icon: Lightbulb },
    ];

    // Text helpers: Arabic titles use Tajawal / Amiri and right-to-left layout.
    const titleProps = (text, latin = 'font-agency') => {
        const dir = getDir(text);
        return { dir, lang: dir === 'rtl' ? 'ar' : undefined, className: dir === 'rtl' ? 'font-tajawal font-bold text-right' : `${latin} text-left` };
    };
    const bodyProps = (text) => {
        const dir = getDir(text);
        return { dir, lang: dir === 'rtl' ? 'ar' : undefined, className: dir === 'rtl' ? 'font-arabic text-right' : 'font-lato text-left' };
    };

    return (
        <div className="min-h-screen flex flex-col bg-white font-lato text-brand-brown-dark">
            <Header />
            <main className="flex-grow">
                {home?.ticker?.enabled && home.ticker.text && (
                    <div role="region" aria-label="Announcement" className="bg-brand-brown-dark text-white text-center text-[13px] leading-snug py-2.5 px-4">
                        {home.ticker.link
                            ? <Link href={home.ticker.link} className="font-semibold hover:text-brand-gold transition-colors">{home.ticker.text} <span aria-hidden="true">→</span></Link>
                            : <span className="font-semibold">{home.ticker.text}</span>}
                    </div>
                )}

                {/* 1. HERO */}
                <section className="relative w-full h-[68svh] min-h-[440px] max-h-[620px] md:h-[72vh] md:max-h-[720px] bg-brand-brown-dark">
                    <Image src={home?.hero?.image || "/images/heroes/home-main-hero.webp"} alt={home?.hero?.imageAlt || "Al-Asad Education Foundation"} fill sizes="100vw" className="object-cover object-top" priority />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/10 md:bg-gradient-to-r md:from-black/80 md:via-black/40 md:to-transparent"></div>
                    <div className="relative z-10 h-full max-w-6xl mx-auto px-5 md:px-10 flex items-end md:items-center pb-20 md:pb-10">
                        <div className="max-w-xl">
                            <p className="text-[12px] md:text-[13px] font-bold uppercase tracking-[0.08em] md:tracking-[0.16em] text-white/85 mb-3">
                                {home?.hero?.subtext || 'Welcome to Al-Asad Education Foundation'}
                            </p>
                            <h1 className="font-agency text-[40px] leading-[1.05] md:text-[60px] md:leading-[1.02] text-white">
                                {home?.hero?.headline ? home.hero.headline : <>Where Education <span className="text-brand-gold">Creates Impact</span></>}
                            </h1>
                            <div className="flex flex-wrap items-center gap-3 mt-6">
                                <Link href={home?.hero?.primaryButtonLink || "/get-involved/donate"} className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-brand-gold text-white text-[14px] font-bold tracking-wide hover:bg-white hover:text-brand-brown-dark transition-colors">
                                    <HandHeart className="w-4 h-4" strokeWidth={2} /> {home?.hero?.primaryButtonText || "Donate Now"}
                                </Link>
                                <Link href="/about" className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full border border-white/50 text-white text-[14px] font-semibold hover:bg-white hover:text-brand-brown-dark transition-colors">
                                    Learn more <ArrowRight className="w-4 h-4" />
                                </Link>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 2. QUICK LINKS (main way in for most visitors) */}
                <nav aria-label="Explore" className="relative z-20 -mt-12 md:-mt-14 px-4">
                    <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-[0_10px_30px_-12px_rgba(67,46,22,0.25)] border border-brand-brown-dark/5 grid grid-cols-4 py-4 md:py-5">
                        {quickLinks.map(({ href, label, Icon }) => (
                            <Link key={href} href={href} className="group flex flex-col items-center gap-2 px-1">
                                <span className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-brand-sand flex items-center justify-center text-brand-brown-dark group-hover:bg-brand-gold group-hover:text-white transition-colors">
                                    <Icon className="w-[22px] h-[22px] md:w-6 md:h-6" strokeWidth={1.6} />
                                </span>
                                <span className="text-[13px] md:text-[14px] font-semibold text-brand-brown-dark group-hover:text-brand-gold transition-colors">{label}</span>
                            </Link>
                        ))}
                    </div>
                </nav>

                {/* 3. LATEST MEDIA */}
                {showMediaBlock && (
                <section className="px-5 pt-12 pb-14 md:pt-20 md:pb-20">
                    <div className="max-w-6xl mx-auto">
                        <SectionHeading eyebrow="Watch & listen" title="Latest Media" href="/media" linkLabel="Browse media" />
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
                            {show('showLectures') && (loading ? (
                                <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                                    <div className="aspect-[4/3] rounded-2xl bg-brand-sand animate-pulse" />
                                    <div className="hidden md:block aspect-[4/3] rounded-2xl bg-brand-sand animate-pulse" />
                                </div>
                            ) : (latestVideo || latestPodcast) && (
                                <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                                    {latestVideo && (
                                        <MediaCard href={`/media/videos/${latestVideo.id}`} image={latestVideo.thumbnail} title={latestVideo.title} text={latestVideo.description} badge="Video" Icon={Play} titleProps={titleProps} bodyProps={bodyProps} />
                                    )}
                                    {latestPodcast && (
                                        <MediaCard href={`/media/podcasts/play/${latestPodcast.id}`} image={latestPodcast.thumbnail} title={latestPodcast.title} text={latestPodcast.description} badge="Podcast" Icon={Mic} compact={!!latestVideo} titleProps={titleProps} bodyProps={bodyProps} />
                                    )}
                                </div>
                            ))}

                            {show('showAudios') && (loading || latestAudios.length > 0) && (
                                <div className={`${show('showLectures') ? '' : 'lg:col-span-3'} rounded-2xl bg-brand-sand/70 p-4 md:p-5`}>
                                    <div className="flex items-center justify-between mb-3">
                                        <h3 className="font-agency text-[20px] text-brand-brown-dark">Latest Audios</h3>
                                        <Link href="/media/audios" className="text-[13px] font-semibold text-brand-brown hover:text-brand-gold transition-colors">See all</Link>
                                    </div>
                                    <ul className="divide-y divide-brand-brown-dark/5">
                                        {loading ? [1, 2, 3].map(i => (
                                            <li key={i} className="py-3 flex gap-3"><div className="w-14 h-14 rounded-lg bg-white animate-pulse" /><div className="flex-1 space-y-2 pt-1"><div className="h-3 bg-white rounded animate-pulse" /><div className="h-3 w-2/3 bg-white rounded animate-pulse" /></div></li>
                                        )) : latestAudios.map((audio) => {
                                            const t = titleProps(audio.title, 'font-lato');
                                            return (
                                                <li key={audio.id}>
                                                    <Link href={`/media/audios/play/${audio.id}`} className="group flex items-center gap-3 py-3">
                                                        <span className="relative w-14 h-14 rounded-lg overflow-hidden bg-brand-brown-dark flex-shrink-0">
                                                            <Image src={audio.thumbnail || '/fallback.webp'} alt="" fill sizes="56px" className="object-cover opacity-90" />
                                                            <span className="absolute inset-0 flex items-center justify-center"><span className="w-7 h-7 rounded-full bg-black/45 flex items-center justify-center text-white group-hover:bg-brand-gold transition-colors"><Play className="w-3 h-3 fill-current ml-0.5" /></span></span>
                                                        </span>
                                                        <span className="min-w-0 flex-1">
                                                            <span dir={t.dir} lang={t.lang} className={`block text-[15px] font-semibold leading-snug text-brand-brown-dark line-clamp-2 group-hover:text-brand-gold transition-colors ${t.className}`}>{audio.title}</span>
                                                            <span className="mt-1 flex items-center gap-2 text-[12px] text-gray-500">
                                                                <span>{audio.category || 'Audio'}</span>
                                                                {audio.date && <><span aria-hidden="true">·</span><span>{formatSimpleDate(audio.date)}</span></>}
                                                            </span>
                                                        </span>
                                                    </Link>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </div>
                            )}
                        </div>
                    </div>
                </section>
                )}

                {/* 4. LATEST UPDATES */}
                {showUpdatesBlock && (
                <section className="px-5 py-14 md:py-20 bg-brand-sand/60">
                    <div className="max-w-6xl mx-auto">
                        <SectionHeading eyebrow="News & articles" title="Latest Updates" href="/blogs" linkLabel="All updates" />
                        {loading ? (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
                                {[1, 2, 3].map(i => <div key={i} className={`${i > 1 ? 'hidden md:block' : ''} h-72 rounded-2xl bg-white animate-pulse`} />)}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-6">
                                {latestUpdates.map((item, index) => {
                                    const readUrl = `/blogs/read/${item.id}?type=${item.type}`;
                                    const d = formatDayMonth(item.date);
                                    const t = titleProps(item.title);
                                    const b = bodyProps(item.excerpt);
                                    const label = item.category || item.displayCategory || 'Update';
                                    return (
                                        <Link key={item.id} href={readUrl} className={`group bg-white rounded-2xl overflow-hidden border border-brand-brown-dark/5 hover:shadow-[0_12px_30px_-16px_rgba(67,46,22,0.35)] transition-shadow ${index === 0 ? 'flex flex-col' : 'flex md:flex-col'}`}>
                                            <span className={`relative block flex-shrink-0 overflow-hidden bg-brand-sand ${index === 0 ? 'aspect-[16/9]' : 'w-28 md:w-full aspect-square md:aspect-[16/9]'}`}>
                                                {item.image && <Image src={item.image} alt="" fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />}
                                            </span>
                                            <span className={`flex flex-col min-w-0 ${index === 0 ? 'p-5' : 'p-3.5 md:p-5'}`}>
                                                <span className="text-[12px] text-gray-500 mb-1.5"><span className="font-semibold text-brand-brown">{label}</span> · {d.day} {d.month}</span>
                                                <span dir={t.dir} lang={t.lang} className={`block text-brand-brown-dark leading-snug group-hover:text-brand-gold transition-colors line-clamp-2 ${index === 0 ? 'text-[20px]' : 'text-[17px] md:text-[20px]'} ${t.className}`}>{item.title}</span>
                                                {item.excerpt && (
                                                    <span dir={b.dir} lang={b.lang} className={`mt-2 text-[14px] leading-relaxed text-gray-600 line-clamp-2 ${index === 0 ? 'block' : 'hidden md:block'} ${b.className}`}>{item.excerpt}</span>
                                                )}
                                            </span>
                                        </Link>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </section>
                )}

                {/* 5. WHO WE ARE */}
                <section className="px-5 py-14 md:py-20">
                    <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-8 md:gap-14 items-center">
                        <div className="relative aspect-[16/10] md:aspect-[4/3] rounded-2xl overflow-hidden bg-brand-sand">
                            <Image src="/images/heroes/programs-overview-hero.webp" alt="Members of the community gathered together" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
                        </div>
                        <div>
                            <Eyebrow>Who we are</Eyebrow>
                            <h2 className="font-agency text-[28px] md:text-[36px] leading-tight text-brand-brown-dark">Al-Asad Education Foundation</h2>
                            <div className="mt-5 space-y-4">
                                <div className="border-l-2 border-brand-gold pl-4">
                                    <h3 className="font-agency text-[18px] text-brand-brown-dark">Vision</h3>
                                    <p className="mt-1 text-[15px] leading-relaxed text-gray-600">To be a leading force in transforming education through Qur&apos;an values, excellence in learning, and empowerment of communities.</p>
                                </div>
                                <div className="border-l-2 border-brand-gold pl-4">
                                    <h3 className="font-agency text-[18px] text-brand-brown-dark">Mission</h3>
                                    <p className="mt-1 text-[15px] leading-relaxed text-gray-600">Expanding access to knowledge through Qur&apos;an-centered and community driven education that nurtures both mind and soul.</p>
                                </div>
                            </div>
                            <ul className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-2">
                                {pillars.map(({ href, label, Icon }) => (
                                    <li key={href}>
                                        <Link href={href} className="group h-full flex sm:flex-col items-center sm:items-start gap-3 rounded-xl bg-brand-sand/70 px-4 py-3 hover:bg-brand-gold transition-colors">
                                            <Icon className="w-5 h-5 text-brand-gold group-hover:text-white flex-shrink-0" strokeWidth={1.7} />
                                            <span className="text-[14px] font-semibold leading-snug text-brand-brown-dark group-hover:text-white">{label}</span>
                                            <ChevronRight className="w-4 h-4 ml-auto sm:hidden text-brand-brown/50 group-hover:text-white" />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                            <Link href="/about" className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-bold text-brand-brown-dark hover:text-brand-gold transition-colors">
                                More about us <ArrowRight className="w-4 h-4" />
                            </Link>
                        </div>
                    </div>
                </section>

                {/* 6. ACTIVE PROGRAM */}
                {showProgramBlock && (
                <section className="px-5 pb-14 md:pb-20">
                    <div className="max-w-6xl mx-auto">
                        <SectionHeading eyebrow="In progress" title="Active Program" href="/programs" linkLabel="All programs" />
                        {loading ? (
                            <div className="h-80 md:h-72 rounded-2xl bg-brand-sand animate-pulse" />
                        ) : (
                            <Link href={`/programs/${featuredProgram.id}`} className="group grid md:grid-cols-2 rounded-2xl overflow-hidden bg-brand-brown-dark text-white">
                                <span className="relative block aspect-[16/10] md:aspect-auto md:min-h-[320px] overflow-hidden">
                                    <Image src={featuredProgram.coverImage || "/hero.jpg"} alt="" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
                                </span>
                                <span className="flex flex-col justify-center p-6 md:p-10">
                                    {featuredProgram.category && <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-brand-gold mb-3">{featuredProgram.category}</span>}
                                    <span {...titleProps(featuredProgram.title)} className={`block text-[24px] md:text-[32px] leading-tight ${titleProps(featuredProgram.title).className}`}>{featuredProgram.title}</span>
                                    {featuredProgram.excerpt && (
                                        <span {...bodyProps(featuredProgram.excerpt)} className={`block mt-3 text-[15px] leading-relaxed text-white/80 line-clamp-4 ${bodyProps(featuredProgram.excerpt).className}`}>{featuredProgram.excerpt}</span>
                                    )}
                                    <span className="mt-6 inline-flex items-center gap-1.5 self-start px-5 py-2.5 rounded-full bg-white text-brand-brown-dark text-[14px] font-bold group-hover:bg-brand-gold group-hover:text-white transition-colors">
                                        View program <ArrowRight className="w-4 h-4" />
                                    </span>
                                </span>
                            </Link>
                        )}
                    </div>
                </section>
                )}

                {/* 7. UPCOMING EVENTS (only when there are some) */}
                {showEventsBlock && (
                <section className="px-5 py-14 md:py-20 bg-brand-sand/60">
                    <div className="max-w-6xl mx-auto">
                        <SectionHeading eyebrow="Join us" title="Upcoming Events" />
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-6">
                            {loading ? [1, 2].map(i => <div key={i} className="h-28 rounded-2xl bg-white animate-pulse" />) : upcomingEvents.map(event => {
                                const dateObj = new Date(event.date);
                                const valid = !Number.isNaN(dateObj.getTime());
                                const t = titleProps(event.title);
                                return (
                                    <div key={event.id} className="flex gap-4 bg-white rounded-2xl p-4 md:p-5 border border-brand-brown-dark/5">
                                        <div className="flex-shrink-0 w-14 h-16 rounded-xl bg-brand-sand flex flex-col items-center justify-center">
                                            <span className="font-agency text-[24px] leading-none text-brand-brown-dark">{valid ? dateObj.getDate() : '–'}</span>
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-brown mt-1">{valid ? dateObj.toLocaleString('en-US', { month: 'short' }) : ''}</span>
                                        </div>
                                        <div className="min-w-0">
                                            <h3 dir={t.dir} lang={t.lang} className={`text-[18px] leading-snug text-brand-brown-dark line-clamp-2 ${t.className}`}>{event.title}</h3>
                                            <p className="mt-1.5 flex items-start gap-1.5 text-[13px] text-gray-500"><MapPin className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-brand-gold" /><span className="line-clamp-1">{event.location || 'Venue to be announced'}</span></p>
                                            {event.time && <p className="mt-1 flex items-center gap-1.5 text-[13px] text-gray-500"><Clock className="w-3.5 h-3.5 flex-shrink-0" />{event.time}</p>}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>
                )}

                {/* 8. CLOSING BAND: verse, call to action, newsletter */}
                <section className="px-5 py-16 md:py-24 bg-brand-brown-dark text-white text-center">
                    <div className="max-w-2xl mx-auto">
                        <p lang="ar" dir="rtl" className="font-arabic text-[26px] md:text-[40px] leading-[1.6] text-brand-gold">قل هل يستوي الذين يعلمون والذين لا يعلمون</p>
                        <p className="mt-3 text-[15px] md:text-[17px] text-white/85 italic">“Say, ‘Are those who know equal to those who do not know?’”</p>
                        <p className="mt-2 text-[12px] text-white/55">The Holy Qur&apos;an, Surah Az-Zumar (39:9)</p>
                        <div className="w-12 h-px bg-brand-gold/50 mx-auto my-8" />
                        <h2 className="font-agency text-[26px] md:text-[34px] leading-tight">Join us in building a future shaped by knowledge and faith.</h2>
                        <div className="mt-6 flex flex-wrap justify-center gap-3">
                            <Link href="/get-involved/donate" className="px-6 py-3 rounded-full bg-brand-gold text-white text-[14px] font-bold hover:bg-white hover:text-brand-brown-dark transition-colors">Donate</Link>
                            <Link href="/get-involved/volunteer" className="px-6 py-3 rounded-full border border-white/40 text-white text-[14px] font-semibold hover:bg-white hover:text-brand-brown-dark transition-colors">Volunteer</Link>
                        </div>
                        <div className="mt-12 pt-10 border-t border-white/10">
                            <h2 className="font-agency text-[22px] md:text-[26px]">Stay connected</h2>
                            <p className="mt-2 mb-6 text-[14px] md:text-[15px] text-white/70 leading-relaxed">Get updates on lectures, community programs and ways to get involved.</p>
                            <NewsletterForm source="homepage" />
                            <p className="text-[12px] text-white/45 mt-4">We respect your privacy. No spam, ever.</p>
                        </div>
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    );
}

function Eyebrow({ children }) {
    return (
        <p className="flex items-center gap-2 mb-2 text-[12px] font-bold uppercase tracking-[0.14em] text-brand-brown">
            <span className="w-5 h-0.5 rounded-full bg-brand-gold" aria-hidden="true"></span>{children}
        </p>
    );
}

function SectionHeading({ eyebrow, title, href, linkLabel }) {
    return (
        <div className="flex items-end justify-between gap-4 mb-6 md:mb-8">
            <div>
                <Eyebrow>{eyebrow}</Eyebrow>
                <h2 className="font-agency text-[28px] md:text-[36px] leading-tight text-brand-brown-dark">{title}</h2>
            </div>
            {href && (
                <Link href={href} className="flex-shrink-0 inline-flex items-center gap-1 pb-1.5 text-[13px] md:text-[14px] font-semibold text-brand-brown hover:text-brand-gold transition-colors">
                    {linkLabel} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
            )}
        </div>
    );
}

function MediaCard({ href, image, title, text, badge, Icon, compact = false, titleProps, bodyProps }) {
    const t = titleProps(title);
    const b = bodyProps(text);
    return (
        <Link href={href} className={`group ${compact ? 'flex md:flex-col' : 'flex flex-col'} rounded-2xl overflow-hidden bg-white border border-brand-brown-dark/5 hover:shadow-[0_12px_30px_-16px_rgba(67,46,22,0.35)] transition-shadow`}>
            <span className={`relative block bg-brand-brown-dark overflow-hidden flex-shrink-0 ${compact ? 'w-28 aspect-square md:w-full md:aspect-video' : 'aspect-video'}`}>
                {image && <Image src={image} alt="" fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover opacity-95 transition-transform duration-500 group-hover:scale-[1.03]" />}
                <span className={`absolute top-2 left-2 md:top-3 md:left-3 px-2.5 py-1 rounded-full bg-brand-brown-dark/85 text-white text-[11px] font-bold uppercase tracking-wider ${compact ? 'hidden md:inline-block' : ''}`}>{badge}</span>
                <span className="absolute inset-0 flex items-center justify-center">
                    <span className={`${compact ? 'w-9 h-9 md:w-12 md:h-12' : 'w-12 h-12'} rounded-full bg-white/25 backdrop-blur-sm border border-white/40 flex items-center justify-center text-white group-hover:bg-brand-gold group-hover:border-brand-gold transition-colors`}>
                        <Icon className={`w-5 h-5 ${badge === 'Video' ? 'fill-current ml-0.5' : ''}`} />
                    </span>
                </span>
            </span>
            <span className={`min-w-0 ${compact ? 'p-3.5 md:p-5' : 'p-4 md:p-5'}`}>
                {compact && <span className="md:hidden block text-[12px] font-semibold text-brand-brown mb-1">{badge}</span>}
                <span dir={t.dir} lang={t.lang} className={`block ${compact ? 'text-[17px]' : 'text-[18px]'} md:text-[20px] leading-snug text-brand-brown-dark line-clamp-2 group-hover:text-brand-gold transition-colors ${t.className}`}>{title}</span>
                {text && <span dir={b.dir} lang={b.lang} className={`${compact ? 'hidden md:block' : 'block'} mt-1.5 text-[14px] leading-relaxed text-gray-600 line-clamp-2 ${b.className}`}>{text}</span>}
            </span>
        </Link>
    );
}
