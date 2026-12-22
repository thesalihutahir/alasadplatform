"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import ReactMarkdown from 'react-markdown'; 
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DetailHeader, ActionPair, PrimaryAction, SecondaryAction, InfoStrip, LikeButton as SharedLike, ShareButton, DetailBody, Panel, RelatedRow, Prose } from '@/components/site/detail';
import Loader from '@/components/Loader';
// Firebase
import { db } from '@/lib/firebase';
import { doc, updateDoc, increment, collection, query, where, orderBy, limit, addDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { getDoc, getDocs } from '@/lib/publicReads';

import { 
    Calendar, User, Clock, Tag, Download, 
    ArrowLeft, Share2, Facebook, Twitter, Linkedin, Link as LinkIcon,
    Quote, FileText, Layers, Heart, MessageCircle, Send, Check, BookOpen
} from 'lucide-react';

// In-page reader for research PDFs (same reader as the eBooks).
const PdfViewer = dynamic(() => import('@/components/PdfViewer'), { ssr: false });

// --- HELPER: Date Formatter ---
const formatDate = (dateString, locale = 'en-GB') => {
    try {
        if (!dateString) return '';
        // Handle Firestore Timestamp or string
        const date = dateString.toDate ? dateString.toDate() : new Date(dateString);
        return date.toLocaleDateString(locale, { 
            day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos'
        });
    } catch (e) { return String(dateString); }
};

// --- HELPER: Read Time Formatter ---
const getReadTime = (text, lang) => {
    if (!text) return '';
    const wpm = 200;
    const words = text.trim().split(/\s+/).length;
    const time = Math.ceil(words / wpm);

    if (lang === 'Arabic') return `${time} دقائق قراءة`;
    if (lang === 'Hausa') return `Minti ${time} karatu`;
    return `${time} min read`;
};

// --- HELPER: Time Ago ---
const timeAgo = (date) => {
    if (!date) return 'Just now';
    const d = date.toDate ? date.toDate() : new Date(date);
    const seconds = Math.floor((new Date() - d) / 1000);

    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + " years ago";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + " months ago";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + " days ago";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + " hours ago";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + " minutes ago";
    return "Just now";
};

// --- COMPONENT: Social Share ---
const LikeButton = ({ postId, initialLikes, collectionName }) => <SharedLike col={collectionName} id={postId} initial={initialLikes} storageKey={`liked_${postId}`} />;

const CommentsSection = ({ postId, collectionName, isArabic }) => {
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState('');
    const [authorName, setAuthorName] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        const q = query(collection(db, collectionName, postId, "comments"), orderBy("createdAt", "desc"));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });
        return () => unsubscribe();
    }, [postId, collectionName]);

    const handlePostComment = async (e) => {
        e.preventDefault();
        if (!newComment.trim() || !authorName.trim()) return;
        setIsSubmitting(true);
        try {
            await addDoc(collection(db, collectionName, postId, "comments"), { text: newComment, author: authorName, createdAt: serverTimestamp() });
            setNewComment('');
        } catch (error) { console.error("Error posting comment:", error); } finally { setIsSubmitting(false); }
    };

    return (
        <div className={`${isArabic ? 'text-right' : 'text-left'}`} dir={isArabic ? 'rtl' : 'ltr'} lang={(isArabic ? 'rtl' : 'ltr') === 'rtl' ? 'ar' : undefined}>
            <h3 className={`font-agency text-xl md:text-2xl text-brand-brown-dark mb-3 flex items-center gap-2 ${isArabic ? 'font-tajawal' : ''}`}>
                <MessageCircle className="w-[18px] h-[18px] text-brand-gold" /> {isArabic ? `التعليقات (${comments.length})` : `Discussion (${comments.length})`}
            </h3>
            <form onSubmit={handlePostComment} className="mb-6">
                <div className="mb-4">
                    <input type="text" value={authorName} onChange={(e) => setAuthorName(e.target.value)} placeholder={isArabic ? "الاسم" : "Your Name"} className={`w-full bg-brand-sand border border-transparent rounded-2xl px-4 py-3 text-sm focus:bg-white focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-all ${isArabic ? 'font-arabic' : ''}`} required />
                </div>
                <div className="mb-4">
                    <textarea value={newComment} onChange={(e) => setNewComment(e.target.value)} placeholder={isArabic ? "أكتب تعليقك هنا..." : "Share your thoughts..."} rows="3" className={`w-full bg-brand-sand border border-transparent rounded-2xl px-4 py-3 text-sm focus:bg-white focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-all resize-none ${isArabic ? 'font-arabic' : ''}`} required></textarea>
                </div>
                <div className={`flex ${isArabic ? 'justify-start' : 'justify-end'}`}>
                    <button type="submit" disabled={isSubmitting} className="bg-brand-brown-dark text-white px-6 py-2 rounded-lg font-bold text-sm hover:bg-brand-gold transition-colors flex items-center gap-2 disabled:opacity-50">
                        {isSubmitting ? (isArabic ? 'جاري النشر...' : 'Posting...') : <>{isArabic ? 'إرسال' : 'Post Comment'} <Send className={`w-3 h-3 ${isArabic ? 'rotate-180' : ''}`} /></>}
                    </button>
                </div>
            </form>
            <div className="space-y-6">
                {comments.length > 0 ? (
                    comments.map(comment => (
                        <div key={comment.id} className="flex gap-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
                            <div className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center text-brand-gold font-bold text-lg shadow-sm flex-shrink-0">
                                {comment.author.charAt(0).toUpperCase()}
                            </div>
                            <div className="flex-grow">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="font-bold text-brand-brown-dark text-sm">{comment.author}</span>
                                    <span className="text-[10px] text-gray-400">• {comment.createdAt ? timeAgo(comment.createdAt) : 'Just now'}</span>
                                </div>
                                <p className={`text-gray-600 text-sm leading-relaxed ${isArabic ? 'font-arabic' : ''}`}>{comment.text}</p>
                            </div>
                        </div>
                    ))
                ) : (
                    <p className="text-gray-400 text-sm italic text-center py-4">{isArabic ? "لا توجد تعليقات حتى الآن." : "No comments yet. Be the first to share your thoughts!"}</p>
                )}
            </div>
        </div>
    );
};
const proseCls = (rtl) => `prose prose-base md:prose-lg prose-stone max-w-none leading-[1.8] text-gray-700 prose-headings:text-brand-brown-dark prose-a:text-brand-gold prose-img:rounded-2xl ${rtl
    ? 'font-arabic text-right prose-headings:font-tajawal prose-blockquote:border-r-4 prose-blockquote:border-l-0 prose-blockquote:border-brand-gold prose-blockquote:pr-4'
    : 'font-lato prose-headings:font-agency prose-headings:font-normal prose-blockquote:border-l-4 prose-blockquote:border-brand-gold'}`;

