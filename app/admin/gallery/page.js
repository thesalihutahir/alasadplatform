"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
// Firebase
import { db, storage } from '@/lib/firebase';
import { collection, query, orderBy, doc, where } from 'firebase/firestore';
import { deleteDoc, addDoc, serverTimestamp, writeBatch } from '@/lib/adminWrites';
import { onSnapshot, getDocs } from '@/lib/adminReads';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { toJpeg } from '@/lib/imageJpeg';
// Global Modal Context
import { useModal } from '@/context/ModalContext';
import LogoReveal from '@/components/logo-reveal'; 

import { safeFileName } from '@/lib/adminUpload';
import CustomSelect from '@/components/CustomSelect';
import { AdminTitle, AdminButton, AdminToolbar, AdminRow, RowAction, GroupCard, AdminEmpty, AdminLoading, InfoSheet, fmtDate } from '@/components/admin/kit';
import { 
    PlusCircle, Search, Trash2, Image as ImageIcon, 
    Folder, FolderPlus, Loader2, X, Calendar, UploadCloud,
    Edit, Info, LayoutGrid, List, Filter, ArrowUpDown, ChevronDown, Check,
    FolderOpen, Maximize2
} from 'lucide-react';
import StatusBadge from '@/components/admin/StatusBadge';

