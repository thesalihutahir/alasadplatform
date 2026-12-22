"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { collection, query, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getDocs } from '@/lib/publicReads';
import { adminGet, adminPost } from '@/lib/adminApi';
import { useModal } from '@/context/ModalContext';
import PageHeader from '@/components/admin/PageHeader';
import CustomSelect from '@/components/CustomSelect';
import { PUSH_TOPICS, LIMITS } from '@/lib/push/message';
import { BellRing, Send, Loader2, Smartphone, Sparkles } from 'lucide-react';

const when = (ms) => (ms ? new Date(ms).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }) : '');
const yt = (id) => (id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null);

// Latest items of each kind, turned into a ready-made notification.
const SOURCES = [
    { col: 'audios', order: 'date', topic: 'audios', label: 'Audio', prefix: 'New audio', path: (d) => `/media/audios/play/${d.id}` },
    { col: 'videos', order: 'date', topic: 'videos', label: 'Video', prefix: 'New video', path: (d) => `/media/videos/${d.id}` },
    { col: 'podcasts', order: 'date', topic: 'podcasts', label: 'Podcast', prefix: 'New episode', path: (d) => `/media/podcasts/play/${d.id}` },
    { col: 'ebooks', order: 'createdAt', topic: 'ebooks', label: 'eBook', prefix: 'New eBook', path: (d) => `/media/ebooks/read/${d.id}` },
    { col: 'articles', order: 'createdAt', topic: 'blogs', label: 'Article', prefix: 'New article', path: (d) => `/blogs/read/${d.id}?type=article` },
    { col: 'news', order: 'createdAt', topic: 'blogs', label: 'News', prefix: 'News', path: (d) => `/blogs/read/${d.id}?type=news` },
    { col: 'research', order: 'createdAt', topic: 'blogs', label: 'Research', prefix: 'New research', path: (d) => `/blogs/read/${d.id}?type=research` },
    { col: 'programs', order: 'createdAt', topic: 'programs', label: 'Program', prefix: 'Program', path: (d) => `/programs/${d.id}` },
    { col: 'events', order: 'date', topic: 'events', label: 'Event', prefix: 'Event', path: () => '/events' },
];

const isLive = (d) => !d.trashed && !['Draft', 'Trashed', 'Archived', 'Scheduled'].includes(d.status);
const titleOf = (d) => d.title || d.headline || d.researchTitle || 'Untitled';
const bodyOf = (d) => (d.excerpt || d.shortDescription || d.abstract || d.description || d.speaker || d.series || d.author || '').toString().slice(0, 200);
const imageOf = (d) => [d.coverUrl, d.coverImage, d.featuredImage, d.thumbnail, d.cover, yt(d.videoId)].find((u) => typeof u === 'string' && u.startsWith('https://')) || '';

const EMPTY = { topic: 'all', title: '', body: '', image: '', path: '/' };