// ARTICLE: a reading page. The photo sits inside the header card; the text gets a calm, wide white sheet.
const ArticleLayout = ({ post, collectionName }) => {
    const isArabic = post.language === 'Arabic';
    const dir = isArabic ? 'rtl' : 'ltr';
    const displayDate = post.createdAt?.toDate ? post.createdAt.toDate() : new Date(post.createdAt || Date.now());
    return (
        <div className="bg-brand-sand min-h-screen font-lato">
            <DetailHeader backHref="/blogs/articles" backLabel="Articles"
                cover={post.featuredImage || '/fallback.webp'} coverShape="wide"
                chips={[post.category || 'Article', post.language]}
                title={post.title}
                subtitle={post.author || 'Salihu Tahir'}
                meta={`${formatDate(displayDate)} · ${getReadTime(post.body || '', post.language)}`} />
            <InfoStrip facts={[{ icon: Clock, label: getReadTime(post.body || '', post.language) }]}>
                <LikeButton postId={post.id} initialLikes={post.likes || 0} collectionName={collectionName} />
                <ShareButton title={post.title} />
            </InfoStrip>
            <div className="px-5 md:px-8 pt-3 md:pt-5 pb-10 md:pb-20">
                <div className="max-w-3xl mx-auto space-y-3 md:space-y-5">
                    <Panel dir={dir} className="md:!p-10">
                        <article className={proseCls(isArabic)}><ReactMarkdown>{post.body}</ReactMarkdown></article>
                    </Panel>
                    <Panel><CommentsSection postId={post.id} collectionName={collectionName} isArabic={isArabic} /></Panel>
                </div>
            </div>
        </div>
    );
};

