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
import { doc, collection, query, where, orderBy } from 'firebase/firestore';
import { getDoc, getDocs } from '@/lib/publicReads';
import {
    Play, Mic, Calendar, Search, ArrowLeft,
    Share2, Check, ListMusic, ChevronDown, ChevronUp, ArrowUpRight, ArrowUpDown, X, Headphones
} from 'lucide-react';

export default function ViewShowPage() {
    const params = useParams();
    const router = useRouter();
    const id = params?.id;

    const [show, setShow] = useState(null);
    const [episodes, setEpisodes] = useState([]);
    const [loading, setLoading] = useState(true);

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
                const showDocRef = doc(db, "podcast_shows", id);
                const showSnap = await getDoc(showDocRef);

                if (showSnap.exists()) {
                    const showData = { id: showSnap.id, ...showSnap.data() };
                    setShow(showData);

                    const qEpisodes = query(
                        collection(db, "podcasts"),
                        where("show", "==", showData.title),
                        orderBy("date", "desc")
                    );

                    const epSnapshot = await getDocs(qEpisodes);
                    const fetchedEpisodes = epSnapshot.docs.map((epDoc) => ({
                        id: epDoc.id,
                        ...epDoc.data()
                    }));

                    setEpisodes(fetchedEpisodes);
                } else {
                    console.error("Show not found");
                    router.push('/media/podcasts/shows');
                }
            } catch (error) {
                console.error("Error fetching show data:", error);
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

    const toggleExpand = (e, epId) => {
        e.preventDefault();
        e.stopPropagation();
        setExpandedIds((prev) => {
            const next = new Set(prev);
            if (next.has(epId)) next.delete(epId);
            else next.add(epId);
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
                    title: show?.title || 'Podcast Show',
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

    if (!show) return null;

    const isArabic = show.category === 'Arabic';
    const dir = getDir(show.title);

    const filteredEpisodes = episodes.filter((ep) => {
        const term = searchTerm.trim().toLowerCase();
        if (!term) return true;
        const t = (ep.title || "").toLowerCase();
        const d = (ep.description || "").toLowerCase();
        return t.includes(term) || d.includes(term);
    });

    const sortedEpisodes = [...filteredEpisodes].sort((a, b) => {
        const dateA = new Date(a.date || 0);
        const dateB = new Date(b.date || 0);
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });

    const visibleEpisodes = sortedEpisodes.slice(0, visibleCount);

    const oldestEpisodeSorted = [...episodes].sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
    const oldestEpisodeId = oldestEpisodeSorted.length > 0 ? oldestEpisodeSorted[0].id : null;

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow">
                <DetailHeader
                    backHref="/media/podcasts/shows" backLabel="Shows"
                    cover={show.cover || '/fallback.webp'} coverShape="square"
                    chips={['Podcast', show.category]}
                    title={show.title}
                    subtitle={show.host ? `Hosted by ${show.host}` : null}
                    meta={`${episodes.length} episodes`}
                >
                    <ActionPair>
                        {oldestEpisodeId ? <PrimaryAction icon={Play} href={`/media/podcasts/play/${oldestEpisodeId}`}>Play all</PrimaryAction> : <span />}
                        <SecondaryAction icon={copied ? Check : Share2} onClick={handleShare}>{copied ? 'Copied' : 'Share'}</SecondaryAction>
                    </ActionPair>
                </DetailHeader>

                <div className="px-5 md:px-8 pt-5 md:pt-8 pb-10 md:pb-20">
                    <div className="max-w-5xl mx-auto">
                        {show.description && (
                            <Panel className="mb-4 md:mb-6" dir={getDir(show.description)}>
                                <Prose text={show.description} dir={getDir(show.description)} />
                            </Panel>
                        )}
                        <ListToolbar title="Episodes" icon={Mic} count={sortedEpisodes.length}
                            search={searchTerm} onSearch={setSearchTerm} placeholder={isArabic ? 'بحث...' : 'Search this show…'} rtl={isArabic}
                            sortDesc={sortOrder === 'desc'} onSort={() => setSortOrder((p) => (p === 'desc' ? 'asc' : 'desc'))} />
                        {visibleEpisodes.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-4">
                                {visibleEpisodes.map((item) => (
                                    <ItemRow key={item.id} href={`/media/podcasts/play/${item.id}`} image={item.thumbnail || '/fallback.webp'} shape="wide"
                                        title={item.title} meta={[formatDate(item.date), item.fileSize].filter(Boolean).join(' · ')} />
                                ))}
                            </div>
                        ) : (
                            <EmptyState icon={Mic} title="Nothing found" text="Try another search, or check back later." />
                        )}
                        {visibleCount < sortedEpisodes.length && (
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