export default function AppNotificationsPage() {
    const { showSuccess, showError, showConfirm } = useModal();
    const [form, setForm] = useState(EMPTY);
    const [recent, setRecent] = useState(null);
    const [history, setHistory] = useState(null);
    const [sending, setSending] = useState(false);
    const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    const loadHistory = () => adminGet('/api/admin/push').then((r) => setHistory(r.pushes)).catch(() => setHistory([]));
    useEffect(() => {
        loadHistory();
        Promise.all(SOURCES.map(async (s) => {
            try {
                const snap = await getDocs(query(collection(db, s.col), orderBy(s.order, 'desc'), limit(3)));
                return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })).filter(isLive).map((d) => ({ key: `${s.col}/${d.id}`, source: s, doc: d, at: d[s.order]?.toMillis?.() ?? Date.parse(d[s.order]) ?? 0 }));
            } catch { return []; }
        })).then((lists) => setRecent(lists.flat().sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 12)));
    }, []);

    const fill = ({ source, doc }) => setForm({
        topic: source.topic,
        title: `${source.prefix}: ${titleOf(doc)}`.slice(0, LIMITS.title),
        body: bodyOf(doc),
        image: imageOf(doc),
        path: source.path(doc),
    });

    const topicOptions = useMemo(() => Object.entries(PUSH_TOPICS).map(([value, label]) => ({ value, label })), []);

    const send = () => {
        if (!form.title.trim()) { showError({ title: 'Missing title', message: 'Add a title for the notification.' }); return; }
        showConfirm({
            title: 'Send this notification?',
            message: `"${form.title}" goes to ${PUSH_TOPICS[form.topic].toLowerCase()} on the Al-Asad app straight away. It cannot be recalled.`,
            confirmText: 'Send now',
            onConfirm: async () => {
                setSending(true);
                try {
                    await adminPost('/api/admin/push', form);
                    setForm(EMPTY);
                    loadHistory();
                    showSuccess({ title: 'Notification sent', message: 'App users will receive it in a few seconds.' });
                } catch (e) {
                    showError({ title: 'Not sent', message: e.message });
                } finally {
                    setSending(false);
                }
            },
        });
    };

    const field = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#d17600]/40';

    return (
        <div className="space-y-6 pb-20">
            <PageHeader title="App Notifications" description="Send a push notification to people who use the Al-Asad mobile app. Pick something you just published, or write an announcement." />

            <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#432e16]"><Sparkles className="h-4 w-4 text-[#d17600]" aria-hidden="true" /> Announce something new</h2>
                {recent === null ? <div className="flex gap-3 overflow-hidden" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 w-56 shrink-0 animate-pulse rounded-xl bg-gray-100" />)}</div>
                    : !recent.length ? <p className="text-sm text-gray-500">Nothing published yet.</p>
                    : <div className="flex gap-3 overflow-x-auto pb-2">{recent.map((r) => (
                        <button key={r.key} type="button" onClick={() => fill(r)} className="flex w-64 shrink-0 items-center gap-3 rounded-xl border border-gray-100 p-2 text-left hover:border-[#d17600]/40 hover:bg-[#fdf8f1]">
                            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#f0e4d4]">{/* eslint-disable-next-line @next/next/no-img-element -- admin preview of any https image */}
                            {imageOf(r.doc) && <img src={imageOf(r.doc)} alt="" className="h-full w-full object-cover" />}</div>
                            <div className="min-w-0">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-[#d17600]">{r.source.label}</p>
                                <p className="line-clamp-2 text-xs font-bold text-[#432e16]">{titleOf(r.doc)}</p>
                            </div>
                        </button>))}</div>}
            </section>

            <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
                <section className="space-y-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                    <CustomSelect label="Send to" options={topicOptions} value={form.topic} onChange={(v) => set('topic', v)} />
                    <div>
                        <label htmlFor="p-title" className="mb-1 block text-xs font-bold text-gray-600">Title *</label>
                        <input id="p-title" value={form.title} maxLength={LIMITS.title} onChange={(e) => set('title', e.target.value)} className={field} placeholder="New audio: Tafsir Session 7" />
                        <p className="mt-1 text-right text-[11px] text-gray-400">{form.title.length}/{LIMITS.title}</p>
                    </div>
                    <div>
                        <label htmlFor="p-body" className="mb-1 block text-xs font-bold text-gray-600">Message</label>
                        <textarea id="p-body" rows={3} value={form.body} maxLength={LIMITS.body} onChange={(e) => set('body', e.target.value)} className={field} placeholder="Lessons from Surah Al-Kahf, now available to listen and download." />
                        <p className="mt-1 text-right text-[11px] text-gray-400">{form.body.length}/{LIMITS.body}</p>
                    </div>
                    <div>
                        <label htmlFor="p-image" className="mb-1 block text-xs font-bold text-gray-600">Picture link (optional)</label>
                        <input id="p-image" value={form.image} onChange={(e) => set('image', e.target.value)} className={field} placeholder="https://…" />
                    </div>
                    <div>
                        <label htmlFor="p-path" className="mb-1 block text-xs font-bold text-gray-600">Opens this page</label>
                        <input id="p-path" value={form.path} onChange={(e) => set('path', e.target.value)} className={field} placeholder="/media/audios" />
                        <p className="mt-1 text-[11px] text-gray-400">A page of this website, such as /media/audios or /events. The app opens the same page.</p>
                    </div>
                    <button type="button" onClick={send} disabled={sending} className="inline-flex items-center gap-2 rounded-xl bg-[#432e16] px-5 py-3 text-sm font-bold text-white hover:bg-[#d17600] disabled:opacity-50">
                        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send notification
                    </button>
                </section>

                <aside className="rounded-2xl border border-gray-100 bg-[#f8f6f2] p-5">
                    <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500"><Smartphone className="h-4 w-4" aria-hidden="true" /> Preview</p>
                    <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
                        <div className="flex items-start gap-3 p-3">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#d17600]"><BellRing className="h-3.5 w-3.5 text-white" aria-hidden="true" /></div>
                            <div className="min-w-0">
                                <p className="text-[11px] text-gray-400">Al-Asad · now</p>
                                <p className="text-sm font-bold text-[#432e16]">{form.title || 'Notification title'}</p>
                                <p className="text-xs text-gray-600">{form.body || 'Your message appears here.'}</p>
                            </div>
                        </div>
                        {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of any https image */}
                        {form.image && /^https:\/\//.test(form.image) && <img src={form.image} alt="" className="aspect-video w-full object-cover" />}
                    </div>
                </aside>
            </div>

            <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                <h2 className="border-b border-gray-100 px-5 py-4 text-sm font-bold text-[#432e16]">Sent recently</h2>
                {history === null ? <div className="space-y-3 p-5" aria-busy="true">{[0, 1].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-gray-100" />)}</div>
                    : !history.length ? <p className="p-8 text-center text-sm text-gray-500">No notifications sent yet.</p>
                    : <ul className="divide-y divide-gray-100">{history.map((p) => (
                        <li key={p.id} className="px-5 py-4">
                            <p className="text-sm font-bold text-[#432e16]">{p.title}</p>
                            {p.body && <p className="mt-0.5 text-xs text-gray-600">{p.body}</p>}
                            <p className="mt-1 text-[11px] text-gray-400">{PUSH_TOPICS[p.topic] || p.topic} · {when(p.sentAt)}{p.by ? ` · by ${p.by}` : ''} · opens {p.path}</p>
                        </li>))}</ul>}
            </section>
        </div>
    );
}