// NEWS: date first, a short summary, then the story; other recent news on the side.
const NewsLayout = ({ post, collectionName, relatedPosts }) => {
    const isArabic = post.language === 'Arabic';
    const dir = isArabic ? 'rtl' : 'ltr';
    const eventDate = post.eventDate ? new Date(post.eventDate) : new Date();
    return (
        <div className="bg-brand-sand min-h-screen font-lato">
            <DetailHeader backHref="/blogs/updates" backLabel="News"
                cover={post.featuredImage || '/fallback.webp'} coverShape="wide"
                chips={['News', post.language]}
                title={post.headline}
                meta={formatDate(eventDate)} />
            <InfoStrip facts={[{ icon: Calendar, label: formatDate(eventDate) }]}>
                <LikeButton postId={post.id} initialLikes={post.likes || 0} collectionName={collectionName} />
                <ShareButton title={post.headline} />
            </InfoStrip>
            <DetailBody
                main={<>
                    <Panel dir={dir}>
                        {post.shortDescription && <p className={`mb-5 p-4 rounded-2xl bg-brand-sand text-[14px] md:text-base text-brand-brown leading-relaxed ${isArabic ? 'border-r-4 font-arabic' : 'border-l-4'} border-brand-gold`}>{post.shortDescription}</p>}
                        <article className={proseCls(isArabic)}><ReactMarkdown>{post.body || 'No additional content.'}</ReactMarkdown></article>
                    </Panel>
                    <Panel><CommentsSection postId={post.id} collectionName={collectionName} isArabic={isArabic} /></Panel>
                </>}
                side={relatedPosts.length > 0 && (
                    <Panel title={isArabic ? 'أحدث الأخبار' : 'More news'} icon={Calendar}>
                        <div className="space-y-1">
                            {relatedPosts.map((item) => (
                                <RelatedRow key={item.id} href={`/blogs/read/${item.id}`} image={item.featuredImage || '/fallback.webp'} title={item.headline} meta={formatDate(item.eventDate)} />
                            ))}
                        </div>
                    </Panel>
                )}
            />
        </div>
    );
};