export default function ManageGalleryPage() {
    const router = useRouter();
    const { showSuccess, showConfirm, showError } = useModal(); 

    const [activeTab, setActiveTab] = useState('photos'); 
    const [isLoading, setIsLoading] = useState(true);

    // Data State
    const [photos, setPhotos] = useState([]);
    const [albums, setAlbums] = useState([]);

    // Filter & Sort State
    const [searchTerm, setSearchTerm] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('All');

    // --- MODAL STATES ---
    const [isCreateAlbumOpen, setIsCreateAlbumOpen] = useState(false);
    const [selectedAlbum, setSelectedAlbum] = useState(null); // For Album Details Modal
    const [selectedPhoto, setSelectedPhoto] = useState(null);

    // --- CREATE ALBUM FORM STATE ---
    const [isCreatingAlbum, setIsCreatingAlbum] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [newAlbum, setNewAlbum] = useState({
        title: '',
        description: '',
        cover: ''
    });
    const [albumCoverFile, setAlbumCoverFile] = useState(null);
    const [coverPreview, setCoverPreview] = useState(null);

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

        const qPhotos = query(collection(db, "gallery_photos"), orderBy("createdAt", "desc"));
        const unsubPhotos = onSnapshot(qPhotos, (snapshot) => {
            setPhotos(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });

        const qAlbums = query(collection(db, "gallery_albums"), orderBy("createdAt", "desc"));
        const unsubAlbums = onSnapshot(qAlbums, (snapshot) => {
            setAlbums(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            setIsLoading(false);
        });

        return () => {
            unsubPhotos();
            unsubAlbums();
        };
    }, []);
// 2. PROCESS CONTENT
    const getProcessedContent = () => {
        const term = searchTerm.toLowerCase();
        let content = [];

        if (activeTab === 'photos') {
            content = photos.filter(photo => {
                const matchesSearch = 
                    (photo.name && photo.name.toLowerCase().includes(term)) || 
                    (photo.albumTitle && photo.albumTitle.toLowerCase().includes(term));
                return matchesSearch;
            });
        } else {
            // Albums
            const albumsWithCounts = albums.map(alb => ({
                ...alb,
                realCount: photos.filter(p => p.albumId === alb.id).length
            }));

            content = albumsWithCounts.filter(alb => {
                const matchesSearch = alb.title.toLowerCase().includes(term);
                return matchesSearch;
            });
        }
        return content;
    };

    const filteredContent = getProcessedContent();
    const totalItems = filteredContent.length;

    // 3. ACTIONS
    const handleDelete = (id, type) => {
        const message = type === 'album' 
            ? "Warning: Deleting this album will NOT delete the photos inside it (they will become 'uncategorized'). Continue?"
            : "Move this photo to the Trash? It leaves the public website immediately and can be restored for 30 days.";

        showConfirm({
            title: `Delete ${type === 'album' ? 'Album' : 'Photo'}?`,
            message: message,
            confirmText: "Yes, Delete",
            cancelText: "Cancel",
            type: 'danger', 
            onConfirm: async () => {
                try {
                    if (type === 'photo') await deleteDoc(doc(db, "gallery_photos", id));
                    else await deleteDoc(doc(db, "gallery_albums", id));

                    showSuccess({ title: "Deleted!", message: "Item deleted successfully.", confirmText: "Okay" });
                } catch (error) {
                    console.error("Error deleting:", error);
                    showError("Failed to delete.");
                }
            }
        });
    };

    // SPECIAL: Delete Entire Album + Photos
    const handleDeleteEntireAlbum = (targetAlbum) => {
        showConfirm({
            title: "Move ENTIRE Album to Trash?",
            message: `DANGER: This will move the album "${targetAlbum.title}" AND ALL ${targetAlbum.realCount} photos inside it to the Trash. Everything can be restored for 30 days.`,
            confirmText: "Yes, Delete Everything",
            cancelText: "Cancel",
            type: 'danger',
            onConfirm: async () => {
                try {
                    const q = query(collection(db, "gallery_photos"), where("albumId", "==", targetAlbum.id));
                    const snapshot = await getDocs(q);

                    const batch = writeBatch(db);
                    const albumRef = doc(db, "gallery_albums", targetAlbum.id);
                    batch.delete(albumRef);

                    snapshot.docs.forEach((doc) => {
                        batch.delete(doc.ref);
                    });

                    await batch.commit();

                    setSelectedAlbum(null);
                    showSuccess({ title: "Album Deleted", message: "The album and all its photos were deleted.", confirmText: "Done" });

                } catch (error) {
                    console.error("Error deleting album:", error);
                    showError("Failed to delete album.");
                }
            }
        });
    };

    const handleEdit = (id, type) => {
        router.push(type === 'album' ? `/admin/gallery/albums/edit/${id}` : `/admin/gallery/photos/edit/${id}`);
    };

    // Quick View Photo
    const handleQuickView = (item) => {
        showSuccess({
            title: "Photo Details",
            message: (
                <div className="text-left space-y-3 mt-2 text-sm">
                    <div className="relative w-full h-48 bg-gray-100 rounded-lg overflow-hidden mb-3">
                        <Image src={item.url} alt="View" fill className="object-contain" />
                    </div>
                    {item.name && (
                        <div dir={getDir(item.name)}>
                            <p className="text-xs font-bold text-gray-400 uppercase">Caption</p>
                            <p className="font-bold text-brand-brown-dark">{item.name}</p>
                        </div>
                    )}
                    <div>
                        <p className="text-xs font-bold text-gray-400 uppercase">Uploaded On</p>
                        <p className="font-medium">{formatUploadTime(item.createdAt)}</p>
                    </div>
                </div>
            ),
            confirmText: "Close"
        });
    };

    // --- CREATE ALBUM HANDLERS ---
    const handleCoverChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setAlbumCoverFile(file);
            setCoverPreview(URL.createObjectURL(file));
        }
    };

    const handleSaveAlbum = async (e) => {
        e.preventDefault();
        if (!newAlbum.title) { showError("Please enter title"); return; }

        setIsCreatingAlbum(true);
        try {
            let coverUrl = "/fallback.webp";
            if (albumCoverFile) {
                const jpgAlbumCoverFile = await toJpeg(albumCoverFile);
                const storageRef = ref(storage, `album_covers/${Date.now()}_${safeFileName(jpgAlbumCoverFile.name)}`);
                const uploadTask = uploadBytesResumable(storageRef, jpgAlbumCoverFile);
                uploadTask.on('state_changed', (snap) => setUploadProgress((snap.bytesTransferred / snap.totalBytes) * 100));
                await uploadTask;
                coverUrl = await getDownloadURL(uploadTask.snapshot.ref);
            }

            await addDoc(collection(db, "gallery_albums"), {
                ...newAlbum,
                cover: coverUrl,
                status: "Active",
                photoCount: 0,
                createdAt: serverTimestamp()
            });

            setIsCreateAlbumOpen(false);
            setNewAlbum({ title: '', description: '', cover: '' });
            setAlbumCoverFile(null);
            setCoverPreview(null);
            setUploadProgress(0);
            showSuccess({ title: "Album Created!", message: "New album added successfully.", confirmText: "Okay" });

        } catch (error) {
            console.error("Error creating album:", error);
            showError("Failed to create album.");
        } finally {
            setIsCreatingAlbum(false);
        }
    };
