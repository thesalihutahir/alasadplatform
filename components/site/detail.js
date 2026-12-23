"use client";
// Shared building blocks for every "view" page (eBook, audio, video, podcast, series, collection, album, article, program).
// Same card language as the homepage: sand page, white 22px cards, one dark header card per page.
import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Heart, Share2, Check, Search, ArrowUpDown, ChevronRight } from 'lucide-react';
import { db } from '@/lib/firebase';
import { doc, updateDoc, increment } from 'firebase/firestore';
import { playerWidth, videoShape } from '@/components/site/playerWidth';
import Typeset from '@/components/site/Typeset';

const isArabic = (t) => /[\u0600-\u06FF]/.test(t || '');

/** Dark header card for a single item. The cover sits inside the card, title and actions below it. */
export function DetailHeader({ backHref, backLabel = 'Back', cover, coverShape = 'square', chips = [], title, subtitle, meta, top, backdrop, children }) {
    const rtl = isArabic(title);
    const shape = {
        book: 'w-[118px] md:w-[180px] aspect-[2/3] rounded-xl',
        square: 'w-[150px] md:w-[220px] aspect-square rounded-2xl',
        wide: 'w-full max-w-[520px] aspect-video rounded-2xl',
        none: '',
    }[coverShape];
    return (
        <div className="px-5 md:px-8 pt-3 md:pt-6">
            <div className="ui-rise relative max-w-5xl mx-auto overflow-hidden rounded-[28px] bg-brand-brown-dark text-white">
                {(backdrop || cover) && (
                    <div className="absolute inset-0" aria-hidden="true">
                        <Image src={backdrop || cover} alt="" fill sizes="100vw" className="object-cover opacity-25 blur-2xl scale-110" />
                        <div className="absolute inset-0 bg-gradient-to-b from-[#2B1D0D]/40 via-brand-brown-dark/80 to-brand-brown-dark" />
                    </div>
                )}
                <div className="relative px-5 pt-4 pb-6 md:px-10 md:pt-6 md:pb-10">
                    {backHref && (
                        <Link href={backHref} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 text-white/80 hover:bg-white/20 text-[11px] font-bold transition-colors">
                            <ArrowLeft className="w-3.5 h-3.5" /> {backLabel}
                        </Link>
                    )}
                    {top && <div className="mt-4 md:mt-6 -mx-2 md:mx-0">{top}</div>}
                    <div className={`mt-4 md:mt-6 flex flex-col ${coverShape === 'wide' ? '' : 'md:flex-row md:items-end'} items-center gap-5 md:gap-8`}>
                        {cover && coverShape !== 'none' && (
                            <div className={`relative shrink-0 overflow-hidden shadow-2xl shadow-black/40 ring-1 ring-white/10 bg-white/5 ${shape}`}>
                                <Image src={cover} alt={title || ''} fill sizes="(max-width: 768px) 60vw, 260px" className="object-cover" priority />
                            </div>
                        )}
                        <div className={`w-full min-w-0 text-center ${coverShape === 'wide' ? '' : 'md:text-left'}`}>
                            {chips.length > 0 && (
                                <div className={`flex flex-wrap gap-1.5 mb-2.5 justify-center ${coverShape === 'wide' ? '' : 'md:justify-start'}`}>
                                    {chips.filter(Boolean).map((c, i) => (
                                        <span key={i} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${i === 0 ? 'bg-brand-gold text-white' : 'bg-white/10 text-white/85'}`}>{c}</span>
                                    ))}
                                </div>
                            )}
                            <h1 dir={rtl ? 'rtl' : 'ltr'} className={`leading-tight ${rtl ? 'font-tajawal font-bold text-[24px] md:text-4xl' : 'font-agency text-[28px] md:text-5xl'}`}>{title}</h1>
                            {subtitle && <p className="mt-1.5 text-[13px] md:text-base text-white/70">{subtitle}</p>}
                            {meta && <div className="mt-1 text-[11.5px] md:text-sm text-white/50">{meta}</div>}
                            {children && <div className="mt-4 md:mt-6">{children}</div>}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

/** Dark card for a video: back button and labels, the title at reading size, then the player. */
export function VideoHeader({ backHref, backLabel, chips = [], title, meta, backdrop, size, children }) {
    const rtl = isArabic(title);
    const room = playerWidth(videoShape(size)); // as wide as the player under it
    return (
        <div className="px-5 md:px-8 pt-3 md:pt-6">
            <div className="ui-rise relative max-w-5xl mx-auto overflow-hidden rounded-[28px] bg-brand-brown-dark text-white">
                {backdrop && (
                    <div className="absolute inset-0" aria-hidden="true">
                        <Image src={backdrop} alt="" fill sizes="100vw" className="object-cover opacity-25 blur-2xl scale-110" />
                        <div className="absolute inset-0 bg-gradient-to-b from-[#2B1D0D]/40 via-brand-brown-dark/80 to-brand-brown-dark" />
                    </div>
                )}
                <div className="relative p-3 md:px-10 md:py-6">
                    <div className={`mx-auto w-full px-1 md:px-0 ${room.className}`} style={room.style}>
                        <div className="flex items-center justify-between gap-3">
                            <Link href={backHref} className="inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 text-white/80 hover:bg-white/20 text-[11px] font-bold transition-colors">
                                <ArrowLeft className="w-3.5 h-3.5" /> {backLabel}
                            </Link>
                            <div className="flex flex-wrap justify-end gap-1.5">
                                {chips.filter(Boolean).map((c, i) => <span key={c} className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${i === 0 ? 'bg-brand-gold text-white' : 'bg-white/10 text-white/85'}`}>{c}</span>)}
                            </div>
                        </div>
                        <div dir={rtl ? 'rtl' : 'ltr'} className="mb-3 mt-3 text-start">
                            <h1 className={`text-[16px] leading-[1.35] ${rtl ? 'font-tajawal font-bold' : 'font-agency'}`}>{title}</h1>
                            {meta && <div className="mt-0.5 text-[12px] text-white/60">{meta}</div>}
                        </div>
                    </div>
                    {children}
                </div>
            </div>
        </div>
    );
}

/** Two equal buttons side by side (e.g. Read online | Download). */
export function ActionPair({ children }) {
    return <div className="grid grid-cols-2 gap-2.5 max-w-md mx-auto md:mx-0">{children}</div>;
}

export function PrimaryAction({ onClick, href, icon: Icon, children, ...rest }) {
    const cls = 'ui-press inline-flex items-center justify-center gap-2 h-11 md:h-12 px-4 rounded-full bg-brand-gold text-white text-[13px] md:text-sm font-bold hover:bg-white hover:text-brand-brown-dark transition-colors';
    if (href) return <a href={href} className={cls} {...rest}>{Icon && <Icon className="w-4 h-4" />}{children}</a>;
    return <button type="button" onClick={onClick} className={cls} {...rest}>{Icon && <Icon className="w-4 h-4" />}{children}</button>;
}

export function SecondaryAction({ onClick, href, icon: Icon, children, ...rest }) {
    const cls = 'ui-press inline-flex items-center justify-center gap-2 h-11 md:h-12 px-4 rounded-full bg-white/10 border border-white/20 text-white text-[13px] md:text-sm font-bold hover:bg-white hover:text-brand-brown-dark transition-colors';
    if (href) return <a href={href} className={cls} {...rest}>{Icon && <Icon className="w-4 h-4" />}{children}</a>;
    return <button type="button" onClick={onClick} className={cls} {...rest}>{Icon && <Icon className="w-4 h-4" />}{children}</button>;
}

/** White strip under the header: small facts on the left, like + share on the right. Wraps instead of overflowing. */
export function InfoStrip({ facts = [], children }) {
    return (
        <div className="px-5 md:px-8 -mt-0 pt-3 md:pt-5">
            <div className="max-w-5xl mx-auto bg-white rounded-[22px] p-3 md:p-4 flex flex-wrap items-center gap-x-4 gap-y-2.5 justify-between">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] md:text-[13px] text-gray-500 font-bold">
                    {facts.filter((f) => f && f.label).map(({ icon: Icon, label }, i) => (
                        <span key={i} className="inline-flex items-center gap-1.5">{Icon && <Icon className="w-3.5 h-3.5 text-brand-gold" />}{label}</span>
                    ))}
                </div>
                <div className="flex items-center gap-2">{children}</div>
            </div>
        </div>
    );
}

/** Like counter stored on the item (one like per browser). */
export function LikeButton({ col, id, initial = 0, storageKey }) {
    const key = storageKey || `liked_${col}_${id}`;
    const [likes, setLikes] = useState(initial || 0);
    const [liked, setLiked] = useState(false);
    useEffect(() => { try { if (localStorage.getItem(key)) setLiked(true); } catch { /* private mode */ } }, [key]);
    const like = async () => {
        if (liked) return;
        setLiked(true); setLikes((n) => n + 1);
        try { localStorage.setItem(key, 'true'); } catch { /* private mode */ }
        try { await updateDoc(doc(db, col, id), { likes: increment(1) }); } catch (e) { console.error('Like failed', e); }
    };
    return (
        <button type="button" onClick={like} disabled={liked} aria-pressed={liked} aria-label={liked ? 'Liked' : 'Like'}
            className={`ui-press inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[12px] font-bold transition-colors ${liked ? 'bg-red-50 text-red-500' : 'bg-brand-sand text-brand-brown-dark hover:bg-red-50 hover:text-red-500'}`}>
            <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} /> {likes}
        </button>
    );
}

