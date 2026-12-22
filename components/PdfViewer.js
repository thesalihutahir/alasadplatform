"use client";

import '@/lib/pdfPolyfills'; // must load before react-pdf
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { ReactReader } from 'react-reader';
import {
    ChevronLeft, ChevronRight, ZoomIn, ZoomOut, X, AlertTriangle,
    Moon, Sun, ExternalLink, Download, RotateCcw
} from 'lucide-react';

// The worker is served from our own domain (copied from node_modules at build time by
// scripts/copy-pdf-worker.mjs). Legacy build = works on older phone browsers too.
pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';

const proxied = (url) => `/api/document?src=${encodeURIComponent(url)}`;
const isEpubUrl = (url) => /\.epub(\?|$|%3F)/i.test(url || '') || /epub/i.test((url || '').split('?')[0]);

/**
 * Full-screen reader for eBooks and papers.
 * PDF: loads the file directly; if the browser blocks that (for example, Storage without
 * CORS headers), it loads the same file through /api/document on our own domain. If both
 * fail, it offers to open or download the file instead of a dead end.
 */
export default function PdfViewer({ url, title, onClose }) {
    const isEpub = isEpubUrl(url);

    const [source, setSource] = useState('direct'); // direct -> proxy -> failed
    const [numPages, setNumPages] = useState(null);
    const [pageNumber, setPageNumber] = useState(1);
    const [zoom, setZoom] = useState(1);
    const [night, setNight] = useState(false);
    const [width, setWidth] = useState(0);
    const [epubLocation, setEpubLocation] = useState(null);
    const [ratio, setRatio] = useState(1.414); // page height / width, from page 1
    const areaRef = useRef(null);
    const pageRefs = useRef([]);
    const pendingJump = useRef(null);
    const storeKey = `reader:${url}`;

    // Lock page scroll behind the reader, and close with Escape.
    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = prev; };
    }, []);

    // Fit the page to the available width (phones first).
    useEffect(() => {
        if (!areaRef.current) return;
        const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        ro.observe(areaRef.current);
        return () => ro.disconnect();
    }, []);

    const fileSrc = source === 'proxy' ? proxied(url) : url;
    // Must be stable between renders, or react-pdf reloads the whole document.
    const file = useMemo(() => ({ url: fileSrc }), [fileSrc]);
    const options = useMemo(() => ({ disableAutoFetch: true, rangeChunkSize: 524288 }), []);

    const onLoadSuccess = (pdf) => {
        const n = pdf.numPages;
        setNumPages(n);
        pdf.getPage(1).then((pg) => {
            const vp = pg.getViewport({ scale: 1 });
            if (vp.width > 0) setRatio(vp.height / vp.width);
        }).catch(() => { /* keep default ratio */ });
        let saved = 1;
        try { saved = Number(localStorage.getItem(storeKey)) || 1; } catch { /* ignore */ }
        saved = Math.min(Math.max(1, saved), n);
        setPageNumber(saved);
        if (saved > 1) pendingJump.current = saved; // resume where the reader stopped
    };
    const onLoadError = (err) => {
        console.error('PDF load error:', err);
        setSource((s) => (s === 'direct' ? 'proxy' : 'failed'));
    };

    // Jump to a page by scrolling the continuous page list.
    const goTo = useCallback((n, smooth = true) => {
        if (!numPages) return;
        const next = Math.min(Math.max(1, n), numPages);
        const el = pageRefs.current[next - 1];
        const area = areaRef.current;
        if (el && area) area.scrollTo({ top: el.offsetTop - 12, behavior: smooth ? 'smooth' : 'auto' });
        setPageNumber(next);
    }, [numPages]);

    // Remember the page being read.
    useEffect(() => {
        if (!numPages) return;
        try { localStorage.setItem(storeKey, String(pageNumber)); } catch { /* ignore */ }
    }, [pageNumber, numPages, storeKey]);

    // Resume jump once the page list has been laid out.
    useEffect(() => {
        if (!numPages || !width || !pendingJump.current) return;
        const n = pendingJump.current;
        pendingJump.current = null;
        requestAnimationFrame(() => goTo(n, false));
    }, [numPages, width, ratio, goTo]);

    // Track which page is on screen while scrolling.
    const onScroll = () => {
        const area = areaRef.current;
        if (!area || !numPages) return;
        const mark = area.scrollTop + area.clientHeight * 0.35;
        let lo = 0, hi = numPages - 1, found = 0;
        while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            const el = pageRefs.current[mid];
            if (el && el.offsetTop <= mark) { found = mid; lo = mid + 1; } else hi = mid - 1;
        }
        if (found + 1 !== pageNumber) setPageNumber(found + 1);
    };

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') onClose?.();
            if (isEpub) return;
            if (e.key === 'ArrowRight') goTo(pageNumber + 1);
            if (e.key === 'ArrowLeft') goTo(pageNumber - 1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [goTo, pageNumber, onClose, isEpub]);


    const pageWidth = Math.max(240, Math.min(width - 24, 860)) * zoom;
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const loadingPage = (
        <div className="bg-white/90 rounded-sm animate-pulse" style={{ width: pageWidth, height: pageWidth * ratio }} aria-hidden="true" />
    );
    // Only pages near the one being read are drawn; the rest keep their space as placeholders.
    const near = (n) => Math.abs(n - pageNumber) <= 2;

    return (
        <div role="dialog" aria-modal="true" aria-label={title ? `Reading ${title}` : 'Document reader'} className="fixed inset-0 z-[110] bg-[#1d140a] flex flex-col h-[100dvh] text-white">
            {/* Top bar */}
            <div className="flex items-center gap-3 px-3 md:px-5 h-14 bg-brand-brown-dark border-b border-white/10 shrink-0" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
                <button onClick={onClose} aria-label="Close reader" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors">
                    <X className="w-5 h-5" />
                </button>
                <div className="min-w-0 flex-1">
                    <p className="font-agency text-lg leading-tight truncate" dir="auto">{title || (isEpub ? 'eBook' : 'Document')}</p>
                    {!isEpub && numPages && <p className="text-[11px] text-white/50 leading-none">Page {pageNumber} of {numPages}</p>}
                </div>
                {!isEpub && (
                    <button onClick={() => setNight((v) => !v)} aria-label={night ? 'Day mode' : 'Night mode'} className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors">
                        {night ? <Sun className="w-5 h-5 text-brand-gold" /> : <Moon className="w-5 h-5" />}
                    </button>
                )}
                <a href={url} target="_blank" rel="noopener noreferrer" aria-label="Open in a new tab" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors">
                    <ExternalLink className="w-5 h-5" />
                </a>
            </div>

            {/* Reading area */}
            <div
                ref={areaRef}
                className={`flex-1 min-h-0 relative ${isEpub ? 'overflow-hidden bg-white' : 'overflow-auto overscroll-contain'}`}
                onScroll={isEpub ? undefined : onScroll}
            >
                {isEpub ? (
                    <ReactReader
                        url={url}
                        location={epubLocation}
                        locationChanged={setEpubLocation}
                        showToc
                        styles={{ container: { overflow: 'hidden', height: '100%' }, readerArea: { backgroundColor: '#f9f9f9', transition: 'undefined' } }}
                    />
                ) : source === 'failed' ? (
                    <div className="h-full flex flex-col items-center justify-center text-center px-8">
                        <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center mb-4">
                            <AlertTriangle className="w-7 h-7 text-brand-gold" />
                        </div>
                        <h2 className="font-agency text-2xl mb-2">We couldn&apos;t open this file here</h2>
                        <p className="text-sm text-white/60 max-w-xs mb-6">You can still read it in your phone&apos;s own viewer, or download it.</p>
                        <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xs sm:max-w-none sm:w-auto">
                            <a href={url} target="_blank" rel="noopener noreferrer" className="px-6 py-3 rounded-full bg-brand-gold text-white font-bold text-sm flex items-center justify-center gap-2">
                                <ExternalLink className="w-4 h-4" /> Open file
                            </a>
                            <a href={url} download className="px-6 py-3 rounded-full border border-white/25 text-white font-bold text-sm flex items-center justify-center gap-2">
                                <Download className="w-4 h-4" /> Download
                            </a>
                            <button onClick={() => setSource('direct')} className="px-6 py-3 rounded-full text-white/70 text-sm flex items-center justify-center gap-2 hover:text-white">
                                <RotateCcw className="w-4 h-4" /> Try again
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="py-3 px-3 flex flex-col items-center gap-3" style={{ minWidth: 'fit-content' }}>
                        <Document
                            key={source}
                            file={file}
                            options={options}
                            onLoadSuccess={onLoadSuccess}
                            onLoadError={onLoadError}
                            loading={loadingPage}
                            error={null}
                            className="flex flex-col items-center gap-3"
                        >
                            {numPages && width > 0 && Array.from({ length: numPages }, (_, i) => (
                                <div
                                    key={i}
                                    ref={(el) => { pageRefs.current[i] = el; }}
                                    data-page={i + 1}
                                    className={`relative shadow-2xl rounded-sm overflow-hidden bg-white ${night ? 'invert hue-rotate-180 brightness-90' : ''}`}
                                    style={{ width: pageWidth, minHeight: pageWidth * ratio }}
                                >
                                    {near(i + 1) ? (
                                        <Page
                                            pageNumber={i + 1}
                                            width={pageWidth}
                                            devicePixelRatio={dpr}
                                            loading={loadingPage}
                                            renderAnnotationLayer={false}
                                            renderTextLayer={false}
                                        />
                                    ) : (
                                        <div className="absolute inset-0 flex items-center justify-center text-gray-300 text-sm" aria-hidden="true">{i + 1}</div>
                                    )}
                                </div>
                            ))}
                        </Document>
                    </div>
                )}
            </div>

            {/* Bottom toolbar (thumb reach on phones) */}
            {!isEpub && source !== 'failed' && (
                <div className="shrink-0 bg-brand-brown-dark border-t border-white/10 px-3 md:px-5 pt-2" style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
                    <div className="max-w-3xl mx-auto flex items-center gap-2 md:gap-4">
                        <button onClick={() => goTo(pageNumber - 1)} disabled={!numPages || pageNumber <= 1} aria-label="Previous page" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10 disabled:opacity-30">
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                        <input
                            type="range"
                            min={1}
                            max={numPages || 1}
                            value={pageNumber}
                            disabled={!numPages}
                            onChange={(e) => goTo(Number(e.target.value))}
                            aria-label="Page"
                            className="flex-1 accent-[#d17600] h-1.5"
                        />
                        <button onClick={() => goTo(pageNumber + 1)} disabled={!numPages || pageNumber >= numPages} aria-label="Next page" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10 disabled:opacity-30">
                            <ChevronRight className="w-5 h-5" />
                        </button>
                        <div className="w-px h-6 bg-white/15 mx-1" />
                        <button onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))} disabled={zoom <= 1} aria-label="Zoom out" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10 disabled:opacity-30">
                            <ZoomOut className="w-5 h-5" />
                        </button>
                        <button onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} disabled={zoom >= 3} aria-label="Zoom in" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10 disabled:opacity-30">
                            <ZoomIn className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
