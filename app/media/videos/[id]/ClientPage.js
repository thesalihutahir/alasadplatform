"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Loader from '@/components/Loader';
// Imported Custom Player
import CustomVideoPlayer, { fmtTime } from '@/components/CustomVideoPlayer';
import { VideoHeader, InfoStrip, LikeButton, DetailBody, Panel, RelatedRow, Prose } from '@/components/site/detail';
import Comments from '@/components/site/Comments';
// Firebase
import { db } from '@/lib/firebase';
import { doc, collection, query, where, orderBy, limit } from 'firebase/firestore';
import { getDoc, getDocs } from '@/lib/publicReads';
import { Play, Calendar, Share2, ListVideo, ArrowRight, ChevronDown, ChevronUp, Film, Download, Clock } from 'lucide-react';
import { useModal } from '@/context/ModalContext';

export default function WatchVideoPage({ initial = null }) {
    const { showSuccess } = useModal();
    const { id } = useParams();
    const [video, setVideo] = useState(initial); // loaded on the server for search engines
    const [relatedVideos, setRelatedVideos] = useState([]);
    const [nextVideo, setNextVideo] = useState(null); 
    const [playlistId, setPlaylistId] = useState(null); // Added state to hold the playlist ID
    const [loading, setLoading] = useState(!initial);

    const [expandedIds, setExpandedIds] = useState(new Set());

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchVideoData = async () => {
            if (!id) return;
            if (!(initial && initial.id === id)) setLoading(true);

            try {
                const docRef = doc(db, "videos", id);
                const docSnap = (initial && initial.id === id) ? { id, exists: () => true, data: () => initial } : await getDoc(docRef);

                if (docSnap.exists()) {
                    const videoData = { id: docSnap.id, ...docSnap.data() };
                    setVideo(videoData);

                    const videosRef = collection(db, "videos");
                    let q;

                    if (videoData.playlist) {
                        // NEW: Fetch the playlist's document ID to make the link clickable
                        try {
                            const plQ = query(collection(db, "video_playlists"), where("title", "==", videoData.playlist), limit(1));
                            const plSnap = await getDocs(plQ);
                            if (!plSnap.empty) {
                                setPlaylistId(plSnap.docs[0].id);
                            } else if (videoData.playlistId) {
                                setPlaylistId(videoData.playlistId); // Fallback if saved on video
                            }
                        } catch (e) {
                            console.error("Error fetching playlist ID:", e);
                        }

                        q = query(videosRef, where("playlist", "==", videoData.playlist));
                        const snap = await getDocs(q);
                        let playlistVideos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                        playlistVideos.sort((a, b) => new Date(a.date) - new Date(b.date));
                        const currentIndex = playlistVideos.findIndex(v => v.id === id);

                        if (currentIndex !== -1 && currentIndex < playlistVideos.length - 1) {
                            setNextVideo(playlistVideos[currentIndex + 1]); 
                        } else {
                            setNextVideo(null); 
                        }
                        setRelatedVideos(playlistVideos.filter(v => v.id !== id).slice(0, 4));
                    } else {
                        q = query(videosRef, where("category", "==", videoData.category), orderBy("createdAt", "desc"), limit(5));
                        const snap = await getDocs(q);
                        const related = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(v => v.id !== id);
                        setRelatedVideos(related);
                    }
                }
            } catch (error) {
                console.error("Error fetching video:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchVideoData();
    }, [id, initial]);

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

    const handleShare = () => {
        if (navigator.share) {
            navigator.share({ title: video?.title, url: window.location.href }).catch(console.error);
        } else {
            showSuccess({ title: 'Link copied', message: 'The share link is on your clipboard.', confirmText: 'OK' });
            navigator.clipboard.writeText(window.location.href);
        }
    };

    const toggleExpand = (e, id) => {
        e.preventDefault(); 
        e.stopPropagation();
        setExpandedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    if (loading) return <div className="min-h-screen flex flex-col bg-brand-sand"><Header /><div className="flex-grow flex items-center justify-center"><Loader size="lg" /></div><Footer /></div>;
    if (!video) return <div className="min-h-screen flex flex-col bg-brand-sand"><Header /><div className="flex-grow flex flex-col items-center justify-center text-center p-6"><h2 className="text-2xl font-bold text-gray-400">Video Not Found</h2><Link href="/media/videos" className="mt-4 text-brand-gold hover:underline">Return to Library</Link></div><Footer /></div>;

    const dir = getDir(video.title);
    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow">
                {/* Video pages lead with the player: people come to watch, so the player takes the place of the cover. */}
                <VideoHeader
                    backHref={playlistId ? `/media/videos/playlists/${playlistId}` : '/media/videos'} backLabel={playlistId ? 'Playlist' : 'Videos'}
                    backdrop={video.thumbnail || '/fallback.webp'}
                    chips={[video.category, video.playlist ? 'Series' : null]}
                    title={video.title} size={video.videoFile}
                    meta={video.playlist ? (playlistId ? <Link href={`/media/videos/playlists/${playlistId}`} className="hover:text-brand-gold">{video.playlist}</Link> : video.playlist) : null}>
                    <CustomVideoPlayer src={video.videoFile?.key ? `/api/video/videos/${video.id}` : undefined} videoId={video.videoId} thumbnail={video.thumbnail} title={video.title} size={video.videoFile}
                        next={nextVideo ? { href: `/media/videos/${nextVideo.id}`, title: nextVideo.title, image: nextVideo.thumbnail } : null} />
                </VideoHeader>

                <InfoStrip facts={[{ icon: Calendar, label: formatDate(video.date) }, { icon: Clock, label: video.videoFile?.duration ? fmtTime(video.videoFile.duration) : '' }]}>
                    <LikeButton col="videos" id={video.id} initial={video.likes || 0} storageKey={`liked_video_${video.id}`} />
                    {video.videoFile?.key && (
                        <a href={`/api/video/videos/${video.id}?download=1`} aria-label="Download video"
                            className="ui-press inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-brand-sand text-brand-brown-dark text-[12px] font-bold hover:bg-brand-gold hover:text-white transition-colors">
                            <Download className="w-4 h-4" /> Download{video.videoFile.size ? ` · ${Math.max(1, Math.round(video.videoFile.size / 1048576))} MB` : ''}
                        </a>
                    )}
                    <button type="button" onClick={handleShare} className="ui-press inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-brand-brown-dark text-white text-[12px] font-bold hover:bg-brand-gold transition-colors">
                        <Share2 className="w-4 h-4" /> Share
                    </button>
                </InfoStrip>

                <DetailBody
                    main={<>
                        {nextVideo && (
                            <Panel title="Up next" icon={Film}>
                                <RelatedRow href={`/media/videos/${nextVideo.id}`} image={nextVideo.thumbnail || '/fallback.webp'} shape="wide" title={nextVideo.title} meta={nextVideo.playlist || video.category} />
                            </Panel>
                        )}
                        <Panel title={dir === 'rtl' ? 'الوصف' : 'About this video'} dir={dir}>
                            <Prose text={video.description} dir={dir} fallback="No description provided for this video." />
                        </Panel>
                        <Panel><Comments col="videos" postId={video.id} isArabic={dir === 'rtl'} /></Panel>
                    </>}
                    side={
                        <Panel title={video.playlist ? 'More in this series' : 'Related videos'} icon={ListVideo}
                            action={<Link href="/media/videos" className="text-[12px] font-bold text-gray-500 hover:text-brand-gold">See all</Link>}>
                            {relatedVideos.length > 0 ? (
                                <div className="space-y-1">
                                    {relatedVideos.map((item) => (
                                        <RelatedRow key={item.id} href={`/media/videos/${item.id}`} image={item.thumbnail || '/fallback.webp'} shape="wide" title={item.title} meta={formatDate(item.date)} />
                                    ))}
                                </div>
                            ) : (
                                <p className="text-center py-6 text-gray-400 text-sm"><Play className="w-7 h-7 mx-auto mb-2 opacity-30" />No related videos yet.</p>
                            )}
                        </Panel>
                    }
                />
            </main>

            <Footer />
        </div>
    );
}
