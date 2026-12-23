"use client";

import { playerWidth, videoShape } from "@/components/site/playerWidth";
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Play, Pause, Volume2, VolumeX, Maximize, Minimize, RotateCcw, RotateCw, AlertTriangle, PictureInPicture2,
  Repeat, Bookmark, Moon, Share2, X, Gauge, Plus,
} from "lucide-react";
import LionHead from "@/components/LionHead";
import { barsFor } from "@/components/WaveformAudioPlayer";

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

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const SLEEP = [[0, "Off"], [15, "15 min"], [30, "30 min"], [60, "1 hour"], [-1, "At the end"]];
const NEXT_SECONDS = 8;
export const fmtTime = (s) => {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  return `${h > 0 ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(sec).padStart(2, "0")}`;
};
const storeKey = (id) => `aef:video:${id}`;
const momentsKey = (id) => `aef:moments:${id}`;
const RATE_KEY = "aef:video-rate";
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };
const savedRate = () => { const r = read(RATE_KEY, 1); return SPEEDS.includes(r) ? r : 1; };
/** A link such as ...?t=754 opens the video at that moment. */
const linkedStart = () => { try { const t = Number(new URLSearchParams(window.location.search).get("t")); return t > 0 ? t : 0; } catch { return 0; } };
const isArabic = (t) => /[\u0600-\u06FF]/.test(t || "");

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
 * Our own video player, for uploaded files (src) and older YouTube videos (videoId). src wins when both are given.
 * The controls sit in a panel under the picture, so they never cover the lecture. In full screen they float over it.
 *  - waveform timeline, 10 second jumps (also by double-tapping the sides), speed, Picture-in-Picture, full screen
 *  - repeat a part, saved moments, sleep timer, share at this moment, up next
 *  - remembers where each viewer stopped, and their speed; lock-screen controls via Media Session
 * next: { href, title, image } plays after this one. compact: only the main controls (used in the admin).
 * size: { width, height } of the file, so the frame has the video's own shape before it loads. The file itself has the last word.
 * overlay: drawn over the picture (used in the admin to show the imprint before it is part of the video).
 */
