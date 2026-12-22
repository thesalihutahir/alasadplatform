"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Search, X, Headphones, PlayCircle, Mic, BookOpen, PenLine, Megaphone, FlaskConical, Library, ClipboardList, SearchX } from 'lucide-react';

const GROUPS = [
    { key: 'All', match: () => true },
    { key: 'Audios', match: (t) => t === 'Audio' || t === 'Audio series' },
    { key: 'Videos', match: (t) => t === 'Video' || t === 'Video series' },
    { key: 'Podcasts', match: (t) => t === 'Podcast' || t === 'Podcast show' },
    { key: 'eBooks', match: (t) => t === 'eBook' || t === 'eBook collection' },
    { key: 'Blogs', match: (t) => t === 'Article' || t === 'News' || t === 'Research' },
    { key: 'Programs', match: (t) => t === 'Program' },
];
const ICONS = {
    Audio: Headphones, 'Audio series': Headphones, Video: PlayCircle, 'Video series': PlayCircle, Podcast: Mic, 'Podcast show': Mic,
    eBook: BookOpen, 'eBook collection': Library, Article: PenLine, News: Megaphone, Research: FlaskConical, Program: ClipboardList,
};
const SUGGESTIONS = ['Tafsir', 'Ramadan', 'Hadith', 'Fiqh', 'Seerah'];