/** Uses the phone's share sheet when there is one, otherwise copies the link. */
export function ShareButton({ title }) {
    const [copied, setCopied] = useState(false);
    const share = async () => {
        const url = window.location.href;
        try {
            if (navigator.share) { await navigator.share({ title, url }); return; }
            await navigator.clipboard.writeText(url);
            setCopied(true); setTimeout(() => setCopied(false), 2000);
        } catch { /* share sheet closed */ }
    };
    return (
        <button type="button" onClick={share} className="ui-press inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-brand-brown-dark text-white text-[12px] font-bold hover:bg-brand-gold transition-colors">
            {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />} {copied ? 'Copied' : 'Share'}
        </button>
    );
}

/** Page body: main column + side column on desktop, one column on phones. */
export function DetailBody({ main, side }) {
    return (
        <div className="px-5 md:px-8 pt-3 md:pt-5 pb-10 md:pb-20">
            <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3 md:gap-5 items-start">
                <div className="lg:col-span-8 space-y-3 md:space-y-5 min-w-0">{main}</div>
                {side && <aside className="lg:col-span-4 space-y-3 md:space-y-5 min-w-0">{side}</aside>}
            </div>
        </div>
    );
}

/** White card with an optional heading. */
export function Panel({ title, icon: Icon, action, children, dir, className = '' }) {
    return (
        <section data-reveal className={`bg-white rounded-[22px] p-4 md:p-6 ${className}`} dir={dir}>
            {title && (
                <div className="flex items-center justify-between gap-3 mb-3 md:mb-4">
                    <h2 className="font-agency text-[21px] md:text-2xl text-brand-brown-dark flex items-center gap-2">{Icon && <Icon className="w-[18px] h-[18px] text-brand-gold" />}{title}</h2>
                    {action}
                </div>
            )}
            {children}
        </section>
    );
}

