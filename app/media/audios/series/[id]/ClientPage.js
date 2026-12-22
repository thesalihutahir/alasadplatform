"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DetailHeader, ActionPair, PrimaryAction, SecondaryAction, Panel, Prose, ListToolbar, ItemRow, RowIconButton, EmptyState } from '@/components/site/detail';
import Loader from '@/components/Loader';
// Firebase Imports
import { db } from '@/lib/firebase';
import { doc, collection, query, where, orderBy, updateDoc, increment } from 'firebase/firestore';
import { getDoc, getDocs } from '@/lib/publicReads';
import {
    Play,
    Calendar,
    Search,
    ArrowLeft,
    Share2,
    ListMusic,
    Download,
    FileText,
    ArrowUpDown,
    X,
    ChevronDown,
    ChevronUp,
    ArrowUpRight,
    Check
} from 'lucide-react';

export default function ViewSeriesPage() {
    const params = useParams();
    const router = useRouter();
    const id = params?.id;

    const [series, setSeries] = useState(null);
    const [audios, setAudios] = useState([]);
    const [loading, setLoading] = useState(true);

    const [searchTerm, setSearchTerm] = useState('');
    const [sortOrder, setSortOrder] = useState('desc');
    const [sortAnimating, setSortAnimating] = useState(false);
    const [copied, setCopied] = useState(false);
    const [expandedIds, setExpandedIds] = useState(new Set());

    useEffect(() => {
        const fetchData = async () => {
            if (!id) return;
            try {
                const docRef = doc(db, 'audio_series', id);
                const docSnap = await getDoc(docRef);

                if (docSnap.exists()) {
                    const seriesData = { id: docSnap.id, ...docSnap.data() };
                    setSeries(seriesData);

                    const qAudios = query(
                        collection(db, 'audios'),
                        where('series', '==', seriesData.title),
                        orderBy('date', 'desc')
                    );

                    const audioSnap = await getDocs(qAudios);
                    const fetchedAudios = audioSnap.docs.map((audioDoc) => ({
                        id: audioDoc.id,
                        ...audioDoc.data()
                    }));

                    setAudios(fetchedAudios);
                } else {
                    console.error('Series not found');
                    router.push('/media/audios/series');
                }
            } catch (error) {
                console.error('Error fetching series data:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [id, router]);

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
    
const buildForcedDownloadUrl = (url, filename) => {
    if (!url) return url;
    const disp = `attachment; filename="${filename || 'audio.mp3'}"`;
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}response-content-disposition=${encodeURIComponent(disp)}`;
};

const handleDownload = async (e, audioItem) => {
    e.preventDefault();
    e.stopPropagation();
    if (!audioItem?.audioUrl || !audioItem?.id) return;

    try {
        const docRef = doc(db, 'audios', audioItem.id);
        await updateDoc(docRef, { downloads: increment(1) });
    } catch (err) {
        console.error('Error incrementing downloads:', err);
    }

    const filename = audioItem.fileName || `${audioItem.title || 'audio'}.mp3`;
    window.location.assign(buildForcedDownloadUrl(audioItem.audioUrl, filename));
};
    const toggleSortOrder = () => {
        setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
        setSortAnimating(true);
        setTimeout(() => setSortAnimating(false), 180);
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

    const handleShare = async () => {
        try {
            if (typeof window === 'undefined') return;
            const url = window.location.href;
            if (navigator.share) {
                await navigator.share({ title: series?.title || 'Audio Series', url });
                return;
            }
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch (error) {
            console.error('Share failed:', error);
        }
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

    if (!series) return null;

    const isArabic = series.category === 'Arabic';
    const dir = getDir(series.title);

    const filteredAudios = audios.filter((audio) => {
        const term = searchTerm.trim().toLowerCase();
        if (!term) return true;
        const title = (audio.title || '').toLowerCase();
        const description = (audio.description || '').toLowerCase();
        return title.includes(term) || description.includes(term);
    });

    const sortedAudios = [...filteredAudios].sort((a, b) => {
        const dateA = new Date(a.date || 0);
        const dateB = new Date(b.date || 0);
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });

    const oldestAudioSorted = [...audios].sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
    const oldestAudioId = oldestAudioSorted.length > 0 ? oldestAudioSorted[0].id : null;

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow">
                <DetailHeader
                    backHref="/media/audios/series" backLabel="Series"
                    cover={series.cover || '/fallback.webp'} coverShape="square"
                    chips={['Audio series', series.category]}
                    title={series.title}
                    subtitle={series.speaker || null}
                    meta={`${audios.length} tracks`}
                >
                    <ActionPair>
                        {oldestAudioId ? <PrimaryAction icon={Play} href={`/media/audios/play/${oldestAudioId}`}>Play all</PrimaryAction> : <span />}
                        <SecondaryAction icon={copied ? Check : Share2} onClick={handleShare}>{copied ? 'Copied' : 'Share'}</SecondaryAction>
                    </ActionPair>
                </DetailHeader>

                <div className="px-5 md:px-8 pt-5 md:pt-8 pb-10 md:pb-20">
                    <div className="max-w-5xl mx-auto">
                        {series.description && (
                            <Panel className="mb-4 md:mb-6" dir={getDir(series.description)}>
                                <Prose text={series.description} dir={getDir(series.description)} />
                            </Panel>
                        )}
                        <ListToolbar title="Tracks" icon={ListMusic} count={sortedAudios.length}
                            search={searchTerm} onSearch={setSearchTerm} placeholder={isArabic ? 'بحث...' : 'Search this series…'} rtl={isArabic}
                            sortDesc={sortOrder === 'desc'} onSort={() => setSortOrder((p) => (p === 'desc' ? 'asc' : 'desc'))} />
                        {sortedAudios.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-4">
                                {sortedAudios.map((item) => (
                                    <ItemRow key={item.id} href={`/media/audios/play/${item.id}`} image={item.thumbnail || series.cover || '/fallback.webp'} shape="square"
                                        title={item.title} meta={[formatDate(item.date), item.fileSize].filter(Boolean).join(' · ')} action={<RowIconButton icon={Download} label="Download audio" onClick={(e) => handleDownload(e, item)} />} />
                                ))}
                            </div>
                        ) : (
                            <EmptyState icon={ListMusic} title="Nothing found" text="Try another search, or check back later." />
                        )}
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}
