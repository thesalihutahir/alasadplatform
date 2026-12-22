"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { collection, query, orderBy, doc } from 'firebase/firestore';
import { onSnapshot } from '@/lib/adminReads';
import { deleteDoc } from '@/lib/adminWrites';
import { db } from '@/lib/firebase';
import { useModal } from '@/context/ModalContext';
import { useRouter } from 'next/navigation';
import { AdminTitle, AdminButton, AdminToolbar, AdminList, AdminRow, RowAction, AdminEmpty, AdminLoading, InfoSheet } from '@/components/admin/kit';
import StatusBadge from '@/components/admin/StatusBadge';
import { PlusCircle, Edit, Trash2, CalendarDays } from 'lucide-react';

const FILTERS = ['All', 'Upcoming', 'Concluded', 'Postponed'];
const PAGE = 20;

export default function EventsPage() {
    const { showConfirm, showSuccess, showError } = useModal();
    const router = useRouter();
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

    const [view, setView] = useState(null);
    const day = (e) => (e.date ? new Date(`${e.date}T00:00`) : null);

    return (
        <div className="space-y-4 max-w-7xl mx-auto pb-12">
            <AdminTitle title="Events" subtitle="Upcoming and past events shown on the website and in the app. Tap any event for details." count={items ? items.length : undefined}>
                <AdminButton href="/admin/events/new" icon={PlusCircle}>New event</AdminButton>
            </AdminTitle>
            <AdminToolbar tabs={FILTERS.map((f) => ({ id: f, label: f }))} activeTab={filter} onTab={(f) => { setFilter(f); setVisible(PAGE); }}
                search={q} onSearch={setQ} placeholder="Search events…" />
            {items === null ? <AdminLoading /> : !filtered.length ? (
                <AdminEmpty icon={CalendarDays} title={items.length ? 'No events match' : 'No events yet'} text={items.length ? 'Try another filter or search.' : 'Create the first event.'}>
                    {!items.length && <AdminButton href="/admin/events/new" icon={PlusCircle}>New event</AdminButton>}
                </AdminEmpty>
            ) : (
                <>
                    <AdminList>
                        {filtered.slice(0, visible).map((e) => (
                            <div key={e.id} className="relative">
                                <AdminRow icon={CalendarDays} image={e.image || e.coverImage}
                                    title={e.title} meta={[day(e)?.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), e.time, e.location].filter(Boolean).join(' · ')}
                                    status={<StatusBadge status={e.status} />} onOpen={() => setView(e)}
                                    actions={<>
                                        <RowAction icon={Edit} label={`Edit ${e.title}`} onClick={() => router.push(`/admin/events/edit/${e.id}`)} />
                                        <RowAction icon={Trash2} label={`Move ${e.title} to Trash`} tone="danger" onClick={() => remove(e)} />
                                    </>} />
                            </div>
                        ))}
                    </AdminList>
                    {visible < filtered.length && <div className="text-center"><AdminButton tone="light" onClick={() => setVisible((v) => v + PAGE)}>Show more</AdminButton></div>}
                </>
            )}

            <InfoSheet open={!!view} onClose={() => setView(null)} image={view?.image || view?.coverImage} kicker="Event" title={view?.title}
                chips={[view?.status, view?.category]}
                facts={view ? [
                    { label: 'Date', value: day(view)?.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) },
                    { label: 'Time', value: view.time },
                    { label: 'Location', value: view.location, wide: true },
                ] : []}
                description={view?.description}
                actions={view ? [
                    { label: 'Edit', icon: Edit, tone: 'primary', onClick: () => router.push(`/admin/events/edit/${view.id}`) },
                    { label: 'Trash', icon: Trash2, tone: 'danger', onClick: () => { const e = view; setView(null); remove(e); } },
                ] : []} />
        </div>
    );
}
