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
import { Search, Library, Book, ArrowRight, Layers, Filter } from 'lucide-react';

export default function AllCollectionsPage() {

    // --- STATE ---
    const [allCollections, setAllCollections] = useState([]);
    const [filteredCollections, setFilteredCollections] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [activeLang, setActiveLang] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');

    const languages = ["All", "English", "Hausa", "Arabic"];

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchCollections = async () => {
            try {
                // 1. Fetch Collections
                const qCollections = query(collection(db, "ebook_collections"), orderBy("createdAt", "desc"));
                const colSnapshot = await getDocs(qCollections);
                const fetchedCols = colSnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                // 2. Fetch Books (for counting)
                const qBooks = query(collection(db, "ebooks"));
                const bookSnapshot = await getDocs(qBooks);
                const allBooks = bookSnapshot.docs.map(doc => doc.data());

                // 3. Enrich Collections with Counts
                const enrichedCols = fetchedCols.map(col => {
                    const count = allBooks.filter(b => b.collection === col.title).length;
                    return { ...col, count };
                });

                setAllCollections(enrichedCols);
                setFilteredCollections(enrichedCols);

            } catch (error) {
                console.error("Error fetching collections:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchCollections();
    }, []);

    // --- FILTER LOGIC ---
    useEffect(() => {
        let results = allCollections;

        // 1. Language Filter (category field)
        if (activeLang !== 'All') {
            results = results.filter(col => col.category === activeLang);
        }

        // 2. Search Filter
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            results = results.filter(col => 
                col.title.toLowerCase().includes(term) || 
                (col.description && col.description.toLowerCase().includes(term))
            );
        }

        setFilteredCollections(results);
    }, [activeLang, searchTerm, allCollections]);
    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow pb-16">

                {/* 1. HERO SECTION */}
                <DarkHero image="/images/heroes/media-ebooks-hero.webp" title={"Book Collections"} subtitle={"Browse curated sets of publications, organized by theme and language for comprehensive study."} />

                <FilterBar search={searchTerm} onSearch={setSearchTerm} placeholder="Search collections…"
                    options={languages} active={activeLang} onChange={setActiveLang} />

                {loading ? (
                    <div className="flex justify-center items-center py-16"><Loader size="md" /></div>
                ) : (
                    <section className="pt-6 md:pt-10 px-5 md:px-8">
                        <div className="max-w-6xl mx-auto">
                            {filteredCollections.length > 0 ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
                                    {filteredCollections.map((g) => (
                                        <ShelfCard grid key={g.id} href={`/media/ebooks/collections/${g.id}`} image={g.cover || '/fallback.webp'} shape="book" kind={`${g.category || ''} collection`.trim()} title={g.title} count={g.count} />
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
