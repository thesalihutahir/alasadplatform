"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DarkHero } from '@/components/site/ui';
import { FilterBar, Shelf, ShelfCard, ItemRow, RowIconButton, EmptyState, LoadMore } from '@/components/site/detail';
import Loader from '@/components/Loader';
import { db } from '@/lib/firebase';
import { collection, orderBy, query, doc, updateDoc, increment } from 'firebase/firestore';
import { getDocs } from '@/lib/publicReads';
import {
    ArrowUpDown,
    Calendar,
    ChevronDown,
    ChevronRight,
    ChevronUp,
    FileText,
    Download,
    Headphones,
    ListMusic,
    Play,
    Search,
    X
} from 'lucide-react';

export default function AudiosPage() {
    const [allAudios, setAllAudios] = useState([]);
    const [allSeries, setAllSeries] = useState([]);

    const [loading, setLoading] = useState(true);
    const [activeLang, setActiveLang] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');
    const [sortOrder, setSortOrder] = useState('desc');
    const [visibleCount, setVisibleCount] = useState(6);

    // UI State for Card Expansion
    const [expandedIds, setExpandedIds] = useState(new Set());

    const languages = ['All', 'English', 'Hausa', 'Arabic'];

    useEffect(() => {
        const fetchData = async () => {
            try {
                const qAudios = query(collection(db, 'audios'), orderBy('date', 'desc'));
                const audiosSnapshot = await getDocs(qAudios);
                const fetchedAudios = audiosSnapshot.docs.map((docItem) => ({
                    id: docItem.id,
                    ...docItem.data()
                }));
                setAllAudios(fetchedAudios);

                const qSeries = query(collection(db, 'audio_series'), orderBy('createdAt', 'desc'));
                const seriesSnapshot = await getDocs(qSeries);
                const fetchedSeries = seriesSnapshot.docs.map((docItem) => ({
                    id: docItem.id,
                    ...docItem.data()
                }));
                setAllSeries(fetchedSeries);
            } catch (error) {
                console.error('Error fetching audio data:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    useEffect(() => {
        setVisibleCount(6);
    }, [activeLang, searchTerm, sortOrder]);

    const formatDate = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '';
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'numeric', year: 'numeric' });
    };

    const getDir = (text) => {
        if (!text) return 'ltr';
        const arabicPattern = /[\u0600-\u06FF]/;
        return arabicPattern.test(text) ? 'rtl' : 'ltr';
    };

    const buildForcedDownloadUrl = (url, filename) => {
    if (!url) return url;
    const disp = `attachment; filename="${filename || 'audio.mp3'}"`;
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}response-content-disposition=${encodeURIComponent(disp)}`;
};

const handleDownload = async (e, audioItem) => {
    e.preventDefault();
    e.stopPropagation();
    if (!audioItem?.audioUrl || !audioItem?.id) return;

    try {
        const docRef = doc(db, 'audios', audioItem.id);
        await updateDoc(docRef, { downloads: increment(1) });
    } catch (err) {
        console.error('Error incrementing downloads:', err);
    }

    const filename = audioItem.fileName || `${audioItem.title || 'audio'}.mp3`;
    window.location.assign(buildForcedDownloadUrl(audioItem.audioUrl, filename));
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

    const filteredSeries = useMemo(() => {
        if (activeLang === 'All') return allSeries;
        return allSeries.filter((series) => series.category === activeLang);
    }, [allSeries, activeLang]);

    const matchingAudios = useMemo(() => {
        return allAudios.filter((audio) => {
            const matchesCategory = activeLang === 'All' || audio.category === activeLang;
            const matchesSearch = (audio.title || '').toLowerCase().includes(searchTerm.toLowerCase());
            return matchesCategory && matchesSearch;
        });
    }, [allAudios, activeLang, searchTerm]);

    const sortedAudios = useMemo(() => {
        return [...matchingAudios].sort((a, b) => {
            const dateA = new Date(a.date || 0);
            const dateB = new Date(b.date || 0);
            return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
        });
    }, [matchingAudios, sortOrder]);

    const seriesCounts = useMemo(() => {
        return allAudios.reduce((acc, audio) => {
            if (!audio.series) return acc;
            acc[audio.series] = (acc[audio.series] || 0) + 1;
            return acc;
        }, {});
    }, [allAudios]);

    const visibleAudios = sortedAudios.slice(0, visibleCount);

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow pb-10 md:pb-20">
                {/* 1. HERO SECTION */}
                <DarkHero image="/images/heroes/media-audios-hero.webp" title={"Audio Library"} subtitle={"Listen to sermons, tafsir, and educational series on the go."} badge="Audio Archive" />

                <FilterBar search={searchTerm} onSearch={setSearchTerm} placeholder="Search audios…"
                    options={languages} active={activeLang} onChange={setActiveLang}
                    sortDesc={sortOrder === 'desc'} onSort={() => setSortOrder((p) => (p === 'desc' ? 'asc' : 'desc'))} />

                {loading ? (
                    <div className="flex justify-center items-center py-16"><Loader size="md" /></div>
                ) : (
                    <>
                        {filteredSeries.length > 0 && !searchTerm && (
                            <Shelf title="Series" href="/media/audios/series">
                                {filteredSeries.slice(0, 8).map((item) => (
                                    <ShelfCard key={item.id} href={`/media/audios/series/${item.id}`} image={item.cover || '/fallback.webp'} kind={`${item.category || 'Audio'} series`} title={item.title} count={seriesCounts[item.title] || 0} />
                                ))}
                            </Shelf>
                        )}

                        <section className="pt-6 md:pt-10 px-5 md:px-8">
                            <div className="max-w-6xl mx-auto">
                                <h2 className="font-agency text-[23px] md:text-3xl text-brand-brown-dark mb-3">{searchTerm ? 'Results' : 'All audios'}</h2>
                                {visibleAudios.length > 0 ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-4">
                                        {visibleAudios.map((audio) => (
                                            <ItemRow key={audio.id} href={`/media/audios/play/${audio.id}`} image={audio.thumbnail || '/fallback.webp'}
                                                badge={audio.category} title={audio.title}
                                                meta={[formatDate(audio.date), audio.fileSize].filter(Boolean).join(' · ')}
                                                action={<RowIconButton icon={Download} label="Download audio" onClick={(e) => handleDownload(e, audio)} />} />
                                        ))}
                                    </div>
                                ) : (
                                    <EmptyState icon={Search} title="No audios found" text="Try another word, or choose All languages." />
                                )}
                                <LoadMore shown={visibleAudios.length} total={sortedAudios.length} onMore={() => setVisibleCount((n) => n + 10)} noun="audios" />
                            </div>
                        </section>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}
