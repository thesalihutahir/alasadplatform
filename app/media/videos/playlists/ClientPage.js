"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DarkHero } from '@/components/site/ui';
import { FilterBar, ShelfCard, EmptyState, LoadMore } from '@/components/site/detail';
import Loader from '@/components/Loader';
// Firebase
import { db } from '@/lib/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { getDocs } from '@/lib/publicReads';
import { ListVideo, Layers, Search, X, ArrowRight, ChevronDown, ChevronUp, ArrowUpDown, PlayCircle } from 'lucide-react';

export default function PlaylistsPage() {
    const [playlists, setPlaylists] = useState([]);
    const [loading, setLoading] = useState(true);

    const [activeFilter, setActiveFilter] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');

    const [expandedIds, setExpandedIds] = useState(new Set());
    const [visibleCount, setVisibleCount] = useState(15);

    const [sortOrder, setSortOrder] = useState('desc');

    const filters = ['All', 'English', 'Hausa', 'Arabic'];

    useEffect(() => {
        const fetchData = async () => {
            try {
                const qPlaylists = query(collection(db, 'video_playlists'), orderBy('createdAt', 'desc'));
                const plSnap = await getDocs(qPlaylists);
                let fetchedPlaylists = plSnap.docs.map((docItem) => ({
                    id: docItem.id,
                    ...docItem.data()
                }));

                const qVideos = query(collection(db, 'videos'));
                const vidSnap = await getDocs(qVideos);
                const fetchedVideos = vidSnap.docs.map((docItem) => docItem.data());

                fetchedPlaylists = fetchedPlaylists.map((playlist) => {
                    const realCount = fetchedVideos.filter((video) => video.playlist === playlist.title).length;
                    return { ...playlist, count: realCount };
                });

                setPlaylists(fetchedPlaylists);
            } catch (error) {
                console.error('Error fetching playlists:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    const getDir = (text) => /[\u0600-\u06FF]/.test(text || '') ? 'rtl' : 'ltr';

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

    const filteredPlaylists = playlists.filter((playlist) => {
        const matchesCategory = activeFilter === 'All' || playlist.category === activeFilter;
        const matchesSearch = (playlist.title || '').toLowerCase().includes(searchTerm.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    const sortedPlaylists = sortOrder === 'desc' ? filteredPlaylists : [...filteredPlaylists].reverse();
    const visiblePlaylists = sortedPlaylists.slice(0, visibleCount);

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato text-brand-brown-dark">
            <Header />

            <main className="flex-grow pb-12 md:pb-24">
                <DarkHero image="/images/heroes/media-videos-hero.webp" title={"Series & Collections"} subtitle={"Curated lectures, Tafsir, and seminars organized by topic."} badge="Series" />

                <FilterBar search={searchTerm} onSearch={setSearchTerm} placeholder="Search playlists…"
                    options={filters} active={activeFilter} onChange={setActiveFilter}
                    sortDesc={sortOrder === 'desc'} onSort={() => setSortOrder((p) => (p === 'desc' ? 'asc' : 'desc'))} />

                {loading ? (
                    <div className="flex justify-center items-center py-16"><Loader size="md" /></div>
                ) : (
                    <section className="pt-6 md:pt-10 px-5 md:px-8">
                        <div className="max-w-6xl mx-auto">
                            {visiblePlaylists.length > 0 ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
                                    {visiblePlaylists.map((g) => (
                                        <ShelfCard grid key={g.id} href={`/media/videos/playlists/${g.id}`} image={g.cover || '/fallback.webp'} shape="square" kind={`${g.category || ''} series`.trim()} title={g.title} count={typeof g.count === 'number' ? g.count : undefined} />
                                    ))}
                                </div>
                            ) : (
                                <EmptyState icon={Search} title="Nothing found" text="Try another word, or choose All." />
                            )}
                                <LoadMore shown={visiblePlaylists.length} total={sortedPlaylists.length} onMore={() => setVisibleCount((n) => n + 12)} noun="playlists" />
                        </div>
                    </section>
                )}
            </main>
            <Footer />
        </div>
    );
}