/** Compact row used for "more like this" lists (same as the homepage Latest Updates rows). */
export function RelatedRow({ href, image, title, meta, shape = 'square', active = false }) {
    const rtl = isArabic(title);
    const box = shape === 'book' ? 'w-12 aspect-[2/3]' : shape === 'wide' ? 'w-24 aspect-video' : 'w-14 h-14';
    return (
        <Link href={href} className={`group flex items-center gap-3 p-2 -mx-2 rounded-2xl transition-colors ${active ? 'bg-brand-sand' : 'hover:bg-brand-sand/70'}`}>
            <span className={`relative shrink-0 overflow-hidden rounded-xl bg-brand-sand ${box}`}>
                {image && <Image src={image} alt="" fill sizes="96px" className="object-cover group-hover:scale-105 transition-transform duration-500" />}
            </span>
            <span className="min-w-0 flex-1">
                <span dir={rtl ? 'rtl' : 'ltr'} className={`text-[13.5px] leading-snug font-bold text-brand-brown-dark line-clamp-2 group-hover:text-brand-gold transition-colors ${rtl ? 'font-tajawal text-right' : ''}`}>{title}</span>
                {meta && <span className="block text-[11px] text-gray-400 mt-0.5">{meta}</span>}
            </span>
        </Link>
    );
}

