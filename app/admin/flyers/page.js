"use client";

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { collection, doc, orderBy, query } from 'firebase/firestore';
import { Download, Edit, MessageSquareQuote, PlusCircle, Trash2 } from 'lucide-react';
import { db } from '@/lib/firebase';
import { onSnapshot } from '@/lib/adminReads';
import { deleteDoc } from '@/lib/adminWrites';
import { useModal } from '@/context/ModalContext';
import { AdminTitle, AdminButton, AdminToolbar, AdminEmpty, AdminLoading, InfoSheet, fmtDate } from '@/components/admin/kit';
import { designOf } from '@/lib/flyers/designs';
import { plain } from '@/lib/flyers/text';
import { sameOrigin } from '@/lib/flyers/people';

export default function FlyersPage() {
    const router = useRouter();
    const { showConfirm, showError } = useModal();
    const [items, setItems] = useState(null);
    const [tab, setTab] = useState('all');
    const [term, setTerm] = useState('');
    const [open, setOpen] = useState(null);

    useEffect(() => onSnapshot(query(collection(db, 'gallery_photos'), orderBy('createdAt', 'desc')),
        (s) => setItems(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => d.flyer)),
        () => setItems([])), []);

    const shown = useMemo(() => (items || []).filter(({ flyer }) => (tab === 'all' || flyer.kind === tab)
        && `${plain(flyer.quote)} ${flyer.second || ''} ${flyer.name}`.toLowerCase().includes(term.trim().toLowerCase())), [items, tab, term]);
    const count = (kind) => (items || []).filter((x) => x.flyer.kind === kind).length;

    const remove = (item) => showConfirm({
        title: 'Move this flyer to the Trash?', message: 'It leaves the website and the app at once. You can restore it for 30 days.', confirmText: 'Move to Trash', cancelText: 'Keep it', type: 'danger',
        onConfirm: async () => { try { await deleteDoc(doc(db, 'gallery_photos', item.id)); setOpen(null); } catch (e) { showError({ title: 'Not deleted', message: e.message }); } },
    });

    return (
        <div className="space-y-4 pb-10">
            <AdminTitle title="Quote Flyers" subtitle="Weekly and Ramadan quotes, ready to download or post" count={items?.length}>
                <AdminButton href="/admin/flyers/new" icon={PlusCircle}>New flyer</AdminButton>
            </AdminTitle>
            <AdminToolbar tabs={[{ id: 'all', label: 'All' }, { id: 'weekly', label: 'Weekly', count: count('weekly') }, { id: 'ramadan', label: 'Ramadan', count: count('ramadan') }]} activeTab={tab} onTab={setTab}
                search={term} onSearch={setTerm} placeholder="Search words or names" />
            {!items ? <AdminLoading /> : !shown.length ? (
                <AdminEmpty icon={MessageSquareQuote} title={items.length ? 'Nothing found' : 'No flyers yet'} text={items.length ? 'Try another word or tab.' : 'Type a quote and the flyer makes itself.'}>
                    {!items.length && <AdminButton href="/admin/flyers/new" icon={PlusCircle}>New flyer</AdminButton>}
                </AdminEmpty>
            ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
                    {shown.map((x) => (
                        <button key={x.id} type="button" onClick={() => setOpen(x)} className="ui-press group rounded-[20px] bg-white p-2 text-left transition-shadow hover:shadow-[0_8px_22px_-14px_rgba(67,46,22,.35)]">
                            <span className="relative block aspect-square overflow-hidden rounded-[14px] bg-[#F8F6F2]"><Image src={x.url} alt={x.alt || ''} fill sizes="(max-width:640px) 50vw, 300px" className="object-contain" />
                                {x.status !== 'Published' && <span className="absolute left-2 top-2 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#a35c00]">{x.status}</span>}</span>
                            <span className="block px-1 pb-1 pt-2"><span className="block truncate text-[12.5px] font-bold text-[#432e16]">{x.flyer.name}</span><span className="block text-[11.5px] text-gray-500">{fmtDate(x.createdAt)}</span></span>
                        </button>
                    ))}
                </div>
            )}
            <InfoSheet open={!!open} onClose={() => setOpen(null)} image={open?.url} kicker={open?.flyer.kind === 'ramadan' ? ['Ramadan', (open.flyer.ramadanDay || open.flyer.day) && `day ${open.flyer.ramadanDay || open.flyer.day}`].filter(Boolean).join(', ') : 'Weekly quote'} title={open?.flyer.name || ''}
                facts={open ? [{ label: 'Design', value: designOf(open.flyer.design, open.flyer.kind).label }, { label: 'Status', value: open.status }, { label: 'Made on', value: fmtDate(open.createdAt) }, { label: 'Album', value: open.albumTitle }] : []}
                actions={open ? [
                    { label: 'Trash', icon: Trash2, tone: 'danger', onClick: () => remove(open) },
                    { label: 'Download', icon: Download, href: sameOrigin(open.url), download: 'AEF-flyer.jpg' },
                    { label: 'Open and edit', icon: Edit, tone: 'primary', onClick: () => router.push(`/admin/flyers/edit/${open.id}`) },
                ] : []}>
                {open && <div className="relative aspect-square overflow-hidden rounded-2xl bg-white"><Image src={open.url} alt={open.alt || ''} fill sizes="560px" className="object-contain" /></div>}
            </InfoSheet>
        </div>
    );
}
