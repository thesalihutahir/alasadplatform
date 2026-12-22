"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DarkHero, LightHero, SectionTitle } from '@/components/site/ui';
import Loader from '@/components/Loader';
// Firebase Imports
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy } from 'firebase/firestore';
import { getDocs } from '@/lib/publicReads';
import { Calendar, ArrowRight, Bell, Clock, Filter, Globe } from 'lucide-react';

export default function UpdatesPage() {

    // --- STATE ---
    const [allUpdates, setAllUpdates] = useState([]);
    const [filteredUpdates, setFilteredUpdates] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [activeLang, setActiveLang] = useState('All');
    const languages = ["All", "English", "Hausa", "Arabic"];

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchUpdates = async () => {
            try {
                // Query: Get all items from 'news' collection
                const q = query(
                    collection(db, "news"),
                    where("status", "==", "Published"), // Only show published
                    orderBy("eventDate", "desc") // Order by Event Date, not creation date
                );

                const querySnapshot = await getDocs(q);
                const fetchedNews = querySnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                setAllUpdates(fetchedNews);
            } catch (error) {
                console.error("Error fetching news:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchUpdates();
    }, []);

    // --- FILTER LOGIC ---
    useEffect(() => {
        if (activeLang === 'All') {
            setFilteredUpdates(allUpdates);
        } else {
            setFilteredUpdates(allUpdates.filter(item => item.language === activeLang));
        }
    }, [activeLang, allUpdates]);

    // --- HELPER: Parse Date for UI (Splits into Day and Month) ---
    const getDateParts = (dateInput) => {
        try {
            if (!dateInput) return { day: '00', month: '---', year: '----', full: '' };
            const date = new Date(dateInput); // eventDate is usually stored as YYYY-MM-DD string
            return {
                day: date.getDate(),
                month: date.toLocaleString('default', { month: 'short' }).toUpperCase(),
                year: date.getFullYear(),
                full: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
            };
        } catch (e) {
            return { day: '00', month: '---', year: '----', full: 'Invalid Date' };
        }
    };

    // --- HELPER: Get Display Category ---
    const getDisplayCategory = (item) => {
        return item.language || 'Update';
    };

    // Split featured vs grid
    const featured = filteredUpdates.length > 0 ? filteredUpdates[0] : null;
    const gridUpdates = filteredUpdates.length > 0 ? filteredUpdates.slice(1) : [];

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />
            <main className="flex-grow pb-16">

                {/* 1. HERO SECTION */}
                <LightHero image="/images/heroes/blogs-updates-hero.webp" title={"News & Updates"} subtitle={"Stay informed about the foundation's activities, upcoming events, and project milestones."} />

                {loading ? (
                    <div className="flex justify-center items-center py-10 md:py-20">
                        <Loader size="md" />
                    </div>
                ) : (
                    <>
                        {/* 2. FEATURED UPDATE (Banner) */}
                        {featured && (
                            <section className="px-6 md:px-12 lg:px-24 mb-8 md:mb-20 max-w-7xl mx-auto">
                                <div className="bg-brand-brown-dark rounded-3xl overflow-hidden shadow-2xl flex flex-col md:flex-row group">
                                    {/* Image Side */}
                                    <div className="relative w-full md:w-1/2 aspect-video md:aspect-auto bg-gray-800">
                                        <Image 
                                            src={featured.featuredImage || "/fallback.webp"} 
                                            alt={featured.headline} 
                                            fill 
                                            className="object-cover transition-transform duration-700 group-hover:scale-105" 
                                        />
                                        <div className="absolute top-4 left-4 bg-brand-gold text-white text-xs font-bold px-3 py-1 rounded shadow-sm uppercase tracking-widest flex items-center gap-2">
                                            <Bell className="w-3 h-3 fill-current" /> {getDisplayCategory(featured)}
                                        </div>
                                    </div>

                                    {/* Content Side */}
                                    <div className="p-5 md:p-12 text-white flex flex-col justify-center md:w-1/2" dir={featured.language === 'Arabic' ? 'rtl' : 'ltr'} lang={(featured.language === 'Arabic' ? 'rtl' : 'ltr') === 'rtl' ? 'ar' : undefined}>
                                        <div className="flex items-center gap-2 mb-4 opacity-80" dir="ltr">
                                            <Calendar className="w-4 h-4" />
                                            <span className="text-sm font-bold">{getDateParts(featured.eventDate).full}</span>
                                        </div>
                                        <Link href={`/blogs/read/${featured.id}`}>
                                            <h2 className={`font-agency text-[26px] md:text-5xl leading-tight mb-4 hover:text-brand-gold transition-colors cursor-pointer ${featured.language === 'Arabic' ? 'font-tajawal font-bold' : ''}`}>
                                                {featured.headline}
                                            </h2>
                                        </Link>
                                        <p className={`font-lato text-white/80 text-sm md:text-lg mb-8 leading-relaxed line-clamp-3 ${featured.language === 'Arabic' ? 'font-arabic' : ''}`}>
                                            {featured.shortDescription}
                                        </p>
                                        <Link href={`/blogs/read/${featured.id}`} className="inline-flex items-center gap-2 text-brand-gold font-bold uppercase tracking-widest hover:text-white transition-colors group">
                                            {featured.language === 'Arabic' ? 'اقرأ المزيد' : 'Read Full Story'} <ArrowRight className={`w-4 h-4 transition-transform group-hover:translate-x-1 ${featured.language === 'Arabic' ? 'rotate-180' : ''}`} />
                                        </Link>
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* 3. FILTER / TIMELINE BAR */}
                        <section className="px-6 md:px-12 lg:px-24 mb-8 max-w-7xl mx-auto">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-100 pb-4">
                                <div className="flex items-center gap-2">
                                    <Clock className="w-5 h-5 text-brand-brown-dark" />
                                    <h3 className="font-agency text-[21px] text-brand-brown-dark md:text-2xl">Recent Activity</h3>
                                </div>

                                {/* Horizontal Language Filter */}
                                <div className="flex overflow-x-auto gap-2 pb-2 md:pb-0 scrollbar-hide w-full md:w-auto">
                                    {languages.map((lang) => (
                                        <button 
                                            key={lang} 
                                            onClick={() => setActiveLang(lang)}
                                            className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors border ${
                                                activeLang === lang 
                                                ? 'bg-brand-brown-dark text-white border-brand-brown-dark' 
                                                : 'bg-brand-sand text-gray-500 border-transparent hover:border-brand-gold hover:text-brand-gold'
                                            }`}
                                        >
                                            {lang}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </section>

                        {/* 4. NEWS GRID */}
                        <section className="px-6 md:px-12 lg:px-24 max-w-7xl mx-auto mb-7 md:mb-12">
                            {gridUpdates.length > 0 ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
                                    {gridUpdates.map((item) => {
                                        const date = getDateParts(item.eventDate);
                                        const displayCat = getDisplayCategory(item);
                                        const isArabic = item.language === 'Arabic';

                                        return (
                                            <Link href={`/blogs/read/${item.id}`} key={item.id} className="bg-white rounded-2xl p-6 flex flex-row md:flex-col gap-5 items-start shadow-md border border-gray-100 hover:shadow-xl hover:-translate-y-1 transition-all group h-full">

                                                {/* Date Box */}
                                                <div className="flex-shrink-0 w-16 md:w-full md:flex md:items-center md:justify-between md:border-b md:border-gray-100 md:pb-4 md:mb-2">
                                                    <div className="bg-brand-sand/50 rounded-xl flex flex-col items-center justify-center py-2 px-1 md:px-4 md:py-3 text-brand-brown-dark md:flex-row md:gap-2">
                                                        <span className="font-agency text-[21px] md:text-3xl leading-none font-bold">{date.day}</span>
                                                        <span className="font-lato text-[10px] md:text-xs uppercase font-bold text-brand-gold">{date.month}</span>
                                                    </div>
                                                    <span className="hidden md:block text-[10px] font-bold text-gray-400 uppercase tracking-widest bg-gray-50 px-2 py-1 rounded">
                                                        {displayCat}
                                                    </span>
                                                </div>

                                                {/* Content */}
                                                <div className="flex flex-col flex-grow w-full" dir={isArabic ? 'rtl' : 'ltr'} lang={(isArabic ? 'rtl' : 'ltr') === 'rtl' ? 'ar' : undefined}>
                                                    <span className="md:hidden text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-1">
                                                        {displayCat}
                                                    </span>
                                                    <h3 className={`font-bold text-[14px] md:text-[15px] leading-snug text-brand-brown-dark mb-3 group-hover:text-brand-gold transition-colors line-clamp-2 ${isArabic ? 'font-tajawal font-bold' : ''}`}>
                                                        {item.headline}
                                                    </h3>
                                                    <p className={`font-lato text-xs md:text-sm text-gray-600 leading-relaxed mb-4 line-clamp-3 flex-grow ${isArabic ? 'font-arabic' : ''}`}>
                                                        {item.shortDescription}
                                                    </p>
                                                    <span className={`text-[10px] md:text-xs font-bold text-brand-brown-dark flex items-center gap-1 group-hover:underline decoration-brand-gold underline-offset-4 mt-auto ${isArabic ? 'flex-row-reverse' : ''}`}>
                                                        {isArabic ? 'التفاصيل' : 'See Details'} <ArrowRight className={`w-3 h-3 ${isArabic ? 'rotate-180' : ''}`} />
                                                    </span>
                                                </div>
                                            </Link>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="text-center py-12 text-gray-400">
                                    <Bell className="w-12 h-12 mx-auto mb-3 opacity-20" />
                                    <p>No recent updates found.</p>
                                </div>
                            )}
                        </section>

                        {/* 5. CTA */}
                        <section className="px-6 md:px-12 lg:px-24 mb-8 max-w-4xl mx-auto text-center">
                            <p className="text-sm text-gray-400 mb-4">Don't miss out on important announcements.</p>
                            <button className="px-8 py-3 border border-brand-brown-dark/20 rounded-full text-brand-brown-dark font-agency hover:bg-brand-brown-dark hover:text-white transition-colors">
                                View Archive
                            </button>
                        </section>
                    </>
                )}

            </main>
            <Footer />
        </div>
    );
}