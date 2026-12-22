"use client";

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DarkHero } from '@/components/site/ui';
import { FilterBar, Shelf, ShelfCard, BookCard, EmptyState, LoadMore } from '@/components/site/detail';
import Loader from '@/components/Loader';
// Firebase Imports
import { db } from '@/lib/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { getDocs } from '@/lib/publicReads';
import { Book, Download, Library, Filter, Loader2, ChevronRight, Globe, Lock, Building2, ChevronDown, Check, BookOpen } from 'lucide-react';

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
                <div className="absolute top-full mt-2 left-0 w-full min-w-[180px] bg-white border border-gray-100 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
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

export default function EbooksPage() {

    // --- STATE ---
    const [allBooks, setAllBooks] = useState([]);
    const [allCollections, setAllCollections] = useState([]);
    
    // Filtered State
    const [filteredBooks, setFilteredBooks] = useState([]);
    const [filteredCollections, setFilteredCollections] = useState([]);
    
    const [loading, setLoading] = useState(true);
    
    // Filters
    const [activeLang, setActiveLang] = useState("All");
    const [bookSearch, setBookSearch] = useState("");
    const [activeAccess, setActiveAccess] = useState("All"); 
    const [activePublisher, setActivePublisher] = useState("All"); 
    
    const [visibleCount, setVisibleCount] = useState(10);

    const languages = ["All", "English", "Hausa", "Arabic"];

    // Filter Options for Custom Select
    const accessOptions = [
        { value: "All", label: "All Access" },
        { value: "Free", label: "Free Books" },
        { value: "Members Only", label: "Members Only" }
    ];

    const publisherOptions = [
        { value: "All", label: "All Publishers" },
        { value: "Foundation", label: "Al-Asad Foundation" },
        { value: "External", label: "External Publishers" }
    ];

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                // 1. Fetch Books
                const qBooks = query(collection(db, "ebooks"), orderBy("createdAt", "desc"));
                const booksSnapshot = await getDocs(qBooks);
                const fetchedBooks = booksSnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                setAllBooks(fetchedBooks);

                // 2. Fetch Collections
                const qCollections = query(collection(db, "ebook_collections"), orderBy("createdAt", "desc"));
                const collectionsSnapshot = await getDocs(qCollections);
                const fetchedCollections = collectionsSnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                setAllCollections(fetchedCollections);

            } catch (error) {
                console.error("Error fetching library data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);
    // --- FILTER LOGIC ---
    useEffect(() => {
        // 1. Base Filter by Language (Primary)
        let results = activeLang === 'All' ? [...allBooks] : allBooks.filter(b => b.language === activeLang);
        // Assuming collections have a 'category' field matching language
        const langCollections = activeLang === 'All' ? allCollections : allCollections.filter(c => c.category === activeLang);

        // 2. Filter by Access Type
        if (activeAccess !== "All") {
            results = results.filter(b => b.access === activeAccess);
        }

        // 3. Filter by Publisher
        if (activePublisher !== "All") {
            if (activePublisher === "Foundation") {
                results = results.filter(b => b.publisher === "Al-Asad Education Foundation");
            } else {
                results = results.filter(b => b.publisher !== "Al-Asad Education Foundation");
            }
        }

        setFilteredBooks(results);
        setFilteredCollections(langCollections);
        setVisibleCount(10); // Reset pagination

    }, [activeLang, activeAccess, activePublisher, allBooks, allCollections]);

    // Helper: Get Book Count per Collection
    const getCollectionBookCount = (collectionTitle, storedCount) => {
        if (allBooks.length > 0) {
            return allBooks.filter(b => b.collection === collectionTitle).length;
        }
        return storedCount || 0;
    };

    const q = bookSearch.trim().toLowerCase();
    const shownBooks = q ? filteredBooks.filter((b) => `${b.title || ''} ${b.author || ''}`.toLowerCase().includes(q)) : filteredBooks;

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow pb-16">

                <DarkHero image="/images/heroes/media-ebooks-hero.webp" title="eBooks & Publications" subtitle="Read and download books, papers and pamphlets, free." badge="Library" />

                <FilterBar search={bookSearch} onSearch={setBookSearch} placeholder="Search books or authors…"
                    options={languages} active={activeLang} onChange={setActiveLang} />

                {loading ? (
                    <div className="flex justify-center items-center py-16"><Loader size="md" /></div>
                ) : (
                    <>
                        {filteredCollections.length > 0 && !bookSearch && (
                            <Shelf title="Collections" href="/media/ebooks/collections">
                                {filteredCollections.slice(0, 8).map((col) => (
                                    <ShelfCard key={col.id} href={`/media/ebooks/collections/${col.id}`} image={col.cover || '/fallback.webp'} shape="book" kind={`${col.category || ''} collection`.trim()} title={col.title} count={getCollectionBookCount(col.title, col.bookCount)} />
                                ))}
                            </Shelf>
                        )}

                        <section className="pt-6 md:pt-10 px-5 md:px-8">
                            <div className="max-w-6xl mx-auto">
                                <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
                                    <h2 className="font-agency text-[23px] md:text-3xl text-brand-brown-dark">{bookSearch ? 'Results' : 'All books'}</h2>
                                    <div className="flex flex-wrap gap-2">
                                        <CustomFilterSelect options={accessOptions} value={activeAccess} onChange={setActiveAccess} icon={Lock} placeholder="Access" />
                                        <CustomFilterSelect options={publisherOptions} value={activePublisher} onChange={setActivePublisher} icon={Building2} placeholder="Publisher" />
                                    </div>
                                </div>
                                {shownBooks.length > 0 ? (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-3 gap-y-5 md:gap-x-6 md:gap-y-8">
                                        {shownBooks.slice(0, visibleCount).map((book) => (
                                            <BookCard key={book.id} href={`/media/ebooks/read/${book.id}`} cover={book.coverUrl || '/fallback.webp'} title={book.title} meta={book.author} badge={book.language} />
                                        ))}
                                    </div>
                                ) : (
                                    <EmptyState icon={BookOpen} title="No books found" text="Try another word, or choose All." />
                                )}
                                <LoadMore shown={Math.min(visibleCount, shownBooks.length)} total={shownBooks.length} onMore={() => setVisibleCount((n) => n + 10)} noun="books" />
                            </div>
                        </section>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}
