"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Film, Loader2, CheckCircle, X, WifiOff, Stamp, UploadCloud } from 'lucide-react';
import { adminPost } from '@/lib/adminApi';
import CustomVideoPlayer from '@/components/CustomVideoPlayer';
import { DropZone, Switch, useFileUrl } from '@/components/admin/editor';
import { VIDEO_QUALITIES, prepareVideo, uploadVideo, discardUpload, interruptedChoices, fmtSize, fmtDuration } from '@/lib/videoUpload';
import { videoEvent } from '@/lib/videoCover';
import { playerWidth, videoShape } from '@/components/site/playerWidth';
import { drawImprint, hasImprint } from '@/lib/imprint';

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
        url ? <CustomVideoPlayer src={url} thumbnail={poster || undefined} autoPlay={false} resume={false} compact size={file} />
            : <div style={{ ...playerWidth(videoShape(file), true).style, aspectRatio: videoShape(file) }} className="mx-auto flex items-center justify-center rounded-[22px] bg-[#2b1d0d] text-xs text-white">{error ? <p className="px-6 text-center">{error}</p> : <Loader2 className="w-6 h-6 animate-spin" aria-label="Loading video" />}</div>
    );
}

/** The imprint for a video of this size, over the player's picture. */
function ImprintLayer({ width, height }) {
    const canvas = useRef(null);
    useEffect(() => { drawImprint(canvas.current, width, height).catch(() => {}); }, [width, height]);
    return <canvas ref={canvas} data-imprint className="pointer-events-none absolute inset-0 z-10 h-full w-full object-contain motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300" />;
}

/** The chosen video, played from this device before anything is uploaded. */
function LocalPreview({ file, imprint }) {
    const url = useFileUrl(file);
    const [size, setSize] = useState(null); // { url, width, height }, width 0 when this browser cannot play it
    useEffect(() => {
        if (!url) return undefined;
        let alive = true;
        const v = document.createElement('video');
        v.muted = true; v.preload = 'metadata';
        const ready = videoEvent(v, 'loadedmetadata', 20000); v.src = url;
        ready.then(() => ({ width: v.videoWidth, height: v.videoHeight })).catch(() => ({ width: 0, height: 0 }))
            .then((s) => { if (alive) setSize({ url, ...s }); v.removeAttribute('src'); v.load(); });
        return () => { alive = false; };
    }, [url]);
    if (!url || size?.url !== url) return <div className="flex aspect-video items-center justify-center rounded-[22px] bg-[#2b1d0d] text-white"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading video" /></div>;
    if (!size.width) return <p className="rounded-2xl bg-[#F8F6F2] p-4 text-[13px] text-gray-600">This browser can&apos;t show this video before the upload. You can still upload it{imprint ? ', and the imprint will be added' : ''}.</p>;
    return <CustomVideoPlayer src={url} autoPlay={false} resume={false} compact size={size} overlay={imprint ? <ImprintLayer width={size.width} height={size.height} /> : null} />;
}

/**
 * Choose a video, see it, add the foundation's imprint if wanted, then make it smaller and upload it.
 * value: { key, size, duration, width, height, imprint } or null. onPicked(true) while a chosen video is not uploaded yet. onPicture(file, key) receives a picture taken from the video.
 */
