"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Loader from '@/components/Loader';
// Imported Custom Player (Reused for consistent look)
import CustomVideoPlayer from '@/components/CustomVideoPlayer';
import { VideoHeader, InfoStrip, LikeButton, ShareButton, DetailBody, Panel, RelatedRow, Prose } from '@/components/site/detail';
// Firebase
import { db } from '@/lib/firebase';
import { doc, updateDoc, increment, collection, query, where, orderBy, limit, addDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { getDoc, getDocs } from '@/lib/publicReads';

// FIX: Use Storage metadata for file size (reliable with Firebase downloadURL)
import { getStorage, ref as storageRef, getMetadata } from 'firebase/storage';

import { 
    Play, Calendar, Clock, Download, Share2, Heart, 
    MessageCircle, Send, Check, ArrowLeft, Mic, ListMusic, Headphones, ChevronUp, ChevronDown, Film, ListVideo
} from 'lucide-react';
import { reportComment } from '@/lib/reportComment';

// --- HELPER: Date Formatter ---
const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });
};

const getDir = (text) => {
    if (!text) return 'ltr';
    const arabicPattern = /[\u0600-\u06FF]/;
    return arabicPattern.test(text) ? 'rtl' : 'ltr';
};

// --- FIX: File size helpers (more reliable than HEAD on Firebase downloadURLs) ---
const formatBytes = (bytes) => {
    if (!bytes || isNaN(bytes)) return '';
    const mb = bytes / (1024 * 1024);
    if (mb >= 1) return `${mb.toFixed(1)} MB`;
    const kb = bytes / 1024;
    return `${kb.toFixed(0)} KB`;
};

const parseStoragePathFromFirebaseDownloadUrl = (url) => {
    // Typical format:
    // https://firebasestorage.googleapis.com/v0/b/<bucket>/o/<ENCODED_PATH>?alt=media&token=...
    if (!url) return null;
    const marker = '/o/';
    const i = url.indexOf(marker);
    if (i === -1) return null;
    const after = url.substring(i + marker.length);
    const encodedPath = after.split('?')[0];
    if (!encodedPath) return null;
    try {
        return decodeURIComponent(encodedPath);
    } catch {
        return null;
    }
};

