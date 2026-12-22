"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DetailHeader, ActionPair, PrimaryAction, ShareOnDark, Panel, Prose, ListToolbar, EmptyState } from '@/components/site/detail';
import Loader from '@/components/Loader';
// Firebase Imports
import { db } from '@/lib/firebase';
import { doc, collection, query, where, orderBy } from 'firebase/firestore';
import { getDoc, getDocs } from '@/lib/publicReads';
import { 
    ArrowLeft, Search, ImageIcon, Calendar, X, 
    Download, Share2, MapPin, Grid, ChevronLeft, ChevronRight
} from 'lucide-react';
import { useModal } from '@/context/ModalContext';

export default function ViewAlbumPage() {
    const { showSuccess } = useModal();
    const params = useParams();
    const router = useRouter();
    const id = params?.id;

    // --- STATE ---
    const [album, setAlbum] = useState(null);
    const [photos, setPhotos] = useState([]);
    const [filteredPhotos, setFilteredPhotos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    
    // Lightbox State
    const [selectedPhoto, setSelectedPhoto] = useState(null);

    // Aspect ratios for Masonry
    const aspectRatios = ["aspect-[3/4]", "aspect-[4/3]", "aspect-square", "aspect-[3/5]"];

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchData = async () => {
            if (!id) return;
            try {
                // 1. Fetch Album Details
                const docRef = doc(db, "gallery_albums", id);
                const docSnap = await getDoc(docRef);

                if (docSnap.exists()) {
                    const albumData = { id: docSnap.id, ...docSnap.data() };
                    setAlbum(albumData);

                    // 2. Fetch Photos in this Album
                    const qPhotos = query(
                        collection(db, "gallery_photos"),
                        where("albumId", "==", id),
                        orderBy("createdAt", "desc")
                    );
                    
                    const photoSnap = await getDocs(qPhotos);
                    const fetchedPhotos = photoSnap.docs.map(doc => ({
                        id: doc.id,
                        ...doc.data()
                    }));

                    setPhotos(fetchedPhotos);
                    setFilteredPhotos(fetchedPhotos);
                } else {
                    console.error("Album not found");
                    router.push('/media/gallery/albums');
                }
            } catch (error) {
                console.error("Error fetching album data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [id, router]);

    // --- FILTER LOGIC ---
    useEffect(() => {
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            const results = photos.filter(photo => 
                (photo.name && photo.name.toLowerCase().includes(term))
            );
            setFilteredPhotos(results);
        } else {
            setFilteredPhotos(photos);
        }
    }, [searchTerm, photos]);

    // --- HELPER: Lightbox Actions ---
    const openLightbox = (photo) => setSelectedPhoto(photo);
    const closeLightbox = () => setSelectedPhoto(null);

    const handleDownload = async (url, name) => {
        try {
            const response = await fetch(url);
            const blob = await response.blob();
            const blobUrl = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = name || 'gallery-photo.jpg';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (error) {
            console.error("Download failed:", error);
            window.open(url, '_blank');
        }
    };

    const handleShare = (url) => {
        if (navigator.share) {
            navigator.share({
                title: 'Al-Asad Gallery',
                text: 'Check out this photo from Al-Asad Foundation',
                url: window.location.href,
            }).catch(console.error);
        } else {
            navigator.clipboard.writeText(window.location.href);
            showSuccess({ title: 'Link copied', message: 'The share link is on your clipboard.', confirmText: 'OK' });
        }
    };

    // --- HELPER: Format Date ---
    const formatDate = (timestamp) => {
        if (!timestamp) return '';
        const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    };

    if (loading) return <Loader size="lg" className="h-screen bg-brand-sand" />;
    if (!album) return null;
    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow pb-10 md:pb-20">
                
                <DetailHeader
                    backHref="/media/gallery/albums" backLabel="Albums"
                    cover={album.cover || '/fallback.webp'} coverShape="square"
                    chips={['Album', `${photos.length} photos`]}
                    title={album.title}
                    meta={album.createdAt ? formatDate(album.createdAt) : null}
                >
                    <ActionPair>
                        {filteredPhotos[0] ? <PrimaryAction icon={ImageIcon} onClick={() => openLightbox(filteredPhotos[0])}>View photos</PrimaryAction> : <span />}
                        <ShareOnDark title={album.title} />
                    </ActionPair>
                </DetailHeader>

                <div className="px-5 md:px-8 pt-5 md:pt-8">
                    <div className="max-w-6xl mx-auto">
                        {album.description && <Panel className="mb-4 md:mb-6"><Prose text={album.description} /></Panel>}
                        <ListToolbar title="Photos" icon={Grid} count={filteredPhotos.length} search={searchTerm} onSearch={setSearchTerm} placeholder="Search in this album…" />
                        {filteredPhotos.length > 0 ? (
                            <div className="columns-2 md:columns-3 lg:columns-4 gap-2.5 md:gap-4 [&>*]:mb-2.5 md:[&>*]:mb-4">
                                {filteredPhotos.map((photo, index) => (
                                    <button type="button" key={photo.id} onClick={() => openLightbox(photo)} data-reveal
                                        aria-label={`Open photo ${index + 1}`}
                                        className="ui-lift relative block w-full break-inside-avoid rounded-2xl overflow-hidden bg-white group cursor-zoom-in">
                                        <span className={`relative block w-full ${aspectRatios[index % aspectRatios.length]}`}>
                                            <Image src={photo.url} alt={photo.alt || photo.name || 'Gallery photo'} fill sizes="(max-width: 768px) 50vw, 25vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                                        </span>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <EmptyState icon={ImageIcon} title="No photos found" text="This album may be empty, or try another search." />
                        )}
                    </div>
                </div>

                {/* 3. LIGHTBOX MODAL (Shared) */}
                {selectedPhoto && (
                    <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
                        {/* Close Button */}
                        <button 
                            onClick={closeLightbox}
                            aria-label="Close"
                            className="absolute top-4 right-4 text-white/70 hover:text-white bg-white/10 hover:bg-white/20 p-2 rounded-full transition-colors z-50"
                        >
                            <X className="w-6 h-6" />
                        </button>

                        {filteredPhotos.length > 1 && (<>
                            <button type="button" aria-label="Previous photo" onClick={() => { const i = filteredPhotos.findIndex((p) => p.id === selectedPhoto.id); setSelectedPhoto(filteredPhotos[(i - 1 + filteredPhotos.length) % filteredPhotos.length]); }}
                                className="absolute left-2 md:left-6 top-1/2 -translate-y-1/2 z-50 w-11 h-11 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center"><ChevronLeft className="w-6 h-6" /></button>
                            <button type="button" aria-label="Next photo" onClick={() => { const i = filteredPhotos.findIndex((p) => p.id === selectedPhoto.id); setSelectedPhoto(filteredPhotos[(i + 1) % filteredPhotos.length]); }}
                                className="absolute right-2 md:right-6 top-1/2 -translate-y-1/2 z-50 w-11 h-11 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center"><ChevronRight className="w-6 h-6" /></button>
                        </>)}
                        {/* Image Container */}
                        <div className="relative w-full h-full max-w-5xl max-h-[85vh] flex items-center justify-center">
                            <Image 
                                src={selectedPhoto.url} 
                                alt="Gallery View" 
                                fill 
                                className="object-contain"
                            />
                        </div>

                        {/* Bottom Bar (Actions) */}
                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black via-black/80 to-transparent p-6 md:p-8 flex justify-between items-end">
                            <div className="text-white">
                                <h3 className="font-agency text-xl md:text-2xl mb-1">{album.title}</h3>
                                <p className="text-white/60 text-[11px] font-bold">Photo {filteredPhotos.findIndex((p) => p.id === selectedPhoto.id) + 1} of {filteredPhotos.length}</p>
                            </div>
                            
                            <div className="flex gap-4">
                                <button 
                                    onClick={() => handleDownload(selectedPhoto.url, selectedPhoto.name)}
                                    className="flex items-center gap-2 px-4 py-2 bg-white text-black rounded-full font-bold text-xs uppercase tracking-wider hover:bg-brand-gold hover:text-white transition-colors"
                                >
                                    <Download className="w-4 h-4" /> <span className="hidden md:inline">Download</span>
                                </button>
                                <button 
                                    onClick={() => handleShare(selectedPhoto.url)}
                                    className="p-2 bg-white/10 text-white rounded-full hover:bg-white/20 transition-colors"
                                >
                                    <Share2 className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}

            </main>
            <Footer />
        </div>
    );
}