return (
        <div className="space-y-4 max-w-7xl mx-auto pb-12">
            <AdminTitle title="Photo Gallery" subtitle="Organise photos and albums. Tap any photo or album for details." count={totalItems}>
                <AdminButton href="/admin/gallery/albums/new" tone="light" icon={FolderPlus}>New album</AdminButton>
                <AdminButton href="/admin/gallery/new" icon={PlusCircle}>Upload photos</AdminButton>
            </AdminTitle>

            <AdminToolbar
                tabs={[{ id: 'photos', label: 'Photos', icon: ImageIcon, count: photos.length }, { id: 'albums', label: 'Albums', icon: FolderOpen, count: albums.length }]}
                activeTab={activeTab} onTab={(id) => { setActiveTab(id); setSearchTerm(''); }}
                search={searchTerm} onSearch={setSearchTerm} placeholder={activeTab === 'photos' ? 'Search captions or albums…' : 'Search albums…'} />

            {isLoading ? <AdminLoading /> : activeTab === 'photos' ? (
                filteredContent.length === 0 ? (
                    <AdminEmpty icon={ImageIcon} title="No photos found" text="Upload photos into an album.">
                        <AdminButton href="/admin/gallery/new" icon={PlusCircle}>Upload photos</AdminButton>
                    </AdminEmpty>
                ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                        {filteredContent.map((photo) => (
                            <button key={photo.id} type="button" onClick={() => setSelectedPhoto(photo)} aria-label={photo.name || 'Photo'}
                                className="ui-press group relative aspect-square rounded-2xl overflow-hidden bg-white">
                                <Image src={photo.url} alt="" fill sizes="(max-width:640px) 33vw, 180px" className="object-cover group-hover:scale-105 transition-transform duration-500" />
                                {photo.status && photo.status !== 'Published' && <span className="absolute left-1.5 top-1.5"><StatusBadge status={photo.status} /></span>}
                            </button>
                        ))}
                    </div>
                )
            ) : (
                filteredContent.length === 0 ? (
                    <AdminEmpty icon={FolderOpen} title="No albums found" text="Create an album, then upload photos into it.">
                        <AdminButton href="/admin/gallery/albums/new" icon={FolderPlus}>New album</AdminButton>
                    </AdminEmpty>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {filteredContent.map((album) => (
                            <GroupCard key={album.id} image={album.cover || '/fallback.webp'} title={album.title} kind={album.date || 'Album'} count={album.realCount} onOpen={() => setSelectedAlbum(album)} />
                        ))}
                    </div>
                )
            )}

            <InfoSheet open={!!selectedPhoto} onClose={() => setSelectedPhoto(null)} kicker="Photo" title={selectedPhoto?.name || 'Untitled photo'}
                chips={[selectedPhoto?.albumTitle, selectedPhoto?.status || 'Published']}
                facts={selectedPhoto ? [{ label: 'Album', value: selectedPhoto.albumTitle || 'None' }, { label: 'Uploaded', value: fmtDate(selectedPhoto.createdAt, true) }] : []}
                siteHref={selectedPhoto?.albumId ? `/media/gallery/albums/${selectedPhoto.albumId}` : undefined}
                actions={selectedPhoto ? [
                    { label: 'Full size', icon: Maximize2, href: selectedPhoto.url, external: true, tone: 'sand' },
                    { label: 'Edit', icon: Edit, tone: 'primary', onClick: () => handleEdit(selectedPhoto.id, 'photo') },
                    { label: 'Trash', icon: Trash2, tone: 'danger', onClick: () => { const id = selectedPhoto.id; setSelectedPhoto(null); handleDelete(id, 'photo'); } },
                ] : []}>
                {selectedPhoto && (
                    <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-white">
                        <Image src={selectedPhoto.url} alt="" fill sizes="600px" className="object-contain" />
                    </div>
                )}
            </InfoSheet>

            <InfoSheet open={!!selectedAlbum} onClose={() => setSelectedAlbum(null)} image={selectedAlbum?.cover || '/fallback.webp'} kicker="Album"
                title={selectedAlbum?.title} chips={[selectedAlbum && `${selectedAlbum.realCount} photos`, selectedAlbum?.date]}
                facts={selectedAlbum ? [{ label: 'Created', value: fmtDate(selectedAlbum.createdAt) }] : []}
                description={selectedAlbum?.description}
                siteHref={selectedAlbum ? `/media/gallery/albums/${selectedAlbum.id}` : undefined}
                actions={selectedAlbum ? [
                    { label: 'Add photos', icon: PlusCircle, href: '/admin/gallery/new', tone: 'sand' },
                    { label: 'Edit', icon: Edit, tone: 'primary', onClick: () => handleEdit(selectedAlbum.id, 'album') },
                    { label: 'Delete album', icon: Trash2, tone: 'danger', onClick: () => { const id = selectedAlbum.id; setSelectedAlbum(null); handleDelete(id, 'album'); } },
                    selectedAlbum.realCount > 0 && { label: 'Delete all', icon: Trash2, tone: 'danger', onClick: () => handleDeleteEntireAlbum(selectedAlbum) },
                ].filter(Boolean) : []}>
                {selectedAlbum && (
                    <div className="grid grid-cols-3 gap-1.5">
                        {photos.filter((p) => p.albumId === selectedAlbum.id).map((p) => (
                            <button key={p.id} type="button" onClick={() => { setSelectedAlbum(null); setSelectedPhoto(p); }} className="relative aspect-square rounded-xl overflow-hidden bg-white" aria-label={p.name || 'Photo'}>
                                <Image src={p.url} alt="" fill sizes="120px" className="object-cover" />
                            </button>
                        ))}
                        {photos.filter((p) => p.albumId === selectedAlbum.id).length === 0 && (
                            <p className="col-span-3 bg-white rounded-2xl px-4 py-6 text-center text-[13px] text-gray-400">No photos in this album yet.</p>
                        )}
                    </div>
                )}
            </InfoSheet>
        </div>
    );
}