/** Long text (description / about). */
export function Prose({ text, dir, lang, fallback = 'No description yet.' }) {
    const rtl = dir === 'rtl';
    return <Typeset key={text || ''} dir={rtl ? 'rtl' : 'ltr'} lang={lang} className={`whitespace-pre-line text-[14px] md:text-[15px] leading-[1.7] text-gray-600 ${rtl ? 'font-arabic text-[17px] md:text-[18px] leading-[1.85]' : ''}`}>{text || fallback}</Typeset>;
}

/** Search + sort bar above a list of items. */
export function ListToolbar({ title, icon: Icon, count, search, onSearch, placeholder = 'Search…', sortDesc, onSort, rtl = false }) {
    return (
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-3 md:mb-5">
            <h2 className="font-agency text-[23px] md:text-3xl text-brand-brown-dark flex items-center gap-2">
                {Icon && <Icon className="w-5 h-5 text-brand-gold" />}{title}
                {typeof count === 'number' && <span className="ml-1 px-2 py-0.5 rounded-full bg-white text-[11px] font-lato font-bold text-gray-500">{count}</span>}
            </h2>
            <div className="flex items-center gap-2 w-full md:w-auto">
                {onSearch && (
                    <label className="relative flex-1 md:w-72">
                        <span className="sr-only">{placeholder}</span>
                        <Search className={`absolute top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 ${rtl ? 'right-3.5' : 'left-3.5'}`} />
                        <input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder={placeholder} dir={rtl ? 'rtl' : 'ltr'}
                            className={`w-full h-11 rounded-full bg-white border border-transparent focus:border-brand-gold/40 outline-none text-[13.5px] ${rtl ? 'pr-10 pl-4 font-arabic' : 'pl-10 pr-4'}`} />
                    </label>
                )}
                {onSort && (
                    <button type="button" onClick={onSort} aria-label={sortDesc ? 'Show oldest first' : 'Show newest first'}
                        className="ui-press shrink-0 inline-flex items-center gap-1.5 h-11 px-4 rounded-full bg-white text-[12px] font-bold text-brand-brown-dark hover:text-brand-gold">
                        <ArrowUpDown className="w-4 h-4" /> {sortDesc ? 'Newest' : 'Oldest'}
                    </button>
                )}
            </div>
        </div>
    );
}

/** One item in a list: white card row with a thumbnail, like the homepage Latest Updates. */
export function ItemRow({ href, image, title, meta, badge, shape = 'square', action, index }) {
    const rtl = isArabic(title);
    const box = shape === 'wide' ? 'w-[104px] aspect-video' : shape === 'book' ? 'w-12 aspect-[2/3]' : 'w-16 h-16';
    return (
        <div data-reveal className="ui-lift group relative flex items-center gap-3 p-2.5 md:p-3 rounded-[18px] bg-white">
            <Link href={href} className="absolute inset-0 rounded-[18px]" aria-label={title} />
            <span className={`relative shrink-0 overflow-hidden rounded-xl bg-brand-sand ${box}`}>
                {image && <Image src={image} alt="" fill sizes="120px" className="object-cover group-hover:scale-105 transition-transform duration-500" />}
                {typeof index === 'number' && <span className="absolute left-1 top-1 min-w-[20px] h-5 px-1 rounded-full bg-black/55 text-white text-[10px] font-bold flex items-center justify-center">{index}</span>}
            </span>
            <span dir={rtl ? 'rtl' : 'ltr'} className={`min-w-0 flex-1 pointer-events-none ${rtl ? 'text-right' : ''}`}>
                {badge && <span className="block truncate mb-0.5 text-brand-gold text-[10px] font-bold uppercase tracking-[0.12em]">{badge}</span>}
                <span className={`block text-[14px] leading-snug font-bold text-brand-brown-dark line-clamp-2 group-hover:text-brand-gold transition-colors ${rtl ? 'font-tajawal text-[14.5px]' : ''}`}>{title}</span>
                {meta && <span dir="auto" className="block truncate text-[11px] text-gray-400 mt-1">{meta}</span>}
            </span>
            {action && <span className="relative z-10 shrink-0">{action}</span>}
        </div>
    );
}

