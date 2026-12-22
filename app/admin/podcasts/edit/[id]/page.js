"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useParams } from 'next/navigation';
// Firebase
import { db, storage } from '@/lib/firebase';
import { doc, getDoc, collection, query, orderBy } from 'firebase/firestore';
import { updateDoc } from '@/lib/adminWrites';
import { getDocs } from '@/lib/adminReads';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { optimiseAudioWithNotice } from '@/lib/audioOptimise';
// Global Modal & Components
import { useModal } from '@/context/ModalContext';
import CustomSelect from '@/components/CustomSelect'; 
import CustomDatePicker from '@/components/CustomDatePicker'; 

import { safeFileName } from '@/lib/adminUpload';
import VideoFileField, { AdminVideoPreview } from '@/components/admin/VideoFileField';
import { clearUploadRecord } from '@/lib/videoUpload';
import PublishPanel, { publishFields, toLocalInput } from '@/components/admin/PublishPanel';
import { 
    ArrowLeft, 
    Save, 
    Youtube, 
    Mic, 
    CheckCircle, 
    Loader2, 
    FileAudio, 
    X, 
    Play, 
    ListMusic, 
    Globe, 
    Calendar as CalendarIcon
} from 'lucide-react';

export default function EditPodcastPage() {
    const [pub, setPub] = useState({ status: 'Published', publishAt: '' });
    const router = useRouter();
    const params = useParams();
    const id = params?.id;
    const { showSuccess, showError } = useModal();

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [uploadProgress, setUploadProgress] = useState(0);

    // Data State
    const [allShows, setAllShows] = useState([]);
    const [filteredShows, setFilteredShows] = useState([]);

    const [formData, setFormData] = useState({
        title: '',
        url: '', // YouTube URL
        show: '',
        category: 'English', 
        episodeNumber: '',
        season: '',
        description: '',
        date: new Date().toISOString().split('T')[0]
    });

    const [videoId, setVideoId] = useState(null);
    const [thumbnail, setThumbnail] = useState(null);
    const [isValid, setIsValid] = useState(false);
    // Uploaded video (Cloudflare R2). When present it is what visitors watch; a YouTube link is optional.
    const [videoFile, setVideoFile] = useState(null);
    const [videoBusy, setVideoBusy] = useState(false);

    // Audio File State
    const [audioFile, setAudioFile] = useState(null);
    const [existingAudioUrl, setExistingAudioUrl] = useState(null);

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

    // Helper: Extract YouTube ID
    const extractVideoId = (url) => {
        if (!url) return null;
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
        const match = url.match(regExp);
        return (match && match[2].length === 11) ? match[2] : null;
    };

    // 1. Fetch Data
    useEffect(() => {
        const fetchData = async () => {
            if (!id) return;
            setIsLoading(true);
            try {
                // A. Fetch Shows
                const qShows = query(collection(db, "podcast_shows"), orderBy("createdAt", "desc"));
                const showsSnap = await getDocs(qShows);
                const showsData = showsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
                setAllShows(showsData);

                // B. Fetch Podcast Episode
                const docRef = doc(db, "podcasts", id);
                const docSnap = await getDoc(docRef);

                if (docSnap.exists()) {
                    const data = docSnap.data();
                    if (data.trashed) { showError({ title: 'This item is in the Trash', message: 'Restore it from the Trash page before editing.' }); router.push('/admin/trash'); return; }
                    setPub({ status: ['Draft', 'Scheduled'].includes(data.status) ? data.status : 'Published', publishAt: toLocalInput(data.publishAt) });
                    setFormData({
                        title: data.title || '',
                        url: data.url || '',
                        show: data.show || '',
                        category: data.category || 'English',
                        episodeNumber: data.episodeNumber || '',
                        season: data.season || '',
                        description: data.description || '',
                        date: data.date || new Date().toISOString().split('T')[0]
                    });

                    // Filter shows immediately based on loaded category
                    const initialFiltered = showsData.filter(s => s.category === (data.category || 'English'));
                    setFilteredShows(initialFiltered);

                    setVideoFile(data.videoFile || null);
                    setThumbnail(data.thumbnail || null);
                    if (data.videoId) {
                        setVideoId(data.videoId);
                        setIsValid(true);
                    }
                    if (data.audioUrl) {
                        setExistingAudioUrl(data.audioUrl);
                    }
                } else {
                    showError("Podcast not found");
                    router.push('/admin/podcasts');
                }
            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, router]);

    // 2. Filter Shows when Category Changes
    useEffect(() => {
        if (allShows.length > 0) {
            const filtered = allShows.filter(s => s.category === formData.category);
            setFilteredShows(filtered);
        }
    }, [formData.category, allShows]);

    // Handle URL Change
    const handleUrlChange = (e) => {
        const url = e.target.value;
        setFormData(prev => ({ ...prev, url }));

        const vidId = extractVideoId(url);
        if (vidId) {
            setVideoId(vidId);
            setThumbnail((cur) => (cur && !isYouTubeCover(cur) ? cur : `https://img.youtube.com/vi/${vidId}/hqdefault.jpg`)); 
            setIsValid(true);
        } else {
            setVideoId(null);
            setThumbnail((cur) => (isYouTubeCover(cur) ? null : cur));
            setIsValid(false);
        }
    };

    const handleAudioChange = async (e) => {
        let file = e.target.files[0];
        if (file) {
            if (file.size > 300 * 1024 * 1024) {
                showError("File is too large. Max 300MB.");
                return;
            }
            const { file: optimisedFile } = await optimiseAudioWithNotice(file);
            if (optimisedFile.size > 50 * 1024 * 1024) { showError("Even after optimising, this audio is larger than 50MB. Please split it into parts."); return; }
            file = optimisedFile;
            setAudioFile(file);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    // Handler for Custom Selects
    const handleSelectChange = (name, value) => {
        setFormData(prev => ({ ...prev, [name]: value }));
        
        if (name === 'category') {
            setFormData(prev => ({ ...prev, show: '' })); 
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!ready || !formData.title) {
            showError("Please add a title, and either upload a video or paste a valid YouTube link.");
            return;
        }

        setIsSubmitting(true);

        try {
            let audioDownloadUrl = existingAudioUrl;

            // 1. Upload NEW Audio File (if selected)
            if (audioFile) {
                const storageRef = ref(storage, `podcast_audios/${Date.now()}_${safeFileName(audioFile.name)}`);
                const uploadTask = uploadBytesResumable(storageRef, audioFile);

                await new Promise((resolve, reject) => {
                    uploadTask.on('state_changed',
                        (snapshot) => {
                            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                            setUploadProgress(progress);
                        },
                        (error) => reject(error),
                        async () => {
                            audioDownloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
                            resolve();
                        }
                    );
                });
            }

            // 2. Update Firestore
            const podcastRef = doc(db, "podcasts", id);
            await updateDoc(podcastRef, {
                ...publishFields(pub),
                ...formData,
                videoId: videoId,
                videoFile: videoFile || null,
                thumbnail: thumbnail,
                audioUrl: audioDownloadUrl,
                updatedAt: new Date().toISOString()
            });

            clearUploadRecord();
            showSuccess({
                title: "Podcast Updated!",
                message: "Your changes have been saved successfully.",
                confirmText: "Return to Library",
                onConfirm: () => router.push('/admin/podcasts')
            });

        } catch (error) {
            console.error("Error updating podcast:", error);
            showError("Failed to update podcast.");
        } finally {
            setIsSubmitting(false);
            setUploadProgress(0);
        }
    };

    // Show Options for Custom Select
    const showOptions = filteredShows.map(show => ({
        value: show.title,
        label: show.title
    }));
if (isLoading) return <div className="h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 text-brand-gold animate-spin" /></div>;

    return (
        <form onSubmit={handleSubmit} className="space-y-6 max-w-5xl mx-auto pb-12">

            {/* HEADER */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-0 bg-gray-50 z-20 py-4 border-b border-gray-200">
                <div className="flex items-center gap-4">
                    <Link href="/admin/podcasts" className="p-2 hover:bg-gray-200 rounded-lg transition-colors">
                        <ArrowLeft className="w-5 h-5 text-gray-600" />
                    </Link>
                    <div>
                        <h1 className="font-agency text-3xl text-brand-brown-dark">Edit Podcast</h1>
                        <p className="font-lato text-sm text-gray-500">Update episode details and media.</p>
                    </div>
                </div>
                <div className="flex gap-3">
                    <Link href="/admin/podcasts">
                        <button type="button" className="px-6 py-2.5 bg-white border border-gray-300 text-gray-700 font-bold rounded-xl hover:bg-gray-100 transition-colors">
                            Cancel
                        </button>
                    </Link>
                    <button 
                        type="submit" 
                        disabled={!ready || isSubmitting || !formData.title}
                        className={`flex items-center gap-2 px-6 py-2.5 font-bold rounded-xl transition-colors shadow-md ${
                            ready && formData.title
                            ? 'bg-brand-gold text-white hover:bg-brand-brown-dark' 
                            : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                    >
                        {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        {isSubmitting ? 'Saving...' : 'Save Changes'}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

                {/* LEFT: Media Inputs */}
                <div className="space-y-6">

                    <VideoFileField value={videoFile} onChange={setVideoFile} onThumbnail={handleCover} onBusy={setVideoBusy} />

                    {/* YouTube Input */}
                    <div className={`p-6 rounded-[22px] border transition-colors ${isValid ? 'bg-green-50 border-green-200' : 'bg-white border-gray-100'}`}>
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
                                placeholder="Paste YouTube URL here..." 
                                className="w-full pl-10 pr-10 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50 transition-all"
                            />
                            {isValid && <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-green-500" />}
                        </div>
                    </div>

                    {/* Audio File Upload */}
                    <div className="bg-white p-6 rounded-[22px]">
                        <label className="flex items-center gap-2 text-xs font-bold text-brand-brown-dark uppercase tracking-wider mb-3">
                            <FileAudio className="w-4 h-4" /> Replace Audio File (Optional)
                        </label>
                        {/* Existing File Indicator */}
                        {existingAudioUrl && !audioFile && (
                            <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center gap-3 mb-4">
                                <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center text-green-600">
                                    <CheckCircle className="w-4 h-4" />
                                </div>
                                <div className="text-xs">
                                    <p className="font-bold text-green-700">Audio File Exists</p>
                                    <p className="text-green-600">Upload new file below to replace it.</p>
                                    <a href={existingAudioUrl} target="_blank" rel="noopener noreferrer" className="text-blue-500 underline mt-1 block">Test Link</a>
                                </div>
                            </div>
                        )}

                        <div className={`border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center text-center transition-colors ${
                            audioFile ? 'bg-blue-50 border-blue-200' : 'bg-gray-50 border-gray-200 hover:border-brand-gold'
                        }`}>
                            {audioFile ? (
                                <div className="flex items-center justify-between w-full">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600">
                                            <FileAudio className="w-5 h-5" />
                                        </div>
                                        <div className="text-left">
                                            <p className="text-sm font-bold text-gray-700 line-clamp-1">{audioFile.name}</p>
                                            <p className="text-[10px] text-gray-400">{(audioFile.size / (1024*1024)).toFixed(2)} MB</p>
                                        </div>
                                    </div>
                                    <button type="button" onClick={() => setAudioFile(null)} className="text-gray-400 hover:text-red-500">
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                            ) : (
                                <div className="relative w-full py-4">
                                    <FileAudio className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                                    <p className="text-xs text-gray-500 font-bold">Click to Upload New MP3</p>
                                    <input 
                                        type="file" 
                                        accept=".mp3, .wav"
                                        onChange={handleAudioChange}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                    />
                                </div>
                            )}
                        </div>

                        {isSubmitting && audioFile && (
                            <div className="mt-3">
                                <div className="flex justify-between text-[10px] font-bold text-gray-500 mb-1">
                                    <span>Uploading Audio...</span>
                                    <span>{Math.round(uploadProgress)}%</span>
                                </div>
                                <div className="w-full bg-gray-200 rounded-full h-1.5">
                                    <div 
                                        className="bg-brand-gold h-1.5 rounded-full transition-all duration-300" 
                                        style={{ width: `${uploadProgress}%` }}
                                    ></div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Preview */}
                    <div className="bg-white p-6 rounded-[22px]">
                        <h3 className="font-agency text-xl text-brand-brown-dark mb-4 flex items-center gap-2">
                            <Mic className="w-5 h-5 text-brand-gold" />
                            Episode Preview
                        </h3>
                        {videoFile ? <AdminVideoPreview file={videoFile} poster={thumbnail} /> : (
                        <div className="bg-gray-100 rounded-xl overflow-hidden aspect-video relative flex items-center justify-center">
                            {thumbnail ? (
                                <>
                                    <Image src={thumbnail} alt="Preview" fill className="object-cover opacity-90" />
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center shadow-lg">
                                            <Play className="w-5 h-5 text-white fill-current ml-1" />
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div className="text-gray-400 text-sm flex flex-col items-center">
                                    <Youtube className="w-10 h-10 mb-2 opacity-50" />
                                    No video linked
                                </div>
                            )}
                        </div>
                        )}
                    </div>
                </div>

                {/* RIGHT: Metadata */}
                <div className="bg-white p-6 rounded-[22px] space-y-4 h-fit">
                    <h3 className="font-agency text-xl text-brand-brown-dark border-b border-gray-100 pb-2">Episode Details</h3>
                        <PublishPanel bare value={pub} onChange={setPub} />

                    {/* Category (Language) Selector */}
                    <CustomSelect 
                        label="Category (Language)"
                        options={CATEGORY_OPTIONS}
                        value={formData.category}
                        onChange={(val) => handleSelectChange('category', val)}
                        icon={Globe}
                        placeholder="Select Language"
                    />

                    {/* Show Selector (Filtered by Category) */}
                    <div className="pt-2 border-t border-gray-100">
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Select Show</label>
                        <CustomSelect 
                            options={showOptions}
                            value={formData.show}
                            onChange={(val) => handleSelectChange('show', val)}
                            icon={ListMusic}
                            placeholder={showOptions.length > 0 ? "Select a Podcast Show..." : "No shows found"}
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-brand-brown mb-1">Episode Title</label>
                        <input 
                            type="text" 
                            name="title" 
                            value={formData.title} 
                            onChange={handleChange} 
                            className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50"
                            dir={getDir(formData.title)}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-brand-brown mb-1">Episode No.</label>
                            <input 
                                type="number" 
                                name="episodeNumber" 
                                value={formData.episodeNumber} 
                                onChange={handleChange} 
                                placeholder="e.g. 05" 
                                className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50" 
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-brand-brown mb-1">Season</label>
                            <input 
                                type="number" 
                                name="season" 
                                value={formData.season} 
                                onChange={handleChange} 
                                className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50" 
                            />
                        </div>
                    </div>

                    <CustomDatePicker 
                        label="Publish Date"
                        value={formData.date}
                        onChange={(val) => handleSelectChange('date', val)}
                        icon={CalendarIcon}
                    />

                    <div>
                        <label className="block text-xs font-bold text-brand-brown mb-1">Description</label>
                        <textarea 
                            name="description" 
                            value={formData.description} 
                            onChange={handleChange} 
                            rows="4" 
                            className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50"
                            dir={getDir(formData.description)}
                        ></textarea>
                    </div>
                </div>
            </div>
        </form>
    );
}