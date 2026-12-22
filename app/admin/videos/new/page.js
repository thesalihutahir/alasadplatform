"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
// Firebase
import { db } from '@/lib/firebase';
import { collection, query, orderBy, where } from 'firebase/firestore';
import { addDoc, serverTimestamp } from '@/lib/adminWrites';
import { getDocs } from '@/lib/adminReads'; 
// Context & Components
import { useModal } from '@/context/ModalContext';
import CustomSelect from '@/components/CustomSelect'; 
import CustomDatePicker from '@/components/CustomDatePicker'; 

import VideoFileField, { AdminVideoPreview } from '@/components/admin/VideoFileField';
import { clearUploadRecord } from '@/lib/videoUpload';
import PublishPanel, { publishFields } from '@/components/admin/PublishPanel';
import CustomVideoPlayer from '@/components/CustomVideoPlayer';
import { 
    ArrowLeft, 
    Save, 
    Youtube, 
    PlayCircle, 
    CheckCircle, 
    ListVideo, 
    Loader2,
    Play,
    Clock,
    AlertTriangle,
    Globe,
    Calendar as CalendarIcon
} from 'lucide-react';

export default function AddVideoPage() {
    const [pub, setPub] = useState({ status: 'Published', publishAt: '' });
    const router = useRouter();
    const { showSuccess, showError } = useModal(); 

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoadingPlaylists, setIsLoadingPlaylists] = useState(true);

    // Dynamic Playlists State
    const [allPlaylists, setAllPlaylists] = useState([]);
    const [filteredPlaylists, setFilteredPlaylists] = useState([]);

    // Form State
    const [formData, setFormData] = useState({
        title: '',
        url: '',
        category: 'English', 
        playlist: '', 
        date: new Date().toISOString().split('T')[0],
        description: ''
    });

    const [videoId, setVideoId] = useState(null);
    const [thumbnail, setThumbnail] = useState(null);
    const [isValid, setIsValid] = useState(false);
    // Uploaded video (Cloudflare R2). When present it is what visitors watch; a YouTube link is optional.
    const [videoFile, setVideoFile] = useState(null);
    const [videoBusy, setVideoBusy] = useState(false);
    const [isPlayingPreview, setIsPlayingPreview] = useState(false);

    // Duplicate State
    const [duplicateWarning, setDuplicateWarning] = useState(null);
    const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);

    const isYouTubeCover = (u) => /ytimg\.com|img\.youtube\.com/.test(u || '');
    // An uploaded video is enough on its own; a YouTube link, if typed, must be a real one.
    const ready = !videoBusy && (isValid || (!!videoFile && !formData.url.trim()));
    // A cover chosen by hand always wins; one taken from the video never replaces an existing cover.
    const handleCover = (url, automatic) => setThumbnail((cur) => (automatic && cur ? cur : url));

    // Constants
    const CATEGORY_OPTIONS = [
        { value: 'English', label: 'English' },
        { value: 'Hausa', label: 'Hausa' },
        { value: 'Arabic', label: 'Arabic' }
    ];

    // Helper: Auto-Detect Arabic
    const getDir = (text) => {
        if (!text) return 'ltr';
        const arabicPattern = /[\u0600-\u06FF]/;
        return arabicPattern.test(text) ? 'rtl' : 'ltr';
    };

    // Helper: Format Date for Preview
    const formatDate = (dateString) => {
        if (!dateString) return 'Date';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    // 1. Fetch Playlists on Mount
    useEffect(() => {
        const fetchPlaylists = async () => {
            try {
                const q = query(collection(db, "video_playlists"), orderBy("createdAt", "desc"));
                const snapshot = await getDocs(q);
                const playlists = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                setAllPlaylists(playlists);
                setFilteredPlaylists(playlists.filter(p => p.category === 'English'));
            } catch (error) {
                console.error("Error fetching playlists:", error);
            } finally {
                setIsLoadingPlaylists(false);
            }
        };
        fetchPlaylists();
    }, []);

    // 2. Filter Playlists when Category Changes
    useEffect(() => {
        if (allPlaylists.length > 0) {
            const filtered = allPlaylists.filter(p => p.category === formData.category);
            setFilteredPlaylists(filtered);
            // Reset playlist selection if current selection doesn't match new category
            const currentPlaylistValid = filtered.some(p => p.title === formData.playlist);
            if (!currentPlaylistValid) {
                setFormData(prev => ({ ...prev, playlist: '' }));
            }
        }
    }, [formData.category, allPlaylists]);

    // Helper: Extract YouTube ID
    const extractVideoId = (url) => {
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
        const match = url.match(regExp);
        return (match && match[2].length === 11) ? match[2] : null;
    };

    // Check for Duplicates in Firestore
    const checkDuplicate = async (id) => {
        setIsCheckingDuplicate(true);
        setDuplicateWarning(null); 
        try {
            const q = query(collection(db, "videos"), where("videoId", "==", id));
            const snapshot = await getDocs(q);

            if (!snapshot.empty) {
                const existingVideo = snapshot.docs[0].data();
                const location = existingVideo.playlist 
                    ? `Playlist: "${existingVideo.playlist}"` 
                    : "Single Video (No Playlist)";

                setDuplicateWarning(`Duplicate Found: This video already exists in your library under ${location}.`);
            }
        } catch (error) {
            console.error("Error checking duplicate:", error);
        } finally {
            setIsCheckingDuplicate(false);
        }
    };

    // Handle URL Change
    const handleUrlChange = (e) => {
        const url = e.target.value;
        setFormData(prev => ({ ...prev, url }));
        setIsPlayingPreview(false);
        setDuplicateWarning(null); 

        const id = extractVideoId(url);
        if (id) {
            setVideoId(id);
            setThumbnail((cur) => (cur && !isYouTubeCover(cur) ? cur : `https://img.youtube.com/vi/${id}/hqdefault.jpg`));
            setIsValid(true);
            checkDuplicate(id); 
        } else {
            setVideoId(null);
            setThumbnail((cur) => (isYouTubeCover(cur) ? null : cur));
            setIsValid(false);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    // Handler for Custom Selects
    const handleSelectChange = (name, value) => {
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validation: Added Title Check
        if (!ready || duplicateWarning || !formData.title.trim()) return;

        setIsSubmitting(true);

        try {
            const videoData = {
                ...formData,
                videoId: videoId,
                videoFile: videoFile || null,
                thumbnail: thumbnail,
                createdAt: serverTimestamp(),
                views: 0
            };

            await addDoc(collection(db, "videos"), { ...videoData, ...publishFields(pub) });

            clearUploadRecord();
            showSuccess({
                title: "Video Published!",
                message: "Your video has been successfully added to the library.",
                confirmText: "Return to Library",
                onConfirm: () => router.push('/admin/videos')
            });

        } catch (error) {
            console.error("Error saving video:", error);
            showError("Failed to save video.");
        } finally {
            setIsSubmitting(false);
        }
    };

    // Generate Playlist Options for CustomSelect
    const playlistOptions = filteredPlaylists.map(pl => ({
        value: pl.title,
        label: pl.title
    }));

    return (
        <form onSubmit={handleSubmit} className="space-y-6 max-w-6xl mx-auto pb-12">

            {/* 1. HEADER */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-0 bg-gray-50 z-20 py-4 border-b border-gray-200">
                <div className="flex items-center gap-4">
                    <Link href="/admin/videos" className="p-2 hover:bg-gray-200 rounded-lg transition-colors">
                        <ArrowLeft className="w-5 h-5 text-gray-600" />
                    </Link>
                    <div>
                        <h1 className="font-agency text-3xl text-brand-brown-dark">Add New Video</h1>
                        <p className="font-lato text-sm text-gray-500">Upload a video, or link one from YouTube.</p>
                    </div>
                </div>
                <div className="flex gap-3">
                    <Link href="/admin/videos">
                        <button type="button" className="px-6 py-2.5 bg-white border border-gray-300 text-gray-700 font-bold rounded-xl hover:bg-gray-100 transition-colors">
                            Cancel
                        </button>
                    </Link>
                    <button 
                        type="submit" 
                        disabled={!ready || isSubmitting || !!duplicateWarning || !formData.title.trim()}
                        className={`flex items-center gap-2 px-6 py-2.5 font-bold rounded-xl transition-colors shadow-md ${
                            ready && !duplicateWarning && formData.title.trim()
                            ? 'bg-brand-gold text-white hover:bg-brand-brown-dark' 
                            : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                    >
                        {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        {isSubmitting ? 'Publishing...' : 'Publish Video'}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                {/* 2. LEFT COLUMN: INPUTS */}
                <div className="lg:col-span-2 space-y-6">

                    <VideoFileField value={videoFile} onChange={setVideoFile} onThumbnail={handleCover} onBusy={setVideoBusy} />

                    {/* YouTube URL Input & Validation */}
                    <div className={`p-6 rounded-[22px] border transition-colors ${
                        duplicateWarning ? 'bg-orange-50 border-orange-200' : 
                        isValid ? 'bg-green-50 border-green-200' : 'bg-white border-gray-100'
                    }`}>
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                            YouTube link (optional)
                        </label>
                        <div className="relative">
                            <Youtube className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${isValid ? 'text-red-600' : 'text-gray-400'}`} />
                            <input 
                                type="text" 
                                name="url"
                                value={formData.url}
                                onChange={handleUrlChange}
                                placeholder="Paste YouTube URL here (e.g. https://youtu.be/...)" 
                                className="w-full pl-10 pr-10 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50 transition-all"
                            />
                            {isValid && <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-green-500" />}
                        </div>

                        <div className="flex items-center justify-between mt-2">
                            <p className={`text-xs font-bold ${isValid ? 'text-green-600' : 'text-gray-400'}`}>
                                {isCheckingDuplicate ? "Checking library..." : isValid ? "✓ Video found" : formData.url ? "Waiting for valid link..." : "Leave empty if you uploaded the video."}
                            </p>
                        </div>

                        {/* Duplicate Alert */}
                        {duplicateWarning && (
                            <div className="mt-3 flex items-start gap-2 text-xs font-bold text-orange-700 bg-orange-100 p-2 rounded-lg border border-orange-200 animate-in fade-in slide-in-from-top-1">
                                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                                <span>{duplicateWarning}</span>
                            </div>
                        )}
                    </div>

                    {/* Details Form */}
                    <div className="bg-white p-6 rounded-[22px] space-y-5">
                        <h3 className="font-agency text-xl text-brand-brown-dark border-b border-gray-100 pb-2">Video Details</h3>

                        {/* Title */}
                        <div>
                            <label className="block text-xs font-bold text-brand-brown mb-2">
                                Video Title <span className="text-red-500">*</span>
                            </label>
                            <input 
                                type="text" 
                                name="title"
                                value={formData.title}
                                onChange={handleChange}
                                placeholder="Enter video title" 
                                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50"
                                dir={getDir(formData.title)}
                                required
                            />
                        </div>

                        {/* Description */}
                        <div>
                            <label className="block text-xs font-bold text-brand-brown mb-2">Short Description</label>
                            <textarea 
                                name="description"
                                value={formData.description}
                                onChange={handleChange}
                                rows="3"
                                placeholder="Briefly describe what this video is about..." 
                                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50"
                                dir={getDir(formData.description)}
                            ></textarea>
                        </div>
                    </div>
                </div>

                {/* 3. RIGHT COLUMN: META & PREVIEW */}
                <div className="space-y-6">
                    
                    {/* Meta Controls */}
                    <div className="bg-white p-6 rounded-[22px] space-y-4">
                        <h3 className="font-agency text-xl text-brand-brown-dark border-b border-gray-100 pb-2">Classification</h3>
                        <PublishPanel bare value={pub} onChange={setPub} />
                        
                        <CustomSelect 
                            label="Category (Language)"
                            options={CATEGORY_OPTIONS}
                            value={formData.category}
                            onChange={(val) => handleSelectChange('category', val)}
                            icon={Globe}
                            placeholder="Select Language"
                        />

                        <CustomDatePicker 
                            label="Date Recorded"
                            value={formData.date}
                            onChange={(val) => handleSelectChange('date', val)}
                            icon={CalendarIcon}
                        />

                        <div className="pt-2 border-t border-gray-100">
                            <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Playlist (Optional)</label>
                            {isLoadingPlaylists ? (
                                <div className="p-3 text-xs text-gray-400 text-center bg-gray-50 rounded-xl">Loading playlists...</div>
                            ) : (
                                <CustomSelect 
                                    options={playlistOptions}
                                    value={formData.playlist}
                                    onChange={(val) => handleSelectChange('playlist', val)}
                                    icon={ListVideo}
                                    placeholder={playlistOptions.length > 0 ? "Select Playlist" : "No playlists found"}
                                />
                            )}
                            <p className="text-[10px] text-gray-400 mt-2 text-center">
                                Showing playlists for: <span className="font-bold text-brand-gold">{formData.category}</span>
                            </p>
                        </div>
                    </div>

                    {/* Preview */}
                    <div className="bg-white p-6 rounded-[22px] sticky top-24">
                        <h3 className="font-agency text-xl text-brand-brown-dark mb-4 flex items-center gap-2">
                            <PlayCircle className="w-5 h-5 text-brand-gold" />
                            Live Preview
                        </h3>

                        <div className="bg-black rounded-xl overflow-hidden shadow-lg border border-gray-800 transform transition-all hover:scale-[1.02]">
                            {/* Video/Thumbnail Area */}
                            <div className="relative w-full aspect-video group">
                                {videoFile ? (
                                    <div className="absolute inset-0"><AdminVideoPreview file={videoFile} poster={thumbnail} /></div>
                                ) : isValid && videoId ? (
                                    isPlayingPreview ? (
                                        <div className="absolute inset-0"><CustomVideoPlayer videoId={videoId} autoPlay resume={false} /></div>
                                    ) : (
                                        <div 
                                            className="relative w-full h-full cursor-pointer"
                                            onClick={() => setIsPlayingPreview(true)}
                                        >
                                            <Image 
                                                src={thumbnail} 
                                                alt="Preview" 
                                                fill 
                                                className="object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                                            />
                                            <div className="absolute inset-0 flex items-center justify-center">
                                                <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center shadow-lg group-hover:bg-brand-gold group-hover:scale-110 transition-all duration-300">
                                                    <Play className="w-6 h-6 text-white fill-current ml-1" />
                                                </div>
                                            </div>
                                            <div className="absolute bottom-3 right-3 bg-black/70 text-white text-[10px] font-bold px-2 py-1 rounded flex items-center gap-1">
                                                <Clock className="w-3 h-3" /> Watch
                                            </div>
                                        </div>
                                    )
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-full text-gray-500">
                                        <Youtube className="w-12 h-12 mb-2 opacity-50" />
                                        <span className="text-xs">Preview will appear here</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Updated Info Area - Now visible */}
                        <div className="p-5 border border-gray-100 rounded-b-xl bg-white" dir={getDir(formData.title)}>
                            <div className="flex justify-between items-start mb-2" dir="ltr">
                                <div className="flex gap-2">
                                    <span className="text-[10px] font-bold text-brand-brown-dark bg-brand-sand px-2 py-1 rounded uppercase tracking-wider">
                                        {formData.category}
                                    </span>
                                    {formData.playlist && (
                                        <span className="text-[10px] font-bold text-brand-gold border border-brand-gold/30 px-2 py-1 rounded uppercase tracking-wider">
                                            Series
                                        </span>
                                    )}
                                </div>
                                <span className="text-[10px] text-gray-400 font-lato">
                                    {formatDate(formData.date)}
                                </span>
                            </div>

                            <h3 className={`font-agency text-xl text-brand-brown-dark mb-2 leading-tight ${getDir(formData.title) === 'rtl' ? 'font-tajawal font-bold' : ''}`}>
                                {formData.title || "Video Title Placeholder"}
                            </h3>

                            {formData.playlist && (
                                <p className="text-xs text-brand-gold font-bold uppercase tracking-wide mb-2" dir="ltr">
                                    Part of: {formData.playlist}
                                </p>
                            )}

                            <p className={`text-sm text-brand-brown line-clamp-2 opacity-80 ${getDir(formData.description) === 'rtl' ? 'font-arabic' : 'font-lato'}`}>
                                {formData.description || "The description you enter will appear here, giving users a quick summary of the lecture content."}
                            </p>
                        </div>

                    </div>

                </div>
            </div>
        </form>
    );
}
