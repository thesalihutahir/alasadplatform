"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DarkHero } from '@/components/site/ui';
import { FilterBar, ShelfCard, EmptyState, LoadMore } from '@/components/site/detail';
import Loader from '@/components/Loader';
// Firebase Imports
import { db } from '@/lib/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { getDocs } from '@/lib/publicReads';
import { Search, Mic, Layers, ArrowRight, X, ChevronDown, ChevronUp, ArrowUpDown, PlayCircle } from 'lucide-react';

export default function AllShowsPage() {
    const [allShows, setAllShows] = useState([]);
    const [loading, setLoading] = useState(true);

    const [activeLang, setActiveLang] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');

    const [expandedIds, setExpandedIds] = useState(new Set());
    const [visibleCount, setVisibleCount] = useState(15);

    const [sortOrder, setSortOrder] = useState('desc');

    const languages = ['All', 'English', 'Hausa', 'Arabic'];

    useEffect(() => {
        const fetchShows = async () => {
            try {
                const q = query(collection(db, 'podcast_shows'), orderBy('createdAt', 'desc'));
                const snapshot = await getDocs(q);
                const fetchedShows = snapshot.docs.map((docItem) => ({
                    id: docItem.id,
                    ...docItem.data()
                }));
                setAllShows(fetchedShows);
            } catch (error) {
                console.error('Error fetching shows:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchShows();
    }, []);

    const getDir = (text) => {
        if (!text) return 'ltr';
        const arabicPattern = /[\u0600-\u06FF]/;
        return arabicPattern.test(text) ? 'rtl' : 'ltr';
    };

    const toggleExpand = (e, id) => {
        e.preventDefault();
        e.stopPropagation();
        setExpandedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const filteredShows = allShows.filter((show) => {
        const matchesLang = activeLang === 'All' || show.category === activeLang;
        const term = searchTerm.trim().toLowerCase();

        if (!term) return matchesLang;

        const title = (show.title || '').toLowerCase();
        const host = (show.host || '').toLowerCase();
        const desc = (show.description || '').toLowerCase();

        const matchesSearch = title.includes(term) || host.includes(term) || desc.includes(term);
        return matchesLang && matchesSearch;
    });

    const sortedShows = sortOrder === 'desc' ? filteredShows : [...filteredShows].reverse();
    const visibleShows = sortedShows.slice(0, visibleCount);

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato text-brand-brown-dark">
            <Header />

            <main className="flex-grow pb-12 md:pb-24">
                <DarkHero image="/images/heroes/media-podcasts-hero.webp" title={"Series & Shows"} subtitle={"Explore our complete collection of podcast series, organized by language and theme."} badge="Shows" />

                <FilterBar search={searchTerm} onSearch={setSearchTerm} placeholder="Search shows…"
                    options={languages} active={activeLang} onChange={setActiveLang}
                    sortDesc={sortOrder === 'desc'} onSort={() => setSortOrder((p) => (p === 'desc' ? 'asc' : 'desc'))} />

                {loading ? (
                    <div className="flex justify-center items-center py-16"><Loader size="md" /></div>
                ) : (
                    <section className="pt-6 md:pt-10 px-5 md:px-8">
                        <div className="max-w-6xl mx-auto">
                            {visibleShows.length > 0 ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
                                    {visibleShows.map((g) => (
                                        <ShelfCard grid key={g.id} href={`/media/podcasts/shows/${g.id}`} image={g.cover || '/fallback.webp'} shape="square" kind={g.host || `${g.category || ''} show`.trim()} title={g.title} count={typeof g.count === 'number' ? g.count : undefined} />
                                    ))}
                                </div>
                            ) : (
                                <EmptyState icon={Search} title="Nothing found" text="Try another word, or choose All." />
                            )}
                                <LoadMore shown={visibleShows.length} total={sortedShows.length} onMore={() => setVisibleCount((n) => n + 12)} noun="shows" />
                        </div>
                    </section>
                )}
            </main>
            <Footer />
        </div>
    );
}
