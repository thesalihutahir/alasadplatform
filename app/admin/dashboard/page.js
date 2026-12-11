"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { collection, query, where, getCountFromServer, getAggregateFromServer, sum } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { getStats, getAudit } from '@/lib/adminApi';
import PageHeader from '@/components/admin/PageHeader';
import {
    FileText, Newspaper, FlaskConical, BookOpen, CalendarDays, Video, Mic, Radio, Book, Image as ImageIcon,
    PenSquare, Upload, PlusCircle, Mail, Users, Handshake, Heart, ArrowRight, ShieldCheck, Activity, Clock, AlertTriangle,
} from 'lucide-react';

const TYPES = [
    { key: 'articles', label: 'Articles', icon: FileText, href: '/admin/blogs' },
    { key: 'news', label: 'News & Updates', icon: Newspaper, href: '/admin/blogs' },
    { key: 'research', label: 'Research', icon: FlaskConical, href: '/admin/blogs' },
    { key: 'programs', label: 'Programs', icon: BookOpen, href: '/admin/programs' },
    { key: 'events', label: 'Events', icon: CalendarDays, href: '/admin/events' },
    { key: 'videos', label: 'Videos', icon: Video, href: '/admin/videos' },
    { key: 'audios', label: 'Audio', icon: Mic, href: '/admin/audios' },
    { key: 'podcasts', label: 'Podcast episodes', icon: Radio, href: '/admin/podcasts' },
    { key: 'ebooks', label: 'eBooks', icon: Book, href: '/admin/ebooks' },
    { key: 'gallery_photos', label: 'Gallery photos', icon: ImageIcon, href: '/admin/gallery' },
];
const QUICK = [
    { label: 'Write an article', href: '/admin/blogs/new', icon: PenSquare },
    { label: 'Upload audio', href: '/admin/audios/new', icon: Upload },
    { label: 'Add a video', href: '/admin/videos/new', icon: Video },
    { label: 'New podcast episode', href: '/admin/podcasts/new', icon: Radio },
    { label: 'Add a program', href: '/admin/programs/new', icon: PlusCircle },
    { label: 'Add an event', href: '/admin/events/new', icon: CalendarDays },
];

const relative = (ms) => {
    const d = Date.now() - ms;
    if (d < 60e3) return 'Just now';
    if (d < 3600e3) return `${Math.floor(d / 60e3)} min ago`;
    if (d < 86400e3) return `${Math.floor(d / 3600e3)} h ago`;
    return `${Math.floor(d / 86400e3)} d ago`;
};
const count = async (col, field, value) => {
    try { return (await getCountFromServer(field ? query(collection(db, col), where(field, '==', value)) : collection(db, col))).data().count; }
    catch { return null; }
};

