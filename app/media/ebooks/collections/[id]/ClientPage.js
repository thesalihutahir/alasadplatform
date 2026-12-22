"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DetailHeader, ActionPair, PrimaryAction, ShareOnDark, Panel, Prose, ListToolbar, BookCard, EmptyState } from '@/components/site/detail';
import Loader from '@/components/Loader';
// Firebase Imports
import { db } from '@/lib/firebase';
import { doc, collection, query, where, orderBy } from 'firebase/firestore';
import { getDoc, getDocs } from '@/lib/publicReads';
import { 
    Book, Library, Calendar, Search, ArrowLeft, 
    Share2, Bell, Check, Eye, Download, BookOpen
} from 'lucide-react';

export default function ViewCollectionPage() {
    const params = useParams();
    const router = useRouter();
    const id = params?.id;

    // --- STATE ---
    const [colData, setColData] = useState(null);
    const [books, setBooks] = useState([]);
    const [filteredBooks, setFilteredBooks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [isSubscribed, setIsSubscribed] = useState(false);

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchData = async () => {
            if (!id) return;
            try {
                // 1. Fetch Collection Details
                const docRef = doc(db, "ebook_collections", id);
                const docSnap = await getDoc(docRef);

                if (docSnap.exists()) {
                    const data = { id: docSnap.id, ...docSnap.data() };
                    setColData(data);

                    // 2. Fetch Books in this Collection
                    // Matches books where 'collection' field equals this collection's Title
                    const qBooks = query(
                        collection(db, "ebooks"),
                        where("collection", "==", data.title),
                        orderBy("createdAt", "desc")
                    );
                    
                    const bookSnap = await getDocs(qBooks);
                    const fetchedBooks = bookSnap.docs.map(doc => ({
                        id: doc.id,
                        ...doc.data()
                    }));

                    setBooks(fetchedBooks);
                    setFilteredBooks(fetchedBooks);
                } else {
                    console.error("Collection not found");
                    router.push('/media/ebooks/collections');
                }
            } catch (error) {
                console.error("Error fetching collection data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [id, router]);

    // --- FILTER LOGIC ---
    useEffect(() => {
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            const results = books.filter(book => 
                book.title.toLowerCase().includes(term) ||
                (book.description && book.description.toLowerCase().includes(term))
            );
            setFilteredBooks(results);
        } else {
            setFilteredBooks(books);
        }
    }, [searchTerm, books]);

    // --- HELPER: Format Date ---
    const formatDate = (timestamp) => {
        if (!timestamp) return '';
        const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    };

    if (loading) return <Loader size="lg" className="h-screen bg-brand-sand" />;
    if (!colData) return null;

    // Use 'category' field for language check
    const isArabic = colData.category === 'Arabic'; 
    const dir = /[\u0600-\u06FF]/.test(colData.description || '') ? 'rtl' : 'ltr';
    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow">
                <DetailHeader
                    backHref="/media/ebooks/collections" backLabel="Collections"
                    cover={colData.cover || '/fallback.webp'} coverShape="book"
                    chips={['Collection', colData.category]}
                    title={colData.title}
                    meta={`${books.length} books${colData.createdAt ? ` · Added ${formatDate(colData.createdAt)}` : ''}`}
                >
                    <ActionPair>
                        {books[0] ? <PrimaryAction icon={BookOpen} href={`/media/ebooks/read/${books[0].id}`}>Start reading</PrimaryAction> : <span />}
                        <ShareOnDark title={colData.title} />
                    </ActionPair>
                </DetailHeader>

                <div className="px-5 md:px-8 pt-5 md:pt-8 pb-10 md:pb-20">
                    <div className="max-w-5xl mx-auto">
                        {colData.description && (
                            <Panel className="mb-4 md:mb-6" dir={dir}><Prose text={colData.description} dir={dir} /></Panel>
                        )}
                        <ListToolbar title="Books" icon={Library} count={filteredBooks.length} search={searchTerm} onSearch={setSearchTerm} placeholder={isArabic ? 'بحث...' : 'Search this collection…'} rtl={isArabic} />
                        {filteredBooks.length > 0 ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-5 md:gap-x-5 md:gap-y-7">
                                {filteredBooks.map((book) => (
                                    <BookCard key={book.id} href={`/media/ebooks/read/${book.id}`} cover={book.coverUrl || '/fallback.webp'} title={book.title} meta={book.author} badge={book.language} />
                                ))}
                            </div>
                        ) : (
                            <EmptyState icon={Library} title="No books found" text="Try another search, or check back later." />
                        )}
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}
