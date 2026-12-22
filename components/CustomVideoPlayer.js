// components/CustomVideoPlayer.js
"use client";

import React, { useState, useEffect, useRef, useCallback, useId } from "react";
import { Play, Pause, Volume2, VolumeX, Maximize, Minimize, RotateCcw, AlertTriangle } from "lucide-react";

// --- Singleton YouTube IFrame API loader ---------------------------------------
let apiPromise = null;
const loadYouTubeAPI = () => {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve) => {
    if (typeof window === "undefined") return;
    if (window.YT && window.YT.Player) { resolve(window.YT); return; }
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (previous) previous(); resolve(window.YT); };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.getElementsByTagName("script")[0]?.parentNode?.insertBefore(tag, document.getElementsByTagName("script")[0]);
    }
  });
  return apiPromise;
};

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
export const fmtTime = (s) => {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  return `${h > 0 ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(sec).padStart(2, "0")}`;
};
const storeKey = (id) => `aef:video:${id}`;

/** Gives our own <video> the same controls as the YouTube player, so everything below works with both. */
const filePlayer = (el) => ({
  getCurrentTime: () => el.currentTime,
  getDuration: () => (Number.isFinite(el.duration) ? el.duration : 0),
  getPlayerState: () => (el.ended ? 0 : el.paused ? 2 : el.readyState < 3 ? 3 : 1),
  playVideo: () => { el.play().catch(() => {}); },
  pauseVideo: () => el.pause(),
  seekTo: (t) => { el.currentTime = t; },
  mute: () => { el.muted = true; },
  unMute: () => { el.muted = false; },
  setVolume: (v) => { el.volume = v / 100; },
  setPlaybackRate: (r) => { el.playbackRate = r; },
  destroy: () => { el.pause(); },
});

/**
 * Branded video player for uploaded files (src) and YouTube videos (videoId). src wins when both are given.
 *  - starts automatically (falls back to muted + "tap to unmute" if the browser blocks sound)
 *  - remembers where each viewer stopped and resumes there
 *  - our own controls replace YouTube's; lock-screen / notification controls via Media Session
 */
