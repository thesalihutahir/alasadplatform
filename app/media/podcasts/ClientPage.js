"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DarkHero } from '@/components/site/ui';
import { FilterBar, Shelf, ShelfCard, ItemRow, EmptyState, LoadMore } from '@/components/site/detail';
import Loader from '@/components/Loader';
// Firebase Imports
import { db } from '@/lib/firebase';
import { collection, query, orderBy, limit } from 'firebase/firestore';
import { getDocs } from '@/lib/publicReads';
import { Play, Headphones, Calendar, Mic, ArrowUpDown, Search, X, ChevronRight, ChevronDown, ChevronUp, ListMusic } from 'lucide-react';

export default function PodcastsPage() {

    // --- STATE ---
    const [episodes, setEpisodes] = useState([]);
    const [shows, setShows] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters & Search
    const [activeFilter, setActiveFilter] = useState("All Episodes");
    const [searchTerm, setSearchTerm] = useState("");
    const [visibleCount, setVisibleCount] = useState(9);

    // UI State for Card Expansion
    const [expandedIds, setExpandedIds] = useState(new Set());

    // Sort Order State ('desc' = Newest Date Recorded First)
    const [sortOrder, setSortOrder] = useState('desc');

    const filters = ["All Episodes", "English", "Hausa", "Arabic"];

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                // 1. Fetch Episodes (Safety Limit 100)
                const qEpisodes = query(collection(db, "podcasts"), orderBy("date", "desc"), limit(100));
                const epSnapshot = await getDocs(qEpisodes);
                const fetchedEpisodes = epSnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                setEpisodes(fetchedEpisodes);

                // 2. Fetch Shows
                const qShows = query(collection(db, "podcast_shows"), orderBy("createdAt", "desc"));
                const showSnapshot = await getDocs(qShows);
                let fetchedShows = showSnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                // 3. CALCULATE REAL COUNTS
                fetchedShows = fetchedShows.map(show => {
                    const realCount = fetchedEpisodes.filter(ep =>
                        ep.show === show.title || ep.showId === show.id
                    ).length;
                    return { ...show, count: realCount };
                });

                setShows(fetchedShows);

            } catch (error) {
                console.error("Error fetching podcasts:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);
// --- HELPERS ---
    const formatDate = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '';
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const getDir = (text) => {
        if (!text) return 'ltr';
        const arabicPattern = /[\u0600-\u06FF]/;
        return arabicPattern.test(text) ? 'rtl' : 'ltr';
    };

    const toggleExpand = (e, id) => {
        e.preventDefault();
        e.stopPropagation();
        setExpandedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    // --- FILTER & SORT LOGIC ---
    const filteredEpisodes = episodes.filter(ep => {
        const matchesCategory = activeFilter === "All Episodes" || ep.category === activeFilter;
        const matchesSearch = (ep.title || "").toLowerCase().includes(searchTerm.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    const sortedEpisodes = [...filteredEpisodes].sort((a, b) => {
        const dateA = new Date(a.date || 0);
        const dateB = new Date(b.date || 0);
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });

    const visibleEpisodes = sortedEpisodes.slice(0, visibleCount);

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow pb-10 md:pb-20">

                {/* 1. HERO SECTION */}
                <DarkHero image="/images/heroes/media-podcasts-hero.webp" title={"Podcast Library"} subtitle={"Series, discussions, and reflections, curated by language and theme."} badge="Podcast Archive" />

                <FilterBar search={searchTerm} onSearch={setSearchTerm} placeholder="Search episodes…"
                    options={filters} active={activeFilter} onChange={setActiveFilter}
                    sortDesc={sortOrder === 'desc'} onSort={() => setSortOrder((p) => (p === 'desc' ? 'asc' : 'desc'))} />

                {loading ? (
                    <div className="flex justify-center items-center py-16"><Loader size="md" /></div>
                ) : (
                    <>
                        {shows.length > 0 && !searchTerm && (
                            <Shelf title="Shows" href="/media/podcasts/shows">
                                {[...shows].sort((a, b) => (b.count || 0) - (a.count || 0)).slice(0, 8).map((g) => (
                                    <ShelfCard key={g.id} href={`/media/podcasts/shows/${g.id}`} image={g.cover || '/fallback.webp'} kind={`${g.category || ''} show`.trim()} title={g.title} count={typeof g.count === 'number' ? g.count : undefined} />
                                ))}
                            </Shelf>
                        )}

                        <section className="pt-6 md:pt-10 px-5 md:px-8">
                            <div className="max-w-6xl mx-auto">
                                <h2 className="font-agency text-[23px] md:text-3xl text-brand-brown-dark mb-3">{searchTerm ? 'Results' : 'All episodes'}</h2>
                                {visibleEpisodes.length > 0 ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-4">
                                        {visibleEpisodes.map((item) => (
                                            <ItemRow key={item.id} href={`/media/podcasts/play/${item.id}`} image={item.thumbnail || '/fallback.webp'} shape="wide"
                                                badge={item.category} title={item.title} meta={[formatDate(item.date), item.show].filter(Boolean).join(' · ')} />
                                        ))}
                                    </div>
                                ) : (
                                    <EmptyState icon={Search} title="No episodes found" text="Try another word, or choose All." />
                                )}
                                <LoadMore shown={visibleEpisodes.length} total={sortedEpisodes.length} onMore={() => setVisibleCount((n) => n + 10)} noun="episodes" />
                            </div>
                        </section>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}