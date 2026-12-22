"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import dynamic from 'next/dynamic'; 
import { useParams, useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Loader from '@/components/Loader';
import { DetailHeader, ActionPair, PrimaryAction, SecondaryAction, InfoStrip, LikeButton, ShareButton, DetailBody, Panel, RelatedRow, Prose } from '@/components/site/detail';
// Firebase
import { db } from '@/lib/firebase';
import { doc, updateDoc, increment, collection, query, where, orderBy, limit, addDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { getDoc, getDocs } from '@/lib/publicReads';

import { 
    Book, Calendar, Download, Share2, Heart, Eye,
    MessageCircle, Send, Check, ArrowLeft, Library, FileText, Globe, Building2 
} from 'lucide-react';
import { reportComment } from '@/lib/reportComment';

// --- DYNAMIC IMPORT FOR PDF/EPUB VIEWER ---
const PdfViewer = dynamic(() => import('@/components/PdfViewer'), { 
    ssr: false,
    loading: () => (
        <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center text-white">
            <Loader size="lg" />
        </div>
    )
});

// --- HELPER: Date Formatter ---
const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = dateString.toDate ? dateString.toDate() : new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' });
};

// --- COMPONENT: Comments ---
const CommentsSection = ({ bookId, isArabic }) => {
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState('');
    const [authorName, setAuthorName] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        const q = query(collection(db, "ebooks", bookId, "comments"), orderBy("createdAt", "desc"));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });
        return () => unsubscribe();
    }, [bookId]);

    const handlePostComment = async (e) => {
        e.preventDefault();
        if (!newComment.trim() || !authorName.trim()) return;
        setIsSubmitting(true);
        try {
            const ref = await addDoc(collection(db, "ebooks", bookId, "comments"), { 
                text: newComment, 
                author: authorName, 
                createdAt: serverTimestamp() 
            });
            reportComment("ebooks", bookId, ref);
            setNewComment('');
        } catch (error) { console.error("Error posting comment:", error); } 
        finally { setIsSubmitting(false); }
    };

    return (
        <div dir={isArabic ? 'rtl' : 'ltr'} lang={(isArabic ? 'rtl' : 'ltr') === 'rtl' ? 'ar' : undefined}>
            <h3 className={`font-agency text-[21px] text-brand-brown-dark mb-3 flex items-center gap-2 md:text-2xl ${isArabic ? 'font-tajawal' : ''}`}>
                <MessageCircle className="w-[18px] h-[18px] text-brand-gold" /> {isArabic ? 'التعليقات' : 'Discussion'}
            </h3>

            <form onSubmit={handlePostComment} className="mb-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 mb-3">
                    <div className="md:col-span-1">
                        <input 
                            type="text" 
                            value={authorName} 
                            onChange={(e) => setAuthorName(e.target.value)} 
                            placeholder={isArabic ? "الاسم" : "Your Name"} 
                            className={`w-full bg-brand-sand border border-transparent rounded-2xl px-4 py-3 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-gold/50 ${isArabic ? 'font-arabic' : ''}`} 
                            required 
                        />
                    </div>
                    <div className="md:col-span-2">
                        <input 
                            type="text"
                            value={newComment} 
                            onChange={(e) => setNewComment(e.target.value)} 
                            placeholder={isArabic ? "شارك برأيك..." : "Share your thoughts..."} 
                            className={`w-full bg-brand-sand border border-transparent rounded-2xl px-4 py-3 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-gold/50 ${isArabic ? 'font-arabic' : ''}`} 
                            required
                        />
                    </div>
                </div>
                <div className={`flex ${isArabic ? 'justify-start' : 'justify-end'}`}>
                    <button type="submit" disabled={isSubmitting} className="bg-brand-brown-dark text-white px-6 py-2 rounded-full font-bold text-xs uppercase tracking-wider hover:bg-brand-gold transition-colors flex items-center gap-2 disabled:opacity-50">
                        {isSubmitting ? 'Posting...' : <>{isArabic ? 'إرسال' : 'Post Comment'} <Send className={`w-3 h-3 ${isArabic ? 'rotate-180' : ''}`} /></>}
                    </button>
                </div>
            </form>

            <div className="space-y-6">
                {comments.length > 0 ? (
                    comments.map(comment => (
                        <div key={comment.id} className="flex gap-4">
                            <div className="w-8 h-8 rounded-full bg-brand-sand flex items-center justify-center text-brand-brown-dark font-bold text-xs flex-shrink-0">
                                {comment.author.charAt(0).toUpperCase()}
                            </div>
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="font-bold text-brand-brown-dark text-sm">{comment.author}</span>
                                    <span className="text-xs text-gray-400 opacity-60">• Just now</span>
                                </div>
                                <p className={`text-gray-600 text-sm leading-relaxed ${isArabic ? 'font-arabic' : ''}`}>{comment.text}</p>
                            </div>
                        </div>
                    ))
                ) : (
                    <p className="text-gray-400 text-sm italic">{isArabic ? "كن أول من يعلق!" : "Be the first to share your thoughts."}</p>
                )}
            </div>
        </div>
    );
};
// ==========================================
// MAIN PAGE COMPONENT
// ==========================================
export default function BookReadPage({ initial = null }) {
    const params = useParams();
    const router = useRouter();
    const id = params?.id;

    // --- STATE ---
    const [book, setBook] = useState(initial); // loaded on the server for search engines
    const [relatedBooks, setRelatedBooks] = useState([]);
    const [loading, setLoading] = useState(!initial);
    const [isReading, setIsReading] = useState(false); 

    useEffect(() => {
        const fetchBookData = async () => {
            if (!id) return;
            try {
                // 1. Get Book Data
                const docRef = doc(db, "ebooks", id);
                const docSnap = (initial && initial.id === id) ? { id, exists: () => true, data: () => initial } : await getDoc(docRef);

                if (docSnap.exists()) {
                    const data = docSnap.data();
                    setBook({ id: docSnap.id, ...data });

                    // Increment Reads/Views
                    updateDoc(docRef, { reads: increment(1) });

                    // 2. Fetch Related (Collection > Language)
                    let qRelated;
                    if (data.collection) {
                        qRelated = query(
                            collection(db, "ebooks"), 
                            where("collection", "==", data.collection),
                            orderBy("createdAt", "desc"),
                            limit(5)
                        );
                    } else {
                        // Fallback: Same Language
                        qRelated = query(
                            collection(db, "ebooks"), 
                            where("language", "==", data.language), 
                            orderBy("createdAt", "desc"),
                            limit(5)
                        );
                    }

                    const relatedSnap = await getDocs(qRelated);
                    const related = relatedSnap.docs
                        .map(d => ({ id: d.id, ...d.data() }))
                        .filter(b => b.id !== id);
                    setRelatedBooks(related);

                } else {
                    router.push('/media/ebooks');
                }
            } catch (error) {
                console.error("Error fetching book:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchBookData();
    }, [id, router, initial]);

    // Handle Download (and track it)
    const handleDownload = async () => {
        if (!book?.fileUrl) return; 

        // 1. Trigger Download
        const link = document.createElement('a');
        link.href = book.fileUrl;
        link.target = "_blank"; 
        link.download = book.fileName || 'document'; 
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        // 2. Track in DB
        try {
            const docRef = doc(db, "ebooks", id);
            await updateDoc(docRef, { downloads: increment(1) });
        } catch (e) { console.error("Error tracking download", e); }
    };

    if (loading) return <Loader size="lg" className="h-screen bg-brand-sand" />;
    if (!book) return null;

    const isArabic = book.language === 'Arabic';

    const dir = isArabic ? 'rtl' : 'ltr';
    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />
            {isReading && <PdfViewer url={book.fileUrl} title={book.title} onClose={() => setIsReading(false)} />}

            <main className="flex-grow">
                <DetailHeader
                    backHref="/media/ebooks" backLabel="eBooks"
                    cover={book.coverUrl || '/fallback.webp'} coverShape="book"
                    chips={[book.language, book.year, book.access || 'Free']}
                    title={book.title}
                    subtitle={book.author ? `By ${book.author}` : null}
                    meta={book.publisher ? <span className="inline-flex items-center gap-1"><Building2 className="w-3 h-3" /> {book.publisher}</span> : null}
                >
                    <ActionPair>
                        <PrimaryAction icon={Eye} onClick={() => setIsReading(true)}>Read online</PrimaryAction>
                        <SecondaryAction icon={Download} onClick={handleDownload}>Download</SecondaryAction>
                    </ActionPair>
                </DetailHeader>

                <InfoStrip facts={[
                    { icon: Calendar, label: formatDate(book.createdAt) },
                    { icon: FileText, label: [book.fileFormat || 'PDF', book.fileSize].filter(Boolean).join(' · ') },
                ]}>
                    <LikeButton col="ebooks" id={book.id} initial={book.likes || 0} storageKey={`liked_book_${book.id}`} />
                    <ShareButton title={book.title} />
                </InfoStrip>

                <DetailBody
                    main={<>
                        <Panel title={isArabic ? 'حول الكتاب' : 'About this book'} dir={dir}>
                            <Prose text={book.description} dir={dir} fallback={isArabic ? 'لا يوجد وصف.' : 'No description provided for this book.'} />
                        </Panel>
                        <Panel><CommentsSection bookId={book.id} isArabic={isArabic} /></Panel>
                    </>}
                    side={
                        <Panel title={book.collection ? 'From this collection' : 'Similar books'} icon={Library}
                            action={<Link href="/media/ebooks" className="text-[12px] font-bold text-gray-500 hover:text-brand-gold">See all</Link>}>
                            {relatedBooks.length > 0 ? (
                                <div className="space-y-1">
                                    {relatedBooks.map((item) => (
                                        <RelatedRow key={item.id} href={`/media/ebooks/read/${item.id}`} image={item.coverUrl || '/fallback.webp'} shape="book" title={item.title} meta={[item.author, item.year || item.language].filter(Boolean).join(' · ')} />
                                    ))}
                                </div>
                            ) : (
                                <p className="text-center py-6 text-gray-400 text-sm"><Book className="w-7 h-7 mx-auto mb-2 opacity-30" />No related books yet.</p>
                            )}
                        </Panel>
                    }
                />
            </main>

            <Footer />
        </div>
    );
}
