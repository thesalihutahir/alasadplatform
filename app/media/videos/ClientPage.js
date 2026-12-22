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
import { Play, ListVideo, Clock, Filter, Loader2, ArrowUpDown, Search, X, ChevronRight, Calendar, ArrowRight, Film, ChevronDown, ChevronUp } from 'lucide-react';

export default function VideosPage() {

    // --- STATE ---
    const [videos, setVideos] = useState([]);
    const [playlists, setPlaylists] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters & Search
    const [activeFilter, setActiveFilter] = useState("All Videos");
    const [searchTerm, setSearchTerm] = useState("");
    const [visibleCount, setVisibleCount] = useState(9); 

    // UI State for Card Expansion
    const [expandedIds, setExpandedIds] = useState(new Set());

    // Sort Order State ('desc' = Newest Date Recorded First)
    const [sortOrder, setSortOrder] = useState('desc');

    const filters = ["All Videos", "English", "Hausa", "Arabic"];

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                // 1. Fetch Videos (Safety Limit 100)
                const qVideos = query(collection(db, "videos"), orderBy("createdAt", "desc"), limit(100));
                const videoSnapshot = await getDocs(qVideos);
                const fetchedVideos = videoSnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                setVideos(fetchedVideos);

                // 2. Fetch Playlists
                const qPlaylists = query(collection(db, "video_playlists"), orderBy("createdAt", "desc"));
                const playlistSnapshot = await getDocs(qPlaylists);
                let fetchedPlaylists = playlistSnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                // 3. CALCULATE REAL COUNTS
                fetchedPlaylists = fetchedPlaylists.map(playlist => {
                    const realCount = fetchedVideos.filter(v => 
                        v.playlistId === playlist.id || v.playlist === playlist.title
                    ).length;
                    return { ...playlist, count: realCount };
                });

                setPlaylists(fetchedPlaylists);

            } catch (error) {
                console.error("Error fetching media:", error);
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
        e.preventDefault(); // Prevent navigation
        e.stopPropagation();
        setExpandedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };
    // --- FILTER & SORT LOGIC ---
    const filteredVideos = videos.filter(video => {
        const matchesCategory = activeFilter === "All Videos" || video.category === activeFilter;
        const matchesSearch = video.title.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    const sortedVideos = [...filteredVideos].sort((a, b) => {
        const dateA = new Date(a.date || 0); 
        const dateB = new Date(b.date || 0);
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });

    const visibleVideos = sortedVideos.slice(0, visibleCount);

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow pb-10 md:pb-20">

                {/* 1. HERO SECTION */}
                <DarkHero image="/images/heroes/media-videos-hero.webp" title={"Video Library"} subtitle={"Curated lectures, sermons, and event highlights."} badge="Video Archive" />

                <FilterBar search={searchTerm} onSearch={setSearchTerm} placeholder="Search videos…"
                    options={filters} active={activeFilter} onChange={setActiveFilter}
                    sortDesc={sortOrder === 'desc'} onSort={() => setSortOrder((p) => (p === 'desc' ? 'asc' : 'desc'))} />

                {loading ? (
                    <div className="flex justify-center items-center py-16"><Loader size="md" /></div>
                ) : (
                    <>
                        {playlists.length > 0 && !searchTerm && (
                            <Shelf title="Playlists" href="/media/videos/playlists">
                                {[...playlists].sort((a, b) => (b.count || 0) - (a.count || 0)).slice(0, 8).map((g) => (
                                    <ShelfCard key={g.id} href={`/media/videos/playlists/${g.id}`} image={g.cover || '/fallback.webp'} kind={`${g.category || ''} series`.trim()} title={g.title} count={typeof g.count === 'number' ? g.count : undefined} />
                                ))}
                            </Shelf>
                        )}

                        <section className="pt-6 md:pt-10 px-5 md:px-8">
                            <div className="max-w-6xl mx-auto">
                                <h2 className="font-agency text-[23px] md:text-3xl text-brand-brown-dark mb-3">{searchTerm ? 'Results' : 'All videos'}</h2>
                                {visibleVideos.length > 0 ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-4">
                                        {visibleVideos.map((item) => (
                                            <ItemRow key={item.id} href={`/media/videos/${item.id}`} image={item.thumbnail || '/fallback.webp'} shape="wide"
                                                badge={item.category} title={item.title} meta={[formatDate(item.date), item.playlist].filter(Boolean).join(' · ')} />
                                        ))}
                                    </div>
                                ) : (
                                    <EmptyState icon={Search} title="No videos found" text="Try another word, or choose All." />
                                )}
                                <LoadMore shown={visibleVideos.length} total={sortedVideos.length} onMore={() => setVisibleCount((n) => n + 10)} noun="videos" />
                            </div>
                        </section>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}
