"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, RotateCw, Loader2 } from 'lucide-react';

const fmt = (s) => {
    if (!Number.isFinite(s) || s < 0) return '0:00';
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
    return `${h > 0 ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(sec).padStart(2, '0')}`;
};
const storeKey = (id) => `aef:audio:${id}`;

// Stable bar heights per track (a visual waveform; the real audio is not decoded,
// so it works with any storage setup and costs no extra download).
export function barsFor(seed, count) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
    const rand = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1000) / 1000; };
    const out = [];
    let prev = 0.5;
    for (let i = 0; i < count; i++) {
        const v = 0.25 + 0.75 * (0.55 * rand() + 0.45 * prev);
        out.push(Math.max(0.18, Math.min(1, v)));
        prev = v;
    }
    return out;
}

/**
 * Audio player with a scrubbable waveform.
 *  - drag, tap or use the arrow keys on the waveform to move through the audio
 *  - keeps playing in the background; lock-screen / notification controls via Media Session
 *  - remembers where each listener stopped and resumes there
 */
export default function WaveformAudioPlayer({ id, src, title = '', artist = '', artwork, onPlayingChange }) {
    const audioRef = useRef(null);
    const waveRef = useRef(null);
    const dragging = useRef(false);
    const [playing, setPlaying] = useState(false);
    const [time, setTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [buffering, setBuffering] = useState(false);
    const [count, setCount] = useState(72);
    const [hover, setHover] = useState(null);

    const bars = useMemo(() => barsFor(String(id || src || title), count), [id, src, title, count]);
    const progress = duration > 0 ? Math.min(1, time / duration) : 0;

    // Fit the number of bars to the available width.
    useEffect(() => {
        const el = waveRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return undefined;
        const ro = new ResizeObserver(([entry]) => setCount(Math.max(40, Math.min(160, Math.floor(entry.contentRect.width / 5)))));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    useEffect(() => { onPlayingChange?.(playing); }, [playing, onPlayingChange]);

    const save = useCallback(() => {
        const a = audioRef.current;
        if (!a || !id) return;
        try {
            if (a.duration > 0 && a.currentTime > 5 && a.currentTime < a.duration - 10) localStorage.setItem(storeKey(id), String(a.currentTime));
            else localStorage.removeItem(storeKey(id));
        } catch { /* storage unavailable */ }
    }, [id]);

    useEffect(() => {
        const t = setInterval(save, 5000);
        window.addEventListener('pagehide', save);
        return () => { clearInterval(t); window.removeEventListener('pagehide', save); save(); };
    }, [save]);

    const seek = useCallback((seconds) => {
        const a = audioRef.current;
        if (!a || !Number.isFinite(a.duration)) return;
        a.currentTime = Math.max(0, Math.min(a.duration, seconds));
        setTime(a.currentTime);
    }, []);
    const skip = useCallback((delta) => { if (audioRef.current) seek(audioRef.current.currentTime + delta); }, [seek]);

    const toggle = useCallback(() => {
        const a = audioRef.current;
        if (!a) return;
        if (a.paused) a.play().catch(() => setPlaying(false)); else a.pause();
    }, []);

    // Media Session: title, artwork and lock-screen controls while minimised.
    useEffect(() => {
        if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return undefined;
        try {
            navigator.mediaSession.metadata = new window.MediaMetadata({
                title, artist, album: 'Al-Asad Education Foundation',
                artwork: artwork ? [{ src: artwork, sizes: '512x512' }] : [],
            });
            navigator.mediaSession.setActionHandler('play', () => audioRef.current?.play());
            navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
            navigator.mediaSession.setActionHandler('seekbackward', () => skip(-15));
            navigator.mediaSession.setActionHandler('seekforward', () => skip(15));
            navigator.mediaSession.setActionHandler('seekto', (d) => d.seekTime != null && seek(d.seekTime));
        } catch { /* older browsers */ }
        return () => {
            try { ['play', 'pause', 'seekbackward', 'seekforward', 'seekto'].forEach((a) => navigator.mediaSession.setActionHandler(a, null)); } catch { /* ignore */ }
        };
    }, [title, artist, artwork, seek, skip]);

    useEffect(() => {
        if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
        navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
        try {
            if (duration > 0) navigator.mediaSession.setPositionState({ duration, position: Math.min(time, duration), playbackRate: 1 });
        } catch { /* ignore */ }
    }, [playing, time, duration]);

    const fractionAt = (clientX) => {
        const r = waveRef.current.getBoundingClientRect();
        return Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    };
    const onPointerDown = (e) => {
        if (!duration) return;
        dragging.current = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        seek(fractionAt(e.clientX) * duration);
    };
    const onPointerMove = (e) => {
        if (!duration) return;
        const f = fractionAt(e.clientX);
        if (e.pointerType === 'mouse') setHover(f);
        if (dragging.current) seek(f * duration);
    };
    const onPointerUp = () => { dragging.current = false; };
    const onKeyDown = (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); skip(5); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); skip(-5); }
        else if (e.key === 'Home') { e.preventDefault(); seek(0); }
        else if (e.key === 'End') { e.preventDefault(); seek(duration); }
        else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); }
    };

    const headIndex = Math.floor(progress * bars.length);

    return (
        <div className="w-full" dir="ltr">
            <audio
                ref={audioRef}
                src={src}
                preload="metadata"
                onLoadedMetadata={(e) => {
                    const a = e.currentTarget;
                    setDuration(a.duration);
                    try {
                        const saved = Number(localStorage.getItem(storeKey(id)) || 0);
                        if (saved > 5 && saved < a.duration - 10) { a.currentTime = saved; setTime(saved); }
                    } catch { /* ignore */ }
                }}
                onTimeUpdate={(e) => { if (!dragging.current) setTime(e.currentTarget.currentTime); }}
                onPlay={() => setPlaying(true)}
                onPause={() => { setPlaying(false); save(); }}
                onWaiting={() => setBuffering(true)}
                onPlaying={() => setBuffering(false)}
                onCanPlay={() => setBuffering(false)}
                onEnded={() => { setPlaying(false); try { localStorage.removeItem(storeKey(id)); } catch { /* ignore */ } }}
            />

            <div
                ref={waveRef}
                role="slider"
                tabIndex={0}
                aria-label="Seek"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration) || 0}
                aria-valuenow={Math.round(time)}
                aria-valuetext={`${fmt(time)} of ${fmt(duration)}`}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onPointerLeave={() => setHover(null)}
                onKeyDown={onKeyDown}
                className="relative flex h-16 w-full cursor-pointer touch-none select-none items-center gap-[2px] rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50"
            >
                {bars.map((v, i) => {
                    const played = i < headIndex;
                    const near = playing && Math.abs(i - headIndex) <= 2;
                    const hovered = hover != null && i < Math.floor(hover * bars.length) && !played;
                    return (
                        <span
                            key={i}
                            aria-hidden="true"
                            className={`flex-1 rounded-full transition-colors duration-150 ${played ? 'bg-brand-gold' : hovered ? 'bg-brand-gold/40' : 'bg-gray-300'} ${near ? 'aef-wave-live' : ''}`}
                            style={{ height: `${Math.round(v * 100)}%`, animationDelay: near ? `${(i % 3) * 120}ms` : undefined }}
                        />
                    );
                })}
            </div>
            <div className="mt-1.5 flex justify-between font-mono text-[11px] text-gray-400">
                <span>{fmt(time)}</span>
                <span>{fmt(duration)}</span>
            </div>

            <div className="mt-4 flex items-center justify-center gap-5 md:justify-start">
                <button type="button" onClick={() => skip(-15)} aria-label="Back 15 seconds" className="rounded-full p-2 text-brand-brown-dark hover:bg-gray-100">
                    <RotateCcw className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                    type="button"
                    onClick={toggle}
                    aria-label={playing ? 'Pause audio' : 'Play audio'}
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-brown-dark text-white shadow-lg transition-all hover:bg-brand-gold"
                >
                    {buffering && playing ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                        : playing ? <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
                            : <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />}
                </button>
                <button type="button" onClick={() => skip(15)} aria-label="Forward 15 seconds" className="rounded-full p-2 text-brand-brown-dark hover:bg-gray-100">
                    <RotateCw className="h-5 w-5" aria-hidden="true" />
                </button>
            </div>
        </div>
    );
}
