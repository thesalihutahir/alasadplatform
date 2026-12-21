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
import { FileText, Download, Search, User, Calendar, BookOpen, Layers, Globe, Filter } from 'lucide-react';

export default function ResearchPage() {

    // --- STATE ---
    const [papers, setPapers] = useState([]);
    const [featuredPaper, setFeaturedPaper] = useState(null);
    const [listPapers, setListPapers] = useState([]); 
    const [loading, setLoading] = useState(true);

    // Search & Filter State
    const [searchTerm, setSearchTerm] = useState('');
    const [activeLang, setActiveLang] = useState('All'); 

    const languages = ["All", "English", "Hausa", "Arabic"];

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                // 1. Fetch Research Papers (Published only)
                const qPapers = query(
                    collection(db, "research"),
                    where("status", "==", "Published"),
                    orderBy("createdAt", "desc")
                );
                const papersSnapshot = await getDocs(qPapers);
                const fetchedPapers = papersSnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                setPapers(fetchedPapers);

                // Initial Set (before user filters)
                if (fetchedPapers.length > 0) {
                    setFeaturedPaper(fetchedPapers[0]); 
                    setListPapers(fetchedPapers.slice(1)); 
                }

            } catch (error) {
                console.error("Error fetching research data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    // --- HELPER: Format Date ---
    const formatDate = (dateInput) => {
        try {
            if (!dateInput) return '';
            const date = dateInput.toDate ? dateInput.toDate() : new Date(dateInput);
            return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }); 
        } catch (e) { return ''; }
    };

    // --- HELPER: Auto-Detect Arabic ---
    const getDir = (text) => {
        if (!text) return 'ltr';
        const arabicPattern = /[\u0600-\u06FF]/;
        return arabicPattern.test(text) ? 'rtl' : 'ltr';
    };

    // --- FILTER LOGIC ---
    useEffect(() => {
        let filtered = papers;

        // Language Filter
        if (activeLang !== 'All') {
            filtered = filtered.filter(item => item.language === activeLang);
        }

        // Search Filter (Title or Abstract)
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(item => 
                item.researchTitle?.toLowerCase().includes(term) || 
                item.abstract?.toLowerCase().includes(term)
            );
        }

        // Update View
        if (filtered.length > 0) {
            setFeaturedPaper(filtered[0]);
            setListPapers(filtered.slice(1));
        } else {
            setFeaturedPaper(null);
            setListPapers([]);
        }

    }, [activeLang, searchTerm, papers]);


    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />
            <main className="flex-grow pb-16">

                {/* 1. HERO SECTION */}
                <LightHero image="/images/heroes/blogs-research-publications-hero.webp" title={"Research & Publications"} subtitle={"Scholarly papers, policy analysis, and academic discourses contributing to the intellectual heritage of the Ummah."} />

                {loading ? (
                    <div className="flex justify-center items-center py-10 md:py-20">
                        <Loader size="md" />
                    </div>
                ) : (
                    <>
                        {/* 2. FILTER & SEARCH BAR */}
                        <section className="px-6 md:px-12 lg:px-24 mb-7 max-w-7xl mx-auto md:mb-12">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
                                {/* Horizontal Language Loop */}
                                <div className="flex overflow-x-auto gap-2 pb-2 md:pb-0 scrollbar-hide w-full md:w-auto">
                                    {languages.map((lang) => (
                                        <button 
                                            key={lang} 
                                            onClick={() => setActiveLang(lang)}
                                            className={`px-5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-colors border ${
                                                activeLang === lang 
                                                ? 'bg-brand-brown-dark text-white border-brand-brown-dark shadow-md' 
                                                : 'bg-brand-sand text-gray-500 border-transparent hover:border-brand-gold hover:text-brand-gold'
                                            }`}
                                        >
                                            {lang}
                                        </button>
                                    ))}
                                </div>

                                {/* Search Bar */}
                                <div className="relative w-full md:w-80">
                                    <input 
                                        type="text" 
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        placeholder="Search papers..." 
                                        className="w-full pl-4 pr-10 py-2.5 rounded-full border border-gray-200 focus:outline-none focus:ring-1 focus:ring-brand-gold text-sm bg-gray-50"
                                    />
                                    <Search className="absolute right-3 top-3 text-gray-400 w-4 h-4" />
                                </div>
                            </div>
                        </section>

                        {/* 3. FEATURED PAPER (Banner) */}
                        {featuredPaper && (
                            <section className="px-6 md:px-12 lg:px-24 mb-8 max-w-7xl mx-auto md:mb-16">
                                <div className="bg-white rounded-3xl overflow-hidden shadow-xl border border-gray-100 flex flex-col lg:flex-row group">
                                    {/* Visual Side */}
                                    <div className="relative w-full lg:w-2/5 min-h-[250px] bg-brand-sand/30 flex items-center justify-center p-5 md:p-8">
                                        <div className="relative w-3/4 aspect-[3/4] bg-white shadow-2xl rounded-tr-3xl rounded-bl-3xl border border-gray-200 transform group-hover:-rotate-2 transition-transform duration-500 overflow-hidden flex items-center justify-center">
                                            {/* Using generic academic icon since research usually lacks covers */}
                                            <FileText className="w-20 h-20 text-brand-gold/50" />
                                            <div className="absolute top-4 left-4 right-4 text-center">
                                                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{featuredPaper.researchType}</p>
                                            </div>
                                            <div className="absolute bottom-0 left-0 right-0 bg-brand-brown-dark h-2"></div>
                                        </div>
                                    </div>

                                    {/* Content Side */}
                                    <div className="p-5 md:p-12 lg:w-3/5 flex flex-col justify-center" dir={getDir(featuredPaper.researchTitle)} lang={(getDir(featuredPaper.researchTitle)) === 'rtl' ? 'ar' : undefined}>
                                        <div className="flex items-center gap-3 mb-4" dir="ltr">
                                            <span className="text-[10px] md:text-xs font-bold text-white bg-brand-gold px-3 py-1 rounded-full uppercase tracking-wider">
                                                {featuredPaper.researchType}
                                            </span>
                                            <span className="text-xs text-gray-400 font-bold flex items-center gap-1">
                                                <Calendar className="w-3 h-3" /> {formatDate(featuredPaper.createdAt)}
                                            </span>
                                        </div>

                                        <h3 className={`font-agency text-[21px] md:text-4xl text-brand-brown-dark leading-tight mb-4 group-hover:text-brand-gold transition-colors ${getDir(featuredPaper.researchTitle) === 'rtl' ? 'font-tajawal font-bold' : ''}`}>
                                            {featuredPaper.researchTitle}
                                        </h3>

                                        <div className={`bg-gray-50 p-4 rounded-xl border-brand-brown-dark mb-6 ${getDir(featuredPaper.researchTitle) === 'rtl' ? 'border-r-4' : 'border-l-4'}`}>
                                            <p className={`font-lato text-xs md:text-sm text-gray-600 italic leading-relaxed line-clamp-4 ${getDir(featuredPaper.abstract) === 'rtl' ? 'font-arabic not-italic' : ''}`}>
                                                <span className="font-bold text-brand-brown-dark not-italic">{getDir(featuredPaper.abstract) === 'rtl' ? 'الملخص: ' : 'Abstract: '}</span>
                                                {featuredPaper.abstract || "No abstract available for this paper."}
                                            </p>
                                        </div>

                                        <div className="mt-auto flex flex-wrap items-center justify-between gap-4">
                                            <div className="flex items-center gap-2" dir="ltr">
                                                <div className="w-8 h-8 rounded-full bg-gray-200 relative overflow-hidden flex items-center justify-center">
                                                     <User className="w-4 h-4 text-gray-500" />
                                                </div>
                                                <span className="text-xs md:text-sm font-bold text-brand-brown-dark">{featuredPaper.authors || "Al-Asad Scholar"}</span>
                                            </div>

                                            {featuredPaper.pdfUrl ? (
                                                <a 
                                                    href={featuredPaper.pdfUrl} 
                                                    target="_blank" 
                                                    rel="noopener noreferrer"
                                                    className="flex items-center gap-2 px-6 py-2 bg-brand-brown-dark text-white text-xs md:text-sm font-bold rounded-full uppercase tracking-wider hover:bg-brand-gold transition-colors"
                                                >
                                                    <Download className="w-4 h-4" /> {getDir(featuredPaper.researchTitle) === 'rtl' ? 'تحميل PDF' : 'Download PDF'}
                                                </a>
                                            ) : (
                                                <span className="text-xs text-gray-400 italic">PDF Not Available</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* 4. PAPERS LIST */}
                        <section className="px-6 md:px-12 lg:px-24 max-w-7xl mx-auto mb-7 md:mb-12">
                            {listPapers.length > 0 ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                                    {listPapers.map((item) => (
                                        <div key={item.id} className="bg-white border border-gray-100 rounded-xl shadow-sm hover:shadow-xl hover:border-brand-gold/30 transition-all p-6 md:p-8 flex flex-col h-full group">

                                            {/* Header: Type & Date */}
                                            <div className="flex justify-between items-start mb-4" dir="ltr">
                                                <span className="text-[10px] font-bold text-brand-brown-dark bg-brand-sand px-2 py-1 rounded uppercase tracking-wider">
                                                    {item.researchType}
                                                </span>
                                                <div className="flex items-center gap-3">
                                                    <span className="text-[10px] text-gray-400 font-bold flex items-center gap-1">
                                                        {item.language}
                                                    </span>
                                                    <div className="p-1.5 bg-green-50 rounded-md text-green-600">
                                                        <FileText className="w-4 h-4" />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Title */}
                                            <Link href={`/blogs/read/${item.id}`}>
                                                <h3 className={`font-bold text-[14px] md:text-[15px] leading-snug text-brand-brown-dark mb-3 group-hover:text-brand-gold transition-colors cursor-pointer ${getDir(item.researchTitle) === 'rtl' ? 'font-tajawal font-bold text-right' : ''}`}>
                                                    {item.researchTitle}
                                                </h3>
                                            </Link>

                                            {/* Abstract Preview */}
                                            <p className={`font-lato text-xs md:text-sm text-gray-600 leading-relaxed mb-6 line-clamp-3 flex-grow ${getDir(item.abstract) === 'rtl' ? 'font-arabic text-right' : ''}`}>
                                                {item.abstract}
                                            </p>

                                            {/* Footer: Author & Action */}
                                            <div className="pt-4 border-t border-gray-50 flex items-center justify-between mt-auto" dir="ltr">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-6 h-6 rounded-full bg-gray-200 relative overflow-hidden flex items-center justify-center">
                                                         <User className="w-3 h-3 text-gray-500" />
                                                    </div>
                                                    <span className="text-xs font-bold text-gray-700 truncate max-w-[150px]">{item.authors || "Al-Asad Scholar"}</span>
                                                </div>

                                                {item.pdfUrl ? (
                                                    <a 
                                                        href={item.pdfUrl} 
                                                        target="_blank" 
                                                        rel="noopener noreferrer"
                                                        className="text-brand-gold hover:text-brand-brown-dark transition-colors"
                                                        title="Download"
                                                    >
                                                        <Download className="w-5 h-5" />
                                                    </a>
                                                ) : null}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-12 text-gray-400">
                                    <Layers className="w-12 h-12 mx-auto mb-3 opacity-20" />
                                    <p>No research papers found matching your criteria.</p>
                                </div>
                            )}
                        </section>
                    </>
                )}

            </main>
            <Footer />
        </div>
    );
}