export default function CustomVideoPlayer({ videoId, src, thumbnail, title = "", autoPlay = true, resume = true }) {
  const uid = useId().replace(/:/g, "");
  const holderId = `yt-${uid}`;
  const mediaKey = src || videoId;
  const poster = src ? (thumbnail || "/fallback.webp") : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  const videoRef = useRef(null);
  const wrapRef = useRef(null);
  const playerRef = useRef(null);
  const hideTimer = useRef(null);
  const userPaused = useRef(false);
  const scrubbing = useRef(false);

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [needsUnmute, setNeedsUnmute] = useState(false);
  const [rate, setRate] = useState(1);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [resumedAt, setResumedAt] = useState(0);
  const [failed, setFailed] = useState(false);

  // ---- helpers -------------------------------------------------------------
  const poke = useCallback(() => {
    setControlsVisible(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsVisible(false), 3000);
  }, []);

  const savePosition = useCallback(() => {
    const p = playerRef.current;
    if (!resume || !p || !p.getCurrentTime) return;
    try {
      const t = p.getCurrentTime(); const d = p.getDuration();
      if (d > 0 && t > 5 && t < d - 15) localStorage.setItem(storeKey(mediaKey), JSON.stringify({ t, d, at: Date.now() }));
      else if (d > 0 && t >= d - 15) localStorage.removeItem(storeKey(mediaKey));
    } catch { /* storage unavailable */ }
  }, [resume, mediaKey]);

  const toggle = useCallback(() => {
    const p = playerRef.current;
    if (!p || !ready) return;
    if (p.getPlayerState() === 1) { userPaused.current = true; p.pauseVideo(); }
    else { userPaused.current = false; p.playVideo(); }
    poke();
  }, [ready, poke]);

  const seekTo = useCallback((seconds) => {
    const p = playerRef.current;
    if (!p) return;
    const t = Math.max(0, Math.min(duration || seconds, seconds));
    p.seekTo(t, true); setTime(t);
  }, [duration]);

  // ---- uploaded file ----------------------------------------------------------
  useEffect(() => {
    const el = videoRef.current;
    if (!src || !el) return undefined;
    let alive = true;
    let retries = 0;
    let startAt = 0;
    const p = filePlayer(el);
    playerRef.current = p;
    setReady(false); setFailed(false); setPlaying(false); setTime(0); setNeedsUnmute(false); setResumedAt(0);
    try { startAt = (resume && JSON.parse(localStorage.getItem(storeKey(src)) || "null")?.t) || 0; } catch { /* ignore */ }
    if (startAt > 5) setResumedAt(startAt);

    const start = () => el.play().catch((e) => {
      // The browser refused autoplay with sound: start muted and offer an unmute button.
      if (!alive || userPaused.current || e?.name !== "NotAllowedError") return;
      el.muted = true; setMuted(true); setNeedsUnmute(true); el.play().catch(() => {});
    });
    const on = {
      loadedmetadata: () => {
        setReady(true); setDuration(p.getDuration());
        if (startAt > 5) el.currentTime = startAt;
        if (autoPlay && !userPaused.current) start();
      },
      playing: () => { retries = 0; setPlaying(true); poke(); },
      pause: () => { setPlaying(false); savePosition(); },
      ended: () => { setPlaying(false); setControlsVisible(true); try { localStorage.removeItem(storeKey(src)); } catch { /* ignore */ } },
      // Links to the file expire after some hours: load it again at the same place before giving up.
      error: () => {
        if (!alive) return;
        if (retries >= 2) { setFailed(true); return; }
        retries += 1; startAt = el.currentTime || startAt; el.load();
      },
    };
    Object.entries(on).forEach(([k, fn]) => el.addEventListener(k, fn));
    el.src = src;
    return () => {
      alive = false;
      savePosition();
      clearTimeout(hideTimer.current);
      Object.entries(on).forEach(([k, fn]) => el.removeEventListener(k, fn));
      el.pause(); el.removeAttribute("src"); el.load();
      playerRef.current = null;
    };
  }, [src, autoPlay, resume, poke, savePosition]);

  // ---- YouTube -----------------------------------------------------------------
  useEffect(() => {
    if (src || !videoId) return undefined;
    let alive = true;
    setReady(false); setFailed(false); setPlaying(false); setTime(0); setNeedsUnmute(false); setResumedAt(0);

    loadYouTubeAPI().then((YT) => {
      if (!alive) return;
      try { playerRef.current?.destroy(); } catch { /* ignore */ }
      playerRef.current = new YT.Player(holderId, {
        videoId,
        width: "100%",
        height: "100%",
        host: "https://www.youtube-nocookie.com", // privacy-enhanced mode: no tracking cookies until played
        playerVars: {
          autoplay: autoPlay ? 1 : 0, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, modestbranding: 1,
          rel: 0, playsinline: 1, cc_load_policy: 0, origin: window.location.origin, enablejsapi: 1,
        },
        events: {
          onReady: (e) => {
            if (!alive) return;
            setReady(true);
            setDuration(e.target.getDuration() || 0);
            try {
              const saved = resume ? JSON.parse(localStorage.getItem(storeKey(mediaKey)) || "null") : null;
              if (saved && saved.t > 5) { e.target.seekTo(saved.t, true); setResumedAt(saved.t); }
            } catch { /* ignore */ }
            if (autoPlay) {
              e.target.playVideo();
              // If the browser refuses autoplay with sound, start muted and offer an unmute button.
              setTimeout(() => {
                if (!alive || userPaused.current) return;
                const st = e.target.getPlayerState();
                if (st !== 1 && st !== 3) { e.target.mute(); setMuted(true); setNeedsUnmute(true); e.target.playVideo(); }
              }, 1200);
            }
          },
          onAutoplayBlocked: () => {
            if (!alive) return;
            const p = playerRef.current;
            if (p) { p.mute(); setMuted(true); setNeedsUnmute(true); p.playVideo(); }
          },
          onStateChange: (e) => {
            if (!alive) return;
            const st = e.data;
            setPlaying(st === 1 || st === 3);
            if (st === 1) { setDuration(e.target.getDuration() || 0); poke(); }
            if (st === 0) { try { localStorage.removeItem(storeKey(mediaKey)); } catch { /* ignore */ } setControlsVisible(true); }
            if (st === 2) savePosition();
          },
          onError: () => alive && setFailed(true),
        },
      });
    });

    return () => {
      alive = false;
      savePosition();
      clearTimeout(hideTimer.current);
      try { playerRef.current?.destroy(); } catch { /* ignore */ }
      playerRef.current = null;
    };
  }, [src, videoId, mediaKey, autoPlay, resume, holderId, poke, savePosition]);

  // ---- progress polling + periodic save ---------------------------------------
  useEffect(() => {
    if (!ready) return undefined;
    let ticks = 0;
    const id = setInterval(() => {
      const p = playerRef.current;
      if (!p || !p.getCurrentTime) return;
      if (!scrubbing.current) setTime(p.getCurrentTime());
      if (++ticks % 10 === 0 && p.getPlayerState() === 1) savePosition();
    }, 500);
    const onHide = () => savePosition();
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => { clearInterval(id); window.removeEventListener("pagehide", onHide); document.removeEventListener("visibilitychange", onHide); };
  }, [ready, savePosition]);

  // ---- lock-screen / notification controls (Media Session API) ----------------
  useEffect(() => {
    if (!ready || typeof navigator === "undefined" || !("mediaSession" in navigator)) return undefined;
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: title || "Al-Asad Education Foundation",
        artist: "Al-Asad Education Foundation",
        artwork: [{ src: poster, sizes: "480x360" }],
      });
      const p = () => playerRef.current;
      navigator.mediaSession.setActionHandler("play", () => { userPaused.current = false; p()?.playVideo(); });
      navigator.mediaSession.setActionHandler("pause", () => { userPaused.current = true; p()?.pauseVideo(); });
      navigator.mediaSession.setActionHandler("seekbackward", () => p()?.seekTo(Math.max(0, p().getCurrentTime() - 10), true));
      navigator.mediaSession.setActionHandler("seekforward", () => p()?.seekTo(p().getCurrentTime() + 10, true));
      navigator.mediaSession.setActionHandler("seekto", (d) => d.seekTime != null && p()?.seekTo(d.seekTime, true));
    } catch { /* unsupported action */ }
    return () => {
      try { ["play", "pause", "seekbackward", "seekforward", "seekto"].forEach((a) => navigator.mediaSession.setActionHandler(a, null)); } catch { /* ignore */ }
    };
  }, [ready, title, poster]);

  useEffect(() => {
    if (typeof navigator !== "undefined" && "mediaSession" in navigator) navigator.mediaSession.playbackState = playing ? "playing" : "paused";
  }, [playing]);

  // ---- fullscreen (native where available, full-window fallback for iPhones) ----
  useEffect(() => {
    const onChange = () => setFullscreen(!!(document.fullscreenElement || document.webkitFullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => { document.removeEventListener("fullscreenchange", onChange); document.removeEventListener("webkitfullscreenchange", onChange); };
  }, []);

  const toggleFullscreen = () => {
    const el = wrapRef.current;
    if (!el) return;
    const native = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fullscreen) {
      if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else setFullscreen(false);
    } else if (native) {
      Promise.resolve(native.call(el)).catch(() => setFullscreen(true));
    } else setFullscreen(true);
  };

  // ---- scrubbing -----------------------------------------------------------------
  const scrubFromEvent = (e, commit) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const t = ratio * duration;
    setTime(t);
    if (commit) seekTo(t);
  };

  const unmute = () => { const p = playerRef.current; if (p) { p.unMute(); p.setVolume(100); } setMuted(false); setNeedsUnmute(false); };
  const toggleMute = () => { const p = playerRef.current; if (!p) return; if (muted) unmute(); else { p.mute(); setMuted(true); } };
  const changeRate = (r) => { playerRef.current?.setPlaybackRate(r); setRate(r); setSpeedOpen(false); };
  const startOver = () => { seekTo(0); setResumedAt(0); try { localStorage.removeItem(storeKey(mediaKey)); } catch { /* ignore */ } playerRef.current?.playVideo(); };

  const pct = duration ? Math.min(100, (time / duration) * 100) : 0;
  const show = controlsVisible || !playing;

  return (
    <div
      ref={wrapRef}
      onPointerMove={poke}
      className={`group relative select-none overflow-hidden bg-black ${fullscreen ? "fixed inset-0 z-[9999] h-dvh w-screen" : "aspect-video w-full rounded-2xl shadow-xl sm:rounded-3xl"}`}
    >
      {/* Poster while loading */}
      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${poster}")` }} />

      {/* YouTube iframe (never receives clicks: our layer below handles everything) */}
      {src
        ? <video ref={videoRef} playsInline preload="metadata" poster={poster} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
        : <div className="absolute inset-0 pointer-events-none"><div id={holderId} className="h-full w-full" /></div>}

      {/* Masks YouTube's title bar so only our branding shows */}
      {!src && <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-14 bg-gradient-to-b from-black via-black/90 to-transparent" />}

      {/* Click / tap surface */}
      <button type="button" aria-label={playing ? "Pause video" : "Play video"} onClick={toggle} className="absolute inset-0 z-20 cursor-pointer focus:outline-none" />

      {!ready && !failed && <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/40"><div className="h-9 w-9 animate-spin rounded-full border-4 border-white/20 border-t-white" /></div>}

      {failed && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-black/85 p-6 text-center text-white">
          <AlertTriangle className="h-8 w-8 text-brand-gold" aria-hidden="true" />
          <p className="text-sm">This video can&apos;t be played here right now.</p>
          {!src && <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noopener noreferrer" className="rounded-full bg-brand-gold px-5 py-2 text-xs font-bold hover:bg-white hover:text-brand-brown-dark">Open on YouTube</a>}
        </div>
      )}

      {/* Big play button when paused */}
      {ready && !playing && !failed && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-brand-brown-dark shadow-2xl sm:h-20 sm:w-20"><Play className="ml-1 h-7 w-7 fill-current sm:h-8 sm:w-8" aria-hidden="true" /></span>
        </div>
      )}

      {/* "Tap to unmute" (autoplay fallback) */}
      {needsUnmute && playing && (
        <button type="button" onClick={unmute} className="absolute left-3 top-3 z-40 flex items-center gap-2 rounded-full bg-black/70 px-4 py-2 text-xs font-bold text-white backdrop-blur hover:bg-brand-gold">
          <VolumeX className="h-4 w-4" aria-hidden="true" /> Tap to unmute
        </button>
      )}

      {/* "Resumed from…" */}
      {resumedAt > 5 && time - resumedAt < 8 && ready && (
        <div className="absolute right-3 top-3 z-40 flex items-center gap-2 rounded-full bg-black/70 px-3 py-1.5 text-[11px] text-white backdrop-blur">
          Resumed from {fmtTime(resumedAt)}
          <button type="button" onClick={startOver} className="flex items-center gap-1 font-bold text-brand-gold hover:text-white"><RotateCcw className="h-3 w-3" aria-hidden="true" />Start over</button>
        </div>
      )}

      {/* Controls */}
      <div className={`absolute inset-x-0 bottom-0 z-40 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-3 pb-2 pt-10 transition-opacity duration-300 sm:px-4 sm:pb-3 ${show ? "opacity-100" : "pointer-events-none opacity-0"}`}>
        <div
          role="slider" tabIndex={0} aria-label="Seek" aria-valuemin={0} aria-valuemax={Math.floor(duration)} aria-valuenow={Math.floor(time)} aria-valuetext={`${fmtTime(time)} of ${fmtTime(duration)}`}
          className="group/seek relative flex h-6 cursor-pointer touch-none items-center"
          onPointerDown={(e) => { scrubbing.current = true; e.currentTarget.setPointerCapture(e.pointerId); scrubFromEvent(e, false); }}
          onPointerMove={(e) => scrubbing.current && scrubFromEvent(e, false)}
          onPointerUp={(e) => { if (scrubbing.current) { scrubbing.current = false; scrubFromEvent(e, true); } }}
          onKeyDown={(e) => { if (e.key === "ArrowRight") seekTo(time + 5); else if (e.key === "ArrowLeft") seekTo(time - 5); }}
        >
          <div className="h-1 w-full rounded-full bg-white/25 transition-all group-hover/seek:h-1.5">
            <div className="h-full rounded-full bg-brand-gold" style={{ width: `${pct}%` }} />
          </div>
          <span className="absolute h-3 w-3 -translate-x-1/2 rounded-full bg-white shadow" style={{ left: `${pct}%` }} />
        </div>

        <div className="flex items-center gap-1 text-white sm:gap-2">
          <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="rounded-full p-2 hover:bg-white/15">{playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}</button>
          <button type="button" onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"} className="rounded-full p-2 hover:bg-white/15">{muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}</button>
          <span className="text-[11px] tabular-nums text-white/90 sm:text-xs">{fmtTime(time)} / {fmtTime(duration)}</span>
          <div className="relative ml-auto">
            <button type="button" onClick={() => setSpeedOpen(!speedOpen)} aria-haspopup="menu" aria-expanded={speedOpen} className="rounded-full px-2.5 py-1.5 text-[11px] font-bold hover:bg-white/15 sm:text-xs">{rate}×</button>
            {speedOpen && (
              <div role="menu" className="absolute bottom-full right-0 mb-2 w-20 overflow-hidden rounded-xl bg-black/90 py-1 text-xs backdrop-blur">
                {SPEEDS.map((r) => <button key={r} role="menuitemradio" aria-checked={rate === r} onClick={() => changeRate(r)} className={`block w-full px-3 py-2 text-left hover:bg-white/15 ${rate === r ? "font-bold text-brand-gold" : ""}`}>{r}×</button>)}
              </div>
            )}
          </div>
          <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Exit full screen" : "Full screen"} className="rounded-full p-2 hover:bg-white/15">{fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}</button>
        </div>
      </div>
    </div>
  );
}