export default function CustomVideoPlayer({ videoId, src, thumbnail, title = "", autoPlay = true, resume = true, next = null, compact = false, overlay = null, size = null }) {
  const uid = useId().replace(/:/g, "");
  const holderId = `yt-${uid}`;
  const mediaKey = src || videoId;
  const hasNext = !!next?.href;
  const nextRef = useRef(next); // read when the video ends, so a change here never reloads the video
  useEffect(() => { nextRef.current = next; });
  const [measured, setMeasured] = useState(null); // { src, width, height }
  const shape = src ? videoShape(measured?.src === src ? measured : size) : videoShape(null);
  const room = playerWidth(shape, compact);
  const poster = src ? thumbnail || "" : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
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
  const [controlsVisible, setControlsVisible] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [resumedAt, setResumedAt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [ended, setEnded] = useState(false);
  const [buffered, setBuffered] = useState(0);
  const [panel, setPanel] = useState(""); // "" | speed | repeat | moments | sleep
  const [part, setPart] = useState({ a: null, b: null }); // the part being repeated
  const [moments, setMoments] = useState([]);
  const [sleep, setSleep] = useState({ mode: 0, at: 0 });
  const [countdown, setCountdown] = useState(0); // seconds until the next video
  const [pip, setPip] = useState(false);
  const [canPip, setCanPip] = useState(false);
  const [toast, setToast] = useState(null); // { text, side }
  const [bubble, setBubble] = useState(null); // time under the finger on the timeline
  const [barCount, setBarCount] = useState(60);
  const lineRef = useRef(null);
  const router = useRouter();
  const toastTimer = useRef(null);
  const tap = useRef({ at: 0, timer: null });
  const sleepRef = useRef(sleep);
  useEffect(() => { sleepRef.current = sleep; });

  // ---- helpers -------------------------------------------------------------
  const poke = useCallback(() => {
    setControlsVisible(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsVisible(false), 3000);
  }, []);

  const say = useCallback((text, side = "") => {
    setToast({ text, side });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1400);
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
    p.seekTo(t, true); setTime(t); setEnded(false); setCountdown(0);
  }, [duration]);

  const jump = useCallback((by) => {
    const p = playerRef.current;
    if (!p || !ready) return;
    seekTo(p.getCurrentTime() + by);
    say(`${by > 0 ? "+" : "−"}${Math.abs(by)} seconds`, by > 0 ? "right" : "left");
    poke();
  }, [ready, seekTo, say, poke]);

  const finished = useCallback(() => {
    setPlaying(false); setControlsVisible(true); setEnded(true); write(storeKey(mediaKey), null);
    if (sleepRef.current.mode === -1) setSleep({ mode: 0, at: 0 });
    else if (nextRef.current?.href) setCountdown(NEXT_SECONDS);
  }, [mediaKey]);

  // ---- uploaded file ----------------------------------------------------------
  useEffect(() => {
    const el = videoRef.current;
    if (!src || !el) return undefined;
    let alive = true;
    let retries = 0;
    let startAt = 0;
    const p = filePlayer(el);
    playerRef.current = p;
    setReady(false); setFailed(false); setPlaying(false); setTime(0); setNeedsUnmute(false); setResumedAt(0); setWaiting(false); setEnded(false); setCountdown(0); setBuffered(0); setPart({ a: null, b: null });
    const linked = linkedStart();
    startAt = linked || (resume && read(storeKey(src), null)?.t) || 0;
    if (!linked && startAt > 5) setResumedAt(startAt);
    setCanPip(!!(document.pictureInPictureEnabled && el.requestPictureInPicture) || !!el.webkitSupportsPresentationMode?.("picture-in-picture"));

    const start = () => el.play().catch((e) => {
      // The browser refused autoplay with sound: start muted and offer an unmute button.
      if (!alive || userPaused.current || e?.name !== "NotAllowedError") return;
      el.muted = true; setMuted(true); setNeedsUnmute(true); el.play().catch(() => {});
    });
    const on = {
      loadedmetadata: () => {
        setReady(true); setDuration(p.getDuration());
        if (el.videoWidth) setMeasured({ src, width: el.videoWidth, height: el.videoHeight });
        if (startAt > 0) el.currentTime = startAt;
        el.defaultPlaybackRate = savedRate(); el.playbackRate = savedRate(); setRate(savedRate());
        if (autoPlay && !userPaused.current) start();
      },
      playing: () => { retries = 0; setPlaying(true); setWaiting(false); setEnded(false); setCountdown(0); poke(); },
      waiting: () => setWaiting(true),
      seeked: () => setWaiting(false),
      progress: () => { const r = el.buffered; setBuffered(r.length ? r.end(r.length - 1) : 0); },
      volumechange: () => { setMuted(el.muted); if (!el.muted) setNeedsUnmute(false); },
      enterpictureinpicture: () => setPip(true),
      leavepictureinpicture: () => setPip(false),
      webkitpresentationmodechanged: () => setPip(el.webkitPresentationMode === "picture-in-picture"),
      pause: () => { setPlaying(false); savePosition(); },
      ended: finished,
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
  }, [src, autoPlay, resume, poke, savePosition, finished]);

  // ---- YouTube -----------------------------------------------------------------
  useEffect(() => {
    if (src || !videoId) return undefined;
    let alive = true;
    setReady(false); setFailed(false); setPlaying(false); setTime(0); setNeedsUnmute(false); setResumedAt(0); setWaiting(false); setEnded(false); setCountdown(0); setBuffered(0); setPart({ a: null, b: null });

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
            const linked = linkedStart();
            const startAt = linked || (resume && read(storeKey(mediaKey), null)?.t) || 0;
            if (startAt > 0) e.target.seekTo(startAt, true);
            if (!linked && startAt > 5) setResumedAt(startAt);
            e.target.setPlaybackRate(savedRate()); setRate(savedRate());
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
            setWaiting(st === 3);
            if (st === 1) { setDuration(e.target.getDuration() || 0); setEnded(false); setCountdown(0); poke(); }
            if (st === 0) finished();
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
  }, [src, videoId, mediaKey, autoPlay, resume, holderId, poke, savePosition, finished]);

  // ---- progress polling + periodic save ---------------------------------------
  useEffect(() => {
    if (!ready) return undefined;
    let ticks = 0;
    const id = setInterval(() => {
      const p = playerRef.current;
      if (!p || !p.getCurrentTime) return;
      const t = p.getCurrentTime();
      if (!scrubbing.current) setTime(t);
      const on = p.getPlayerState() === 1;
      if (on && part.b !== null && t >= part.b) p.seekTo(part.a, true);
      if (!src) setBuffered((p.getVideoLoadedFraction?.() || 0) * (p.getDuration() || 0));
      const s = sleepRef.current;
      if (s.mode > 0 && Date.now() >= s.at) { userPaused.current = true; p.pauseVideo(); setSleep({ mode: 0, at: 0 }); }
      if (++ticks % 20 === 0 && on) savePosition();
    }, 250);
    const onHide = () => savePosition();
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => { clearInterval(id); window.removeEventListener("pagehide", onHide); document.removeEventListener("visibilitychange", onHide); };
  }, [ready, savePosition, part, src]);

  // ---- lock-screen / notification controls (Media Session API) ----------------
  useEffect(() => {
    if (!ready || typeof navigator === "undefined" || !("mediaSession" in navigator)) return undefined;
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: title || "Al-Asad Education Foundation",
        artist: "Al-Asad Education Foundation",
        artwork: [{ src: poster || "/fallback.webp", sizes: "480x360" }],
      });
      const p = () => playerRef.current;
      navigator.mediaSession.setActionHandler("play", () => { userPaused.current = false; p()?.playVideo(); });
      navigator.mediaSession.setActionHandler("pause", () => { userPaused.current = true; p()?.pauseVideo(); });
      navigator.mediaSession.setActionHandler("seekbackward", () => p()?.seekTo(Math.max(0, p().getCurrentTime() - 10), true));
      navigator.mediaSession.setActionHandler("seekforward", () => p()?.seekTo(p().getCurrentTime() + 10, true));
      navigator.mediaSession.setActionHandler("seekto", (d) => d.seekTime != null && p()?.seekTo(d.seekTime, true));
      // Lets browsers that can do it move the video to a small window by themselves when the page is left.
      if (src) navigator.mediaSession.setActionHandler("enterpictureinpicture", () => videoRef.current?.requestPictureInPicture?.().catch(() => {}));
    } catch { /* unsupported action */ }
    return () => {
      try { ["play", "pause", "seekbackward", "seekforward", "seekto", ...(src ? ["enterpictureinpicture"] : [])].forEach((a) => navigator.mediaSession.setActionHandler(a, null)); } catch { /* ignore */ }
    };
  }, [ready, title, poster, src]);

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

  // iPhones have no real full screen for pages: the player fills the window, and the page behind must not show or scroll.
  useEffect(() => {
    document.documentElement.classList.toggle("aef-player-full", fullscreen);
    return () => document.documentElement.classList.remove("aef-player-full");
  }, [fullscreen]);

  const toggleFullscreen = () => {
    const el = wrapRef.current;
    if (!el) return;
    const native = el.requestFullscreen || el.webkitRequestFullscreen;
    setPanel("");
    if (fullscreen) {
      if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else setFullscreen(false);
    } else if (native) {
      const v = videoRef.current;
      const tall = v && v.videoHeight > v.videoWidth;
      Promise.resolve(native.call(el)).then(() => { if (!tall) window.screen?.orientation?.lock?.("landscape").catch(() => {}); }).catch(() => setFullscreen(true));
    } else setFullscreen(true);
  };

  // ---- small window (Picture-in-Picture): keeps playing while other apps are used -----
  const togglePip = async () => {
    const el = videoRef.current;
    if (!el) return;
    try {
      if (el.webkitSetPresentationMode && !document.pictureInPictureEnabled) el.webkitSetPresentationMode(pip ? "inline" : "picture-in-picture");
      else if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else { await el.requestPictureInPicture(); if (el.paused) { userPaused.current = false; el.play().catch(() => {}); } }
    } catch { say("The small window is not available"); }
  };

  // ---- moments, repeat, sleep, share, next ---------------------------------------
  useEffect(() => { setMoments(compact ? [] : read(momentsKey(mediaKey), [])); }, [mediaKey, compact]);
  const keepMoments = (list) => { setMoments(list); write(momentsKey(mediaKey), list.length ? list : null); };
  const addMoment = () => {
    const t = Math.floor(time);
    if (!moments.some((m) => Math.abs(m - t) < 2)) keepMoments([...moments, t].sort((x, y) => x - y).slice(0, 50));
    say(`Saved ${fmtTime(t)}`);
  };
  const setStart = () => setPart((p) => ({ a: time, b: p.b !== null && p.b > time + 1 ? p.b : null }));
  const setEnd = () => { const a = part.a ?? 0; if (time > a + 1) { setPart({ a, b: time }); seekTo(a); playerRef.current?.playVideo(); } else say("Move further on first"); };
  const repeatLast = () => { const a = Math.max(0, time - 30); setPart({ a, b: Math.max(time, a + 2) }); seekTo(a); playerRef.current?.playVideo(); };
  const chooseSleep = (mode) => { setSleep({ mode, at: mode > 0 ? Date.now() + mode * 60000 : 0 }); setPanel(""); if (mode) say(mode > 0 ? `Stops in ${mode} minutes` : "Stops at the end"); };
  const share = async () => {
    const url = new URL(window.location.href);
    if (time > 5) url.searchParams.set("t", String(Math.floor(time))); else url.searchParams.delete("t");
    try {
      if (navigator.share) await navigator.share({ title, text: time > 5 ? `${title} (from ${fmtTime(time)})` : title, url: url.href });
      else { await navigator.clipboard.writeText(url.href); say("Link copied"); }
    } catch { /* closed without sharing */ }
  };
  useEffect(() => {
    if (!countdown) return undefined;
    const id = setTimeout(() => { if (countdown === 1 && nextRef.current?.href) router.push(nextRef.current.href); setCountdown(countdown - 1); }, 1000);
    return () => clearTimeout(id);
  }, [countdown, router]);

  // ---- timeline ------------------------------------------------------------------
  const scrubFromEvent = (e, commit) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) * duration;
    setTime(t); setBubble(commit ? null : t);
    if (commit) seekTo(t);
  };
  const bars = useMemo(() => barsFor(String(mediaKey || title), barCount), [mediaKey, title, barCount]);
  useEffect(() => {
    const el = lineRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(([entry]) => setBarCount(Math.max(40, Math.min(170, Math.floor(entry.contentRect.width / 5.5)))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [fullscreen]);

  const unmute = () => { const p = playerRef.current; if (p) { p.unMute(); p.setVolume(100); } setMuted(false); setNeedsUnmute(false); };
  const toggleMute = () => { const p = playerRef.current; if (!p) return; if (muted) unmute(); else { p.mute(); setMuted(true); } };
  const changeRate = (r) => { playerRef.current?.setPlaybackRate(r); setRate(r); write(RATE_KEY, r); };
  const startOver = () => { seekTo(0); setResumedAt(0); write(storeKey(mediaKey), null); playerRef.current?.playVideo(); };

  // One tap: play or pause (in full screen, a finger shows or hides the controls). Two taps on a side: 10 seconds.
  const onStage = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const side = e.clientX === 0 && e.detail === 0 ? "" : x < 0.35 ? "left" : x > 0.65 ? "right" : "";
    const now = Date.now();
    if (side && tap.current.side === side && now - tap.current.at < 320) {
      clearTimeout(tap.current.timer); tap.current = { ...tap.current, at: now };
      jump(side === "right" ? 10 : -10);
      return;
    }
    const finger = e.nativeEvent.pointerType === "touch";
    const act = () => { if (fullscreen && finger && playing) { if (show) { clearTimeout(hideTimer.current); setControlsVisible(false); } else poke(); } else toggle(); };
    clearTimeout(tap.current.timer);
    tap.current = { at: now, side, timer: side ? setTimeout(act, 330) : null };
    if (!side) act();
  };
  const onKey = (e) => {
    if (e.target.closest("input,textarea,[role=slider]") || e.metaKey || e.ctrlKey || e.altKey) return;
    const onButton = e.target.closest("button,a") && !e.target.closest("[data-stage]");
    const keys = { k: toggle, ArrowRight: () => jump(10), ArrowLeft: () => jump(-10), f: toggleFullscreen, m: toggleMute, ...(onButton ? {} : { " ": toggle }) };
    const run = keys[e.key];
    if (run) { e.preventDefault(); run(); }
  };

  const at = (t) => `${duration ? Math.min(100, Math.max(0, (t / duration) * 100)) : 0}%`;
  const show = controlsVisible || !playing || !!panel;
  const sleepLeft = sleep.mode > 0 ? Math.max(1, Math.ceil((sleep.at - Date.now()) / 60000)) : 0;
  const rtl = isArabic(title);
  const repeating = part.b !== null;

  const timeline = (
    <div
      ref={lineRef} role="slider" tabIndex={0} aria-label="Timeline" aria-valuemin={0} aria-valuemax={Math.floor(duration)} aria-valuenow={Math.floor(time)} aria-valuetext={`${fmtTime(time)} of ${fmtTime(duration)}`}
      className="group/line relative h-11 cursor-pointer touch-none select-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
      onPointerDown={(e) => { if (!ready) return; scrubbing.current = true; e.currentTarget.setPointerCapture(e.pointerId); scrubFromEvent(e, false); }}
      onPointerMove={(e) => { if (scrubbing.current) scrubFromEvent(e, false); }}
      onPointerUp={(e) => { if (scrubbing.current) { scrubbing.current = false; scrubFromEvent(e, true); } }}
      onPointerCancel={() => { scrubbing.current = false; setBubble(null); }}
      onKeyDown={(e) => { const by = { ArrowRight: 5, ArrowLeft: -5, PageUp: 60, PageDown: -60 }[e.key]; if (by) { e.preventDefault(); seekTo(time + by); } }}
    >
      {repeating && <span className="absolute inset-y-0 rounded-md bg-brand-gold/20 ring-1 ring-brand-gold/50" style={{ left: at(part.a), width: `calc(${at(part.b)} - ${at(part.a)})` }} />}
      <span className="absolute inset-0 flex items-center gap-[2px]" aria-hidden="true">
        {bars.map((h, i) => {
          const t = ((i + 0.5) / bars.length) * duration;
          return <span key={i} className={`min-w-0 flex-1 rounded-full ${duration && t <= time ? "bg-brand-gold" : duration && t <= buffered ? "bg-white/45" : "bg-white/20"}`} style={{ height: `${Math.round(h * 72)}%` }} />;
        })}
      </span>
      {moments.map((m) => <span key={m} className="absolute top-0 h-2 w-2 -translate-x-1/2 rotate-45 rounded-[2px] bg-[#f6c27a]" style={{ left: at(m) }} aria-hidden="true" />)}
      <span className="absolute inset-y-0.5 w-[3px] -translate-x-1/2 rounded-full bg-white shadow-[0_0_0_3px_rgba(209,118,0,.45)]" style={{ left: at(time) }} aria-hidden="true" />
      {bubble !== null && <span className="absolute -top-8 -translate-x-1/2 rounded-full bg-white px-2.5 py-1 text-[12px] font-bold tabular-nums text-brand-brown-dark shadow" style={{ left: `clamp(28px, ${at(bubble)}, calc(100% - 28px))` }}>{fmtTime(bubble)}</span>}
    </div>
  );

  const round = "ui-press flex shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold disabled:opacity-40";
  const chip = (on) => `ui-press h-10 rounded-full px-4 text-[13px] font-bold transition-colors ${on ? "bg-brand-gold text-white" : "bg-white/10 text-white hover:bg-white/20"}`;
  const tools = [
    { id: "speed", icon: Gauge, label: "Speed", on: rate !== 1, value: rate !== 1 ? `${rate}×` : "" },
    { id: "repeat", icon: Repeat, label: "Repeat", on: part.a !== null, value: repeating ? "On" : "" },
    { id: "moments", icon: Bookmark, label: "Moments", on: moments.length > 0, value: moments.length || "" },
    { id: "sleep", icon: Moon, label: "Sleep", on: sleep.mode !== 0, value: sleepLeft ? `${sleepLeft}m` : sleep.mode === -1 ? "End" : "" },
  ];

  const deck = (
    <div className={fullscreen ? "mx-auto w-full max-w-4xl" : ""}>
      {panel && (
        <div className={`ui-fade mb-3 rounded-2xl p-3 text-white ${fullscreen ? "bg-[#2b1d0d]/95" : "bg-white/[.07]"}`}>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="font-agency text-[18px] leading-none">{{ speed: "Speed", repeat: "Repeat a part", moments: "Saved moments", sleep: "Sleep timer" }[panel]}</p>
            <button type="button" onClick={() => setPanel("")} aria-label="Close" className={`${round} -my-1 h-9 w-9`}><X className="h-4 w-4" /></button>
          </div>
          {panel === "speed" && <div className="flex flex-wrap gap-2">{SPEEDS.map((r) => <button key={r} type="button" aria-pressed={rate === r} onClick={() => changeRate(r)} className={chip(rate === r)}>{r}×</button>)}</div>}
          {panel === "sleep" && <div className="flex flex-wrap gap-2">{SLEEP.map(([m, text]) => <button key={m} type="button" aria-pressed={sleep.mode === m} onClick={() => chooseSleep(m)} className={chip(sleep.mode === m)}>{text}</button>)}</div>}
          {panel === "repeat" && (
            <>
              <p className="mb-2.5 text-[12.5px] leading-snug text-white/70">Good for learning a verse or a du&apos;a. Play to the start and tap Start here, then do the same at the end.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={setStart} className={chip(part.a !== null)}>{part.a !== null ? `From ${fmtTime(part.a)}` : "Start here"}</button>
                <button type="button" onClick={setEnd} disabled={part.a === null} className={`${chip(repeating)} disabled:opacity-40`}>{repeating ? `To ${fmtTime(part.b)}` : "End here"}</button>
                {part.a === null ? <button type="button" onClick={repeatLast} className={chip(false)}>Last 30 seconds</button> : <button type="button" onClick={() => setPart({ a: null, b: null })} className={chip(false)}>Stop repeating</button>}
              </div>
            </>
          )}
          {panel === "moments" && (
            <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
              <button type="button" onClick={addMoment} className={`${chip(true)} inline-flex items-center gap-1.5 pl-3`}><Plus className="h-4 w-4" aria-hidden="true" /> Save {fmtTime(time)}</button>
              {moments.map((m) => (
                <span key={m} className="inline-flex h-10 items-center rounded-full bg-white/10 pl-4 text-[13px] font-bold tabular-nums">
                  <button type="button" onClick={() => { seekTo(m); playerRef.current?.playVideo(); }} aria-label={`Play from ${fmtTime(m)}`} className="h-full hover:text-[#f6c27a]">{fmtTime(m)}</button>
                  <button type="button" onClick={() => keepMoments(moments.filter((x) => x !== m))} aria-label={`Delete ${fmtTime(m)}`} className="flex h-full w-9 items-center justify-center text-white/50 hover:text-white"><X className="h-3.5 w-3.5" /></button>
                </span>
              ))}
              {!moments.length && <p className="w-full text-[12.5px] text-white/70">Save a point you want to come back to. It stays on this device.</p>}
            </div>
          )}
        </div>
      )}

      {timeline}
      <div className="mt-1.5 flex justify-between text-[12px] tabular-nums text-white/75"><span>{fmtTime(time)}</span><span>{duration ? `−${fmtTime(Math.max(0, duration - time))}` : ""}</span></div>

      <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center">
        <div className="flex items-center">
          {canPip && <button type="button" onClick={togglePip} disabled={!ready} aria-pressed={pip} aria-label={pip ? "Close the small window" : "Play in a small window"} title="Small window" className={`${round} h-11 w-11 ${pip ? "text-[#f6c27a]" : ""}`}><PictureInPicture2 className="h-5 w-5" /></button>}
          {fullscreen && <button type="button" onClick={() => setPanel(panel === "speed" ? "" : "speed")} aria-label={`Speed, now ${rate} times`} aria-expanded={panel === "speed"} className={`${round} h-11 min-w-10 gap-1.5 px-1 text-[13px] font-bold sm:px-2.5 ${rate !== 1 || panel === "speed" ? "text-[#f6c27a]" : ""}`}><Gauge className="hidden h-[18px] w-[18px] sm:block" aria-hidden="true" />{rate}×</button>}
          <button type="button" onClick={toggleMute} aria-label={muted ? "Turn the sound on" : "Mute"} className={`${round} hidden h-11 w-11 sm:flex`}>{muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}</button>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <button type="button" onClick={() => jump(-10)} disabled={!ready} aria-label="Back 10 seconds" className={`${round} relative h-12 w-12`}><RotateCcw className="h-7 w-7" strokeWidth={1.75} /><span className="absolute text-[9px] font-bold" aria-hidden="true">10</span></button>
          <button type="button" onClick={ended ? startOver : toggle} disabled={!ready} aria-label={ended ? "Play again" : playing ? "Pause" : "Play"}
            className="ui-press flex h-16 w-16 items-center justify-center rounded-full bg-brand-gold text-white shadow-[0_8px_24px_-6px_rgba(209,118,0,.8)] transition-colors hover:bg-white hover:text-brand-brown-dark focus:outline-none focus-visible:ring-4 focus-visible:ring-white/60 disabled:opacity-60">
            {ended ? <RotateCcw className="h-7 w-7" /> : playing ? <Pause className="h-7 w-7 fill-current" /> : <Play className="ml-1 h-7 w-7 fill-current" />}
          </button>
          <button type="button" onClick={() => jump(10)} disabled={!ready} aria-label="Forward 10 seconds" className={`${round} relative h-12 w-12`}><RotateCw className="h-7 w-7" strokeWidth={1.75} /><span className="absolute text-[9px] font-bold" aria-hidden="true">10</span></button>
        </div>
        <div className="flex items-center justify-end">
          <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Exit full screen" : "Full screen"} title="Full screen" className={`${round} h-11 w-11`}>{fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}</button>
        </div>
      </div>

      {!compact && !fullscreen && (
        <div className="mt-3 grid grid-cols-5 gap-0.5 border-t border-white/10 pt-2">
          {tools.map(({ id, icon: Icon, label, on, value }) => (
            <button key={id} type="button" onClick={() => setPanel(panel === id ? "" : id)} aria-expanded={panel === id}
              className={`${round} h-14 flex-col gap-1 !rounded-2xl text-[11.5px] font-bold ${panel === id ? "bg-white/10" : ""} ${on ? "!text-[#f6c27a]" : ""}`}>
              <span className="flex items-center gap-1"><Icon className="h-[18px] w-[18px]" aria-hidden="true" />{value !== "" && <span className="text-[11px] tabular-nums">{value}</span>}</span>{label}
            </button>
          ))}
          <button type="button" onClick={share} aria-label="Share from this moment" className={`${round} h-14 flex-col gap-1 !rounded-2xl text-[11.5px] font-bold`}><Share2 className="h-[18px] w-[18px]" aria-hidden="true" />Share</button>
        </div>
      )}
    </div>
  );

  return (
    <div
      ref={wrapRef} role="region" aria-label={`Video player${title ? `: ${title}` : ""}`}
      onPointerMove={(e) => { if (e.pointerType !== "touch") poke(); }} onKeyDown={onKey}
      className={`group select-none overflow-hidden bg-[#2b1d0d] font-lato text-white ${fullscreen ? "fixed inset-0 z-[9999] h-dvh w-screen bg-black" : `relative mx-auto w-full rounded-[22px] ring-1 ring-white/10 ${room.className}`} ${fullscreen && !show ? "cursor-none" : ""}`}
      style={fullscreen ? undefined : room.style}
    >
      <div className={`relative overflow-hidden bg-black ${fullscreen ? "h-full w-full" : "w-full"}`} style={fullscreen ? undefined : { aspectRatio: shape }}>
        {/* Cover while loading */}
        {!ready && poster && <div className="absolute inset-0 bg-cover bg-center opacity-60" style={{ backgroundImage: `url("${poster}")` }} />}

        {/* The picture never receives taps: the layer above handles everything */}
        {src
          ? <video ref={videoRef} playsInline preload="metadata" poster={poster || undefined} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
          : <div className="pointer-events-none absolute inset-0"><div id={holderId} className="h-full w-full" /></div>}
        {overlay}
        {!src && <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-14 bg-gradient-to-b from-black via-black/90 to-transparent" />}

        <button type="button" data-stage onClick={onStage} aria-label={playing ? "Pause video" : "Play video"} className="absolute inset-0 z-20 cursor-pointer touch-manipulation focus:outline-none" />

        {(!ready || (waiting && playing)) && !failed && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center" role="status" aria-label="Loading">
            <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[#2b1d0d]/80"><span className="absolute inset-0 animate-spin rounded-full border-[3px] border-white/15 border-t-brand-gold" /><LionHead centred className="h-10 w-auto text-brand-gold" /></span>
          </div>
        )}

        {failed && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-[#2b1d0d]/95 p-6 text-center">
            <AlertTriangle className="h-8 w-8 text-brand-gold" aria-hidden="true" />
            <p className="text-sm">This video can&apos;t be played right now. Check your connection.</p>
            {src ? <button type="button" onClick={() => { setFailed(false); setReady(false); videoRef.current?.load(); }} className={chip(true)}>Try again</button>
              : <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noopener noreferrer" className={`${chip(true)} inline-flex items-center`}>Open on YouTube</a>}
          </div>
        )}

        {ready && !playing && !failed && !ended && !pip && (
          <span className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/25">
            <span className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-brand-gold shadow-[0_0_0_10px_rgba(209,118,0,.28)]"><Play className="ml-1 h-8 w-8 fill-current" aria-hidden="true" /></span>
          </span>
        )}

        {pip && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#2b1d0d] p-4 text-center">
            <PictureInPicture2 className="h-8 w-8 text-brand-gold" aria-hidden="true" />
            <p className="text-[14px] font-bold">Playing in a small window</p>
            <button type="button" onClick={togglePip} className={chip(true)}>Bring it back</button>
          </div>
        )}

        {needsUnmute && playing && (
          <button type="button" onClick={unmute} className="ui-press absolute left-3 top-3 z-40 flex h-11 items-center gap-2 rounded-full bg-brand-gold px-4 text-[13px] font-bold shadow-lg"><VolumeX className="h-4 w-4" aria-hidden="true" /> Tap for sound</button>
        )}

        {resumedAt > 5 && time - resumedAt < 8 && time >= resumedAt - 1 && ready && !pip && (
          <div className="ui-fade absolute bottom-3 left-3 z-40 flex h-10 items-center gap-3 rounded-full bg-[#2b1d0d]/90 px-4 text-[12.5px]">
            Continuing from {fmtTime(resumedAt)}<button type="button" onClick={startOver} className="h-full font-bold text-[#f6c27a]">Start over</button>
          </div>
        )}

        {toast && (
          <span role="status" className={`pointer-events-none absolute z-40 flex items-center justify-center text-[13px] font-bold ${toast.side ? `inset-y-0 w-[38%] bg-white/10 ${toast.side === "left" ? "left-0 rounded-r-full" : "right-0 rounded-l-full"}` : "left-1/2 top-4 h-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#2b1d0d]/90 px-4"}`}>{toast.side ? <span className="rounded-full bg-[#2b1d0d]/85 px-3 py-1.5">{toast.text}</span> : toast.text}</span>
        )}

        {/* Up next */}
        {ended && hasNext && countdown > 0 && (
          <div className="absolute inset-0 z-40 flex items-center gap-3 bg-[#2b1d0d]/95 p-4 sm:gap-6 sm:p-8">
            {next.image && <span className="aspect-video w-[38%] shrink-0 rounded-xl bg-cover bg-center" style={{ backgroundImage: `url("${next.image}")` }} />}
            <div className="min-w-0 flex-1">
              <p className="text-[12px] text-white/70">Up next in {countdown}</p>
              <p dir={isArabic(next.title) ? "rtl" : "ltr"} className={`line-clamp-2 leading-tight ${isArabic(next.title) ? "font-tajawal text-[17px] font-bold" : "font-agency text-[20px]"}`}>{next.title}</p>
              <div className="mt-2.5 flex flex-wrap gap-2"><Link href={next.href} className={`${chip(true)} inline-flex items-center`}>Play now</Link><button type="button" onClick={() => setCountdown(0)} className={chip(false)}>Cancel</button></div>
            </div>
          </div>
        )}

        {fullscreen && (
          <>
            <div className={`pointer-events-none absolute inset-x-0 top-0 z-30 bg-gradient-to-b from-black/70 to-transparent px-5 pb-12 pt-4 transition-opacity duration-300 ${show ? "opacity-100" : "opacity-0"}`}>
              <p dir={rtl ? "rtl" : "ltr"} className={`truncate ${rtl ? "text-right font-tajawal text-[16px] font-bold" : "font-agency text-[16px]"}`}>{title}</p>
            </div>
            <div className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-16 transition-opacity duration-300 ${show ? "opacity-100" : "pointer-events-none opacity-0"}`}>{deck}</div>
          </>
        )}
      </div>

      {!fullscreen && <div className="bg-gradient-to-b from-[#3a2813] to-[#2b1d0d] px-4 pb-3 pt-3 sm:px-6 sm:pb-4">{deck}</div>}
    </div>
  );
}
