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
    Play, ArrowRight, Calendar, Clock, Download, ChevronRight,
    ClipboardList, MonitorPlay, Newspaper, Users, MapPin,
    GraduationCap, HandHeart, Lightbulb, Mic, Layers, FileText
} from 'lucide-react'; 

export default function HomePage() {
    // --- UI State ---
    const [showSplash, setShowSplash] = useState(false); 
    const [fadeOut, setFadeOut] = useState(false);
    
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

    const getYouTubeId = (url) => {
        if (!url) return null;
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
        const match = url.match(regExp);
        return (match && match[2].length === 11) ? match[2] : null;
    };

    const handleDownload = (e, url) => {
        e.preventDefault();
        e.stopPropagation();
        if (url) window.open(url, '_blank');
    };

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

                {/* 4. LATEST UPDATES */}
                {show('showUpdates') && (
                <section className="py-12 md:py-20 px-6 bg-brand-sand/30">
                    <div className="max-w-7xl mx-auto">
                        <div className="mb-8 border-b border-brand-brown-dark/5 pb-4">
                            <h2 className="font-agency text-3xl text-brand-brown-dark tracking-wide">Latest Updates</h2>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 mb-8">
                            {loading ? (
                                [1, 2, 3].map(i => <div key={i} className="bg-white rounded-2xl h-80 animate-pulse border border-gray-100" />)
                            ) : latestUpdates.length > 0 ? (
                                latestUpdates.map((item) => {
                                    const dateObj = formatDayMonth(item.date);
                                    // FIXED LINK: Directs both types to the single dynamic reader page
                                    const readUrl = `/blogs/read/${item.id}?type=${item.type}`;
                                    const titleDir = getDir(item.title);
                                    const excerptDir = getDir(item.excerpt);
                                    
                                    return (
                                        <div key={item.id} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 flex flex-col h-full group">
                                            <Link href={readUrl} className="block flex-grow flex flex-col">
                                                <div className="relative w-full h-52 overflow-hidden">
                                                    {item.image ? (
                                                        <Image src={item.image} alt={item.title} fill className="object-cover transition-transform duration-700 group-hover:scale-110" />
                                                    ) : (
                                                        <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-400 font-agency">No Image</div>
                                                    )}
                                                    {/* Badge */}
                                                    <div className="absolute top-3 left-3">
                                                        <span className="bg-brand-brown-dark/90 text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full backdrop-blur-sm">
                                                            {item.category || item.displayCategory || "Update"}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="p-6 flex flex-col flex-grow">
                                                    <div className="flex items-center gap-2 mb-3 text-xs text-gray-400">
                                                        <Calendar className="w-3 h-3" /> 
                                                        <span>{dateObj.day} {dateObj.month}</span>
                                                    </div>
                                                    
                                                    <h3 className={`text-xl font-bold text-brand-brown-dark mb-3 leading-tight group-hover:text-brand-gold transition-colors ${titleDir === 'rtl' ? 'font-tajawal text-right' : 'font-agency text-left'}`} dir={titleDir} lang={(titleDir) === 'rtl' ? 'ar' : undefined}>
                                                        {item.title}
                                                    </h3>
                                                    
                                                    <p className={`text-sm text-gray-600 line-clamp-3 leading-relaxed mb-4 flex-grow ${excerptDir === 'rtl' ? 'font-arabic text-right' : 'font-lato text-left'}`} dir={excerptDir} lang={(excerptDir) === 'rtl' ? 'ar' : undefined}>
                                                        {item.excerpt || "Click to read more details..."}
                                                    </p>
                                                    
                                                    <div className="mt-auto border-t border-gray-50 pt-4">
                                                        <span className="inline-flex items-center text-xs font-bold text-brand-gold uppercase tracking-widest group-hover:underline">
                                                            Read More <ArrowRight className="w-3 h-3 ml-1" />
                                                        </span>
                                                    </div>
                                                </div>
                                            </Link>
                                        </div>
                                    );
                                })
                            ) : (
                                <p className="col-span-3 text-center text-gray-400 font-agency text-xl">No updates available at the moment.</p>
                            )}
                        </div>

                        {/* Full Width View All Button */}
                        <Link href="/blogs" className="block w-full py-4 rounded-xl border border-dashed border-brand-brown-dark/20 text-center text-brand-brown-dark font-agency text-lg hover:bg-white hover:border-solid hover:shadow-md transition-all">
                            View All Updates
                        </Link>
                    </div>
                </section>
                )}

                {/* 5. LATEST PROGRAM (Heading Update Only) */}
                <section className="py-12 px-6 bg-white border-b border-gray-50">
                    <div className="max-w-7xl mx-auto">
                        <div className="mb-8 border-b border-brand-brown-dark/5 pb-4 flex justify-between items-end">
                            <h2 className="font-agency text-3xl text-brand-brown-dark tracking-wide">Active Program</h2>
                        </div>
                        {loading ? (
                            <div className="w-full h-64 bg-gray-100 rounded-3xl animate-pulse"></div>
                        ) : featuredProgram ? (
                            <div className="relative rounded-3xl overflow-hidden shadow-xl group">
                                <div className="absolute inset-0">
                                    <Image src={featuredProgram.coverImage || "/hero.jpg"} alt={featuredProgram.title} fill className="object-cover transition-transform duration-1000 group-hover:scale-105" />
                                    <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/50 to-transparent"></div>
                                </div>
                                <div className="relative z-10 p-8 md:p-12 flex flex-col h-full justify-end md:justify-center max-w-3xl">
                                    <span className="inline-block px-3 py-1 bg-brand-gold text-white text-[10px] md:text-xs font-bold uppercase rounded shadow-sm w-fit mb-4">
                                        {featuredProgram.category}
                                    </span>
                                    <h3 className={`text-3xl md:text-5xl text-white mb-4 leading-tight ${getDir(featuredProgram.title) === 'rtl' ? 'font-tajawal font-bold text-right' : 'font-agency text-left'}`} dir={getDir(featuredProgram.title)} lang={(getDir(featuredProgram.title)) === 'rtl' ? 'ar' : undefined}>
                                        {featuredProgram.title}
                                    </h3>
                                    <p className={`text-white/90 text-sm md:text-lg mb-8 leading-relaxed max-w-xl ${getDir(featuredProgram.excerpt) === 'rtl' ? 'font-arabic text-right' : 'font-lato text-left'}`} dir={getDir(featuredProgram.excerpt)} lang={(getDir(featuredProgram.excerpt)) === 'rtl' ? 'ar' : undefined}>
                                        {featuredProgram.excerpt}
                                    </p>
                                    <Link href={`/programs/${featuredProgram.id}`} className="px-8 py-3 bg-white text-brand-brown-dark font-bold rounded-full hover:bg-brand-gold hover:text-white transition-all w-fit">
                                        View Program Details
                                    </Link>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-10 bg-gray-50 rounded-3xl">
                                <p className="text-gray-400">No active programs found.</p>
                            </div>
                        )}
                        <Link href="/programs" className="block w-full mt-8 py-4 rounded-xl border border-dashed border-brand-brown-dark/20 text-center text-brand-brown-dark font-agency text-lg hover:bg-gray-50 hover:border-solid transition-all">
                            View All Programs
                        </Link>
                    </div>
                </section>

                {/* 6. MEDIA PREVIEWS */}
                {(show('showLectures') || show('showAudios')) && (
                <section className="py-12 md:py-20 px-6 bg-white">
                    <div className="max-w-7xl mx-auto">
                        <div className="mb-8 border-b border-brand-brown-dark/5 pb-4">
                            <h2 className="font-agency text-3xl text-brand-brown-dark tracking-wide">Latest Media</h2>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                            
                            {/* LEFT: Video & Podcast Cards */}
                            {show('showLectures') && <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* 1. Video Card */}
                                <div className="bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 overflow-hidden flex flex-col h-full group">
                                    {latestVideo ? (
                                        <>
                                            <div className="relative aspect-video bg-black">
                                                <Link href={`/media/videos/${latestVideo.id}`} className="block w-full h-full relative">
                                                    {latestVideo.thumbnail && (
                                                        <Image src={latestVideo.thumbnail} alt={latestVideo.title} fill className="object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
                                                    )}
                                                    <div className="absolute top-3 left-3 z-10">
                                                        <span className="bg-red-600 text-white text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded flex items-center gap-1">
                                                        Video
                                                        </span>
                                                    </div>
                                                    <div className="absolute inset-0 flex items-center justify-center">
                                                        <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center group-hover:bg-brand-gold transition-colors shadow-lg border border-white/30">
                                                            <Play className="w-6 h-6 text-white fill-current ml-1" />
                                                        </div>
                                                    </div>
                                                </Link>
                                            </div>
                                            <div className="p-6 flex flex-col flex-grow">
                                                <h3 className={`text-xl font-bold text-brand-brown-dark mb-3 leading-tight ${getDir(latestVideo.title) === 'rtl' ? 'font-tajawal text-right' : 'font-agency text-left'}`} dir={getDir(latestVideo.title)} lang={(getDir(latestVideo.title)) === 'rtl' ? 'ar' : undefined}>
                                                    {latestVideo.title}
                                                </h3>
                                                <p className={`text-sm text-gray-600 line-clamp-2 mb-4 flex-grow ${getDir(latestVideo.description) === 'rtl' ? 'font-arabic text-right' : 'font-lato text-left'}`} dir={getDir(latestVideo.description)} lang={(getDir(latestVideo.description)) === 'rtl' ? 'ar' : undefined}>
                                                    {latestVideo.description}
                                                </p>
                                                <Link href={`/media/videos/${latestVideo.id}`} className="text-xs font-bold text-brand-gold uppercase tracking-widest hover:underline flex items-center gap-1 mt-auto">Watch Now <ChevronRight className="w-3 h-3"/></Link>
                                            </div>
                                        </>
                                    ) : (
                                        loading ? (
                                        <div className="h-full min-h-[16rem] bg-gray-100 animate-pulse" aria-hidden="true" />
                                    ) : (
                                        <div className="h-full flex items-center justify-center bg-gray-50 text-gray-400 p-8">No videos yet</div>
                                    )
                                    )}
                                </div>

                                {/* 2. Podcast Card */}
                                <div className="bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 overflow-hidden flex flex-col h-full group">
                                    {latestPodcast ? (
                                        <>
                                            <div className="relative aspect-video bg-gray-900">
                                                <Link href={`/media/podcasts/play/${latestPodcast.id}`} className="block w-full h-full relative">
                                                    {latestPodcast.thumbnail && (
                                                        <Image src={latestPodcast.thumbnail} alt={latestPodcast.title} fill className="object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
                                                    )}
                                                    <div className="absolute top-3 left-3 z-10">
                                                        <span className="bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded flex items-center gap-1">
                                                          Podcast
                                                        </span>
                                                    </div>
                                                    <div className="absolute inset-0 flex items-center justify-center">
                                                        <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center group-hover:bg-brand-gold transition-colors shadow-lg border border-white/30">
                                                            <Mic className="w-6 h-6 text-white" />
                                                        </div>
                                                    </div>
                                                </Link>
                                            </div>
                                            <div className="p-6 flex flex-col flex-grow">
                                                <h3 className={`text-xl font-bold text-brand-brown-dark mb-3 leading-tight ${getDir(latestPodcast.title) === 'rtl' ? 'font-tajawal text-right' : 'font-agency text-left'}`} dir={getDir(latestPodcast.title)} lang={(getDir(latestPodcast.title)) === 'rtl' ? 'ar' : undefined}>
                                                    {latestPodcast.title}
                                                </h3>
                                                <p className={`text-sm text-gray-600 line-clamp-2 mb-4 flex-grow ${getDir(latestPodcast.description) === 'rtl' ? 'font-arabic text-right' : 'font-lato text-left'}`} dir={getDir(latestPodcast.description)} lang={(getDir(latestPodcast.description)) === 'rtl' ? 'ar' : undefined}>
                                                    {latestPodcast.description}
                                                </p>
                                                <Link href={`/media/podcasts/play/${latestPodcast.id}`} className="text-xs font-bold text-brand-gold uppercase tracking-widest hover:underline flex items-center gap-1 mt-auto">Listen Now <ChevronRight className="w-3 h-3"/></Link>
                                            </div>
                                        </>
                                    ) : (
                                        loading ? (
                                        <div className="h-full min-h-[16rem] bg-gray-100 animate-pulse" aria-hidden="true" />
                                    ) : (
                                        <div className="h-full flex items-center justify-center bg-gray-50 text-gray-400 p-8">No podcasts yet</div>
                                    )
                                    )}
                                </div>
                            </div>}

                            {/* RIGHT: Audio List */}
                            {show('showAudios') && <div className={`${show('showLectures') ? 'lg:col-span-1' : 'lg:col-span-3'} flex flex-col h-full`}>
                                <div className="bg-brand-sand/30 rounded-2xl p-6 border border-brand-gold/10 h-full flex flex-col">
                                    <h3 className="font-agency text-xl text-brand-brown-dark mb-4 flex items-center gap-2">
                                        <div className="w-2 h-2 bg-brand-gold rounded-full"></div> Latest Audios
                                    </h3>
                                    <div className="space-y-4 flex-grow">
                                        {loading ? (
                                            [1, 2].map(i => <div key={i} className="h-24 bg-white rounded-xl animate-pulse border border-gray-100" />)
                                        ) : latestAudios.length > 0 ? (
                                            latestAudios.map((audio) => {
                                                const dir = getDir(audio.title);
                                                return (
                                                    <Link 
                                                        href={`/media/audios/play/${audio.id}`} 
                                                        key={audio.id} 
                                                        className="group relative flex items-start gap-3 p-3 rounded-xl border border-gray-100 hover:shadow-md hover:border-brand-gold/20 transition-all duration-300 bg-white"
                                                    >
                                                        <div className="relative w-16 sm:w-20 aspect-square rounded-lg overflow-hidden bg-black flex-shrink-0 border border-gray-50">
                                                            <Image
                                                                src={audio.thumbnail || '/fallback.webp'}
                                                                alt={audio.title}
                                                                fill
                                                                className="object-cover opacity-90 group-hover:opacity-100 scale-110 group-hover:scale-125 transition-transform duration-700"
                                                            />
                                                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                                <div className="w-8 h-8 bg-black/50 backdrop-blur rounded-full flex items-center justify-center text-white border border-white/10">
                                                                    <Play className="w-3 h-3 fill-current ml-0.5" />
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div className="flex-grow min-w-0 py-0.5" dir={dir} lang={(dir) === 'rtl' ? 'ar' : undefined}>
                                                            <div className="flex flex-wrap items-center gap-1.5 mb-1.5" dir="ltr">
                                                                <span className="text-[9px] font-bold text-brand-gold border border-brand-gold/20 px-1.5 py-0.5 rounded uppercase tracking-wider">
                                                                    {audio.category || "Audio"}
                                                                </span>
                                                                {audio.fileSize && (
                                                                    <span className="text-[9px] text-gray-400 font-medium flex items-center gap-1">
                                                                        <FileText className="w-2.5 h-2.5" /> {audio.fileSize}
                                                                    </span>
                                                                )}
                                                                <span className="text-[9px] text-gray-400 font-medium flex items-center gap-1">
                                                                    <Calendar className="w-2.5 h-2.5" /> {formatSimpleDate(audio.date)}
                                                                </span>
                                                            </div>

                                                            <h4 className={`text-sm font-bold text-brand-brown-dark leading-tight group-hover:text-brand-gold transition-colors line-clamp-2 ${dir === 'rtl' ? 'font-tajawal' : 'font-lato'}`}>
                                                                {audio.title}
                                                            </h4>
                                                        </div>
                                                    </Link>
                                                );
                                            })
                                        ) : (
                                            <p className="text-gray-400 text-sm text-center py-4">No audios available.</p>
                                        )}
                                    </div>
                                    <Link href="/media/audios" className="mt-6 block w-full py-3 bg-white border border-gray-200 text-brand-brown-dark font-bold text-xs uppercase tracking-widest text-center rounded-xl hover:bg-brand-gold hover:text-white hover:border-brand-gold transition-colors">
                                        Open Audio Library
                                    </Link>
                                </div>
                            </div>}
                        </div>

                        {/* Full Width Media View All */}
                        <Link href="/media" className="block w-full mt-8 py-4 rounded-xl border border-dashed border-brand-brown-dark/20 text-center text-brand-brown-dark font-agency text-lg hover:bg-gray-50 hover:border-solid transition-all">
                            View All Media Resources
                        </Link>
                    </div>
                </section>
                )}

                {/* 7. UPCOMING EVENTS (REDESIGNED) */}
                {show('showEvents') && (
                <section className="py-20 px-6 bg-brand-sand/30 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-96 h-96 bg-brand-gold/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>
                    <div className="absolute bottom-0 left-0 w-64 h-64 bg-brand-brown-dark/5 rounded-full blur-3xl translate-y-1/3 -translate-x-1/4 pointer-events-none"></div>

                    <div className="max-w-7xl mx-auto relative z-10">
                        <div className="mb-10 border-b border-brand-brown-dark/10 pb-6">
                            <h2 className="font-agency text-4xl md:text-5xl text-brand-brown-dark">Upcoming Events</h2>
                            <p className="text-gray-500 font-lato text-sm mt-2">Join us in our journey of knowledge and community.</p>
                        </div>

                        <div className="flex overflow-x-auto pb-8 gap-6 scrollbar-hide md:grid md:grid-cols-3 md:overflow-visible">
                            {loading ? (
                                [1, 2, 3].map(i => <div key={i} className="min-w-[300px] h-80 bg-white rounded-3xl animate-pulse shadow-sm border border-gray-100"></div>)
                            ) : upcomingEvents.length > 0 ? (
                                upcomingEvents.map(event => {
                                    const dateObj = new Date(event.date);
                                    const day = dateObj.getDate();
                                    const month = dateObj.toLocaleString('default', { month: 'short' }).toUpperCase();
                                    
                                    return (
                                        <div key={event.id} className="min-w-[300px] group relative bg-white rounded-3xl shadow-sm hover:shadow-2xl transition-all duration-500 ease-out border border-gray-100 overflow-hidden flex flex-col h-full">
                                            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-brand-gold to-brand-brown-dark transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500 origin-left"></div>
                                            
                                            <div className="p-8 flex flex-col flex-grow relative">
                                                <div className="flex justify-between items-start mb-6">
                                                    <div className="flex flex-col items-center bg-brand-sand/50 border border-brand-gold/10 rounded-2xl px-4 py-2 group-hover:bg-brand-gold group-hover:text-white transition-colors duration-300">
                                                        <span className="font-agency text-3xl font-bold leading-none">{day}</span>
                                                        <span className="text-[10px] font-bold uppercase tracking-widest leading-none mt-1">{month}</span>
                                                    </div>
                                                    <span className="text-[10px] font-bold text-gray-400 bg-gray-50 px-2 py-1 rounded-full border border-gray-100 uppercase tracking-wide group-hover:border-brand-gold/20 transition-colors">
                                                        {event.category || 'Event'}
                                                    </span>
                                                </div>

                                                <div className="mb-6 flex-grow">
                                                    <h3 className={`text-2xl text-brand-brown-dark mb-3 leading-tight group-hover:text-brand-gold transition-colors duration-300 ${getDir(event.title) === 'rtl' ? 'font-tajawal font-bold text-right' : 'font-agency text-left'}`} dir={getDir(event.title)} lang={(getDir(event.title)) === 'rtl' ? 'ar' : undefined}>
                                                        {event.title}
                                                    </h3>
                                                    <p className={`text-sm text-gray-500 leading-relaxed line-clamp-3 ${getDir(event.description) === 'rtl' ? 'font-arabic text-right' : 'font-lato text-left'}`} dir={getDir(event.description)} lang={(getDir(event.description)) === 'rtl' ? 'ar' : undefined}>
                                                        {event.description}
                                                    </p>
                                                </div>

                                                <div className="mt-auto pt-6 border-t border-dashed border-gray-100 group-hover:border-brand-gold/20 transition-colors">
                                                    <div className="flex items-start gap-3 text-gray-500 group-hover:text-brand-brown-dark transition-colors">
                                                        <div className="flex-shrink-0 mt-0.5 p-1.5 bg-brand-sand rounded-full">
                                                            <MapPin className="w-3.5 h-3.5 text-brand-gold" />
                                                        </div>
                                                        <span className="text-xs font-medium leading-relaxed break-words font-lato">
                                                            {event.location || 'Venue details to be announced'}
                                                        </span>
                                                    </div>
                                                    {event.time && (
                                                        <div className="flex items-center gap-3 mt-3 text-gray-400 text-xs font-medium pl-1">
                                                            <Clock className="w-3.5 h-3.5" />
                                                            <span>{event.time}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="col-span-3 py-16 bg-white rounded-3xl border border-dashed border-gray-200 flex flex-col items-center justify-center text-center">
                                    <Calendar className="w-10 h-10 text-gray-300 mb-2" />
                                    <h3 className="font-agency text-xl text-gray-400">No Upcoming Events</h3>
                                    <p className="text-gray-400 text-sm mt-1">Stay tuned for future announcements.</p>
                                </div>
                            )}
                        </div>
                    </div>
                </section>
                )}

                {/* 8. VISION AND MISSION (Glassmorphic + Fluid Icons Fixed Row) */}
                <section className="relative py-20 px-6 bg-brand-gold overflow-hidden">
                    <div className="absolute inset-0 mix-blend-overlay">
                        <Image src="/images/chairman/sheikh1.webp" alt="Background pattern overlay" fill className="object-cover opacity-20" />
                    </div>
                    <div className="relative z-10 max-w-6xl mx-auto">
                        
                        {/* Cards Container - Glass Effect */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
                            {/* Vision Card */}
                            <div className="bg-white/10 backdrop-blur-md p-10 rounded-3xl shadow-xl border border-white/20 transform hover:-translate-y-1 transition-transform duration-300">
                                <h2 className="font-agency text-3xl text-white mb-4 flex items-center gap-3">
                                    <span className="w-8 h-1 bg-white/50 rounded-full"></span> Vision
                                </h2>
                                <p className="font-lato text-base md:text-lg leading-relaxed text-white/90">
                                    To be a leading force in transforming education through Qur'an values, excellence in learning, and empowerment of communities.
                                </p>
                            </div>

                            {/* Mission Card */}
                            <div className="bg-white/10 backdrop-blur-md p-10 rounded-3xl shadow-xl border border-white/20 transform hover:-translate-y-1 transition-transform duration-300">
                                <h2 className="font-agency text-3xl text-white mb-4 flex items-center gap-3">
                                    <span className="w-8 h-1 bg-white/50 rounded-full"></span> Mission
                                </h2>
                                <p className="font-lato text-base md:text-lg leading-relaxed text-white/90">
                                    Expanding access to knowledge through Qur'an-centered and community driven education that nurtures both mind and soul.
                                </p>
                            </div>
                        </div>

                        {/* Responsive Fluid Icons Layout (Forced Row) */}
                        <div className="flex justify-center gap-3 md:gap-12 lg:gap-16 overflow-x-auto pb-4">
                            <Link href="/programs/educational-support" className="flex flex-col items-center group cursor-pointer w-24 md:w-32 flex-shrink-0">
                                <div className="w-16 h-16 md:w-20 md:h-20 mb-3 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center transition-transform group-hover:scale-110 group-hover:bg-white group-hover:text-brand-gold text-white border border-white/30 shadow-lg">
                                    <GraduationCap className="w-8 h-8 md:w-9 md:h-9" strokeWidth={1.5} />
                                </div>
                                <span className="font-agency text-[10px] md:text-sm text-white tracking-wide text-center uppercase font-bold opacity-80 group-hover:opacity-100">Educational<br/> Support</span>
                            </Link>

                            <Link href="/programs/community-development" className="flex flex-col items-center group cursor-pointer w-24 md:w-32 flex-shrink-0">
                                <div className="w-16 h-16 md:w-20 md:h-20 mb-3 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center transition-transform group-hover:scale-110 group-hover:bg-white group-hover:text-brand-gold text-white border border-white/30 shadow-lg">
                                    <HandHeart className="w-8 h-8 md:w-9 md:h-9" strokeWidth={1.5} />
                                </div>
                                <span className="font-agency text-[10px] md:text-sm text-white tracking-wide text-center uppercase font-bold opacity-80 group-hover:opacity-100">Community<br/> Development</span>
                            </Link>

                            <Link href="/programs/training-and-innovation" className="flex flex-col items-center group cursor-pointer w-24 md:w-32 flex-shrink-0">
                                <div className="w-16 h-16 md:w-20 md:h-20 mb-3 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center transition-transform group-hover:scale-110 group-hover:bg-white group-hover:text-brand-gold text-white border border-white/30 shadow-lg">
                                    <Lightbulb className="w-8 h-8 md:w-9 md:h-9" strokeWidth={1.5} />
                                </div>
                                <span className="font-agency text-[10px] md:text-sm text-white tracking-wide text-center uppercase font-bold opacity-80 group-hover:opacity-100">Training &<br/> Innovation</span>
                            </Link>
                        </div>
                    </div>
                </section>

                <section className="py-16 px-6 text-center bg-white">
                    <div className="max-w-3xl mx-auto bg-white border border-brand-gold/20 rounded-3xl shadow-sm p-10 md:p-14 relative overflow-hidden">
                        <div className="absolute top-6 left-6 text-6xl text-brand-sand/60 font-serif leading-none">“</div>
                        <div className="absolute bottom-6 right-6 text-6xl text-brand-sand/60 font-serif leading-none">”</div>
                        <div className="relative z-10">
                            <h2 lang="ar" dir="rtl" className="font-arabic text-3xl md:text-5xl text-brand-gold leading-relaxed mb-6 drop-shadow-sm dir-rtl">
                                قل هل يستوي الذين يعلمون والذين لا يعلمون
                            </h2>
                            <p className="font-agency text-lg md:text-2xl text-brand-brown-dark/90 uppercase tracking-wider mb-3">"Say, 'Are those who know equal to those who do not know?'"</p>
                            <div className="w-16 h-0.5 bg-brand-gold/30 mx-auto mb-3"></div>
                            <p className="font-lato text-brand-brown/70 text-xs md:text-sm italic">— The Holy Qur'an, Surah Az-Zumar (39:9)</p>
                        </div>
                    </div>
                    <div className="mt-12">
                        <h2 className="font-agency text-2xl md:text-4xl text-brand-brown-dark leading-tight max-w-3xl mx-auto">Join us in building a future shaped by knowledge and faith.</h2>
                    </div>
                </section>

                <section className="py-16 md:py-24 px-6 bg-brand-brown-dark text-white text-center">
                    <div className="max-w-4xl mx-auto">
                        <div className="w-16 h-16 md:w-20 md:h-20 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6 text-brand-gold">
                            <svg className="w-8 h-8 md:w-10 md:h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                        </div>
                        <h2 className="font-agency text-3xl md:text-5xl mb-4">Stay Connected</h2>
                        <p className="font-lato text-white/80 text-sm md:text-lg mb-10 leading-relaxed max-w-xl mx-auto">Subscribe to our newsletter to receive updates on lectures, community programs, and opportunities to get involved.</p>
                        <NewsletterForm source="homepage" />
                        <p className="text-[10px] text-white/40 mt-6">We respect your privacy. No spam, ever.</p>
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    );
}