// RESEARCH: a paper page. Read online and Download sit side by side; abstract first, details beside it.
const ResearchLayout = ({ post, collectionName }) => {
    const [reading, setReading] = useState(false);
    const isArabic = post.language === 'Arabic';
    const dir = isArabic ? 'rtl' : 'ltr';
    const publishDate = post.createdAt?.toDate ? post.createdAt.toDate() : new Date();
    return (
        <div className="bg-brand-sand min-h-screen font-lato">
            {reading && post.pdfUrl && <PdfViewer url={post.pdfUrl} title={post.researchTitle || post.title} onClose={() => setReading(false)} />}
            <DetailHeader backHref="/blogs/research-and-publications" backLabel="Research"
                coverShape="none"
                chips={[post.researchType || 'Research', post.language]}
                title={post.researchTitle}
                subtitle={post.authors || 'S. I. Tahir'}
                meta={formatDate(publishDate)}>
                {post.pdfUrl && (
                    <ActionPair>
                        <PrimaryAction icon={BookOpen} onClick={() => setReading(true)}>{isArabic ? 'اقرأ' : 'Read online'}</PrimaryAction>
                        <SecondaryAction icon={Download} href={post.pdfUrl} target="_blank" rel="noopener noreferrer">{isArabic ? 'تحميل' : 'Download'}</SecondaryAction>
                    </ActionPair>
                )}
            </DetailHeader>
            <InfoStrip facts={[{ icon: Calendar, label: formatDate(publishDate) }, { icon: Layers, label: post.researchType }]}>
                <LikeButton postId={post.id} initialLikes={post.likes || 0} collectionName={collectionName} />
                <ShareButton title={post.researchTitle} />
            </InfoStrip>
            <DetailBody
                main={<>
                    {post.abstract && (
                        <Panel title={isArabic ? 'الملخص' : 'Abstract'} dir={dir}>
                            <Prose text={post.abstract} dir={dir} />
                        </Panel>
                    )}
                    <Panel><CommentsSection postId={post.id} collectionName={collectionName} isArabic={isArabic} /></Panel>
                </>}
                side={
                    <Panel title={isArabic ? 'تفاصيل البحث' : 'Details'} icon={Layers} dir={dir}>
                        <dl className="text-[13px] divide-y divide-gray-100">
                            <div className="py-2.5 flex justify-between gap-3"><dt className="text-gray-400 font-bold">{isArabic ? 'تاريخ النشر' : 'Published'}</dt><dd className="font-bold text-brand-brown-dark">{formatDate(publishDate)}</dd></div>
                            <div className="py-2.5 flex justify-between gap-3"><dt className="text-gray-400 font-bold">{isArabic ? 'المؤلف' : 'Authors'}</dt><dd className="font-bold text-brand-brown-dark text-right">{post.authors || 'S. I. Tahir'}</dd></div>
                            {post.researchType && <div className="py-2.5 flex justify-between gap-3"><dt className="text-gray-400 font-bold">{isArabic ? 'النوع' : 'Type'}</dt><dd className="font-bold text-brand-gold">{post.researchType}</dd></div>}
                        </dl>
                        {post.doi && <a href={post.doi} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center justify-center gap-2 h-10 rounded-full bg-brand-sand text-[12.5px] font-bold text-brand-brown-dark hover:bg-brand-gold hover:text-white transition-colors"><LinkIcon className="w-4 h-4" /> DOI link</a>}
                    </Panel>
                }
            />
        </div>
    );
};
// ==========================================
// MAIN PAGE COMPONENT
// ==========================================
export default function BlogPostPage({ initial = null }) {
    const params = useParams();
    const router = useRouter();
    const id = params?.id;
    // `initial` is the post loaded on the server, so the full text is in the HTML search engines see.
    const [post, setPost] = useState(initial?.item || null);
    const [collectionName, setCollectionName] = useState(initial?.collection || 'articles');
    const [relatedPosts, setRelatedPosts] = useState([]); // For News
    const [loading, setLoading] = useState(!initial);

    useEffect(() => {
        const fetchPostData = async () => {
            if (!id) return;
            if (initial && initial.item?.id === id) {
                if (initial.collection === 'news') await loadRelatedNews();
                return;
            }
            setLoading(true);
            try {
                // 1. Try finding it in 'articles'
                let docRef = doc(db, "articles", id);
                let docSnap = await getDoc(docRef);
                let foundCollection = 'articles';

                // 2. If not found, try 'news'
                if (!docSnap.exists()) {
                    docRef = doc(db, "news", id);
                    docSnap = await getDoc(docRef);
                    foundCollection = 'news';
                }

                // 3. If not found, try 'research'
                if (!docSnap.exists()) {
                    docRef = doc(db, "research", id);
                    docSnap = await getDoc(docRef);
                    foundCollection = 'research';
                }

                if (docSnap.exists()) {
                    setCollectionName(foundCollection);
                    const postData = { id: docSnap.id, ...docSnap.data() };
                    setPost(postData);

                    // If it's News, fetch related news
                    if (foundCollection === 'news') await loadRelatedNews();
                } else {
                    setPost(null);
                }
            } catch (error) { 
                console.error("Error fetching post:", error); 
            } finally { 
                setLoading(false); 
            }
        };
        const loadRelatedNews = async () => {
            try {
                const qRelated = query(collection(db, "news"), where("status", "==", "Published"), orderBy("createdAt", "desc"), limit(4));
                const relatedSnap = await getDocs(qRelated);
                setRelatedPosts(relatedSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => p.id !== id).slice(0, 3));
            } catch (error) {
                console.error("Error fetching related news:", error);
            }
        };
        fetchPostData();
    }, [id, initial]);

    if (loading) return <Loader size="lg" className="h-screen bg-brand-sand" />;

    if (!post) return (
        <div className="min-h-screen bg-brand-sand flex flex-col items-center justify-center">
            <h1 className="font-agency text-[28px] text-brand-brown-dark mb-4 md:text-4xl">Post Not Found</h1>
            <Link href="/blogs" className="px-6 py-2 bg-brand-gold text-white rounded-xl font-bold">Return to Blogs</Link>
        </div>
    );

    return (
        <>
            <Header />
            <main>
                {collectionName === 'research' && <ResearchLayout post={post} collectionName={collectionName} />}
                {collectionName === 'news' && <NewsLayout post={post} collectionName={collectionName} relatedPosts={relatedPosts} />}
                {collectionName === 'articles' && <ArticleLayout post={post} collectionName={collectionName} />}
            </main>
            <Footer />
        </>
    );
}
