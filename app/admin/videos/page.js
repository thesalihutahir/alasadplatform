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
// Context
import { useModal } from '@/context/ModalContext';
import LogoReveal from '@/components/logo-reveal'; 

import StatusBadge from '@/components/admin/StatusBadge';
import CustomSelect from '@/components/CustomSelect';
import { AdminTitle, AdminButton, AdminToolbar, AdminList, AdminRow, RowAction, GroupCard, AdminEmpty, AdminLoading, InfoSheet, fmtDate } from '@/components/admin/kit';
import { AdminVideoPreview } from '@/components/admin/VideoFileField';
import CustomVideoPlayer from '@/components/CustomVideoPlayer';
import { 
    PlusCircle, Search, Edit, Trash2, PlayCircle, ListVideo, 
    LayoutList, Filter, X, ArrowUpDown, CalendarClock, 
    Info, ChevronRight, AlertTriangle, Eye, Video, 
    ChevronDown, Check, ChevronLeft
} from 'lucide-react';

export default function ManageVideosPage() {
    const router = useRouter();
    const { showSuccess, showConfirm, showError } = useModal(); 

    const [activeTab, setActiveTab] = useState('videos'); 
    const [isLoading, setIsLoading] = useState(true);

    // Data State
    const [videos, setVideos] = useState([]);
    const [playlists, setPlaylists] = useState([]);

    // Modal State
    const [selectedPlaylist, setSelectedPlaylist] = useState(null); 
    const [selectedVideo, setSelectedVideo] = useState(null); // For Quick View Modal

    // Filter & Sort State
    const [searchTerm, setSearchTerm] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('All');
    const [sortOrder, setSortOrder] = useState('desc'); 

    // Pagination State (Client-side simulation for filtered content is simpler and smoother for < 1000 items)
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 20;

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
        const qVideos = query(collection(db, "videos"), orderBy("createdAt", "desc"));
        const unsubVideos = onSnapshot(qVideos, (snapshot) => {
            setVideos(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });

        const qPlaylists = query(collection(db, "video_playlists"), orderBy("createdAt", "desc"));
        const unsubPlaylists = onSnapshot(qPlaylists, (snapshot) => {
            setPlaylists(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            setIsLoading(false);
        });

        return () => {
            unsubVideos();
            unsubPlaylists();
        };
    }, []);

    // 2. PROCESS CONTENT & PAGINATION
    const getProcessedContent = () => {
        const term = searchTerm.toLowerCase();
        let content = [];

        if (activeTab === 'videos') {
            content = videos.filter(video => {
                const matchesSearch = 
                    video.title.toLowerCase().includes(term) || 
                    (video.playlist && video.playlist.toLowerCase().includes(term));
                const matchesCategory = categoryFilter === 'All' || video.category === categoryFilter;
                return matchesSearch && matchesCategory;
            });
        } else {
            const playlistsWithCounts = playlists.map(pl => ({
                ...pl,
                realCount: videos.filter(v => v.playlist === pl.title).length
            }));
            content = playlistsWithCounts.filter(playlist => {
                const matchesSearch = playlist.title.toLowerCase().includes(term);
                const matchesCategory = categoryFilter === 'All' || playlist.category === categoryFilter;
                return matchesSearch && matchesCategory;
            });
        }

        const sorted = content.sort((a, b) => {
            const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt || 0);
            const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt || 0);
            return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
        });

        // Pagination Logic
        const indexOfLastItem = currentPage * itemsPerPage;
        const indexOfFirstItem = indexOfLastItem - itemsPerPage;
        const currentItems = sorted.slice(indexOfFirstItem, indexOfLastItem);
        const totalPages = Math.ceil(sorted.length / itemsPerPage);

        return { currentItems, totalPages, totalItems: sorted.length };
    };

    const { currentItems: filteredContent, totalPages, totalItems } = getProcessedContent();

    // Reset page on filter change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, categoryFilter, activeTab]);

    // 3. ACTIONS
    const handleDelete = (id, type) => {
        const message = type === 'playlist' 
            ? "Warning: Deleting this playlist will NOT delete the videos inside it (they will become 'Single Videos'). Continue?"
            : "Move this video to the Trash? It leaves the public website immediately and can be restored for 30 days.";

        showConfirm({
            title: `Delete ${type === 'playlist' ? 'Playlist' : 'Video'}?`,
            message: message,
            confirmText: "Yes, Delete",
            cancelText: "Cancel",
            type: 'danger', 
            onConfirm: async () => {
                try {
                    if (type === 'video') await deleteDoc(doc(db, "videos", id));
                    else {
                        await deleteDoc(doc(db, "video_playlists", id));
                        setSelectedPlaylist(null); 
                    }
                    if (selectedVideo) setSelectedVideo(null); // Close video modal if open
                    showSuccess({ title: "Deleted!", message: "Item deleted successfully.", confirmText: "Okay" });
                } catch (error) {
                    console.error("Error deleting:", error);
                    showError("Failed to delete.");
                }
            }
        });
    };

    const handleDeleteSeries = (playlist) => {
        showConfirm({
            title: "Move ENTIRE Series to Trash?",
            message: `DANGER: This will move the playlist "${playlist.title}" AND ALL ${playlist.realCount} videos inside it to the Trash. Everything can be restored for 30 days.`,
            confirmText: "Yes, Delete Everything",
            cancelText: "Cancel",
            type: 'danger',
            onConfirm: async () => {
                try {
                    const q = query(collection(db, "videos"), where("playlist", "==", playlist.title));
                    const snapshot = await getDocs(q);
                    const batch = writeBatch(db);
                    batch.delete(doc(db, "video_playlists", playlist.id));
                    snapshot.docs.forEach((doc) => batch.delete(doc.ref));
                    await batch.commit();
                    
                    setSelectedPlaylist(null); 
                    showSuccess({ title: "Series Deleted", message: "The playlist and all its videos were deleted.", confirmText: "Done" });

                } catch (error) {
                    console.error("Error deleting series:", error);
                    showError("Failed to delete series.");
                }
            }
        });
    };

    const handleEdit = (id, type) => {
        router.push(type === 'playlist' ? `/admin/videos/playlists/edit/${id}` : `/admin/videos/edit/${id}`);
    };

    // Filter Options
    const categoryOptions = [
        { value: "All", label: "All Categories" },
        { value: "English", label: "English" },
        { value: "Hausa", label: "Hausa" },
        { value: "Arabic", label: "Arabic" }
    ];
