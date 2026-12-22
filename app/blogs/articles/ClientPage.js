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
import { Clock, User, Tag, ChevronRight, Search, Mail, Globe } from 'lucide-react';
import NewsletterForm from '@/components/NewsletterForm';
import { FilterBar, ItemRow, LoadMore, EmptyState } from '@/components/site/detail';

export default function ArticlesPage() {

    // --- STATE MANAGEMENT ---
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [visibleCount, setVisibleCount] = useState(6);

    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [activeLang, setActiveLang] = useState('All'); 

    const languages = ["All", "English", "Hausa", "Arabic"];
    const sidebarTags = ["Spirituality", "Fiqh", "History", "Community", "Lifestyle", "Reflections"];

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                // 1. Fetch Articles from specific collection
                const qArticles = query(
                    collection(db, "articles"),
                    where("status", "==", "Published"),
                    orderBy("createdAt", "desc")
                );
                const articlesSnapshot = await getDocs(qArticles);
                const fetchedArticles = articlesSnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                setArticles(fetchedArticles);

            } catch (error) {
                console.error("Error fetching articles:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    // --- HELPER: Read Time Formatter (Automated) ---
    const getReadTime = (text, lang) => {
        if (!text) return '';
        const wpm = 200;
        const words = text.trim().split(/\s+/).length;
        const time = Math.ceil(words / wpm);

        if (lang === 'Arabic') return `${time} دقائق قراءة`;
        if (lang === 'Hausa') return `Minti ${time} karatu`;
        return `${time} min read`;
    };

    // --- FILTER LOGIC ---
    const filteredArticles = articles.filter(article => {
        const matchesSearch = article.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                              (article.excerpt && article.excerpt.toLowerCase().includes(searchTerm.toLowerCase()));

        const matchesLang = activeLang === 'All' || article.language === activeLang;

        return matchesSearch && matchesLang;
    });

    const visibleArticles = filteredArticles.slice(0, visibleCount);

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />
            <main className="flex-grow pb-16">

                {/* 1. HERO SECTION */}
                <DarkHero image="/images/heroes/blogs-articles-hero.webp" title={"Articles"} subtitle={"Reflections, knowledge, and insights. Deep dive into topics that matter to your faith and daily life."} />

                <div className="mt-4">
                    <FilterBar search={searchTerm} onSearch={setSearchTerm} placeholder="Search articles…" options={languages} active={activeLang} onChange={setActiveLang} />
                </div>

                <section className="px-5 md:px-8 mt-5 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-8">
                        {loading ? (
                            <div className="flex justify-center items-center py-16"><Loader size="md" /></div>
                        ) : visibleArticles.length > 0 ? (
                            <>
                                <div className="grid gap-2.5">
                                    {visibleArticles.map((item) => (
                                        <ItemRow key={item.id} href={`/blogs/read/${item.id}`} image={item.featuredImage || '/fallback.webp'} shape="wide"
                                            title={item.title} badge={[item.category, item.language].filter(Boolean).join(' · ')}
                                            meta={[item.author || 'Admin', getReadTime(item.body || '', item.language)].filter(Boolean).join(' · ')} />
                                    ))}
                                </div>
                                <LoadMore shown={visibleArticles.length} total={filteredArticles.length} onMore={() => setVisibleCount((n) => n + 6)} noun="articles" />
                            </>
                        ) : (
                            <EmptyState icon={Tag} title="No articles found" text="Try another language or search." />
                        )}
                    </div>

                    <aside className="lg:col-span-4 space-y-4">
                        <div className="hidden lg:block bg-white p-5 rounded-[22px]">
                            <h4 className="font-agency text-[20px] text-brand-brown-dark mb-3">Popular topics</h4>
                            <div className="flex flex-wrap gap-2">
                                {sidebarTags.map((cat) => (
                                    <button key={cat} type="button" onClick={() => setSearchTerm(cat)} className="ui-press bg-brand-sand text-brand-brown text-[12px] font-bold px-3 py-1.5 rounded-full hover:text-brand-gold">{cat}</button>
                                ))}
                            </div>
                        </div>
                        <div data-reveal className="bg-brand-brown-dark text-white p-5 rounded-[22px] relative overflow-hidden">
                            <Mail className="w-6 h-6 text-brand-gold mb-3" />
                            <h4 className="font-agency text-[21px] mb-1">Weekly wisdom</h4>
                            <p className="text-[13px] text-white/70 mb-4">Get new articles and reflections in your inbox.</p>
                            <NewsletterForm source="articles" variant="sidebar" />
                        </div>
                    </aside>
                </section>
            </main>
            <Footer />
        </div>
    );
}