/** Small round icon button used as a row action (download etc). */
export function RowIconButton({ onClick, icon: Icon, label }) {
    return (
        <button type="button" onClick={onClick} aria-label={label} title={label}
            className="ui-press w-9 h-9 rounded-full bg-brand-sand text-brand-brown-dark flex items-center justify-center hover:bg-brand-gold hover:text-white transition-colors">
            <Icon className="w-4 h-4" />
        </button>
    );
}

/** Friendly empty state. */
export function EmptyState({ icon: Icon, title, text }) {
    return (
        <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-[22px] bg-white">
            <span className="w-14 h-14 rounded-full bg-brand-sand flex items-center justify-center mb-3">{Icon && <Icon className="w-6 h-6 text-brand-gold" />}</span>
            <p className="font-agency text-xl text-brand-brown-dark">{title}</p>
            {text && <p className="text-[13px] text-gray-500 mt-1 max-w-xs">{text}</p>}
        </div>
    );
}

/** Book tile: cover, then a short bold title (app: book card, 13.5px bold). */
export function BookCard({ href, cover, title, meta, badge }) {
    const rtl = isArabic(title);
    return (
        <Link href={href} data-reveal className="group block">
            <span className="ui-lift relative block aspect-[2/3] rounded-2xl overflow-hidden bg-white">
                {cover && <Image src={cover} alt="" fill sizes="(max-width: 768px) 45vw, 220px" className="object-cover group-hover:scale-105 transition-transform duration-500" />}
                {badge && <span className="absolute left-2 top-2 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur text-white text-[10px] font-bold">{badge}</span>}
            </span>
            <span dir={rtl ? 'rtl' : 'ltr'} className={`mt-2 text-[13.5px] md:text-[14.5px] font-bold leading-snug text-brand-brown-dark line-clamp-2 group-hover:text-brand-gold transition-colors ${rtl ? 'font-tajawal text-right' : ''}`}>{title}</span>
            {meta && <span className="block text-[11px] text-gray-400 mt-0.5 truncate">{meta}</span>}
        </Link>
    );
}

/** Share button styled for the dark header (pairs with PrimaryAction). */
export function ShareOnDark({ title }) {
    const [copied, setCopied] = useState(false);
    const share = async () => {
        const url = window.location.href;
        try {
            if (navigator.share) { await navigator.share({ title, url }); return; }
            await navigator.clipboard.writeText(url);
            setCopied(true); setTimeout(() => setCopied(false), 2000);
        } catch { /* share sheet closed */ }
    };
    return <SecondaryAction icon={copied ? Check : Share2} onClick={share}>{copied ? 'Copied' : 'Share'}</SecondaryAction>;
}