export default function DashboardPage() {
    const { user, isSuper, can } = useAuth();
    const [stats, setStats] = useState(null);
    const [statsError, setStatsError] = useState('');
    const [activity, setActivity] = useState(null);
    const [attention, setAttention] = useState(null);
    const [donations, setDonations] = useState(null);

    useEffect(() => {
        let cancelled = false;
        getStats().then((r) => !cancelled && setStats(r.stats)).catch((e) => !cancelled && setStatsError(e.message));
        getAudit({ pageSize: 6 }).then((r) => !cancelled && setActivity(r.entries)).catch(() => !cancelled && setActivity([]));
        if (isSuper) {
            Promise.all([count('contact_messages', 'status', 'New'), count('partners', 'status', 'New'), count('volunteers', 'status', 'Pending'), count('users', 'status', 'invited')])
                .then(([m, p, v, i]) => !cancelled && setAttention({ messages: m, partners: p, volunteers: v, invites: i }));
        }
        if (can('finance.read')) {
            (async () => {
                try {
                    const q = query(collection(db, 'donations'), where('status', '==', 'Success'));
                    const r = await getAggregateFromServer(q, { total: sum('amount') });
                    const n = (await getCountFromServer(q)).data().count;
                    if (!cancelled) setDonations({ count: n, total: r.data().total || 0 });
                } catch { /* optional */ }
            })();
        }
        return () => { cancelled = true; };
    }, [isSuper, can]);

    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const first = (user?.displayName || 'Admin').split(' ')[0];

    const attentionItems = attention ? [
        { label: 'New messages', n: attention.messages, href: '/admin/messages', icon: Mail },
        { label: 'New partnership inquiries', n: attention.partners, href: '/admin/partners', icon: Handshake },
        { label: 'Pending volunteer applications', n: attention.volunteers, href: '/admin/volunteers', icon: Users },
        { label: 'Pending admin invitations', n: attention.invites, href: '/admin/settings/admin-users', icon: ShieldCheck },
    ].filter((x) => x.n) : [];

    return (
        <div className="space-y-10 pb-20">
            <PageHeader title={`${greeting}, ${first}`} description={isSuper ? 'Here is what needs your attention across the website.' : 'Manage the website\u2019s content and media from here.'} />

            {isSuper && attentionItems.length > 0 && (
                <section aria-label="Needs attention" className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                    <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-800"><AlertTriangle className="h-4 w-4" aria-hidden="true" />Needs attention</h2>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {attentionItems.map((a) => (
                            <Link key={a.label} href={a.href} className="flex items-center gap-3 rounded-xl bg-white p-4 shadow-sm hover:shadow-md">
                                <a.icon className="h-5 w-5 text-[#d17600]" aria-hidden="true" />
                                <span className="flex-1 text-xs text-gray-600"><strong className="block font-agency text-2xl text-[#432e16]">{a.n}</strong>{a.label}</span>
                                <ArrowRight className="h-4 w-4 text-gray-300" aria-hidden="true" />
                            </Link>
                        ))}
                    </div>
                </section>
            )}

            <section aria-label="Quick actions">
                <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-400">Quick actions</h2>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
                    {QUICK.map((q) => (
                        <Link key={q.href} href={q.href} className="flex flex-col items-center gap-2 rounded-2xl border border-gray-100 bg-white p-4 text-center text-xs font-bold text-[#432e16] shadow-sm transition hover:-translate-y-0.5 hover:border-[#d17600]/40 hover:shadow-md">
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d17600]/10 text-[#d17600]"><q.icon className="h-5 w-5" aria-hidden="true" /></span>{q.label}
                        </Link>
                    ))}
                </div>
            </section>

            <section aria-label="Content overview">
                <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-400">Content overview</h2>
                {statsError && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">Statistics could not be loaded: {statsError}</p>}
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
                    {TYPES.map((t) => {
                        const s = stats?.[t.key];
                        const live = s ? s.total - (s.trashed || 0) : null;
                        return (
                            <Link key={t.key} href={t.href} className="min-w-0 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition hover:border-[#d17600]/40 hover:shadow-md sm:p-5">
                                <div className="mb-3 flex items-center justify-between"><t.icon className="h-5 w-5 text-[#d17600]" aria-hidden="true" /><span className="text-[11px] font-bold text-gray-400">{t.label}</span></div>
                                {s ? (
                                    <>
                                        <p className="font-agency text-4xl text-[#432e16]">{live}</p>
                                        <p className="mt-1 text-[11px] text-gray-500">
                                            {s.published != null ? `${s.published} published` : 'total'}
                                            {s.draft ? ` · ${s.draft} draft` : ''}{s.scheduled ? ` · ${s.scheduled} scheduled` : ''}
                                        </p>
                                    </>
                                ) : <div className="h-12 animate-pulse rounded-lg bg-gray-100" aria-busy="true" />}
                            </Link>
                        );
                    })}
                </div>
            </section>

            <div className="flex flex-col gap-6 lg:grid lg:grid-cols-3">
                <section aria-label="Recent activity" className="min-w-0 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6 lg:col-span-2">
                    <div className="mb-4 flex items-center justify-between">
                        <h2 className="flex items-center gap-2 font-agency text-xl text-[#432e16]"><Activity className="h-5 w-5 text-[#d17600]" aria-hidden="true" />Recent activity</h2>
                        <Link href="/admin/audit" className="text-xs font-bold text-[#d17600] hover:underline">View all</Link>
                    </div>
                    {activity === null ? <div className="space-y-3" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-gray-100" />)}</div>
                        : !activity.length ? <p className="py-6 text-center text-sm text-gray-400">No activity recorded yet.</p>
                        : <ul className="divide-y divide-gray-100">{activity.map((e) => (
                            <li key={e.id} className="flex items-center gap-3 py-3">
                                <Clock className="h-4 w-4 flex-shrink-0 text-gray-300" aria-hidden="true" />
                                <span className="min-w-0 flex-1"><span className="block truncate text-sm text-[#432e16]">{e.summary || e.action}</span><span className="text-[11px] text-gray-400">{e.actorName}</span></span>
                                <span className="text-[11px] text-gray-400">{relative(e.createdAt)}</span>
                            </li>))}</ul>}
                </section>

                <div className="flex min-w-0 flex-col gap-6">
                    {isSuper && (
                        <section aria-label="Administrators" className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
                            <h2 className="mb-2 flex items-center gap-2 font-agency text-xl text-[#432e16]"><ShieldCheck className="h-5 w-5 text-[#d17600]" aria-hidden="true" />Administrators</h2>
                            <p className="mb-4 text-xs text-gray-500">Invite, promote or suspend the people who manage the site.</p>
                            <Link href="/admin/settings/admin-users" className="flex items-center justify-between rounded-xl bg-[#432e16] px-4 py-3 text-xs font-bold text-white hover:bg-[#d17600]">Manage administrators<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                        </section>
                    )}
                    {donations && (
                        <section aria-label="Donations" className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
                            <h2 className="mb-2 flex items-center gap-2 font-agency text-xl text-[#432e16]"><Heart className="h-5 w-5 text-[#d17600]" aria-hidden="true" />Confirmed donations</h2>
                            <p className="font-agency text-3xl text-[#432e16]">₦{Number(donations.total).toLocaleString('en-NG')}</p>
                            <p className="text-xs text-gray-500">{donations.count} successful donation{donations.count === 1 ? '' : 's'}</p>
                            <Link href="/admin/donations" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#d17600] hover:underline">View donations<ArrowRight className="h-3 w-3" aria-hidden="true" /></Link>
                        </section>
                    )}
                    <section aria-label="Trash" className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
                        <h2 className="mb-1 font-agency text-xl text-[#432e16]">Deleted something by mistake?</h2>
                        <p className="mb-3 text-xs text-gray-500">Deleted items stay in the Trash for 30 days and can be restored.</p>
                        <Link href="/admin/trash" className="inline-flex items-center gap-1 text-xs font-bold text-[#d17600] hover:underline">Open Trash<ArrowRight className="h-3 w-3" aria-hidden="true" /></Link>
                    </section>
                </div>
            </div>
        </div>
    );
}