return (
        <div className="space-y-4 max-w-7xl mx-auto pb-12">
            <AdminTitle title="Video Library" subtitle="Manage YouTube videos and playlists. Tap any item for details." count={totalItems}>
                <AdminButton href="/admin/videos/playlists/new" tone="light" icon={LayoutList}>New playlist</AdminButton>
                <AdminButton href="/admin/videos/new" icon={PlusCircle}>Add video</AdminButton>
            </AdminTitle>

            <AdminToolbar
                tabs={[{ id: 'videos', label: 'Videos', icon: PlayCircle, count: videos.length }, { id: 'playlists', label: 'Playlists', icon: LayoutList, count: playlists.length }]}
                activeTab={activeTab} onTab={(id) => { setActiveTab(id); setSearchTerm(''); }}
                search={searchTerm} onSearch={setSearchTerm} placeholder="Search…"
                sortDesc={sortOrder === 'desc'} onSort={() => setSortOrder((x) => (x === 'desc' ? 'asc' : 'desc'))}>
                <div className="w-40"><CustomSelect options={categoryOptions} value={categoryFilter} onChange={setCategoryFilter} icon={Filter} placeholder="Language" /></div>
            </AdminToolbar>

            {isLoading ? <AdminLoading /> : activeTab === 'videos' ? (
                filteredContent.length === 0 ? (
                    <AdminEmpty icon={PlayCircle} title="Nothing found" text={searchTerm ? 'Try another search or language.' : 'Add the first one.'}>
                        {!searchTerm && <AdminButton href="/admin/videos/new" icon={PlusCircle}>Add video</AdminButton>}
                    </AdminEmpty>
                ) : (
                    <AdminList>
                        {filteredContent.map((it) => (
                            <AdminRow key={it.id} shape="wide" icon={PlayCircle} image={it.thumbnail || (it.videoId ? `https://i.ytimg.com/vi/${it.videoId}/mqdefault.jpg` : undefined)}
                                title={it.title} meta={[it.playlist, fmtDate(it.createdAt)].filter(Boolean).join(' · ')}
                                chips={[it.category]} status={it.status && it.status !== 'Published' ? <StatusBadge status={it.status} publishAt={it.publishAt} /> : null}
                                onOpen={() => setSelectedVideo(it)}
                                actions={<>
                                    <RowAction icon={Edit} label="Edit" onClick={() => handleEdit(it.id, 'video')} />
                                    <RowAction icon={Trash2} label="Move to trash" tone="danger" onClick={() => handleDelete(it.id, 'video')} />
                                </>} />
                        ))}
                    </AdminList>
                )
            ) : (
                filteredContent.length === 0 ? (
                    <AdminEmpty icon={LayoutList} title="Nothing found" text="Group related items together.">
                        <AdminButton href="/admin/videos/playlists/new" icon={LayoutList}>New playlist</AdminButton>
                    </AdminEmpty>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {filteredContent.map((g) => (
                            <GroupCard key={g.id} shape="wide" image={g.cover || '/fallback.webp'} title={g.title} kind={g.category} count={g.realCount} onOpen={() => setSelectedPlaylist(g)} />
                        ))}
                    </div>
                )
            )}

            {totalPages > 1 && (
                <div className="flex justify-center items-center gap-2">
                    <AdminButton tone="light" icon={ChevronLeft} onClick={() => setCurrentPage((n) => Math.max(n - 1, 1))} disabled={currentPage === 1}>Previous</AdminButton>
                    <span className="text-[12.5px] font-bold text-gray-500 px-2">Page {currentPage} of {totalPages}</span>
                    <AdminButton tone="light" onClick={() => setCurrentPage((n) => Math.min(n + 1, totalPages))} disabled={currentPage === totalPages}>Next</AdminButton>
                </div>
            )}

            <InfoSheet open={!!selectedVideo} onClose={() => setSelectedVideo(null)} shape="wide"
                image={selectedVideo && (selectedVideo.thumbnail || (selectedVideo.videoId ? `https://i.ytimg.com/vi/${selectedVideo.videoId}/mqdefault.jpg` : undefined))}
                kicker="Video" title={selectedVideo?.title} chips={[selectedVideo?.category, selectedVideo?.status || 'Published']}
                facts={selectedVideo ? [
                    { label: 'Playlist', value: selectedVideo.playlist || 'None' },
                    { label: 'Date', value: selectedVideo.date },
                    { label: 'Uploaded', value: fmtDate(selectedVideo.createdAt, true) },
                    { label: 'Views', value: selectedVideo.views },
                ] : []}
                description={selectedVideo?.description}
                siteHref={selectedVideo ? `/media/videos/${selectedVideo.id}` : undefined}
                actions={selectedVideo ? [
                    { label: 'Edit', icon: Edit, tone: 'primary', onClick: () => handleEdit(selectedVideo.id, 'video') },
                    { label: 'Trash', icon: Trash2, tone: 'danger', onClick: () => { const id = selectedVideo.id; setSelectedVideo(null); handleDelete(id, 'video'); } },
                ] : []}>
                {selectedVideo?.videoFile?.key ? <AdminVideoPreview file={selectedVideo.videoFile} poster={selectedVideo.thumbnail} /> : selectedVideo?.videoId && (
                    <div className="bg-black rounded-2xl overflow-hidden aspect-video">
                        <iframe src={`https://www.youtube-nocookie.com/embed/${selectedVideo.videoId}`} title={selectedVideo.title} className="w-full h-full" allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
                    </div>
                )}
            </InfoSheet>

            <InfoSheet open={!!selectedPlaylist} onClose={() => setSelectedPlaylist(null)} image={selectedPlaylist?.cover || '/fallback.webp'} shape="wide" kicker="Playlist"
                title={selectedPlaylist?.title} chips={[selectedPlaylist?.category, selectedPlaylist && `${selectedPlaylist.realCount} items`]}
                facts={selectedPlaylist ? [{ label: 'Created', value: fmtDate(selectedPlaylist.createdAt) }, { label: 'Host', value: selectedPlaylist.host }] : []}
                description={selectedPlaylist?.description}
                siteHref={selectedPlaylist ? `/media/videos/playlists/${selectedPlaylist.id}` : undefined}
                actions={selectedPlaylist ? [
                    { label: 'Edit', icon: Edit, tone: 'primary', onClick: () => handleEdit(selectedPlaylist.id, 'playlist') },
                    { label: 'Delete playlist', icon: Trash2, tone: 'danger', onClick: () => { const id = selectedPlaylist.id; setSelectedPlaylist(null); handleDelete(id, 'playlist'); } },
                    selectedPlaylist.realCount > 0 && { label: 'Delete all', icon: AlertTriangle, tone: 'danger', onClick: () => handleDeleteSeries(selectedPlaylist) },
                ].filter(Boolean) : []}>
                {selectedPlaylist && (
                    <div className="space-y-1.5">
                        <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">In this playlist</p>
                        {videos.filter((x) => x.playlist === selectedPlaylist.title).length === 0 ? (
                            <p className="bg-white rounded-2xl px-4 py-6 text-center text-[13px] text-gray-400">Nothing here yet.</p>
                        ) : videos.filter((x) => x.playlist === selectedPlaylist.title).map((x, idx) => (
                            <AdminRow key={x.id} shape="wide" icon={PlayCircle} index={idx + 1} image={x.thumbnail || (x.videoId ? `https://i.ytimg.com/vi/${x.videoId}/mqdefault.jpg` : undefined)} title={x.title} meta={fmtDate(x.createdAt)}
                                onOpen={() => { setSelectedPlaylist(null); setSelectedVideo(x); }}
                                actions={<RowAction icon={Edit} label="Edit" onClick={() => handleEdit(x.id, 'video')} />} />
                        ))}
                    </div>
                )}
            </InfoSheet>
        </div>
    );
}
