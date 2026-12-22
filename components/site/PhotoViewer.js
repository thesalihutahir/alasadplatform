'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { X, ChevronLeft, ChevronRight, Download, Share2, Check } from 'lucide-react';

/*
 * Full-screen photo viewer shared by the gallery pages.
 * - Swipe (phones), arrow buttons and keyboard arrows move through `photos`.
 * - Tap the photo to hide or show the bars. Esc closes.
 * - Download saves the original file through /api/photo (same origin, attachment).
 */

function downloadHref(photo) {
    const url = photo?.url || '';
    if (/^https:\/\/(firebasestorage|storage)\.googleapis\.com\//.test(url)) {
        return `/api/photo?src=${encodeURIComponent(url)}&name=${encodeURIComponent(photo.name || 'al-asad-photo')}`;
    }
    return url; // local or other files: the browser decides
}

export default function PhotoViewer({ photos, index, onIndex, onClose, title, subtitle }) {
    const [chrome, setChrome] = useState(true);
    const [copied, setCopied] = useState(false);
    const touch = useRef(null);
    const swiped = useRef(false);
    const strip = useRef(null);
    const count = photos.length;
    const photo = photos[index];

    const go = useCallback((d) => { if (count > 1) onIndex((index + d + count) % count); }, [index, count, onIndex]);

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowRight') go(1);
            else if (e.key === 'ArrowLeft') go(-1);
        };
        window.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
    }, [go, onClose]);

    // Keep the current thumbnail in view
    useEffect(() => {
        strip.current?.querySelector(`[data-i="${index}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    }, [index]);

    if (!photo) return null;

    const share = async () => {
        const url = window.location.href;
        try {
            if (navigator.share) await navigator.share({ title: title || 'Al-Asad Gallery', url });
            else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }
        } catch { /* closed */ }
    };

    const onTouchStart = (e) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY, at: Date.now() }; };
    const onTouchEnd = (e) => {
        const s = touch.current; touch.current = null;
        if (!s) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - s.x; const dy = t.clientY - s.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) { swiped.current = true; go(dx < 0 ? 1 : -1); }
        else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) { swiped.current = true; onClose(); } // swipe down to close
    };

    const bar = `transition-opacity duration-200 ${chrome ? 'opacity-100' : 'opacity-0 pointer-events-none'}`;
    const round = 'ui-press w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors';

    return (
        <div role="dialog" aria-modal="true" aria-label="Photo viewer" className="ui-fade fixed inset-0 z-[60] bg-[#0d0905] text-white select-none">
            {/* Photo */}
            <div className="absolute inset-0" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onClick={() => { if (swiped.current) { swiped.current = false; return; } setChrome((c) => !c); }}>
                <Image key={photo.id || photo.url} src={photo.url} alt={photo.alt || photo.name || title || 'Gallery photo'} fill sizes="100vw" priority className="ui-fade object-contain" />
            </div>
            {/* Preload neighbours */}
            {count > 1 && [photos[(index + 1) % count], photos[(index - 1 + count) % count]].map((p) => (
                <link key={`pre-${p.id || p.url}`} rel="preload" as="image" href={p.url} />
            ))}

            {/* Top bar */}
            <div className={`absolute inset-x-0 top-0 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-6 bg-gradient-to-b from-black/70 to-transparent flex items-center justify-between ${bar}`}>
                <button type="button" onClick={onClose} aria-label="Close" className={round}><X className="w-5 h-5" /></button>
                <span className="text-[13px] font-bold text-white/80 tabular-nums">{count > 1 ? `${index + 1} / ${count}` : ''}</span>
                <button type="button" onClick={share} aria-label="Share" className={round}>{copied ? <Check className="w-[18px] h-[18px] text-brand-gold" /> : <Share2 className="w-[18px] h-[18px]" />}</button>
            </div>

            {/* Side arrows */}
            {count > 1 && (<>
                <button type="button" aria-label="Previous photo" onClick={() => go(-1)} className={`flex absolute left-2 md:left-5 top-1/2 -translate-y-1/2 w-10 h-10 md:w-11 md:h-11 rounded-full bg-black/40 backdrop-blur hover:bg-black/60 items-center justify-center ${bar}`}><ChevronLeft className="w-6 h-6" /></button>
                <button type="button" aria-label="Next photo" onClick={() => go(1)} className={`flex absolute right-2 md:right-5 top-1/2 -translate-y-1/2 w-10 h-10 md:w-11 md:h-11 rounded-full bg-black/40 backdrop-blur hover:bg-black/60 items-center justify-center ${bar}`}><ChevronRight className="w-6 h-6" /></button>
            </>)}

            {/* Bottom panel */}
            <div className={`absolute inset-x-0 bottom-0 px-4 md:px-8 pt-10 pb-[max(16px,env(safe-area-inset-bottom))] bg-gradient-to-t from-black via-black/85 to-transparent ${bar}`}>
                <div className="max-w-3xl mx-auto">
                    {(title || subtitle) && (
                        <div className="mb-3 min-w-0">
                            {title && <p className="font-agency text-[20px] md:text-2xl leading-tight truncate">{title}</p>}
                            {subtitle && <p className="text-[12px] text-white/55 mt-0.5">{subtitle}</p>}
                        </div>
                    )}
                    <a href={downloadHref(photo)} download={photo.name || 'al-asad-photo.jpg'} rel="noopener"
                        className="ui-press flex items-center justify-center gap-2 h-11 rounded-full bg-brand-gold text-white text-[14px] font-bold hover:bg-white hover:text-brand-brown-dark transition-colors">
                        <Download className="w-[18px] h-[18px]" /> Download
                    </a>
                    {count > 1 && (
                        <div ref={strip} className="mt-2 -mx-1 p-1 flex gap-2 overflow-x-auto no-scrollbar">
                            {photos.map((p, i) => (
                                <button key={p.id || p.url} type="button" data-i={i} onClick={() => onIndex(i)} aria-label={`Photo ${i + 1}`} aria-current={i === index}
                                    className={`relative shrink-0 w-[52px] h-[52px] rounded-xl overflow-hidden transition-all ${i === index ? 'ring-2 ring-brand-gold opacity-100' : 'opacity-50 hover:opacity-90'}`}>
                                    <Image src={p.url} alt="" fill sizes="52px" className="object-cover" />
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
