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
import { Search, Mic, Layers, ArrowRight, ListMusic, X } from 'lucide-react';

export default function AllSeriesPage() {
    const [allSeries, setAllSeries] = useState([]);
    const [filteredSeries, setFilteredSeries] = useState([]);
    const [loading, setLoading] = useState(true);

    const [activeLang, setActiveLang] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');

    const languages = ['All', 'English', 'Hausa', 'Arabic'];

    useEffect(() => {
        const fetchSeries = async () => {
            try {
                const q = query(collection(db, 'audio_series'), orderBy('createdAt', 'desc'));
                const snapshot = await getDocs(q);
                const fetchedSeries = snapshot.docs.map((docItem) => ({
                    id: docItem.id,
                    ...docItem.data()
                }));
                setAllSeries(fetchedSeries);
                setFilteredSeries(fetchedSeries);
            } catch (error) {
                console.error('Error fetching series:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchSeries();
    }, []);

    useEffect(() => {
        let results = allSeries;

        if (activeLang !== 'All') {
            results = results.filter((series) => series.category === activeLang);
        }

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            results = results.filter((series) =>
                (series.title || '').toLowerCase().includes(term) ||
                (series.host && series.host.toLowerCase().includes(term)) ||
                (series.description && series.description.toLowerCase().includes(term))
            );
        }

        setFilteredSeries(results);
    }, [activeLang, searchTerm, allSeries]);

    const getDir = (text) => {
        if (!text) return 'ltr';
        const arabicPattern = /[\u0600-\u06FF]/;
        return arabicPattern.test(text) ? 'rtl' : 'ltr';
    };

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato text-brand-brown-dark">
            <Header />

            <main className="flex-grow pb-12 md:pb-24">
                <DarkHero image="/images/heroes/media-audios-hero.webp" title={"Series & Playlists"} subtitle={"Collections of sermons, Tafsir, and lectures organized for deep, continuous learning."} badge="Series" />

                <FilterBar search={searchTerm} onSearch={setSearchTerm} placeholder="Search series…"
                    options={languages} active={activeLang} onChange={setActiveLang} />

                {loading ? (
                    <div className="flex justify-center items-center py-16"><Loader size="md" /></div>
                ) : (
                    <section className="pt-6 md:pt-10 px-5 md:px-8">
                        <div className="max-w-6xl mx-auto">
                            {filteredSeries.length > 0 ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
                                    {filteredSeries.map((g) => (
                                        <ShelfCard grid key={g.id} href={`/media/audios/series/${g.id}`} image={g.cover || '/fallback.webp'} shape="square" kind={`${g.category || ''} series`.trim()} title={g.title} count={undefined} />
                                    ))}
                                </div>
                            ) : (
                                <EmptyState icon={Search} title="Nothing found" text="Try another word, or choose All." />
                            )}
                        </div>
                    </section>
                )}
            </main>
            <Footer />
        </div>
    );
}