// --- COMPONENT: Social Share (Updated for Native Share) ---
const CommentsSection = ({ postId, isArabic }) => {
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState('');
    const [authorName, setAuthorName] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        // FIX: Order by createdAtClient so new comments show instantly and reliably
        const q = query(collection(db, "podcasts", postId, "comments"), orderBy("createdAtClient", "desc"));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });
        return () => unsubscribe();
    }, [postId]);

    const handlePostComment = async (e) => {
        e.preventDefault();
        if (!newComment.trim() || !authorName.trim()) return;
        setIsSubmitting(true);
        try {
            // FIX: Add createdAtClient for immediate ordering, keep serverTimestamp too
            const ref = await addDoc(collection(db, "podcasts", postId, "comments"), { 
                text: newComment, 
                author: authorName, 
                createdAt: serverTimestamp(),
                createdAtClient: Date.now()
            });
            reportComment("podcasts", postId, ref);
            setNewComment('');
        } catch (error) { console.error("Error posting comment:", error); } 
        finally { setIsSubmitting(false); }
    };

    return (
        <div dir={isArabic ? 'rtl' : 'ltr'} lang={(isArabic ? 'rtl' : 'ltr') === 'rtl' ? 'ar' : undefined}>
            <h3 className={`font-agency text-[21px] text-brand-brown-dark mb-3 flex items-center gap-2 md:text-2xl ${isArabic ? 'font-tajawal' : ''}`}>
                <MessageCircle className="w-5 h-5 text-brand-gold" /> {isArabic ? 'التعليقات' : 'Discussion'}
            </h3>

            {/* Comment Form */}
            <form onSubmit={handlePostComment} className="mb-6">
                <div className="flex flex-col gap-4 mb-4">
                    <input 
                        type="text" 
                        value={authorName} 
                        onChange={(e) => setAuthorName(e.target.value)} 
                        placeholder={isArabic ? "الاسم" : "Your Name"} 
                        className={`w-full md:w-1/3 bg-brand-sand border border-transparent rounded-2xl px-4 py-3 focus:bg-white text-sm focus:outline-none focus:border-brand-gold/50 transition-colors ${isArabic ? 'font-arabic' : ''}`} 
                        required 
                    />
                    <textarea 
                        value={newComment} 
                        onChange={(e) => setNewComment(e.target.value)} 
                        placeholder={isArabic ? "شارك برأيك..." : "Join the conversation..."} 
                        rows="4"
                        className={`w-full bg-brand-sand border border-transparent rounded-2xl px-4 py-3 focus:bg-white text-sm focus:outline-none focus:border-brand-gold/50 transition-colors resize-y min-h-[100px] ${isArabic ? 'font-arabic' : ''}`} 
                        required
                    ></textarea>
                </div>
                <div className={`flex ${isArabic ? 'justify-start' : 'justify-end'}`}>
                    <button type="submit" disabled={isSubmitting} className="bg-brand-brown-dark text-white px-8 py-2.5 rounded-full font-bold text-xs uppercase tracking-wider hover:bg-brand-gold transition-colors flex items-center gap-2 disabled:opacity-50">
                        {isSubmitting ? 'Posting...' : <>{isArabic ? 'إرسال' : 'Post Comment'} <Send className={`w-3.5 h-3.5 ${isArabic ? 'rotate-180' : ''}`} /></>}
                    </button>
                </div>
            </form>

            {/* Comments List */}
            <div className="space-y-6">
                {comments.length > 0 ? (
                    comments.map(comment => (
                        <div key={comment.id} className="flex gap-4">
                            <div className="w-10 h-10 rounded-full bg-brand-gold/10 border border-brand-gold/20 flex items-center justify-center text-brand-gold font-bold text-sm flex-shrink-0 uppercase">
                                {comment.author.charAt(0)}
                            </div>
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="font-bold text-brand-brown-dark text-sm">{comment.author}</span>
                                </div>
                                <p className={`text-gray-600 text-sm leading-relaxed ${isArabic ? 'font-arabic' : 'font-lato'}`}>{comment.text}</p>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="text-center py-8 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                        <p className="text-gray-400 text-sm italic">{isArabic ? "كن أول من يعلق!" : "Be the first to share your thoughts."}</p>
                    </div>
                )}
            </div>
        </div>
    );
};
// ==========================================
// MAIN PAGE COMPONENT
// ==========================================
export default function PodcastPlayPage({ initial = null }) {
    const params = useParams();
    const router = useRouter();
    const id = params?.id;

    const [episode, setEpisode] = useState(initial); // loaded on the server for search engines
    const [relatedEpisodes, setRelatedEpisodes] = useState([]);
    const [nextEpisode, setNextEpisode] = useState(null);
    const [playlistId, setPlaylistId] = useState(null); 
    const [loading, setLoading] = useState(!initial);
    const [fileSize, setFileSize] = useState(''); // Holds computed audio file size

    const [expandedIds, setExpandedIds] = useState(new Set());

    useEffect(() => {
        const fetchEpisodeData = async () => {
            if (!id) return;
            try {
                // 1. Get Episode
                const docRef = doc(db, "podcasts", id);
                const docSnap = (initial && initial.id === id) ? { id, exists: () => true, data: () => initial } : await getDoc(docRef);

                if (docSnap.exists()) {
                    const data = docSnap.data();
                    setEpisode({ id: docSnap.id, ...data });

                    // FIX: Get audio file size via Firebase Storage metadata (reliable)
                    if (data.audioUrl) {
                        try {
                            const storagePath = parseStoragePathFromFirebaseDownloadUrl(data.audioUrl);
                            if (storagePath) {
                                const storage = getStorage();
                                const fileRef = storageRef(storage, storagePath);
                                const meta = await getMetadata(fileRef);
                                if (meta && typeof meta.size === 'number') {
                                    setFileSize(formatBytes(meta.size));
                                }
                            }
                        } catch {
                            // silent fallback
                        }
                    }

                    // 2. Increment Plays
                    try {
                        const playKey = `played_podcast_${id}`;
                        if (typeof window !== 'undefined' && !window.sessionStorage.getItem(playKey)) {
                            window.sessionStorage.setItem(playKey, '1');
                            updateDoc(docRef, { plays: increment(1) }).catch(() => {});
                        }
                    } catch {
                        // counters are best-effort
                    }

                    // 3. Fetch Related
                    const podcastsRef = collection(db, "podcasts");
                    let q;

                    if (data.show) {
                        // FIX: Query correct collection (podcast_shows), so playlistId is set and link renders
                        try {
                            const plQ = query(collection(db, "podcast_shows"), where("title", "==", data.show), limit(1));
                            const plSnap = await getDocs(plQ);
                            if (!plSnap.empty) {
                                setPlaylistId(plSnap.docs[0].id);
                            } else if (data.playlistId) {
                                setPlaylistId(data.playlistId); 
                            }
                        } catch (e) {
                            console.error("Error fetching podcast playlist ID:", e);
                        }

                        q = query(podcastsRef, where("show", "==", data.show));
                        const snap = await getDocs(q);
                        let showEpisodes = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                        showEpisodes.sort((a, b) => new Date(a.date) - new Date(b.date));
                        const currentIndex = showEpisodes.findIndex(v => v.id === id);

                        if (currentIndex !== -1 && currentIndex < showEpisodes.length - 1) {
                            setNextEpisode(showEpisodes[currentIndex + 1]); 
                        } else {
                            setNextEpisode(null); 
                        }
                        setRelatedEpisodes(showEpisodes.filter(v => v.id !== id).slice(0, 4));
                    } else {
                        q = query(podcastsRef, where("category", "==", data.category), orderBy("createdAt", "desc"), limit(5));
                        const snap = await getDocs(q);
                        const related = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(v => v.id !== id);
                        setRelatedEpisodes(related);
                    }
                } else {
                    router.push('/media/podcasts');
                }
            } catch (error) {
                console.error("Error fetching episode:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchEpisodeData();
    }, [id, router, initial]);

    // UPDATED: Direct Download Logic via Proxy
    const handleDownload = (e, audioUrl, title) => {
        e.preventDefault();
        if (!audioUrl) return;
        const proxyUrl = `/api/download?url=${encodeURIComponent(audioUrl)}&name=${encodeURIComponent(title || 'episode')}`;
        window.location.assign(proxyUrl);
    };

    const toggleExpand = (e, epId) => {
        e.preventDefault(); 
        e.stopPropagation();
        setExpandedIds(prev => {
            const next = new Set(prev);
            if (next.has(epId)) next.delete(epId);
            else next.add(epId);
            return next;
        });
    };

    if (loading) return <div className="min-h-screen flex flex-col bg-brand-sand"><Header /><div className="flex-grow flex items-center justify-center"><Loader size="lg" /></div><Footer /></div>;
    if (!episode) return <div className="min-h-screen flex flex-col bg-brand-sand"><Header /><div className="flex-grow flex flex-col items-center justify-center text-center p-6"><h2 className="text-2xl font-bold text-gray-400">Podcast Not Found</h2><Link href="/media/podcasts" className="mt-4 text-brand-gold hover:underline">Return to Library</Link></div><Footer /></div>;

    const isArabic = episode.category === 'Arabic';
    const dir = getDir(episode.title);
    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow">
                <VideoHeader
                    backHref={playlistId ? `/media/podcasts/shows/${playlistId}` : '/media/podcasts'} backLabel={playlistId ? 'Show' : 'Podcasts'}
                    backdrop={episode.thumbnail || '/fallback.webp'}
                    chips={[episode.category, episode.show ? 'Podcast' : null]}
                    title={episode.title} size={episode.videoFile}
                    meta={episode.show ? (playlistId ? <Link href={`/media/podcasts/shows/${playlistId}`} className="hover:text-brand-gold">{episode.show}</Link> : episode.show) : null}>
                    <CustomVideoPlayer src={episode.videoFile?.key ? `/api/video/podcasts/${episode.id}` : undefined} videoId={episode.videoId} thumbnail={episode.thumbnail} title={episode.title} size={episode.videoFile}
                        next={nextEpisode ? { href: `/media/podcasts/play/${nextEpisode.id}`, title: nextEpisode.title, image: nextEpisode.thumbnail } : null} />
                </VideoHeader>

                <InfoStrip facts={[
                    { icon: Calendar, label: formatDate(episode.date) },
                    { icon: Mic, label: episode.audioUrl ? ['Audio version', fileSize].filter(Boolean).join(' · ') : '' },
                ]}>
                    {episode.videoFile?.key && (
                        <a href={`/api/video/podcasts/${episode.id}?download=1`} aria-label="Download video"
                            className="ui-press inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-brand-sand text-brand-brown-dark text-[12px] font-bold hover:bg-brand-gold hover:text-white transition-colors">
                            <Download className="w-4 h-4" /> Video{episode.videoFile.size ? ` · ${Math.max(1, Math.round(episode.videoFile.size / 1048576))} MB` : ''}
                        </a>
                    )}
                    {episode.audioUrl && (
                        <button type="button" onClick={(e) => handleDownload(e, episode.audioUrl, `${episode.title}.mp3`)} aria-label="Download MP3"
                            className="ui-press inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-brand-sand text-brand-brown-dark text-[12px] font-bold hover:bg-brand-gold hover:text-white transition-colors">
                            <Download className="w-4 h-4" /> MP3
                        </button>
                    )}
                    <LikeButton col="podcasts" id={episode.id} initial={episode.likes || 0} storageKey={`liked_podcast_${episode.id}`} />
                    <ShareButton title={episode.title} />
                </InfoStrip>

                <DetailBody
                    main={<>
                        {nextEpisode && (
                            <Panel title="Up next" icon={Film}>
                                <RelatedRow href={`/media/podcasts/play/${nextEpisode.id}`} image={nextEpisode.thumbnail || '/fallback.webp'} shape="wide" title={nextEpisode.title} meta={nextEpisode.show || episode.category} />
                            </Panel>
                        )}
                        <Panel title={dir === 'rtl' ? 'الوصف' : 'About this episode'} dir={dir}>
                            <Prose text={episode.description} dir={dir} fallback="No description provided for this episode." />
                        </Panel>
                        <Panel><CommentsSection postId={episode.id} isArabic={isArabic} /></Panel>
                    </>}
                    side={
                        <Panel title={episode.show ? 'More from this show' : 'Related episodes'} icon={ListVideo}
                            action={<Link href="/media/podcasts" className="text-[12px] font-bold text-gray-500 hover:text-brand-gold">See all</Link>}>
                            {relatedEpisodes.length > 0 ? (
                                <div className="space-y-1">
                                    {relatedEpisodes.map((item) => (
                                        <RelatedRow key={item.id} href={`/media/podcasts/play/${item.id}`} image={item.thumbnail || '/fallback.webp'} shape="wide" title={item.title} meta={formatDate(item.date)} />
                                    ))}
                                </div>
                            ) : (
                                <p className="text-center py-6 text-gray-400 text-sm"><Mic className="w-7 h-7 mx-auto mb-2 opacity-30" />No related episodes yet.</p>
                            )}
                        </Panel>
                    }
                />
            </main>

            <Footer />
        </div>
    );
}
