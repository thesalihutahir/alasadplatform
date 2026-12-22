"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Upload, Loader2, CheckCircle, X, WifiOff, ImagePlus } from 'lucide-react';
import { adminPost } from '@/lib/adminApi';
import { uploadFile, checkFile, IMAGE_TYPES } from '@/lib/adminUpload';
import { VIDEO_QUALITIES, prepareVideo, uploadVideo, discardUpload, fmtSize, fmtDuration } from '@/lib/videoUpload';

/** Plays an uploaded video inside the admin, including drafts the public cannot see yet. */
export function AdminVideoPreview({ file, poster }) {
    const [loaded, setLoaded] = useState({}); // { key, url, error } for the file it was fetched for
    const key = file?.key;
    useEffect(() => {
        if (!key) return undefined;
        let alive = true;
        adminPost('/api/admin/video-upload', { action: 'preview', key })
            .then((r) => alive && setLoaded({ key, url: r.url }))
            .catch((e) => alive && setLoaded({ key, error: e.message }));
        return () => { alive = false; };
    }, [key]);
    const { url, error } = loaded.key === key ? loaded : {};
    return (
        <div className="relative bg-black rounded-2xl overflow-hidden aspect-video flex items-center justify-center text-white text-xs">
            {url ? <video src={url} poster={poster || undefined} controls playsInline preload="metadata" className="absolute inset-0 w-full h-full" />
                : error ? <p className="px-6 text-center">{error}</p> : <Loader2 className="w-6 h-6 animate-spin" aria-label="Loading video" />}
        </div>
    );
}

/**
 * Choose a video, make it smaller, upload it.
 * value: { key, size, duration, width, height } or null. onThumbnail(url, automatic) receives a cover picture.
 */