// Lower-case, strip Latin accents and Arabic diacritics so "Qur'an", "quran" and vowelled Arabic all match.
const norm = (s) => (s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/['’‘`]/g, '');
const isArabic = (t) => /[\u0600-\u06FF]/.test(t || '');

export default function SearchClient() {
    const router = useRouter();
    const params = useSearchParams();
    const [q, setQ] = useState(params.get('q') || '');
    const [group, setGroup] = useState('All');
    const [items, setItems] = useState(null); // null = loading
    const [failed, setFailed] = useState(false);
    const inputRef = useRef(null);

    useEffect(() => {
        let alive = true;
        fetch('/api/search-index')
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
            .then((d) => { if (alive) setItems((d.items || []).map((i) => ({ ...i, _n: norm(`${i.title} ${i.sub} ${i.t} ${i.lang}`) }))); })
            .catch(() => { if (alive) { setItems([]); setFailed(true); } });
        if (!params.get('q')) inputRef.current?.focus();
        return () => { alive = false; };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Keep the query in the address so results can be shared and Back works.
    useEffect(() => {
        const t = setTimeout(() => {
            const url = q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : '/search';
            router.replace(url, { scroll: false });
        }, 300);
        return () => clearTimeout(t);
    }, [q, router]);

    const terms = useMemo(() => norm(q).split(/\s+/).filter(Boolean), [q]);
    const results = useMemo(() => {
        if (!items || !terms.length) return [];
        const g = GROUPS.find((x) => x.key === group) || GROUPS[0];
        return items
            .filter((i) => g.match(i.t) && terms.every((t) => i._n.includes(t)))
            .map((i) => ({ ...i, score: (norm(i.title).startsWith(terms[0]) ? 2 : 0) + (norm(i.title).includes(terms.join(' ')) ? 1 : 0) }))
            .sort((a, b) => b.score - a.score || b.at - a.at)
            .slice(0, 60);
    }, [items, terms, group]);

    const counts = useMemo(() => {
        if (!items || !terms.length) return {};
        const hits = items.filter((i) => terms.every((t) => i._n.includes(t)));
        return Object.fromEntries(GROUPS.map((g) => [g.key, hits.filter((i) => g.match(i.t)).length]));
    }, [items, terms]);

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato text-brand-brown-dark">
            <Header />
            <main className="flex-grow w-full max-w-3xl mx-auto px-5 md:px-8 pt-5 md:pt-10 pb-12">
                <p className="text-brand-gold text-[10.5px] font-bold tracking-[0.2em] uppercase">Find anything</p>
                <h1 className="font-agency text-[34px] md:text-5xl leading-none mb-4">Search</h1>

                <form role="search" onSubmit={(e) => { e.preventDefault(); inputRef.current?.blur(); }} className="relative">
                    <label htmlFor="site-search" className="sr-only">Search the library</label>
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400" aria-hidden="true" />
                    <input
                        id="site-search"
                        ref={inputRef}
                        type="search"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Lectures, books, articles…"
                        autoComplete="off"
                        enterKeyHint="search"
                        className="w-full h-12 pl-11 pr-11 rounded-2xl bg-white border border-gray-200 text-[15px] placeholder-gray-400 focus:outline-none focus:border-brand-gold focus:ring-2 focus:ring-brand-gold/20"
                    />
                    {q && (
                        <button type="button" onClick={() => { setQ(''); inputRef.current?.focus(); }} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-brand-brown-dark">
                            <X className="w-4 h-4" />
                        </button>
                    )}
                </form>

                {terms.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 md:mx-0 md:px-0 mt-4" role="tablist" aria-label="Filter results">
                        {GROUPS.map((g) => (
                            <button
                                key={g.key}
                                role="tab"
                                aria-selected={group === g.key}
                                onClick={() => setGroup(g.key)}
                                className={`shrink-0 px-3 py-2 rounded-lg text-[12.5px] transition-colors ${group === g.key ? 'bg-brand-brown-dark text-white font-bold' : 'bg-white text-gray-600 border border-gray-200 hover:border-brand-gold/40'}`}
                            >
                                {g.key}{counts[g.key] ? <span className={group === g.key ? 'text-white/60' : 'text-gray-400'}> {counts[g.key]}</span> : null}
                            </button>
                        ))}
                    </div>
                )}

                <div className="mt-5" aria-live="polite">
                    {!terms.length ? (
                        <div>
                            <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-gray-400 mb-3">Try</p>
                            <div className="flex flex-wrap gap-2">
                                {SUGGESTIONS.map((s) => (
                                    <button key={s} onClick={() => setQ(s)} className="px-3.5 py-2 rounded-full bg-white border border-gray-200 text-[13px] text-brand-brown-dark hover:border-brand-gold/50">{s}</button>
                                ))}
                            </div>
                        </div>
                    ) : items === null ? (
                        <div className="space-y-3" aria-hidden="true">
                            {[1, 2, 3, 4].map((i) => (
                                <div key={i} className="flex items-center gap-3.5 p-3 rounded-xl bg-white">
                                    <div className="w-16 h-16 rounded-lg bg-gray-200/70 animate-pulse" />
                                    <div className="flex-1 space-y-2"><div className="h-2.5 w-20 bg-gray-200 rounded animate-pulse" /><div className="h-3.5 w-4/5 bg-gray-200 rounded animate-pulse" /></div>
                                </div>
                            ))}
                        </div>
                    ) : failed ? (
                        <Empty title="Search is unavailable right now" text="Please try again in a moment." />
                    ) : results.length === 0 ? (
                        <Empty title={`No results for “${q.trim()}”`} text="Check the spelling, or try a shorter word." />
                    ) : (
                        <>
                            <p className="text-[12px] text-gray-500 mb-3">{results.length === 60 ? 'Top 60 results' : `${results.length} result${results.length === 1 ? '' : 's'}`}</p>
                            <ul className="space-y-3">
                                {results.map((r) => <ResultRow key={`${r.t}-${r.id}`} r={r} />)}
                            </ul>
                        </>
                    )}
                </div>
            </main>
            <Footer />
        </div>
    );
}

function ResultRow({ r }) {
    const Icon = ICONS[r.t] || Search;
    const [broken, setBroken] = useState(false);
    const ar = isArabic(r.title);
    return (
        <li>
            <Link href={r.href} className="group flex items-center gap-3.5 p-3 rounded-xl bg-white hover:shadow-md transition-shadow">
                <span className="relative w-16 h-16 rounded-lg overflow-hidden bg-[#F0E4D4] shrink-0 flex items-center justify-center">
                    {r.img && !broken
                        ? <Image src={r.img} alt="" fill sizes="64px" className="object-cover" onError={() => setBroken(true)} />
                        : <Icon className="w-6 h-6 text-brand-gold/70" strokeWidth={1.5} />}
                </span>
                <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-1.5 mb-1">
                        <span className="text-[9.5px] font-bold text-brand-gold border border-brand-gold/30 px-1.5 py-[2px] rounded uppercase tracking-[0.08em]">{r.t}</span>
                        {r.lang && ['English', 'Hausa', 'Arabic'].includes(r.lang) && <span className="text-[10.5px] text-gray-400">{r.lang}</span>}
                    </span>
                    <span dir={ar ? 'rtl' : 'ltr'} lang={ar ? 'ar' : undefined} className={`block text-sm font-bold leading-[1.25] line-clamp-2 group-hover:text-brand-gold transition-colors ${ar ? 'font-tajawal text-right' : ''}`}>{r.title}</span>
                    {r.sub && <span dir="auto" className="block text-[11.5px] text-gray-400 truncate mt-0.5">{r.sub}</span>}
                </span>
            </Link>
        </li>
    );
}

function Empty({ title, text }) {
    return (
        <div className="text-center py-12">
            <SearchX className="w-10 h-10 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="font-agency text-xl text-gray-500">{title}</p>
            <p className="text-[13px] text-gray-400 mt-1">{text}</p>
        </div>
    );
}