export default function VideoFileField({ value, onChange, onPicture, onBusy, onPicked, missing }) {
    const [picked, setPicked] = useState(null); // chosen, not uploaded yet
    const [imprint, setImprint] = useState(false);
    const [quality, setQuality] = useState('small');
    const [stage, setStage] = useState(''); // '' | 'prepare' | 'upload'
    const [percent, setPercent] = useState(0);
    const [detail, setDetail] = useState('');
    const [offline, setOffline] = useState(false);
    const [error, setError] = useState('');
    const control = useRef(null);
    const busy = !!stage;

    const already = hasImprint(picked?.name);

    useEffect(() => { onBusy?.(busy); }, [busy, onBusy]);
    useEffect(() => { onPicked?.(!!picked); }, [picked, onPicked]);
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

    const pick = (file) => {
        if (!file || busy) return;
        const before = interruptedChoices(file);
        setError(''); setPicked(file); setImprint(!!before?.imprint);
        if (before) setQuality(before.quality);
    };

    const start = async () => {
        const file = picked;
        if (!file || busy) return;
        const add = imprint && !already;
        const c = new AbortController();
        control.current = c;
        setError(''); setOffline(false); setPercent(0); setStage('prepare'); setDetail(fmtSize(file.size));
        try {
            const v = await prepareVideo(file, quality, { imprint: add, signal: c.signal, onProgress: (p) => setPercent(p * 100) });
            setStage('upload'); setPercent(0);
            const { key, size } = await uploadVideo(v.blob, {
                signal: c.signal, onWaiting: setOffline,
                onProgress: (b) => { setPercent((b / v.after) * 100); setDetail(`${fmtSize(b)} of ${fmtSize(v.after)}`); },
            });
            if (v.picture) onPicture?.(v.picture, key);
            onChange({ key, size, duration: v.duration, width: v.width, height: v.height, imprint: add || already });
            setPicked(null); setImprint(false);
        } catch (err) {
            if (err?.name !== 'AbortError') setError(err?.message || 'The video could not be uploaded. Please try again.');
        } finally {
            if (control.current === c) { control.current = null; setStage(''); setOffline(false); }
        }
    };

    const cancel = async () => { control.current?.abort(); await discardUpload(); };

    return (
        <div id="video-file">
            {busy ? (
                <div role="status" className="rounded-2xl bg-[#F8F6F2] p-4">
                    <div className="flex items-center justify-between gap-3 mb-2">
                        <p className="flex items-center gap-2 text-sm font-bold text-brand-brown-dark">
                            {offline ? <WifiOff className="w-4 h-4 text-orange-600" /> : <Loader2 className="w-4 h-4 animate-spin text-brand-gold" />}
                            {offline ? 'Waiting for your connection' : stage === 'prepare' ? (imprint && !already ? 'Adding the imprint' : 'Making the video smaller') : 'Uploading'}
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
                <div className="flex items-center gap-3 rounded-2xl bg-[#F8F6F2] p-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#d17600]"><CheckCircle className="h-5 w-5" /></span>
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-brand-brown-dark">Video uploaded</p>
                        <p className="text-xs text-gray-500">{[fmtDuration(value.duration), fmtSize(value.size), value.height ? `${Math.min(value.width, value.height)}p` : '', value.imprint ? 'With imprint' : ''].filter(Boolean).join(' · ')}</p>
                    </div>
                    <button type="button" onClick={() => onChange(null)} className="ui-press inline-flex h-9 items-center gap-1 rounded-full bg-white px-3 text-[12px] font-bold text-[#432e16] hover:text-red-600"><X className="w-4 h-4" /> Remove</button>
                </div>
            ) : (
                <div className="space-y-3">
                    {picked && <LocalPreview file={picked} imprint={imprint && !already} />}
                    {picked && (
                        <div className="flex items-center gap-3 rounded-2xl bg-[#F8F6F2] p-3">
                            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors ${already || imprint ? 'bg-[#d17600] text-white' : 'bg-white text-[#d17600]'}`}><Stamp className="h-5 w-5" aria-hidden="true" /></span>
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold text-brand-brown-dark">{already ? 'This recording already has the imprint' : "Add the foundation's imprint"}</p>
                                {!already && <p className="text-xs leading-snug text-gray-500">{imprint ? 'It becomes part of the video, also when people download it.' : 'Leave this off if the video already has it, such as a recording from the app.'}</p>}
                            </div>
                            {!already && <Switch checked={imprint} onChange={setImprint} label="Add the foundation's imprint" />}
                        </div>
                    )}
                    {picked && (
                        <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <legend className="sr-only">Quality</legend>
                            {Object.entries(VIDEO_QUALITIES).map(([id, q]) => (
                                <label key={id} className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-colors ${quality === id ? 'border-brand-gold bg-[#d17600]/5' : 'border-gray-200 bg-white'}`}>
                                    <input type="radio" name="video-quality" checked={quality === id} onChange={() => setQuality(id)} className="accent-[#d17600]" />
                                    <span><span className="block text-sm font-bold text-brand-brown-dark">{q.label}</span><span className="block text-xs text-gray-500">{q.hint}</span></span>
                                </label>
                            ))}
                        </fieldset>
                    )}
                    {picked ? (
                        <div className="flex gap-2">
                            <button type="button" onClick={start} className="ui-press inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#d17600] px-5 text-[14px] font-bold text-white hover:bg-[#b86700]"><UploadCloud className="h-5 w-5" aria-hidden="true" /> Upload video</button>
                            <button type="button" onClick={() => { setPicked(null); setError(''); }} className="ui-press inline-flex h-12 items-center justify-center rounded-full bg-[#F8F6F2] px-5 text-[13px] font-bold text-[#432e16]">Change</button>
                        </div>
                    ) : <DropZone icon={Film} title="Choose a video" hint="You'll see it here before it is uploaded." accept="video/*" onFiles={([f]) => pick(f)} error={missing} />}
                </div>
            )}

            {error && <p role="alert" className="mt-3 text-xs font-bold text-red-600">{error}</p>}

        </div>
    );
}
