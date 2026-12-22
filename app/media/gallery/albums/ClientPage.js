"use client";

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DarkHero } from '@/components/site/ui';
import { FilterBar, ShelfCard, EmptyState } from '@/components/site/detail';
import Loader from '@/components/Loader';
// Firebase Imports
import { db } from '@/lib/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { getDocs } from '@/lib/publicReads';
import { Search, FolderOpen, ImageIcon, Calendar, Filter, Layers, ChevronDown, Check } from 'lucide-react';

// --- CUSTOM SELECT COMPONENT (Internal) ---
const CustomFilterSelect = ({ options, value, onChange, icon: Icon, placeholder }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const selectedLabel = options.find(opt => opt.value === value)?.label || placeholder;

    return (
        <div className="relative" ref={dropdownRef}>
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center gap-2 px-4 py-2.5 bg-white border rounded-full text-xs font-bold transition-all min-w-[140px] justify-between ${
                    isOpen ? 'border-brand-gold ring-2 ring-brand-gold/20' : 'border-gray-200 hover:border-brand-gold'
                }`}
            >
                <div className="flex items-center gap-2 text-gray-600">
                    {Icon && <Icon className="w-3 h-3 text-gray-400" />}
                    <span>{selectedLabel}</span>
                </div>
                <ChevronDown className={`w-3 h-3 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
                <div className="absolute top-full mt-2 left-0 w-full min-w-[160px] bg-white border border-gray-100 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                    {options.map((opt) => (
                        <button
                            key={opt.value}
                            onClick={() => { onChange(opt.value); setIsOpen(false); }}
                            className={`w-full text-left px-4 py-3 text-xs font-medium hover:bg-brand-sand/20 flex items-center justify-between ${
                                value === opt.value ? 'text-brand-brown-dark bg-brand-sand/10 font-bold' : 'text-gray-600'
                            }`}
                        >
                            {opt.label}
                            {value === opt.value && <Check className="w-3 h-3 text-brand-gold" />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default function AllAlbumsPage() {

    // --- STATE ---
    const [allAlbums, setAllAlbums] = useState([]);
    const [filteredAlbums, setFilteredAlbums] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [activeYear, setActiveYear] = useState('All');
    
    // Derived Years list for filter
    const [yearOptions, setYearOptions] = useState([{ value: 'All', label: 'All Years' }]);

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                // 1. Fetch Albums
                const qAlbums = query(collection(db, "gallery_albums"), orderBy("createdAt", "desc"));
                const albumSnapshot = await getDocs(qAlbums);
                const fetchedAlbums = albumSnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                // 2. Fetch Photos (Only needed to count them per album)
                const qPhotos = query(collection(db, "gallery_photos"));
                const photoSnapshot = await getDocs(qPhotos);
                const allPhotos = photoSnapshot.docs.map(doc => doc.data());

                // 3. Enrich Albums with Counts
                const enrichedAlbums = fetchedAlbums.map(album => {
                    const count = allPhotos.filter(p => p.albumId === album.id).length;
                    return { ...album, count };
                });

                setAllAlbums(enrichedAlbums);
                setFilteredAlbums(enrichedAlbums);

                // 4. Extract Years for Filter
                const years = new Set(enrichedAlbums.map(a => {
                    const d = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
                    return d.getFullYear().toString();
                }));
                
                const sortedYears = Array.from(years).sort().reverse().map(year => ({
                    value: year,
                    label: year
                }));
                
                setYearOptions([{ value: 'All', label: 'All Years' }, ...sortedYears]);

            } catch (error) {
                console.error("Error fetching albums:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    // --- FILTER LOGIC ---
    useEffect(() => {
        let results = allAlbums;

        // 1. Year Filter
        if (activeYear !== 'All') {
            results = results.filter(album => {
                const d = album.createdAt?.toDate ? album.createdAt.toDate() : new Date(album.createdAt);
                return d.getFullYear().toString() === activeYear;
            });
        }

        // 2. Search Filter
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            results = results.filter(album => 
                album.title.toLowerCase().includes(term) || 
                (album.description && album.description.toLowerCase().includes(term))
            );
        }

        setFilteredAlbums(results);
    }, [activeYear, searchTerm, allAlbums]);

    // --- HELPER: Format Date ---
    const formatDate = (timestamp) => {
        if (!timestamp) return '';
        const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
        return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
    };

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow pb-16">

                {/* 1. HERO SECTION */}
                <DarkHero image="/images/heroes/media-gallery-hero.webp" title={"Event Collections"} subtitle={"Browse through our curated albums documenting specific events, programs, and milestones."} />

                <FilterBar search={searchTerm} onSearch={setSearchTerm} placeholder="Search albums…"
                    options={yearOptions.map((o) => o.value)} active={activeYear} onChange={setActiveYear} />

                {loading ? (
                    <div className="flex justify-center items-center py-16"><Loader size="md" /></div>
                ) : (
                    <section className="pt-6 md:pt-10 px-5 md:px-8">
                        <div className="max-w-6xl mx-auto">
                            {filteredAlbums.length > 0 ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
                                    {filteredAlbums.map((g) => (
                                        <ShelfCard grid key={g.id} href={`/media/gallery/albums/${g.id}`} image={g.cover || '/fallback.webp'} kind={formatDate(g.createdAt)} title={g.title} count={g.count} />
                                    ))}
                                </div>
                            ) : (
                                <EmptyState icon={Search} title="No albums found" text="Try another word, or choose All." />
                            )}
                        </div>
                    </section>
                )}
            </main>
            <Footer />
        </div>
    );
}
