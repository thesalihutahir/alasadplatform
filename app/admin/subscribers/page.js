"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, orderBy, doc } from 'firebase/firestore';
import { onSnapshot } from '@/lib/adminReads';
import { deleteDoc } from '@/lib/adminWrites';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useModal } from '@/context/ModalContext';
import PageHeader from '@/components/admin/PageHeader';
import ReadOnlyNotice from '@/components/admin/ReadOnlyNotice';
import ExportMenu from '@/components/admin/ExportMenu';
import { downloadCsv, downloadPdf } from '@/lib/exportDocs';
import Link from 'next/link';
import { Search, Trash2, Newspaper, Send } from 'lucide-react';

const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);
const when = (t) => (ms(t) ? new Date(ms(t)).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }) : '');
const SOURCES = { homepage: 'Homepage', articles: 'Articles page' };
const PAGE = 50;

export default function SubscribersPage() {
    const { can } = useAuth();
    const canWrite = can('inbox.write');
    const { showConfirm, showError } = useModal();
    const [items, setItems] = useState(null);
    const [q, setQ] = useState('');
    const [page, setPage] = useState(1);

    useEffect(() => {
        const unsub = onSnapshot(query(collection(db, 'newsletter_subscribers'), orderBy('createdAt', 'desc')),
            (snap) => setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setItems([]));
        return () => unsub();
    }, []);

    // The same address can sign up more than once; show and export each address once (newest sign-up).
    const unique = useMemo(() => {
        const seen = new Set();
        return (items || []).filter((s) => {
            const key = String(s.email || '').toLowerCase();
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return s.status !== 'Unsubscribed'; // people who used the unsubscribe link are hidden
        });
    }, [items]);
    const filtered = useMemo(() => unique.filter((s) => String(s.email).toLowerCase().includes(q.toLowerCase())), [unique, q]);
    const shown = filtered.slice(0, page * PAGE);

    const onExport = async (format) => {
        const headers = ['Email', 'Signed up from', 'Date'];
        const rows = filtered.map((s) => [s.email, SOURCES[s.source] || s.source || '', when(s.createdAt)]);
        if (format === 'csv') downloadCsv({ title: 'Newsletter subscribers', headers, rows, filename: 'newsletter-subscribers' });
        else await downloadPdf({ title: 'Newsletter subscribers', subtitle: `${rows.length} subscribers`, headers, rows, filename: 'newsletter-subscribers' });
    };

    const remove = (s) => showConfirm({
        title: 'Remove this subscriber?',
        message: `Every sign-up for ${s.email} will be removed. Use this when someone asks to unsubscribe.`,
        confirmText: 'Remove',
        onConfirm: async () => {
            try {
                const all = (items || []).filter((x) => String(x.email).toLowerCase() === String(s.email).toLowerCase());
                for (const x of all) await deleteDoc(doc(db, 'newsletter_subscribers', x.id));
            } catch (e) { showError({ message: e.message }); }
        },
    });

    return (
        <div className="space-y-6 pb-20">
            <PageHeader title="Subscribers" description="People who signed up for the newsletter on the website. Anyone who unsubscribes from an email is removed from this list automatically.">
                <ExportMenu onExport={onExport} disabled={!filtered.length} />
                {can('newsletter.send') && <Link href="/admin/subscribers/newsletter" className="inline-flex h-10 items-center gap-2 rounded-full bg-[#d17600] px-4 text-[13px] font-bold text-white hover:bg-[#432e16]"><Send className="h-4 w-4" aria-hidden="true" />Send a newsletter</Link>}
            </PageHeader>
            {!canWrite && <ReadOnlyNotice>You have view-only access. Only a Super Admin can remove subscribers.</ReadOnlyNotice>}

            <div className="relative sm:w-72">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                <label htmlFor="s-search" className="sr-only">Search subscribers</label>
                <input id="s-search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search by email…" className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#d17600]/40" />
            </div>

            <div className="overflow-hidden rounded-[22px] bg-white">
                {items === null ? <div className="space-y-3 p-5" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-gray-100" />)}</div>
                    : !filtered.length ? <div className="p-14 text-center"><Newspaper className="mx-auto mb-3 h-10 w-10 text-gray-300" aria-hidden="true" /><p className="text-sm text-gray-500">{unique.length ? 'No subscribers match your search.' : 'No subscribers yet. Sign-ups from the website will appear here.'}</p></div>
                    : <ul className="divide-y divide-gray-100">{shown.map((s) => (
                        <li key={s.id} className="flex items-center gap-4 p-4">
                            <span className="min-w-0 flex-1">
                                <a href={`mailto:${s.email}`} className="block truncate text-sm font-bold text-[#432e16] hover:text-[#d17600]">{s.email}</a>
                                <span className="block text-xs text-gray-500">{SOURCES[s.source] || s.source}</span>
                            </span>
                            <time className="w-36 flex-shrink-0 text-right text-[11px] text-gray-400">{when(s.createdAt)}</time>
                            {canWrite && <button onClick={() => remove(s)} aria-label={`Remove ${s.email}`} className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>}
                        </li>
                    ))}</ul>}
                {shown.length < filtered.length && <div className="border-t border-gray-100 p-4 text-center"><button onClick={() => setPage(page + 1)} className="rounded-xl border border-gray-200 px-5 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-50">Show more</button></div>}
            </div>
        </div>
    );
}
