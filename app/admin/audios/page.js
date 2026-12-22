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
// Custom Loader
import LogoReveal from '@/components/logo-reveal'; 

import StatusBadge from '@/components/admin/StatusBadge';
import CustomSelect from '@/components/CustomSelect';
import { AdminTitle, AdminButton, AdminToolbar, AdminList, AdminRow, RowAction, GroupCard, AdminEmpty, AdminLoading, InfoSheet, fmtDate } from '@/components/admin/kit';
import { 
    PlusCircle, Search, Edit, Trash2, Play, Music, Download, 
    ListMusic, Loader2, Filter, X, ArrowUpDown, CalendarClock, 
    Info, ChevronRight, AlertTriangle, ChevronDown, Check
} from 'lucide-react';

export default function ManageAudiosPage() {
    const router = useRouter();
    const { showSuccess, showConfirm, showError } = useModal(); 

    const [activeTab, setActiveTab] = useState('audios'); 
    const [isLoading, setIsLoading] = useState(true);

    // Data State
    const [audios, setAudios] = useState([]);
    const [series, setSeries] = useState([]);

    // Modal State
    const [selectedSeries, setSelectedSeries] = useState(null);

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

    // 1. FETCH DATA
    useEffect(() => {
        setIsLoading(true);

        const qAudios = query(collection(db, "audios"), orderBy("createdAt", "desc"));
        const unsubAudios = onSnapshot(qAudios, (snapshot) => {
            setAudios(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });

        const qSeries = query(collection(db, "audio_series"), orderBy("createdAt", "desc"));
        const unsubSeries = onSnapshot(qSeries, (snapshot) => {
            setSeries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            setIsLoading(false);
        });

        return () => {
            unsubAudios();
            unsubSeries();
        };
    }, []);

    // 2. PROCESS CONTENT
    const getProcessedContent = () => {
        const term = searchTerm.toLowerCase();
        let content = [];

        if (activeTab === 'audios') {
            content = audios.filter(audio => {
                const matchesSearch = 
                    audio.title.toLowerCase().includes(term) || 
                    (audio.series && audio.series.toLowerCase().includes(term));
                const matchesCategory = categoryFilter === 'All' || audio.category === categoryFilter;
                return matchesSearch && matchesCategory;
            });
        } else {
            const seriesWithCounts = series.map(s => ({
                ...s,
                realCount: audios.filter(a => a.series === s.title).length
            }));
            content = seriesWithCounts.filter(s => {
                const matchesSearch = s.title.toLowerCase().includes(term);
                const matchesCategory = categoryFilter === 'All' || s.category === categoryFilter;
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
        const message = type === 'series' 
            ? "Warning: Deleting this series will NOT delete the audio tracks inside it. They will become 'Single Tracks'. Continue?"
            : "Move this audio track to the Trash? It leaves the public website immediately and can be restored for 30 days.";

        showConfirm({
            title: `Delete ${type === 'series' ? 'Series' : 'Audio'}?`,
            message: message,
            confirmText: "Yes, Delete",
            cancelText: "Cancel",
            type: 'danger', 
            onConfirm: async () => {
                try {
                    if (type === 'audio') await deleteDoc(doc(db, "audios", id));
                    else {
                        await deleteDoc(doc(db, "audio_series", id));
                        setSelectedSeries(null); // Close modal if open
                    }
                    
                    showSuccess({ title: "Deleted!", message: "Item deleted successfully.", confirmText: "Okay" });
                } catch (error) {
                    console.error("Error deleting:", error);
                    showError("Failed to delete.");
                }
            }
        });
    };

    // SPECIAL: Delete Entire Series
    const handleDeleteSeries = (targetSeries) => {
        showConfirm({
            title: "Move ENTIRE Series to Trash?",
            message: `DANGER: This will move the series "${targetSeries.title}" AND ALL ${targetSeries.realCount} audio tracks inside it to the Trash. Everything can be restored for 30 days.`,
            confirmText: "Yes, Delete Everything",
            cancelText: "Cancel",
            type: 'danger',
            onConfirm: async () => {
                try {
                    const q = query(collection(db, "audios"), where("series", "==", targetSeries.title));
                    const snapshot = await getDocs(q);

                    const batch = writeBatch(db);
                    const seriesRef = doc(db, "audio_series", targetSeries.id);
                    batch.delete(seriesRef);

                    snapshot.docs.forEach((doc) => {
                        batch.delete(doc.ref);
                    });

                    await batch.commit();
                    
                    setSelectedSeries(null);
                    showSuccess({ title: "Series Deleted", message: "The series and all its tracks were deleted.", confirmText: "Done" });

                } catch (error) {
                    console.error("Error deleting series:", error);
                    showError("Failed to delete series.");
                }
            }
        });
    };

    const handleEdit = (id, type) => {
        router.push(type === 'series' ? `/admin/audios/series/edit/${id}` : `/admin/audios/edit/${id}`);
    };

    const [viewAudio, setViewAudio] = useState(null);
    const handleQuickView = (item) => setViewAudio(item);

    const categoryOptions = [
        { value: "All", label: "All Categories" },
        { value: "English", label: "English" },
        { value: "Hausa", label: "Hausa" },
        { value: "Arabic", label: "Arabic" }
    ];
return (
        <div className="space-y-4 max-w-7xl mx-auto pb-12">
            <AdminTitle title="Audio Library" subtitle="Upload and manage lectures, sermons and series. Tap any item for details." count={totalItems}>
                <AdminButton href="/admin/audios/series/new" tone="light" icon={ListMusic}>New series</AdminButton>
                <AdminButton href="/admin/audios/new" icon={PlusCircle}>Upload audio</AdminButton>
            </AdminTitle>

            <AdminToolbar
                tabs={[{ id: 'audios', label: 'Tracks', icon: Music, count: audios.length }, { id: 'series', label: 'Series', icon: ListMusic, count: series.length }]}
                activeTab={activeTab} onTab={(id) => { setActiveTab(id); setSearchTerm(''); }}
                search={searchTerm} onSearch={setSearchTerm} placeholder={activeTab === 'audios' ? 'Search tracks or series…' : 'Search series…'}
                sortDesc={sortOrder === 'desc'} onSort={() => setSortOrder((p) => (p === 'desc' ? 'asc' : 'desc'))}>
                <div className="w-40"><CustomSelect options={categoryOptions} value={categoryFilter} onChange={setCategoryFilter} icon={Filter} placeholder="Language" /></div>
            </AdminToolbar>

            {isLoading ? <AdminLoading /> : activeTab === 'audios' ? (
                filteredContent.length === 0 ? (
                    <AdminEmpty icon={Music} title="No tracks found" text={searchTerm ? 'Try another search or language.' : 'Upload your first audio.'}>
                        {!searchTerm && <AdminButton href="/admin/audios/new" icon={PlusCircle}>Upload audio</AdminButton>}
                    </AdminEmpty>
                ) : (
                    <AdminList>
                        {filteredContent.map((audio) => (
                            <AdminRow key={audio.id} icon={Music} image={series.find((x) => x.title === audio.series)?.cover}
                                title={audio.title} meta={[audio.speaker, audio.series].filter(Boolean).join(' · ') || fmtDate(audio.createdAt)}
                                chips={[audio.category]} status={audio.status && audio.status !== 'Published' ? <StatusBadge status={audio.status} publishAt={audio.publishAt} /> : null}
                                onOpen={() => setViewAudio(audio)}
                                actions={<>
                                    <RowAction icon={Edit} label="Edit" onClick={() => handleEdit(audio.id, 'audio')} />
                                    <RowAction icon={Trash2} label="Move to trash" tone="danger" onClick={() => handleDelete(audio.id, 'audio')} />
                                </>} />
                        ))}
                    </AdminList>
                )
            ) : (
                filteredContent.length === 0 ? (
                    <AdminEmpty icon={ListMusic} title="No series found" text="Group related tracks into a series.">
                        <AdminButton href="/admin/audios/series/new" icon={ListMusic}>New series</AdminButton>
                    </AdminEmpty>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {filteredContent.map((s) => (
                            <GroupCard key={s.id} image={s.cover || '/fallback.webp'} title={s.title} kind={s.category} count={s.realCount} onOpen={() => setSelectedSeries(s)} />
                        ))}
                    </div>
                )
            )}

            {/* Audio details */}
            <InfoSheet open={!!viewAudio} onClose={() => setViewAudio(null)}
                image={viewAudio && series.find((x) => x.title === viewAudio.series)?.cover} kicker="Audio" title={viewAudio?.title}
                chips={[viewAudio?.category, viewAudio?.status || 'Published']}
                facts={viewAudio ? [
                    { label: 'Speaker', value: viewAudio.speaker },
                    { label: 'Series', value: viewAudio.series || 'Single track' },
                    { label: 'Recorded', value: viewAudio.date },
                    { label: 'Uploaded', value: fmtDate(viewAudio.createdAt, true) },
                    { label: 'File size', value: viewAudio.fileSize },
                    { label: 'Plays', value: viewAudio.plays },
                ] : []}
                description={viewAudio?.description}
                siteHref={viewAudio ? `/media/audios/play/${viewAudio.id}` : undefined}
                actions={viewAudio ? [
                    viewAudio.audioUrl && { label: 'Download', icon: Download, href: viewAudio.audioUrl, download: true, tone: 'sand' },
                    { label: 'Edit', icon: Edit, tone: 'primary', onClick: () => handleEdit(viewAudio.id, 'audio') },
                    { label: 'Trash', icon: Trash2, tone: 'danger', onClick: () => { const id = viewAudio.id; setViewAudio(null); handleDelete(id, 'audio'); } },
                ].filter(Boolean) : []}>
                {viewAudio?.audioUrl && (
                    <div className="bg-white rounded-2xl p-3"><audio controls preload="none" src={viewAudio.audioUrl} className="w-full h-10" /></div>
                )}
            </InfoSheet>

            {/* Series details with its tracks */}
            <InfoSheet open={!!selectedSeries} onClose={() => setSelectedSeries(null)} image={selectedSeries?.cover || '/fallback.webp'} kicker="Audio series"
                title={selectedSeries?.title} chips={[selectedSeries?.category, selectedSeries && `${selectedSeries.realCount} tracks`]}
                facts={selectedSeries ? [{ label: 'Created', value: fmtDate(selectedSeries.createdAt) }, { label: 'Speaker', value: selectedSeries.speaker }] : []}
                description={selectedSeries?.description}
                siteHref={selectedSeries ? `/media/audios/series/${selectedSeries.id}` : undefined}
                actions={selectedSeries ? [
                    { label: 'Edit', icon: Edit, tone: 'primary', onClick: () => handleEdit(selectedSeries.id, 'series') },
                    { label: 'Delete series', icon: Trash2, tone: 'danger', onClick: () => handleDelete(selectedSeries.id, 'series') },
                    selectedSeries.realCount > 0 && { label: 'Delete all', icon: AlertTriangle, tone: 'danger', onClick: () => handleDeleteSeries(selectedSeries) },
                ].filter(Boolean) : []}>
                {selectedSeries && (
                    <div className="space-y-1.5">
                        <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">Tracks</p>
                        {audios.filter((a) => a.series === selectedSeries.title).length === 0 ? (
                            <p className="bg-white rounded-2xl px-4 py-6 text-center text-[13px] text-gray-400">No tracks in this series yet.</p>
                        ) : audios.filter((a) => a.series === selectedSeries.title).map((track, idx) => (
                            <AdminRow key={track.id} icon={Music} index={idx + 1} title={track.title} meta={fmtDate(track.createdAt)}
                                onOpen={() => { setSelectedSeries(null); setViewAudio(track); }}
                                actions={<RowAction icon={Edit} label="Edit" onClick={() => handleEdit(track.id, 'audio')} />} />
                        ))}
                    </div>
                )}
            </InfoSheet>
        </div>
    );
}
