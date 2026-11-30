"use client";

import React, { useEffect, useState, useMemo } from 'react';
import { adminGet, adminPost } from '@/lib/adminApi';
import { useModal } from '@/context/ModalContext';
import PageHeader from '@/components/admin/PageHeader';
import { MessageSquare, Search, Trash2, Loader2 } from 'lucide-react';

const TYPE_LABEL = { podcasts: 'Podcast episode', audios: 'Audio', ebooks: 'eBook', news: 'News', articles: 'Article', research: 'Research' };
const when = (ms) => (ms ? new Date(ms).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }) : '');
const PAGE = 15;

export default function CommentsPage() {
    const { showConfirm, showError } = useModal();
    const [items, setItems] = useState(null);
    const [error, setError] = useState('');
    const [q, setQ] = useState('');
    const [page, setPage] = useState(1);
    const [busy, setBusy] = useState('');

    const load = () => adminGet('/api/admin/comments').then((r) => setItems(r.comments)).catch((e) => { setError(e.message); setItems([]); });
    useEffect(() => { load(); }, []);

    const filtered = useMemo(() => (items || []).filter((c) => `${c.author} ${c.text} ${c.on}`.toLowerCase().includes(q.toLowerCase())), [items, q]);
    const shown = filtered.slice(0, page * PAGE);

    const remove = (c) => showConfirm({
        title: 'Delete this comment?', message: `The comment by ${c.author} will be removed permanently.`, confirmText: 'Delete comment',
        onConfirm: async () => {
            setBusy(c.path);
            try { await adminPost('/api/admin/comments', { action: 'delete', path: c.path }); setItems((prev) => prev.filter((x) => x.path !== c.path)); }
            catch (e) { showError({ message: e.message }); }
            finally { setBusy(''); }
        },
    });

    return (
        <div className="space-y-6 pb-20">
            <PageHeader title="Comments" description="Visitor comments on podcasts, audio, eBooks and articles. Remove spam or inappropriate comments here." />
            <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                <label htmlFor="c-search" className="sr-only">Search comments</label>
                <input id="c-search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search comments…" className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#d17600]/40" />
            </div>
            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                {items === null ? <div className="space-y-3 p-5" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-gray-100" />)}</div>
                    : error ? <p role="alert" className="p-8 text-center text-sm text-red-600">{error}</p>
                    : !filtered.length ? <div className="p-14 text-center"><MessageSquare className="mx-auto mb-3 h-10 w-10 text-gray-300" aria-hidden="true" /><p className="text-sm text-gray-500">{q ? 'No comments match your search.' : 'No comments yet.'}</p></div>
                    : <ul className="divide-y divide-gray-100">{shown.map((c) => (
                        <li key={c.path} className="flex items-start gap-4 p-5">
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold text-[#432e16]">{c.author} <span className="font-normal text-gray-400">· {when(c.createdAt)}</span></p>
                                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-700">{c.text}</p>
                                <p className="mt-2 text-[11px] text-gray-400">On {TYPE_LABEL[c.onType] || c.onType}{c.on ? `: ${c.on}` : ''}</p>
                            </div>
                            <button onClick={() => remove(c)} disabled={busy === c.path} aria-label={`Delete comment by ${c.author}`} className="rounded-lg border border-red-200 p-2 text-red-500 hover:bg-red-50 disabled:opacity-50">
                                {busy === c.path ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                            </button>
                        </li>))}</ul>}
                {shown.length < filtered.length && <div className="border-t border-gray-100 p-4 text-center"><button onClick={() => setPage(page + 1)} className="rounded-xl border border-gray-200 px-5 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-50">Show more</button></div>}
            </div>
        </div>
    );
}
