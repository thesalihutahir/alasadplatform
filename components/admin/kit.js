"use client";

// Shared building blocks for the admin dashboard, in the same card style as the public site:
// sand page, white rounded cards without heavy borders, small bold titles, Agency headings.
// Every list row opens an info sheet (bottom sheet on phones, centred dialog on larger screens)
// that shows the item's details and puts every action in one place.

import Link from 'next/link';
import Image from 'next/image';
import { Search, X, ArrowUpDown, ExternalLink } from 'lucide-react';
import Overlay from '@/components/admin/Overlay';

const isArabic = (t) => /[\u0600-\u06FF]/.test(t || '');

/** Resolve a promise, or null after ms (keeps editors usable when the network is slow). */
export function withTimeout(promise, ms = 8000) {
    return Promise.race([promise, new Promise((r) => setTimeout(() => r(null), ms))]);
}

export function fmtDate(value, withTime = false) {
    if (!value) return '';
    const d = value?.toDate ? value.toDate() : value?.seconds ? new Date(value.seconds * 1000) : new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-NG', withTime
        ? { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }
        : { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
}

/** Page title with a short description, an item count and the main actions. */
export function AdminTitle({ title, subtitle, count, children }) {
    return (
        <div className="ui-rise flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
                <h1 className="hidden lg:block font-agency text-[34px] leading-tight text-[#432e16]">{title}</h1>
                {subtitle && <p className="text-[13px] text-gray-500 mt-0.5">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
                {typeof count === 'number' && (
                    <span className="h-10 px-3.5 inline-flex items-center gap-1.5 rounded-full bg-white text-[12px] font-bold text-gray-500">
                        <span className="text-[15px] text-[#d17600]">{count}</span> total
                    </span>
                )}
                {children}
            </div>
        </div>
    );
}

/** Primary (gold) or secondary (white) pill button; renders a Link when given href. */
export function AdminButton({ href, onClick, icon: Icon, children, tone = 'primary', type = 'button', disabled, className = '' }) {
    const tones = {
        primary: 'bg-[#d17600] text-white hover:bg-[#432e16]',
        dark: 'bg-[#432e16] text-white hover:bg-[#d17600]',
        light: 'bg-white text-[#432e16] hover:text-[#d17600]',
        sand: 'bg-[#F8F6F2] text-[#432e16] hover:bg-[#d17600]/10',
        danger: 'bg-red-50 text-red-600 hover:bg-red-600 hover:text-white',
    };
    const cls = `ui-press inline-flex items-center justify-center gap-2 h-10 px-4 rounded-full text-[13px] font-bold transition-colors disabled:opacity-50 ${tones[tone]} ${className}`;
    if (href) return <Link href={href} className={cls}>{Icon && <Icon className="w-4 h-4" />}{children}</Link>;
    return <button type={type} onClick={onClick} disabled={disabled} className={cls}>{Icon && <Icon className="w-4 h-4" />}{children}</button>;
}

/** One bar for tabs, search, filters and sort. */
export function AdminToolbar({ tabs, activeTab, onTab, search, onSearch, placeholder = 'Search…', sortDesc, onSort, children }) {
    return (
        <div className="bg-white rounded-[22px] p-2.5 flex flex-col lg:flex-row lg:items-center gap-2.5 relative z-20">
            {tabs && (
                <div className="flex bg-[#F8F6F2] p-1 rounded-full overflow-x-auto no-scrollbar shrink-0">
                    {tabs.map((t) => {
                        const Icon = t.icon;
                        const on = activeTab === t.id;
                        return (
                            <button key={t.id} type="button" onClick={() => onTab(t.id)} aria-pressed={on}
                                className={`flex-1 lg:flex-none inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-full text-[12.5px] font-bold whitespace-nowrap transition-colors ${on ? 'bg-white text-[#432e16] shadow-sm' : 'text-gray-500 hover:text-[#432e16]'}`}>
                                {Icon && <Icon className="w-3.5 h-3.5" />}{t.label}
                                {typeof t.count === 'number' && <span className={`text-[10.5px] ${on ? 'text-[#d17600]' : 'text-gray-400'}`}>{t.count}</span>}
                            </button>
                        );
                    })}
                </div>
            )}
            {onSearch && (
                <label className="relative flex-1 min-w-0">
                    <span className="sr-only">{placeholder}</span>
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder={placeholder}
                        className="w-full h-10 rounded-full bg-[#F8F6F2] pl-10 pr-9 text-[13.5px] outline-none border border-transparent focus:bg-white focus:border-[#d17600]/40" />
                    {search && (
                        <button type="button" onClick={() => onSearch('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-500"><X className="w-4 h-4" /></button>
                    )}
                </label>
            )}
            {(children || onSort) && (
                <div className="flex items-center gap-2 shrink-0">
                    {children}
                    {onSort && (
                        <button type="button" onClick={onSort} aria-label={sortDesc ? 'Show oldest first' : 'Show newest first'}
                            className="ui-press inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full bg-[#F8F6F2] text-[12.5px] font-bold text-[#432e16] hover:text-[#d17600]">
                            <ArrowUpDown className="w-3.5 h-3.5" /> {sortDesc ? 'Newest' : 'Oldest'}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

/** Small round icon button used inside rows. Stops the row's own click. */
export function RowAction({ icon: Icon, label, onClick, href, tone = 'default', download }) {
    const cls = `ui-press w-9 h-9 inline-flex items-center justify-center rounded-full transition-colors ${tone === 'danger' ? 'text-gray-400 hover:text-red-600 hover:bg-red-50' : 'text-gray-400 hover:text-[#d17600] hover:bg-[#F8F6F2]'}`;
    if (href) {
        return <a href={href} target="_blank" rel="noopener noreferrer" download={download} aria-label={label} title={label} onClick={(e) => e.stopPropagation()} className={cls}><Icon className="w-4 h-4" /></a>;
    }
    return <button type="button" aria-label={label} title={label} onClick={(e) => { e.stopPropagation(); onClick?.(); }} className={cls}><Icon className="w-4 h-4" /></button>;
}

/**
 * A tappable item row. Tapping anywhere opens the item (usually the info sheet);
 * quick actions on the right stay available for the most common jobs.
 * shape: square | wide | book | round | icon
 */
export function AdminRow({ image, icon: Icon, shape = 'square', title, meta, chips = [], status, onOpen, actions, index, phoneActions = false }) {
    const rtl = isArabic(title);
    const box = shape === 'wide' ? 'w-[72px] sm:w-[92px] aspect-video rounded-xl' : shape === 'book' ? 'w-11 aspect-[2/3] rounded-lg' : shape === 'round' ? 'w-11 h-11 rounded-full' : 'w-12 h-12 rounded-xl';
    return (
        <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); onOpen?.(); } }}
            className="group min-w-0 flex items-center gap-3 p-2.5 md:p-3 rounded-[18px] bg-white cursor-pointer hover:shadow-[0_8px_22px_-14px_rgba(67,46,22,.35)] transition-shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d17600]/50">
            <span className={`relative shrink-0 overflow-hidden bg-[#F8F6F2] flex items-center justify-center text-[#d17600] ${box}`}>
                {image ? <Image src={image} alt="" fill sizes="96px" className="object-cover" /> : Icon ? <Icon className="w-5 h-5" /> : null}
                {typeof index === 'number' && <span className="absolute left-1 top-1 min-w-[18px] h-[18px] px-1 rounded-full bg-black/55 text-white text-[9.5px] font-bold flex items-center justify-center">{index}</span>}
            </span>
            <span className="min-w-0 flex-1">
                <span dir={rtl ? 'rtl' : 'ltr'} className={`block text-[13.5px] md:text-[14px] leading-snug font-bold text-[#432e16] line-clamp-2 group-hover:text-[#d17600] transition-colors ${rtl ? 'font-tajawal text-right' : ''}`}>{title}</span>
                {meta && <span className="block text-[11.5px] text-gray-400 mt-0.5 truncate">{meta}</span>}
                {(chips.length > 0 || status) && (
                    <span className="flex flex-nowrap items-center gap-1 mt-1.5 overflow-hidden">
                        {status}
                        {chips.filter(Boolean).map((c) => (
                            <span key={c} className="shrink-0 max-w-[60%] truncate px-2 py-0.5 rounded-full bg-[#F8F6F2] text-[10px] font-bold text-[#655037]">{c}</span>
                        ))}
                    </span>
                )}
            </span>
            {/* On phones the row opens a sheet with the same actions, so the title gets the full width */}
            {actions && <span className={`shrink-0 items-center ${phoneActions ? 'flex' : 'hidden sm:flex'}`}>{actions}</span>}
        </div>
    );
}

/** Responsive list of rows (1 column on phones, 2 on wide screens). */
export function AdminList({ children, cols = 2 }) {
    return <div className={`grid grid-cols-1 gap-2 ${cols === 2 ? 'xl:grid-cols-2' : cols === 3 ? 'md:grid-cols-2 xl:grid-cols-3' : ''}`}>{children}</div>;
}

/** Card for a group (series, playlist, collection, album) in a grid. */
export function GroupCard({ image, title, kind, count, onOpen, shape = 'square' }) {
    const rtl = isArabic(title);
    return (
        <button type="button" onClick={onOpen} className="ui-press group text-left bg-white rounded-[20px] p-2 hover:shadow-[0_8px_22px_-14px_rgba(67,46,22,.35)] transition-shadow">
            <span className={`relative block w-full overflow-hidden rounded-[14px] bg-[#F8F6F2] ${shape === 'wide' ? 'aspect-video' : shape === 'book' ? 'aspect-[3/4]' : 'aspect-square'}`}>
                {image && <Image src={image} alt="" fill sizes="(max-width:768px) 50vw, 240px" className="object-cover group-hover:scale-105 transition-transform duration-500" />}
                {typeof count === 'number' && <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-bold">{count}</span>}
            </span>
            <span className="block px-1 pt-2 pb-1">
                {kind && <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[#d17600]">{kind}</span>}
                <span dir={rtl ? 'rtl' : 'ltr'} className={`block font-agency text-[16px] leading-tight text-[#432e16] line-clamp-2 ${rtl ? 'font-tajawal font-bold text-right' : ''}`}>{title}</span>
            </span>
        </button>
    );
}

export function AdminEmpty({ icon: Icon, title, text, children }) {
    return (
        <div className="bg-white rounded-[22px] px-6 py-12 text-center">
            {Icon && <span className="mx-auto mb-3 w-12 h-12 rounded-full bg-[#F8F6F2] text-[#d17600] flex items-center justify-center"><Icon className="w-5 h-5" /></span>}
            <p className="font-agency text-[20px] text-[#432e16]">{title}</p>
            {text && <p className="text-[13px] text-gray-500 mt-1">{text}</p>}
            {children && <div className="mt-4 flex justify-center">{children}</div>}
        </div>
    );
}

export function AdminLoading() {
    return (
        <div className="grid gap-2 xl:grid-cols-2" aria-busy="true" aria-label="Loading">
            {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-[72px] rounded-[18px] bg-white animate-pulse" />
            ))}
        </div>
    );
}

/**
 * The info sheet: cover and title on a dark header, the item's details as a fact grid,
 * optional extra content (for example a track list), and every action as one row of buttons.
 * actions: [{ label, icon, onClick, href, external, tone: 'primary'|'dark'|'sand'|'danger' }]
 */
export function InfoSheet({ open, onClose, image, shape = 'square', kicker, title, chips = [], facts = [], description, children, actions = [], siteHref, player }) {
    if (!open) return null;
    const rtl = isArabic(title);
    const coverBox = shape === 'wide' ? 'w-28 aspect-video' : shape === 'book' ? 'w-16 aspect-[2/3]' : 'w-20 h-20';
    const shownFacts = facts.filter((f) => f && f.value !== undefined && f.value !== null && f.value !== '');
    const labels = chips.filter(Boolean).length > 0 && (
        <div className={`flex flex-wrap gap-1 ${player ? 'mb-2 mt-1.5' : 'mt-1.5'}`}>
            {chips.filter(Boolean).map((c) => <span key={c} className="px-2 py-0.5 rounded-full bg-white/12 bg-white/10 text-[10px] font-bold">{c}</span>)}
        </div>
    );
    return (
        <Overlay onClose={onClose} layer="sheet" label={title}>
            <div className="ui-sheet bg-[#F8F6F2] w-full md:max-w-xl rounded-t-[28px] md:rounded-[28px] overflow-hidden flex flex-col max-h-[88dvh] shadow-2xl">
                <div className="relative bg-[#432e16] text-white p-4 pt-3 md:p-5 overflow-hidden shrink-0">
                    {image && <Image src={image} alt="" fill sizes="600px" className="object-cover opacity-25 blur-2xl scale-125" />}
                    <div className="relative mx-auto mb-3 h-1 w-10 rounded-full bg-white/30 md:hidden" aria-hidden="true" />
                    <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"><X className="w-4 h-4" /></button>
                    <div className="relative flex items-center gap-3.5 pr-10">
                        {image && !player && (
                            <span className={`relative shrink-0 overflow-hidden rounded-xl bg-white/10 ${coverBox}`}>
                                <Image src={image} alt="" fill sizes="120px" className="object-cover" />
                            </span>
                        )}
                        <div className="min-w-0">
                            {kicker && <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f0a64a]">{kicker}</p>}
                            {player && labels}
                            <h2 dir={rtl ? 'rtl' : 'ltr'} className={`${player ? 'text-[16px]' : 'text-[18px] md:text-[20px]'} leading-snug ${rtl ? 'font-tajawal font-bold text-right' : 'font-agency'}`}>{title}</h2>
                            {!player && labels}
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto overscroll-contain p-3 md:p-4 space-y-3">
                    {player}
                    {shownFacts.length > 0 && (
                        <dl className="grid grid-cols-2 gap-2">
                            {shownFacts.map((f) => (
                                <div key={f.label} className={`bg-white rounded-2xl px-3.5 py-2.5 ${f.wide ? 'col-span-2' : ''}`}>
                                    <dt className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{f.label}</dt>
                                    <dd dir={isArabic(String(f.value)) ? 'rtl' : undefined} className="text-[13px] font-bold text-[#432e16] mt-0.5 break-words">{f.value}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                    {description && (
                        <div className="bg-white rounded-2xl px-3.5 py-3">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Description</p>
                            <p dir={isArabic(description) ? 'rtl' : undefined} className={`text-gray-600 whitespace-pre-line line-clamp-[8] ${isArabic(description) ? 'font-arabic text-[16px] leading-[1.8]' : 'text-[13px] leading-relaxed'}`}>{description}</p>
                        </div>
                    )}
                    {children}
                </div>

                {(actions.length > 0 || siteHref) && (
                    <div className="shrink-0 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:p-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(actions.length + (siteHref ? 1 : 0), 4)}, minmax(0, 1fr))` }}>
                        {siteHref && <SheetAction label="View on site" icon={ExternalLink} href={siteHref} external tone="sand" />}
                        {actions.filter(Boolean).map((a) => <SheetAction key={a.label} {...a} />)}
                    </div>
                )}
            </div>
        </Overlay>
    );
}

function SheetAction({ label, icon: Icon, onClick, href, external, tone = 'sand', download }) {
    const tones = {
        primary: 'bg-[#d17600] text-white hover:bg-[#432e16]',
        dark: 'bg-[#432e16] text-white hover:bg-[#d17600]',
        sand: 'bg-[#F8F6F2] text-[#432e16] hover:bg-[#d17600]/10',
        danger: 'bg-red-50 text-red-600 hover:bg-red-600 hover:text-white',
    };
    const cls = `ui-press flex flex-col items-center justify-center gap-1 min-h-[56px] px-1 rounded-2xl text-[11.5px] font-bold transition-colors ${tones[tone]}`;
    const inner = <>{Icon && <Icon className="w-[18px] h-[18px]" />}<span className="leading-tight text-center">{label}</span></>;
    if (href && (external || download)) return <a href={href} target="_blank" rel="noopener noreferrer" download={download} className={cls}>{inner}</a>;
    if (href) return <Link href={href} className={cls}>{inner}</Link>;
    return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}
