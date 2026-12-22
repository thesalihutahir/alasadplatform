"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DetailHeader, ActionPair, PrimaryAction, SecondaryAction, Panel, Prose, ListToolbar, ItemRow, RowIconButton, EmptyState } from '@/components/site/detail';
import Loader from '@/components/Loader';
// Firebase
import { db } from '@/lib/firebase';
import { doc, collection, query, where, orderBy } from 'firebase/firestore';
import { getDoc, getDocs } from '@/lib/publicReads';
import { Play, Calendar, ListVideo, ArrowLeft, Film, ChevronDown, ChevronUp, ArrowUpRight, ArrowUpDown, Search, Share2, Check, X } from 'lucide-react';

export default function PlaylistViewPage() {
    const { id } = useParams();
    const [playlist, setPlaylist] = useState(null);
    const [videos, setVideos] = useState([]);
    const [loading, setLoading] = useState(true);

    // Search, sort, pagination, share and expand
    const [searchTerm, setSearchTerm] = useState('');
    const [sortOrder, setSortOrder] = useState('desc');
    const [visibleCount, setVisibleCount] = useState(10);
    const [expandedIds, setExpandedIds] = useState(new Set());
    const [copied, setCopied] = useState(false);
    const [sortAnimating, setSortAnimating] = useState(false);

    useEffect(() => {
        const fetchData = async () => {
            if (!id) return;
            try {
                const playlistRef = doc(db, "video_playlists", id);
                const playlistSnap = await getDoc(playlistRef);

                if (playlistSnap.exists()) {
                    const plData = playlistSnap.data();
                    setPlaylist({ id: playlistSnap.id, ...plData });

                    const q = query(
                        collection(db, "videos"),
                        where("playlist", "==", plData.title),
                        orderBy("createdAt", "desc")
                    );

                    const videoSnaps = await getDocs(q);
                    const fetchedVideos = videoSnaps.docs.map((videoDoc) => ({
                        id: videoDoc.id,
                        ...videoDoc.data()
                    }));

                    setVideos(fetchedVideos);
                }
            } catch (error) {
                console.error("Error fetching playlist data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [id]);

    const formatDate = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '';
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const getDir = (text) => {
        if (!text) return 'ltr';
        const arabicPattern = /[\u0600-\u06FF]/;
        return arabicPattern.test(text) ? 'rtl' : 'ltr';
    };

    const toggleExpand = (e, videoId) => {
        e.preventDefault();
        e.stopPropagation();
        setExpandedIds((prev) => {
            const next = new Set(prev);
            if (next.has(videoId)) next.delete(videoId);
            else next.add(videoId);
            return next;
        });
    };

    const toggleSortOrder = () => {
        setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
        setSortAnimating(true);
        setTimeout(() => setSortAnimating(false), 180);
    };

    const handleShare = async () => {
        try {
            if (typeof window === 'undefined') return;
            const url = window.location.href;
            if (navigator.share) {
                await navigator.share({
                    title: playlist?.title || 'Video Playlist',
                    url
                });
                return;
            }

            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch (e) {
            console.error("Share failed:", e);
        }
    };

    if (loading) return (
        <div className="min-h-screen bg-brand-sand flex flex-col">
            <Header />
            <div className="flex-grow flex items-center justify-center">
                <Loader size="lg" />
            </div>
            <Footer />
        </div>
    );

    if (!playlist) return (
        <div className="min-h-screen bg-brand-sand flex flex-col">
            <Header />
            <div className="flex-grow flex flex-col items-center justify-center p-6 text-center md:p-10">
                <ListVideo className="w-16 h-16 text-gray-200 mb-4" />
                <h1 className="text-2xl font-bold text-gray-400">Playlist Not Found</h1>
                <Link href="/media/videos/playlists" className="mt-4 text-brand-gold hover:underline">Browse all playlists</Link>
            </div>
            <Footer />
        </div>
    );

    const dir = getDir(playlist.title);
    const isArabic = playlist.category === 'Arabic';

    const filteredVideos = videos.filter((video) => {
        const term = searchTerm.trim().toLowerCase();
        if (!term) return true;
        const title = (video.title || '').toLowerCase();
        const description = (video.description || '').toLowerCase();
        return title.includes(term) || description.includes(term);
    });

    const sortedVideos = [...filteredVideos].sort((a, b) => {
        const dateA = new Date(a.date || 0);
        const dateB = new Date(b.date || 0);
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });

    const visibleVideos = sortedVideos.slice(0, visibleCount);

    const oldestVideoSorted = [...videos].sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
    const oldestVideoId = oldestVideoSorted.length > 0 ? oldestVideoSorted[0].id : null;

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow">
                <DetailHeader
                    backHref="/media/videos/playlists" backLabel="Playlists"
                    cover={playlist.cover || '/fallback.webp'} coverShape="square"
                    chips={['Video series', playlist.category]}
                    title={playlist.title}
                    subtitle={null}
                    meta={`${videos.length} videos`}
                >
                    <ActionPair>
                        {oldestVideoId ? <PrimaryAction icon={Play} href={`/media/videos/${oldestVideoId}`}>Play all</PrimaryAction> : <span />}
                        <SecondaryAction icon={copied ? Check : Share2} onClick={handleShare}>{copied ? 'Copied' : 'Share'}</SecondaryAction>
                    </ActionPair>
                </DetailHeader>

                <div className="px-5 md:px-8 pt-5 md:pt-8 pb-10 md:pb-20">
                    <div className="max-w-5xl mx-auto">
                        {playlist.description && (
                            <Panel className="mb-4 md:mb-6" dir={getDir(playlist.description)}>
                                <Prose text={playlist.description} dir={getDir(playlist.description)} />
                            </Panel>
                        )}
                        <ListToolbar title="Videos" icon={ListVideo} count={sortedVideos.length}
                            search={searchTerm} onSearch={setSearchTerm} placeholder={isArabic ? 'بحث...' : 'Search this playlist…'} rtl={isArabic}
                            sortDesc={sortOrder === 'desc'} onSort={() => setSortOrder((p) => (p === 'desc' ? 'asc' : 'desc'))} />
                        {visibleVideos.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-4">
                                {visibleVideos.map((item) => (
                                    <ItemRow key={item.id} href={`/media/videos/${item.id}`} image={item.thumbnail || '/fallback.webp'} shape="wide"
                                        title={item.title} meta={[formatDate(item.date), item.fileSize].filter(Boolean).join(' · ')} />
                                ))}
                            </div>
                        ) : (
                            <EmptyState icon={ListVideo} title="Nothing found" text="Try another search, or check back later." />
                        )}
                        {visibleCount < sortedVideos.length && (
                            <div className="text-center mt-4">
                                <button type="button" onClick={() => setVisibleCount((n) => n + 10)} className="ui-press h-11 px-6 rounded-full bg-white text-[13px] font-bold text-brand-brown-dark hover:text-brand-gold">Show more</button>
                            </div>
                        )}
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}