/** Overview-page controls: search, language chips and sort in one compact block. */
export function FilterBar({ search, onSearch, placeholder = 'Search…', options = [], active, onChange, sortDesc, onSort, extra }) {
    return (
        <div className="px-5 md:px-8">
            <div className="max-w-6xl mx-auto bg-white rounded-[22px] p-2.5 md:p-3 flex flex-col md:flex-row md:items-center gap-2.5">
                <label className="relative flex-1">
                    <span className="sr-only">{placeholder}</span>
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder={placeholder}
                        className="w-full h-11 rounded-full bg-brand-sand pl-10 pr-4 text-[13.5px] outline-none border border-transparent focus:bg-white focus:border-brand-gold/40" />
                </label>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {options.map((o) => (
                        <button key={o} type="button" onClick={() => onChange(o)} aria-pressed={active === o}
                            className={`ui-press shrink-0 h-9 px-4 rounded-full text-[12.5px] font-bold transition-colors ${active === o ? 'bg-brand-brown-dark text-white' : 'bg-brand-sand text-brand-brown-dark hover:bg-brand-gold/15'}`}>{o}</button>
                    ))}
                    {extra}
                    {onSort && (
                        <button type="button" onClick={onSort} aria-label={sortDesc ? 'Show oldest first' : 'Show newest first'}
                            className="ui-press shrink-0 inline-flex items-center gap-1 h-9 px-3.5 rounded-full bg-brand-sand text-[12.5px] font-bold text-brand-brown-dark hover:text-brand-gold">
                            <ArrowUpDown className="w-3.5 h-3.5" /> <span className="hidden sm:inline">{sortDesc ? 'Newest' : 'Oldest'}</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

/** Horizontal shelf (series, playlists, collections) with a See all link. */
export function Shelf({ title, href, children }) {
    return (
        <section className="pt-6 md:pt-10">
            <div className="max-w-6xl mx-auto">
                <div className="px-5 md:px-8 flex items-end justify-between mb-3">
                    <h2 className="font-agency text-[23px] md:text-3xl text-brand-brown-dark">{title}</h2>
                    {href && <Link href={href} className="text-[12.5px] text-gray-500 hover:text-brand-gold inline-flex items-center">See all <ChevronRight className="w-4 h-4" /></Link>}
                </div>
                <div className="flex gap-3 md:gap-5 overflow-x-auto snap-x snap-mandatory no-scrollbar px-5 md:px-8 pb-1 scroll-px-5">{children}</div>
            </div>
        </section>
    );
}

/** Card on a shelf (app: Featured card). */
export function ShelfCard({ href, image, title, kind, count, shape = 'square', grid = false }) {
    const rtl = isArabic(title);
    return (
        <Link href={href} data-reveal={grid ? '' : undefined} className={`ui-lift group rounded-[22px] bg-white p-2 ${grid ? 'block w-full' : 'snap-start shrink-0 w-[160px] md:w-[210px]'}`}>
            <span className={`relative block ${shape === 'book' ? 'aspect-[2/3]' : 'aspect-square'} rounded-2xl overflow-hidden bg-brand-sand`}>
                {image && <Image src={image} alt="" fill sizes="220px" className="object-cover group-hover:scale-105 transition-transform duration-500" />}
                {typeof count === 'number' && <span className="absolute right-2 bottom-2 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur text-white text-[10px] font-bold">{count}</span>}
            </span>
            <span className="block px-1.5 pt-2.5 pb-1.5">
                {kind && <span className="block text-[9.5px] font-bold uppercase tracking-wider text-brand-gold">{kind}</span>}
                <span dir={rtl ? 'rtl' : 'ltr'} className={`mt-0.5 leading-tight text-brand-brown-dark line-clamp-2 ${rtl ? 'font-tajawal font-bold text-[14px] text-right' : 'font-agency text-[16.5px] md:text-[18px]'}`}>{title}</span>
            </span>
        </Link>
    );
}

/** "Showing x of y" + Load more. */
export function LoadMore({ shown, total, onMore, noun = 'items' }) {
    return (
        <div className="pt-5 pb-2 text-center">
            <p className="text-[11.5px] font-bold text-gray-400">Showing {shown} of {total} {noun}</p>
            {shown < total && (
                <button type="button" onClick={onMore} className="ui-press mt-3 h-11 px-6 rounded-full bg-white text-[13px] font-bold text-brand-brown-dark hover:text-brand-gold">Load more</button>
            )}
        </div>
    );
}

/** Person card (team, leadership): square photo, name, role, small tags. */
export function PersonCard({ image, name, role, tags = [], bio }) {
    return (
        <div data-reveal className="ui-lift group rounded-[22px] bg-white p-2 flex flex-col">
            <span className="relative block aspect-[4/5] rounded-2xl overflow-hidden bg-brand-sand">
                {image ? <Image src={image} alt={name} fill sizes="(max-width: 768px) 45vw, 260px" className="object-cover object-top group-hover:scale-105 transition-transform duration-700" />
                    : <span className="absolute inset-0 flex items-center justify-center font-agency text-4xl text-brand-brown-dark/20">{(name || '?').charAt(0)}</span>}
            </span>
            <span className="block px-1.5 pt-2.5 pb-1.5">
                {role && <span className="block text-[9.5px] md:text-[10.5px] font-bold uppercase tracking-wider text-brand-gold">{role}</span>}
                <span className="block font-agency text-[17px] md:text-xl leading-tight text-brand-brown-dark mt-0.5">{name}</span>
                {bio && <span className="block text-[12px] text-gray-500 mt-1 leading-snug">{bio}</span>}
                {tags.length > 0 && (
                    <span className="flex flex-wrap gap-1 mt-2">
                        {tags.slice(0, 3).map((t, i) => <span key={i} className="px-2 py-0.5 rounded-full bg-brand-sand text-[10px] font-bold text-brand-brown">{t}</span>)}
                        {tags.length > 3 && <span className="px-1 text-[10px] font-bold text-brand-gold">+{tags.length - 3}</span>}
                    </span>
                )}
            </span>
        </div>
    );
}
