"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import PhotoViewer from '@/components/site/PhotoViewer';
import Footer from '@/components/Footer';
import { DarkHero } from '@/components/site/ui';
import { Shelf, ShelfCard, EmptyState } from '@/components/site/detail';
import Loader from '@/components/Loader';
// Firebase Imports
import { db } from '@/lib/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { getDocs } from '@/lib/publicReads';
import { 
    Image as ImageIcon, FolderOpen, MapPin, Calendar, 
    Loader2, X, Download, Share2, ChevronRight 
} from 'lucide-react';
import { useModal } from '@/context/ModalContext';

export default function GalleryPage() {
    const { showSuccess } = useModal();

    // --- STATE ---
    const [albums, setAlbums] = useState([]);
    const [photos, setPhotos] = useState([]);
    const [loading, setLoading] = useState(true);
    
    // Lightbox State
    const [selectedPhoto, setSelectedPhoto] = useState(null);

    // Aspect ratios for Masonry
    const aspectRatios = ["aspect-[3/4]", "aspect-[4/3]", "aspect-square", "aspect-[3/5]"];

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                // 1. Fetch Photos (Limit to recent 20 for overview)
                const qPhotos = query(collection(db, "gallery_photos"), orderBy("createdAt", "desc"));
                const photoSnapshot = await getDocs(qPhotos);
                const fetchedPhotos = photoSnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                // 2. Fetch Albums (Limit to recent 4)
                const qAlbums = query(collection(db, "gallery_albums"), orderBy("createdAt", "desc"));
                const albumSnapshot = await getDocs(qAlbums);
                const fetchedAlbums = albumSnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                // 3. Count Photos per Album
                const enrichedAlbums = fetchedAlbums.map(album => {
                    const count = fetchedPhotos.filter(p => p.albumId === album.id).length;
                    return { ...album, count };
                });

                // Limit display counts
                setPhotos(fetchedPhotos.slice(0, 20));
                setAlbums(enrichedAlbums.slice(0, 4));

            } catch (error) {
                console.error("Error fetching gallery:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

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

    // Helper: Get Album Name
    const getAlbumName = (albumId) => {
        if (!albumId || albumId === 'uncategorized') return 'Recent Capture';
        const album = albums.find(a => a.id === albumId);
        return album ? album.title : 'Event Highlight';
    };

    // Helper: Format Date
    const formatDate = (timestamp) => {
        if (!timestamp) return '2024';
        const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
        return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
    };
    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow pb-16">

                <DarkHero image="/images/heroes/media-gallery-hero.webp" title="Photo Gallery" subtitle="Moments from our programs, classes and community work." badge="Gallery" />

                {loading ? (
                    <div className="flex justify-center items-center py-16"><Loader size="md" /></div>
                ) : (
                    <>
                        {albums.length > 0 && (
                            <Shelf title="Albums" href="/media/gallery/albums">
                                {albums.slice(0, 8).map((album) => (
                                    <ShelfCard key={album.id} href={`/media/gallery/albums/${album.id}`} image={album.cover || '/fallback.webp'} kind={formatDate(album.createdAt)} title={album.title} count={album.count} />
                                ))}
                            </Shelf>
                        )}

                        <section className="pt-6 md:pt-10 px-5 md:px-8">
                            <div className="max-w-6xl mx-auto">
                                <h2 className="font-agency text-[23px] md:text-3xl text-brand-brown-dark mb-3">Recent moments</h2>
                                {photos.length > 0 ? (
                                    <div className="columns-2 md:columns-3 lg:columns-4 gap-2.5 md:gap-4 [&>*]:mb-2.5 md:[&>*]:mb-4">
                                        {photos.map((photo, index) => (
                                            <button type="button" key={photo.id} onClick={() => openLightbox(photo)} data-reveal aria-label={`Open photo from ${getAlbumName(photo.albumId) || 'the gallery'}`}
                                                className="ui-lift relative block w-full break-inside-avoid rounded-2xl overflow-hidden bg-white group cursor-zoom-in text-left">
                                                <span className={`relative block w-full ${aspectRatios[index % aspectRatios.length]}`}>
                                                    <Image src={photo.url} alt={photo.alt || photo.name || 'Gallery photo'} fill sizes="(max-width: 768px) 50vw, 25vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                                                    <span className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/70 to-transparent text-white text-[11.5px] font-bold line-clamp-1">{getAlbumName(photo.albumId)}</span>
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <EmptyState icon={ImageIcon} title="No photos yet" text="Photos from our events will appear here." />
                                )}
                            </div>
                        </section>
                    </>
                )}

                {/* 4. LIGHTBOX MODAL */}
                {selectedPhoto && (
                    <PhotoViewer photos={photos} index={Math.max(0, photos.findIndex((p) => p.id === selectedPhoto.id))}
                        onIndex={(i) => setSelectedPhoto(photos[i])} onClose={closeLightbox}
                        title={getAlbumName(selectedPhoto.albumId) || 'Gallery'} subtitle={formatDate(selectedPhoto.createdAt)} />
                )}

            </main>

            <Footer />
        </div>
    );
}
