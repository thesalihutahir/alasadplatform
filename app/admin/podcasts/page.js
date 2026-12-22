"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
// Firebase
import { db } from '@/lib/firebase';
import { collection, query, orderBy, doc, where } from 'firebase/firestore';
import { deleteDoc, writeBatch } from '@/lib/adminWrites';
import { onSnapshot, getDocs } from '@/lib/adminReads';
// Global Modal Context
import { useModal } from '@/context/ModalContext';
import LogoReveal from '@/components/logo-reveal'; 

import StatusBadge from '@/components/admin/StatusBadge';
import CustomSelect from '@/components/CustomSelect';
import { AdminTitle, AdminButton, AdminToolbar, AdminList, AdminRow, RowAction, GroupCard, AdminEmpty, AdminLoading, InfoSheet, fmtDate } from '@/components/admin/kit';
import { AdminVideoPreview } from '@/components/admin/VideoFileField';
import { 
    PlusCircle, Search, Edit, Trash2, Mic, LayoutGrid, 
    List, Loader2, Filter, X, ArrowUpDown, CalendarClock, Info,
    ChevronDown, Check
} from 'lucide-react';

export default function ManagePodcastsPage() {
    const router = useRouter();
    const { showSuccess, showConfirm, showError } = useModal(); 

    const [activeTab, setActiveTab] = useState('episodes'); 
    const [isLoading, setIsLoading] = useState(true);

    // Data State
    const [episodes, setEpisodes] = useState([]);
    const [shows, setShows] = useState([]);
    const [selectedEpisode, setSelectedEpisode] = useState(null);
    const [selectedShow, setSelectedShow] = useState(null);

    // Filter & Sort State
    const [searchTerm, setSearchTerm] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('All');
    const [sortOrder, setSortOrder] = useState('desc'); 

    // Helper: Auto-Detect Arabic
    const getDir = (text) => {
        if (!text) return 'ltr';
        const arabicPattern = /[\u0600-\u06FF]/;
        return arabicPattern.test(text) ? 'rtl' : 'ltr';
    };

    // Helper: Format Date
    const formatUploadTime = (timestamp) => {
        if (!timestamp) return <span className="text-gray-300 italic">Processing...</span>;
        const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
        return new Intl.DateTimeFormat('en-NG', {
            day: 'numeric', month: 'short', year: 'numeric',
            hour: 'numeric', minute: 'numeric', hour12: true
        }).format(date).replace(',', '').replace(' at', ' •');
    };

    // 1. FETCH DATA (Real-time)
    useEffect(() => {
        setIsLoading(true);

        const qEpisodes = query(collection(db, "podcasts"), orderBy("createdAt", "desc"));
        const unsubEpisodes = onSnapshot(qEpisodes, (snapshot) => {
            setEpisodes(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });

        const qShows = query(collection(db, "podcast_shows"), orderBy("createdAt", "desc"));
        const unsubShows = onSnapshot(qShows, (snapshot) => {
            setShows(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            setIsLoading(false);
        });

        return () => {
            unsubEpisodes();
            unsubShows();
        };
    }, []);

    // 2. PROCESS CONTENT
    const getProcessedContent = () => {
        const term = searchTerm.toLowerCase();
        let content = [];

        if (activeTab === 'episodes') {
            content = episodes.filter(ep => {
                const matchesSearch = ep.title.toLowerCase().includes(term) || (ep.show && ep.show.toLowerCase().includes(term));
                const matchesCategory = categoryFilter === 'All' || ep.category === categoryFilter;
                return matchesSearch && matchesCategory;
            });
        } else {
            // Shows
            const showsWithCounts = shows.map(show => ({
                ...show,
                realCount: episodes.filter(ep => ep.show === show.title).length
            }));

            content = showsWithCounts.filter(show => {
                const matchesSearch = show.title.toLowerCase().includes(term) || show.host.toLowerCase().includes(term);
                const matchesCategory = categoryFilter === 'All' || show.category === categoryFilter;
                return matchesSearch && matchesCategory;
            });
        }

        return content.sort((a, b) => {
            const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt || 0);
            const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt || 0);
            return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
        });
    };

    const filteredContent = getProcessedContent();
    const totalItems = filteredContent.length;

    // 3. ACTIONS
    const handleDelete = (id, type) => {
        const message = type === 'show' 
            ? "Warning: Deleting this show will NOT delete the episodes inside it. They will become orphaned. Continue?"
            : "Move this episode to the Trash? It leaves the public website immediately and can be restored for 30 days.";

        showConfirm({
            title: `Delete ${type === 'show' ? 'Show' : 'Episode'}?`,
            message: message,
            confirmText: "Yes, Delete",
            cancelText: "Cancel",
            type: 'danger',
            onConfirm: async () => {
                try {
                    if (type === 'episode') await deleteDoc(doc(db, "podcasts", id));
                    else await deleteDoc(doc(db, "podcast_shows", id));

                    showSuccess({ title: "Deleted!", message: "Item deleted successfully.", confirmText: "Okay" });
                } catch (error) {
                    console.error("Error deleting:", error);
                    showError("Failed to delete.");
                }
            }
        });
    };

    const handleEdit = (id, type) => {
        router.push(type === 'show' ? `/admin/podcasts/shows/edit/${id}` : `/admin/podcasts/edit/${id}`);
    };

    // Quick View Modal
    const handleQuickView = (item) => {
        showSuccess({
            title: "Quick Info",
            message: (
                <div className="text-left space-y-3 mt-2 text-sm">
                    <div dir={getDir(item.title)}>
                        <p className="text-xs font-bold text-gray-400 uppercase">Title</p>
                        <p className="font-bold text-brand-brown-dark">{item.title}</p>
                    </div>
                    {item.show && (
                        <div>
                            <p className="text-xs font-bold text-gray-400 uppercase">Show</p>
                            <p className="font-medium">{item.show}</p>
                        </div>
                    )}
                    <div>
                        <p className="text-xs font-bold text-gray-400 uppercase">Published On</p>
                        <p className="font-medium">{formatUploadTime(item.createdAt)}</p>
                    </div>
                </div>
            ),
            confirmText: "Close"
        });
    };

    const categoryOptions = [
        { value: "All", label: "All Categories" },
        { value: "English", label: "English" },
        { value: "Hausa", label: "Hausa" },
        { value: "Arabic", label: "Arabic" }
    ];
return (
        <div className="space-y-4 max-w-7xl mx-auto pb-12">
            <AdminTitle title="Podcasts" subtitle="Manage podcast episodes and shows. Tap any item for details." count={totalItems}>
                <AdminButton href="/admin/podcasts/shows/new" tone="light" icon={LayoutGrid}>New show</AdminButton>
                <AdminButton href="/admin/podcasts/new" icon={PlusCircle}>Add episode</AdminButton>
            </AdminTitle>

            <AdminToolbar
                tabs={[{ id: 'episodes', label: 'Episodes', icon: Mic, count: episodes.length }, { id: 'shows', label: 'Shows', icon: LayoutGrid, count: shows.length }]}
                activeTab={activeTab} onTab={(id) => { setActiveTab(id); setSearchTerm(''); }}
                search={searchTerm} onSearch={setSearchTerm} placeholder="Search…"
                sortDesc={sortOrder === 'desc'} onSort={() => setSortOrder((x) => (x === 'desc' ? 'asc' : 'desc'))}>
                <div className="w-40"><CustomSelect options={categoryOptions} value={categoryFilter} onChange={setCategoryFilter} icon={Filter} placeholder="Language" /></div>
            </AdminToolbar>

            {isLoading ? <AdminLoading /> : activeTab === 'episodes' ? (
                filteredContent.length === 0 ? (
                    <AdminEmpty icon={Mic} title="Nothing found" text={searchTerm ? 'Try another search or language.' : 'Add the first one.'}>
                        {!searchTerm && <AdminButton href="/admin/podcasts/new" icon={PlusCircle}>Add episode</AdminButton>}
                    </AdminEmpty>
                ) : (
                    <AdminList>
                        {filteredContent.map((it) => (
                            <AdminRow key={it.id} shape="wide" icon={Mic} image={it.thumbnail || (it.videoId ? `https://i.ytimg.com/vi/${it.videoId}/mqdefault.jpg` : undefined)}
                                title={it.title} meta={[it.show, fmtDate(it.createdAt)].filter(Boolean).join(' · ')}
                                chips={[it.category]} status={it.status && it.status !== 'Published' ? <StatusBadge status={it.status} publishAt={it.publishAt} /> : null}
                                onOpen={() => setSelectedEpisode(it)}
                                actions={<>
                                    <RowAction icon={Edit} label="Edit" onClick={() => handleEdit(it.id, 'episode')} />
                                    <RowAction icon={Trash2} label="Move to trash" tone="danger" onClick={() => handleDelete(it.id, 'episode')} />
                                </>} />
                        ))}
                    </AdminList>
                )
            ) : (
                filteredContent.length === 0 ? (
                    <AdminEmpty icon={LayoutGrid} title="Nothing found" text="Group related items together.">
                        <AdminButton href="/admin/podcasts/shows/new" icon={LayoutGrid}>New show</AdminButton>
                    </AdminEmpty>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {filteredContent.map((g) => (
                            <GroupCard key={g.id} shape="square" image={g.cover || '/fallback.webp'} title={g.title} kind={g.category} count={g.realCount} onOpen={() => setSelectedShow(g)} />
                        ))}
                    </div>
                )
            )}


            <InfoSheet open={!!selectedEpisode} onClose={() => setSelectedEpisode(null)} shape="wide"
                image={selectedEpisode && (selectedEpisode.thumbnail || (selectedEpisode.videoId ? `https://i.ytimg.com/vi/${selectedEpisode.videoId}/mqdefault.jpg` : undefined))}
                kicker="Podcast episode" title={selectedEpisode?.title} chips={[selectedEpisode?.category, selectedEpisode?.status || 'Published']}
                facts={selectedEpisode ? [
                    { label: 'Show', value: selectedEpisode.show || 'None' },
                    { label: 'Date', value: selectedEpisode.date },
                    { label: 'Uploaded', value: fmtDate(selectedEpisode.createdAt, true) },
                    { label: 'Views', value: selectedEpisode.views },
                ] : []}
                description={selectedEpisode?.description}
                siteHref={selectedEpisode ? `/media/podcasts/play/${selectedEpisode.id}` : undefined}
                actions={selectedEpisode ? [
                    { label: 'Edit', icon: Edit, tone: 'primary', onClick: () => handleEdit(selectedEpisode.id, 'episode') },
                    { label: 'Trash', icon: Trash2, tone: 'danger', onClick: () => { const id = selectedEpisode.id; setSelectedEpisode(null); handleDelete(id, 'episode'); } },
                ] : []}>
                {selectedEpisode?.videoFile?.key ? <AdminVideoPreview file={selectedEpisode.videoFile} poster={selectedEpisode.thumbnail} /> : selectedEpisode?.videoId && (
                    <div className="bg-black rounded-2xl overflow-hidden aspect-video">
                        <iframe src={`https://www.youtube-nocookie.com/embed/${selectedEpisode.videoId}`} title={selectedEpisode.title} className="w-full h-full" allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
                    </div>
                )}
            </InfoSheet>

            <InfoSheet open={!!selectedShow} onClose={() => setSelectedShow(null)} image={selectedShow?.cover || '/fallback.webp'} shape="square" kicker="Show"
                title={selectedShow?.title} chips={[selectedShow?.category, selectedShow && `${selectedShow.realCount} items`]}
                facts={selectedShow ? [{ label: 'Created', value: fmtDate(selectedShow.createdAt) }, { label: 'Host', value: selectedShow.host }] : []}
                description={selectedShow?.description}
                siteHref={selectedShow ? `/media/podcasts/shows/${selectedShow.id}` : undefined}
                actions={selectedShow ? [
                    { label: 'Edit', icon: Edit, tone: 'primary', onClick: () => handleEdit(selectedShow.id, 'show') },
                    { label: 'Delete show', icon: Trash2, tone: 'danger', onClick: () => { const id = selectedShow.id; setSelectedShow(null); handleDelete(id, 'show'); } },
                ].filter(Boolean) : []}>
                {selectedShow && (
                    <div className="space-y-1.5">
                        <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">In this show</p>
                        {episodes.filter((x) => x.show === selectedShow.title).length === 0 ? (
                            <p className="bg-white rounded-2xl px-4 py-6 text-center text-[13px] text-gray-400">Nothing here yet.</p>
                        ) : episodes.filter((x) => x.show === selectedShow.title).map((x, idx) => (
                            <AdminRow key={x.id} shape="wide" icon={Mic} index={idx + 1} image={x.thumbnail || (x.videoId ? `https://i.ytimg.com/vi/${x.videoId}/mqdefault.jpg` : undefined)} title={x.title} meta={fmtDate(x.createdAt)}
                                onOpen={() => { setSelectedShow(null); setSelectedEpisode(x); }}
                                actions={<RowAction icon={Edit} label="Edit" onClick={() => handleEdit(x.id, 'episode')} />} />
                        ))}
                    </div>
                )}
            </InfoSheet>
        </div>
    );
}
