"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Loader from '@/components/Loader';
import WaveformAudioPlayer from '@/components/WaveformAudioPlayer';
import { DetailHeader, InfoStrip, LikeButton, ShareButton, DetailBody, Panel, RelatedRow, Prose } from '@/components/site/detail';
// Firebase
import { db } from '@/lib/firebase';
import { doc, updateDoc, increment, collection, query, where, orderBy, limit, addDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { getDoc, getDocs } from '@/lib/publicReads';
import {
    Play,
    Calendar,
    User,
    Download,
    Share2,
    Heart,
    MessageCircle,
    Send,
    Check,
    ListMusic,
    FileText,
    Headphones,
    ChevronDown,
    ChevronUp,
    ArrowLeft
} from 'lucide-react';
import { reportComment } from '@/lib/reportComment';

const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });
};

const getDir = (text) => {
    if (!text) return 'ltr';
    const arabicPattern = /[\u0600-\u06FF]/;
    return arabicPattern.test(text) ? 'rtl' : 'ltr';
};

const CommentsSection = ({ audioId, isArabic }) => {
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState('');
    const [authorName, setAuthorName] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        const q = query(collection(db, 'audios', audioId, 'comments'), orderBy('createdAtClient', 'desc'));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            setComments(snapshot.docs.map((docItem) => ({ id: docItem.id, ...docItem.data() })));
        });
        return () => unsubscribe();
    }, [audioId]);

    const handlePostComment = async (e) => {
        e.preventDefault();
        if (!newComment.trim() || !authorName.trim()) return;
        setIsSubmitting(true);
        try {
            const ref = await addDoc(collection(db, 'audios', audioId, 'comments'), {
                text: newComment,
                author: authorName,
                createdAt: serverTimestamp(),
                createdAtClient: Date.now()
            });
            reportComment('audios', audioId, ref);
            setNewComment('');
        } catch (error) {
            console.error('Error posting comment:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div dir={isArabic ? 'rtl' : 'ltr'} lang={(isArabic ? 'rtl' : 'ltr') === 'rtl' ? 'ar' : undefined}>
            <h3 className={`font-agency text-[21px] text-brand-brown-dark mb-3 flex items-center gap-2 md:text-2xl ${isArabic ? 'font-tajawal' : ''}`}>
                <MessageCircle className="w-5 h-5 text-brand-gold" /> {isArabic ? 'التعليقات' : 'Discussion'}
            </h3>

            <form onSubmit={handlePostComment} className="mb-6">
                <div className="flex flex-col gap-4 mb-4">
                    <input
                        type="text"
                        value={authorName}
                        onChange={(e) => setAuthorName(e.target.value)}
                        placeholder={isArabic ? 'الاسم' : 'Your Name'}
                        className={`w-full md:w-1/3 bg-brand-sand border border-transparent rounded-2xl px-4 py-3 focus:bg-white text-sm focus:outline-none focus:border-brand-gold/50 transition-colors ${isArabic ? 'font-arabic' : ''}`}
                        required
                    />
                    <textarea
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder={isArabic ? 'شارك برأيك...' : 'Join the conversation...'}
                        rows="4"
                        className={`w-full bg-brand-sand border border-transparent rounded-2xl px-4 py-3 focus:bg-white text-sm focus:outline-none focus:border-brand-gold/50 transition-colors resize-y min-h-[100px] ${isArabic ? 'font-arabic' : ''}`}
                        required
                    ></textarea>
                </div>
                <div className={`flex ${isArabic ? 'justify-start' : 'justify-end'}`}>
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="bg-brand-brown-dark text-white px-8 py-2.5 rounded-full font-bold text-xs uppercase tracking-wider hover:bg-brand-gold transition-colors flex items-center gap-2 disabled:opacity-50"
                    >
                        {isSubmitting ? 'Posting...' : <>{isArabic ? 'إرسال' : 'Post Comment'} <Send className={`w-3.5 h-3.5 ${isArabic ? 'rotate-180' : ''}`} /></>}
                    </button>
                </div>
            </form>

            <div className="space-y-6">
                {comments.length > 0 ? (
                    comments.map((comment) => (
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
                        <p className="text-gray-400 text-sm italic">{isArabic ? 'كن أول من يعلق!' : 'Be the first to share your thoughts.'}</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default function AudioPlayPage({ initial = null }) {
    const params = useParams();
    const router = useRouter();
    const id = params?.id;

    // `initial` is loaded on the server so the title and description are in the HTML for search engines.
    const [audio, setAudio] = useState(initial);
    const [relatedAudios, setRelatedAudios] = useState([]);
    const [seriesImage, setSeriesImage] = useState(null);
    const [seriesId, setSeriesId] = useState(null);
    const [loading, setLoading] = useState(!initial);

    const [isPlaying, setIsPlaying] = useState(false);
    const [expandedIds, setExpandedIds] = useState(new Set());

    useEffect(() => {
        const fetchAudioData = async () => {
            if (!id) return;
            try {
                const docRef = doc(db, 'audios', id);
                let data = null;
                if (initial && initial.id === id) {
                    data = initial;
                } else {
                    const docSnap = await getDoc(docRef);
                    if (docSnap.exists()) data = docSnap.data();
                }

                if (data) {
                    setAudio({ ...data, id });
                    try {
                        const playKey = `played_audio_${id}`;
                        if (typeof window !== 'undefined' && !window.sessionStorage.getItem(playKey)) {
                            window.sessionStorage.setItem(playKey, '1');
                            updateDoc(docRef, { plays: increment(1) }).catch(() => {});
                        }
                    } catch {
                        // counters are best-effort
                    }

                    if (data.series) {
                        const qSeries = query(collection(db, 'audio_series'), where('title', '==', data.series));
                        const seriesSnap = await getDocs(qSeries);
                        if (!seriesSnap.empty) {
                            setSeriesImage(seriesSnap.docs[0].data().cover);
                            setSeriesId(seriesSnap.docs[0].id);
                        }

                        const qRelated = query(
                            collection(db, 'audios'),
                            where('series', '==', data.series),
                            orderBy('date', 'desc'),
                            limit(5)
                        );
                        const relatedSnap = await getDocs(qRelated);
                        const related = relatedSnap.docs
                            .map((d) => ({ id: d.id, ...d.data() }))
                            .filter((audioItem) => audioItem.id !== id);
                        setRelatedAudios(related);
                    } else {
                        const qRelated = query(
                            collection(db, 'audios'),
                            where('category', '==', data.category),
                            orderBy('date', 'desc'),
                            limit(5)
                        );
                        const relatedSnap = await getDocs(qRelated);
                        const related = relatedSnap.docs
                            .map((d) => ({ id: d.id, ...d.data() }))
                            .filter((audioItem) => audioItem.id !== id);
                        setRelatedAudios(related);
                    }
                } else {
                    router.push('/media/audios');
                }
            } catch (error) {
                console.error('Error fetching audio:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchAudioData();
    }, [id, router, initial]);

    const buildForcedDownloadUrl = (url, filename) => {
  if (!url) return url;

  // Works for Firebase download URLs even if object metadata wasn't set for old uploads
  const disp = `attachment; filename="${filename || 'audio.mp3'}"`;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}response-content-disposition=${encodeURIComponent(disp)}`;
};

const handleDownload = async (e, audioUrl, filename) => {
  e.preventDefault();
  if (!audioUrl || !audio?.id) return;

  try {
    // Track downloads (non-blocking is fine, but awaiting keeps it clean)
    const docRef = doc(db, 'audios', audio.id);
    await updateDoc(docRef, { downloads: increment(1) });
  } catch (err) {
    console.error('Error incrementing downloads:', err);
  }

  const forcedUrl = buildForcedDownloadUrl(audioUrl, filename);
  window.location.href = forcedUrl;
};

    const toggleExpand = (e, audioId) => {
        e.preventDefault();
        e.stopPropagation();
        setExpandedIds((prev) => {
            const next = new Set(prev);
            if (next.has(audioId)) next.delete(audioId);
            else next.add(audioId);
            return next;
        });
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-brand-sand flex flex-col">
                <Header />
                <div className="flex-grow flex items-center justify-center">
                    <Loader size="lg" />
                </div>
                <Footer />
            </div>
        );
    }

    if (!audio) {
        return (
            <div className="min-h-screen bg-brand-sand flex flex-col">
                <Header />
                <div className="flex-grow flex flex-col items-center justify-center p-6 text-center md:p-10">
                    <h1 className="text-2xl font-bold text-gray-400">Audio Not Found</h1>
                    <Link href="/media/audios" className="mt-4 text-brand-gold hover:underline">Browse Audio Library</Link>
                </div>
                <Footer />
            </div>
        );
    }

    const isArabic = audio.category === 'Arabic';
    const dir = getDir(audio.title);
    const coverImage = seriesImage || audio.thumbnail || '/fallback.webp';

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow">
                <DetailHeader
                    backHref={seriesId ? `/media/audios/series/${seriesId}` : '/media/audios'} backLabel={seriesId ? 'Series' : 'Audios'}
                    cover={coverImage} coverShape="square"
                    chips={[audio.category, audio.series ? 'Series' : null]}
                    title={audio.title}
                    subtitle={audio.speaker || null}
                    meta={audio.series ? (seriesId ? <Link href={`/media/audios/series/${seriesId}`} className="hover:text-brand-gold">{audio.series}</Link> : audio.series) : null}
                >
                    <div className="max-w-xl mx-auto md:mx-0 rounded-2xl bg-white p-3 md:p-4 text-left" dir="ltr">
                        <WaveformAudioPlayer
                            id={audio.id}
                            src={audio.audioUrl}
                            title={audio.title}
                            artist={audio.speaker}
                            artwork={typeof coverImage === 'string' ? coverImage : undefined}
                            onPlayingChange={setIsPlaying}
                        />
                    </div>
                </DetailHeader>

                <InfoStrip facts={[
                    { icon: Calendar, label: formatDate(audio.date) },
                    { icon: FileText, label: audio.fileSize || audio.duration || '' },
                ]}>
                    <button type="button" onClick={(e) => handleDownload(e, audio.audioUrl, audio.fileName || `${audio.title}.mp3`)}
                        aria-label="Download MP3"
                        className="ui-press inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-brand-sand text-brand-brown-dark text-[12px] font-bold hover:bg-brand-gold hover:text-white transition-colors">
                        <Download className="w-4 h-4" /> MP3
                    </button>
                    <LikeButton col="audios" id={audio.id} initial={audio.likes || 0} storageKey={`liked_audio_${audio.id}`} />
                    <ShareButton title={audio.title} />
                </InfoStrip>

                <DetailBody
                    main={<>
                        <Panel title={isArabic ? 'حول الدرس' : 'About this lecture'} dir={dir}>
                            <Prose text={audio.description} dir={dir} fallback="No description provided for this audio track." />
                        </Panel>
                        <Panel><CommentsSection audioId={audio.id} isArabic={isArabic} /></Panel>
                    </>}
                    side={
                        <Panel title={audio.series ? 'More in this series' : 'Similar audios'} icon={ListMusic}
                            action={<Link href="/media/audios" className="text-[12px] font-bold text-gray-500 hover:text-brand-gold">See all</Link>}>
                            {relatedAudios.length > 0 ? (
                                <div className="space-y-1">
                                    {relatedAudios.map((item) => (
                                        <RelatedRow key={item.id} href={`/media/audios/play/${item.id}`} image={item.thumbnail || seriesImage || '/fallback.webp'} title={item.title} meta={formatDate(item.date)} />
                                    ))}
                                </div>
                            ) : (
                                <p className="text-center py-6 text-gray-400 text-sm"><ListMusic className="w-7 h-7 mx-auto mb-2 opacity-30" />No related tracks yet.</p>
                            )}
                        </Panel>
                    }
                />
            </main>

            <Footer />
        </div>
    );
}
