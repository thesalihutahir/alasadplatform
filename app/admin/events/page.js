"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { collection, query, orderBy, doc } from 'firebase/firestore';
import { onSnapshot } from '@/lib/adminReads';
import { deleteDoc } from '@/lib/adminWrites';
import { db } from '@/lib/firebase';
import { useModal } from '@/context/ModalContext';
import PageHeader from '@/components/admin/PageHeader';
import StatusBadge from '@/components/admin/StatusBadge';
import { PlusCircle, Search, Edit, Trash2, CalendarDays, MapPin } from 'lucide-react';

const FILTERS = ['All', 'Upcoming', 'Concluded', 'Postponed'];
const PAGE = 20;

export default function EventsPage() {
    const { showConfirm, showSuccess, showError } = useModal();
    const [items, setItems] = useState(null);
    const [filter, setFilter] = useState('All');
    const [q, setQ] = useState('');
    const [visible, setVisible] = useState(PAGE);

    useEffect(() => {
        const unsub = onSnapshot(query(collection(db, 'events'), orderBy('date', 'desc')),
            (snap) => setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setItems([]));
        return () => unsub();
    }, []);

    const filtered = useMemo(() => (items || []).filter((e) =>
        (filter === 'All' || e.status === filter) && `${e.title} ${e.location}`.toLowerCase().includes(q.toLowerCase())), [items, filter, q]);

    const remove = (e) => showConfirm({
        title: 'Move event to Trash?', message: `"${e.title}" will be removed from the website and can be restored from the Trash for 30 days.`, type: 'danger', confirmText: 'Move to Trash',
        onConfirm: async () => {
            try { await deleteDoc(doc(db, 'events', e.id)); showSuccess({ title: 'Moved to Trash', message: 'You can restore it within 30 days.' }); }
            catch (err) { showError({ message: err.message }); }
        },
    });

    return (
        <div className="space-y-6 pb-20">
            <PageHeader title="Events" description="Upcoming and past events shown on the website.">
                <Link href="/admin/events/new" className="flex items-center gap-2 rounded-xl bg-brand-gold px-5 py-3 text-sm font-bold text-white shadow-md hover:bg-brand-brown-dark"><PlusCircle className="h-4 w-4" aria-hidden="true" />New event</Link>
            </PageHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex overflow-x-auto rounded-xl bg-gray-100 p-1" role="tablist" aria-label="Filter by status">
                    {FILTERS.map((f) => <button key={f} role="tab" aria-selected={filter === f} onClick={() => { setFilter(f); setVisible(PAGE); }} className={`whitespace-nowrap rounded-lg px-4 py-2 text-xs font-bold ${filter === f ? 'bg-white text-[#432e16] shadow-sm' : 'text-gray-500 hover:text-[#432e16]'}`}>{f}</button>)}
                </div>
                <div className="relative sm:ml-auto sm:w-72">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                    <label htmlFor="ev-search" className="sr-only">Search events</label>
                    <input id="ev-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events…" className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/40" />
                </div>
            </div>
            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                {items === null ? <div className="space-y-3 p-5" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-gray-100" />)}</div>
                    : !filtered.length ? <div className="p-14 text-center"><CalendarDays className="mx-auto mb-3 h-10 w-10 text-gray-300" aria-hidden="true" /><p className="mb-4 text-sm text-gray-500">{items.length ? 'No events match your filters.' : 'No events yet.'}</p>{!items.length && <Link href="/admin/events/new" className="text-sm font-bold text-brand-gold hover:underline">Create the first event</Link>}</div>
                    : <ul className="divide-y divide-gray-100">{filtered.slice(0, visible).map((e) => (
                        <li key={e.id} className="flex items-center gap-4 p-4">
                            <div className="flex h-14 w-14 flex-shrink-0 flex-col items-center justify-center rounded-xl bg-brand-sand/20 text-brand-brown-dark" aria-hidden="true">
                                <span className="text-[10px] font-bold uppercase">{e.date ? new Date(`${e.date}T00:00`).toLocaleString('en', { month: 'short' }) : ''}</span>
                                <span className="font-agency text-xl leading-none">{e.date ? new Date(`${e.date}T00:00`).getDate() : ''}</span>
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-bold text-[#432e16]">{e.title}</p>
                                <p className="flex items-center gap-1 truncate text-xs text-gray-500">{e.time}{e.location && <><MapPin className="ml-2 h-3 w-3" aria-hidden="true" />{e.location}</>}</p>
                            </div>
                            <StatusBadge status={e.status} />
                            <div className="flex gap-1">
                                <Link href={`/admin/events/edit/${e.id}`} aria-label={`Edit ${e.title}`} className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-brand-gold"><Edit className="h-4 w-4" /></Link>
                                <button onClick={() => remove(e)} aria-label={`Move ${e.title} to Trash`} className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                            </div>
                        </li>))}</ul>}
                {visible < filtered.length && <div className="border-t border-gray-100 p-4 text-center"><button onClick={() => setVisible((v) => v + PAGE)} className="rounded-xl border border-gray-200 px-5 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-50">Show more</button></div>}
            </div>
        </div>
    );
}