export default function VideoFileField({ value, onChange, onThumbnail, onBusy }) {
    const [quality, setQuality] = useState('small');
    const [stage, setStage] = useState(''); // '' | 'prepare' | 'upload'
    const [percent, setPercent] = useState(0);
    const [detail, setDetail] = useState('');
    const [offline, setOffline] = useState(false);
    const [error, setError] = useState('');
    const [pictureBusy, setPictureBusy] = useState(false);
    const control = useRef(null);
    const busy = !!stage;

    useEffect(() => { onBusy?.(busy || pictureBusy); }, [busy, pictureBusy, onBusy]);
    useEffect(() => () => control.current?.abort(), []);

    // While working: keep the screen on, and warn before the page is closed.
    useEffect(() => {
        if (!busy) return undefined;
        let lock = null;
        const keepOn = async () => { try { if (document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen'); } catch { /* not supported */ } };
        const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
        keepOn();
        document.addEventListener('visibilitychange', keepOn);
        window.addEventListener('beforeunload', warn);
        return () => { lock?.release?.().catch(() => {}); document.removeEventListener('visibilitychange', keepOn); window.removeEventListener('beforeunload', warn); };
    }, [busy]);

    // A frame of the video becomes its cover. Saving waits for it, but never longer than 45 seconds.
    const saveCover = async (picture) => {
        setPictureBusy(true);
        try {
            const upload = uploadFile(new File([picture], 'cover.jpg', { type: 'image/jpeg' }), 'video_thumbnails');
            const limit = new Promise((_, reject) => { setTimeout(() => reject(new Error('timeout')), 45000); });
            onThumbnail?.(await Promise.race([upload, limit]), true);
        } catch { setError('The video is uploaded, but its cover picture was not saved. Please choose a cover picture.'); }
        finally { setPictureBusy(false); }
    };

    const choose = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file || busy) return;
        const c = new AbortController();
        control.current = c;
        setError(''); setOffline(false); setPercent(0); setStage('prepare'); setDetail(fmtSize(file.size));
        try {
            const v = await prepareVideo(file, quality, { signal: c.signal, onProgress: (p) => setPercent(p * 100) });
            setStage('upload'); setPercent(0);
            const { key, size } = await uploadVideo(v.blob, {
                signal: c.signal, onWaiting: setOffline,
                onProgress: (b) => { setPercent((b / v.after) * 100); setDetail(`${fmtSize(b)} of ${fmtSize(v.after)}`); },
            });
            onChange({ key, size, duration: v.duration, width: v.width, height: v.height });
            if (v.picture) saveCover(v.picture);
        } catch (err) {
            if (err?.name !== 'AbortError') setError(err?.message || 'The video could not be uploaded. Please try again.');
        } finally {
            if (control.current === c) { control.current = null; setStage(''); setOffline(false); }
        }
    };

    const cancel = async () => { control.current?.abort(); await discardUpload(); };

    const choosePicture = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        const problem = checkFile(file, { types: IMAGE_TYPES, maxMB: 15 });
        if (problem) { if (file) setError(problem); return; }
        setPictureBusy(true); setError('');
        try { onThumbnail?.(await uploadFile(file, 'video_thumbnails'), false); }
        catch { setError('The picture could not be uploaded. Please try again.'); }
        finally { setPictureBusy(false); }
    };

    return (
        <div className={`p-6 rounded-[22px] border transition-colors ${value ? 'bg-green-50 border-green-200' : 'bg-white border-gray-100'}`}>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Video file</p>

            {busy ? (
                <div role="status">
                    <div className="flex items-center justify-between gap-3 mb-2">
                        <p className="flex items-center gap-2 text-sm font-bold text-brand-brown-dark">
                            {offline ? <WifiOff className="w-4 h-4 text-orange-600" /> : <Loader2 className="w-4 h-4 animate-spin text-brand-gold" />}
                            {offline ? 'Waiting for your connection' : stage === 'prepare' ? 'Making the video smaller' : 'Uploading'}
                        </p>
                        <span className="text-sm font-bold tabular-nums text-brand-brown-dark">{Math.floor(percent)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-200 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(percent)}>
                        <div className="h-full bg-brand-gold transition-[width] duration-300" style={{ width: `${percent}%` }} />
                    </div>
                    <div className="flex items-start justify-between gap-3 mt-3">
                        <p className="text-xs text-gray-500">{detail}. Keep this page open. If it closes, choose the same video again to continue.</p>
                        <button type="button" onClick={cancel} className="shrink-0 text-xs font-bold text-red-600 hover:underline">Cancel</button>
                    </div>
                </div>
            ) : value ? (
                <div className="flex items-center gap-3">
                    <CheckCircle className="w-6 h-6 shrink-0 text-green-600" />
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-brand-brown-dark">Video uploaded</p>
                        <p className="text-xs text-gray-500">{[fmtDuration(value.duration), fmtSize(value.size), value.height ? `${Math.min(value.width, value.height)}p` : ''].filter(Boolean).join(' · ')}</p>
                    </div>
                    <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-1 text-xs font-bold text-gray-500 hover:text-red-600"><X className="w-4 h-4" /> Remove</button>
                </div>
            ) : (
                <>
                    <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                        <legend className="sr-only">Quality</legend>
                        {Object.entries(VIDEO_QUALITIES).map(([id, q]) => (
                            <label key={id} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${quality === id ? 'border-brand-gold bg-brand-sand' : 'border-gray-200 bg-white'}`}>
                                <input type="radio" name="video-quality" checked={quality === id} onChange={() => setQuality(id)} className="accent-[#d17600]" />
                                <span><span className="block text-sm font-bold text-brand-brown-dark">{q.label}</span><span className="block text-xs text-gray-500">{q.hint}</span></span>
                            </label>
                        ))}
                    </fieldset>
                    <label className="flex flex-col items-center justify-center gap-1 py-6 px-4 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 text-center cursor-pointer hover:border-brand-gold focus-within:border-brand-gold">
                        <Upload className="w-7 h-7 text-brand-gold" aria-hidden="true" />
                        <span className="text-sm font-bold text-brand-brown-dark">Choose a video</span>
                        <span className="text-xs text-gray-500">It is made smaller on this device, then uploaded.</span>
                        <input type="file" accept="video/*" onChange={choose} className="sr-only" />
                    </label>
                </>
            )}

            {error && <p role="alert" className="mt-3 text-xs font-bold text-red-600">{error}</p>}

            <label className={`mt-4 inline-flex items-center gap-2 text-xs font-bold text-brand-brown-dark hover:text-brand-gold cursor-pointer ${pictureBusy ? 'opacity-60 pointer-events-none' : ''}`}>
                {pictureBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />} {pictureBusy ? 'Saving the cover picture…' : 'Choose a cover picture'}
                <input type="file" accept="image/*" onChange={choosePicture} className="sr-only" />
            </label>
        </div>
    );
}
