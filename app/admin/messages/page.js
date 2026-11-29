"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, orderBy, doc } from 'firebase/firestore';
import { onSnapshot } from '@/lib/adminReads';
import { updateDoc, deleteDoc } from '@/lib/adminWrites';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useModal } from '@/context/ModalContext';
import PageHeader from '@/components/admin/PageHeader';
import ReadOnlyNotice from '@/components/admin/ReadOnlyNotice';
import { Mail, Search, X, Trash2, Reply, Archive, MailOpen, Inbox } from 'lucide-react';

const STATUSES = ['New', 'Read', 'Replied', 'Archived'];
const STYLE = {
    New: 'bg-blue-50 text-blue-700 border-blue-200', Read: 'bg-gray-100 text-gray-600 border-gray-200',
    Replied: 'bg-green-50 text-green-700 border-green-200', Archived: 'bg-amber-50 text-amber-700 border-amber-200',
};
const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);
const when = (t) => (ms(t) ? new Date(ms(t)).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }) : '');
const PAGE = 20;

export default function MessagesPage() {
    const { can } = useAuth();
    const canWrite = can('inbox.write');
    const { showConfirm, showError } = useModal();
    const [items, setItems] = useState(null);
    const [filter, setFilter] = useState('All');
    const [q, setQ] = useState('');
    const [page, setPage] = useState(1);
    const [open, setOpen] = useState(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const unsub = onSnapshot(query(collection(db, 'contact_messages'), orderBy('createdAt', 'desc')),
            (snap) => setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setItems([]));
        return () => unsub();
    }, []);

    const filtered = useMemo(() => (items || []).filter((m) =>
        (filter === 'All' || (m.status || 'New') === filter) &&
        `${m.fullName} ${m.email} ${m.subject} ${m.message}`.toLowerCase().includes(q.toLowerCase())), [items, filter, q]);
    const shown = filtered.slice(0, page * PAGE);
    const newCount = (items || []).filter((m) => (m.status || 'New') === 'New').length;

    const setStatus = async (m, status) => {
        setBusy(true);
        try { await updateDoc(doc(db, 'contact_messages', m.id), { status }); setOpen((o) => (o ? { ...o, status } : o)); }
        catch (e) { showError({ message: e.message }); }
        finally { setBusy(false); }
    };
    const remove = (m) => showConfirm({
        title: 'Delete this message?', message: `The message from ${m.fullName} will be permanently deleted. This cannot be undone.`, confirmText: 'Delete message',
        onConfirm: async () => { try { await deleteDoc(doc(db, 'contact_messages', m.id)); setOpen(null); } catch (e) { showError({ message: e.message }); } },
    });

    return (
        <div className="space-y-6 pb-20">
            <PageHeader title="Messages" description="Messages sent through the website contact form.">
                {newCount > 0 && <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700">{newCount} new</span>}
            </PageHeader>
            {!canWrite && <ReadOnlyNotice>You have view-only access to messages. Only a Super Admin can reply, archive or delete them.</ReadOnlyNotice>}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex overflow-x-auto rounded-xl bg-gray-100 p-1" role="tablist" aria-label="Filter by status">
                    {['All', ...STATUSES].map((s) => (
                        <button key={s} role="tab" aria-selected={filter === s} onClick={() => { setFilter(s); setPage(1); }}
                            className={`whitespace-nowrap rounded-lg px-4 py-2 text-xs font-bold transition ${filter === s ? 'bg-white text-[#432e16] shadow-sm' : 'text-gray-500 hover:text-[#432e16]'}`}>{s}</button>
                    ))}
                </div>
                <div className="relative sm:ml-auto sm:w-72">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                    <label htmlFor="m-search" className="sr-only">Search messages</label>
                    <input id="m-search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search messages…" className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#d17600]/40" />
                </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                {items === null ? <div className="space-y-3 p-5" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-gray-100" />)}</div>
                    : !filtered.length ? <div className="p-14 text-center"><Inbox className="mx-auto mb-3 h-10 w-10 text-gray-300" aria-hidden="true" /><p className="text-sm text-gray-500">{items.length ? 'No messages match your filters.' : 'No messages yet. Messages from the contact form will appear here.'}</p></div>
                    : <ul className="divide-y divide-gray-100">{shown.map((m) => {
                        const st = m.status || 'New';
                        return (
                            <li key={m.id}>
                                <button onClick={() => setOpen({ ...m, status: st })} className="flex w-full items-center gap-4 p-4 text-left hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d17600]/40">
                                    <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${st === 'New' ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-400'}`}>{st === 'New' ? <Mail className="h-5 w-5" aria-hidden="true" /> : <MailOpen className="h-5 w-5" aria-hidden="true" />}</span>
                                    <span className="min-w-0 flex-1">
                                        <span className={`block truncate text-sm ${st === 'New' ? 'font-bold text-[#432e16]' : 'text-gray-700'}`}>{m.subject || '(no subject)'}</span>
                                        <span className="block truncate text-xs text-gray-500">{m.fullName} · {m.message}</span>
                                    </span>
                                    <span className={`hidden rounded-full border px-2.5 py-0.5 text-[11px] font-bold sm:inline-block ${STYLE[st]}`}>{st}</span>
                                    <time className="w-28 flex-shrink-0 text-right text-[11px] text-gray-400">{when(m.createdAt)}</time>
                                </button>
                            </li>);
                    })}</ul>}
                {shown.length < filtered.length && <div className="border-t border-gray-100 p-4 text-center"><button onClick={() => setPage(page + 1)} className="rounded-xl border border-gray-200 px-5 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-50">Show more</button></div>}
            </div>

            {open && (
                <div className="fixed inset-0 z-[90] flex justify-end bg-black/40" role="dialog" aria-modal="true" aria-label="Message" onClick={() => setOpen(null)}>
                    <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-start justify-between border-b border-gray-100 p-6">
                            <div className="min-w-0"><h2 className="truncate font-agency text-2xl text-[#432e16]">{open.subject || '(no subject)'}</h2><p className="text-xs text-gray-500">{when(open.createdAt)}</p></div>
                            <button onClick={() => setOpen(null)} aria-label="Close" className="rounded-lg p-1 text-gray-400 hover:bg-gray-100"><X className="h-5 w-5" /></button>
                        </div>
                        <div className="flex-1 space-y-4 overflow-y-auto p-6">
                            <dl className="grid grid-cols-3 gap-2 text-sm">
                                <dt className="text-xs font-bold uppercase tracking-wider text-gray-400">From</dt><dd className="col-span-2 text-gray-700">{open.fullName}</dd>
                                <dt className="text-xs font-bold uppercase tracking-wider text-gray-400">Email</dt><dd className="col-span-2 break-all"><a className="text-[#d17600] hover:underline" href={`mailto:${open.email}`}>{open.email}</a></dd>
                                <dt className="text-xs font-bold uppercase tracking-wider text-gray-400">Status</dt><dd className="col-span-2"><span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${STYLE[open.status]}`}>{open.status}</span></dd>
                            </dl>
                            <p className="whitespace-pre-wrap break-words rounded-xl bg-gray-50 p-4 text-sm leading-relaxed text-gray-700">{open.message}</p>
                        </div>
                        <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 bg-gray-50 p-4">
                            <a href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: ${open.subject || 'Your message to Al-Asad Education Foundation'}`)}`}
                                onClick={() => canWrite && open.status !== 'Replied' && setStatus(open, 'Replied')}
                                className="flex items-center gap-1.5 rounded-lg bg-[#432e16] px-4 py-2 text-xs font-bold text-white hover:bg-[#d17600]"><Reply className="h-3.5 w-3.5" aria-hidden="true" />Reply by email</a>
                            {canWrite && (
                                <>
                                    {open.status === 'New' && <button disabled={busy} onClick={() => setStatus(open, 'Read')} className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-4 py-2 text-xs font-bold text-gray-600 hover:bg-white disabled:opacity-50"><MailOpen className="h-3.5 w-3.5" aria-hidden="true" />Mark as read</button>}
                                    {open.status !== 'Archived' && <button disabled={busy} onClick={() => setStatus(open, 'Archived')} className="flex items-center gap-1.5 rounded-lg border border-amber-200 px-4 py-2 text-xs font-bold text-amber-700 hover:bg-amber-50 disabled:opacity-50"><Archive className="h-3.5 w-3.5" aria-hidden="true" />Archive</button>}
                                    <button onClick={() => remove(open)} className="flex items-center gap-1.5 rounded-lg border border-red-200 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" />Delete</button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
