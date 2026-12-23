"use client";

import React, { useEffect, useState } from 'react';
import { collection, query, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getDocs } from '@/lib/publicReads';
import { adminGet, adminPost } from '@/lib/adminApi';
import { useModal } from '@/context/ModalContext';
import LionHead from '@/components/LionHead';
import PageHeader from '@/components/admin/PageHeader';
import { Section, TextField } from '@/components/admin/editor';
import { LIMITS } from '@/lib/push/message';
import { NOTIFY, notifyTitle, notifyBody } from '@/lib/push/content';
import { BellRing, History, Link2, Send, Loader2, Smartphone, Sparkles } from 'lucide-react';

const when = (ms) => (ms ? new Date(ms).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }) : '');
const yt = (id) => (id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null);

// Latest items of each kind, turned into a ready-made notification.
const SOURCES = [
    ['audios', 'date'], ['videos', 'date'], ['podcasts', 'date'], ['ebooks', 'createdAt'], ['articles', 'createdAt'],
    ['news', 'createdAt'], ['research', 'createdAt'], ['programs', 'createdAt'], ['events', 'date'],
].map(([col, order]) => ({ col, order, ...NOTIFY[col] }));

const isLive = (d) => !d.trashed && !['Draft', 'Trashed', 'Archived', 'Scheduled'].includes(d.status);
const titleOf = (d) => d.title || d.headline || d.researchTitle || 'Untitled';
const bodyOf = (d) => notifyBody(d.excerpt || d.shortDescription || d.abstract || d.description || d.speaker || d.series || d.author);
const imageOf = (d) => [d.coverUrl, d.coverImage, d.featuredImage, d.thumbnail, d.cover, yt(d.videoId)].find((u) => typeof u === 'string' && u.startsWith('https://')) || '';

const EMPTY = { title: '', body: '', image: '', path: '/' };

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
        title: notifyTitle(source.col, titleOf(doc)),
        body: bodyOf(doc),
        image: imageOf(doc),
        path: source.path(doc.id, doc),
    });

    const send = () => {
        if (!form.title.trim()) { showError({ title: 'Missing title', message: 'Add a title for the notification.' }); return; }
        showConfirm({
            title: 'Send this notification?',
            message: `"${form.title}" goes to everyone who uses the Al-Asad app, straight away. It cannot be recalled.`,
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

    return (
        <div className="space-y-4 pb-20">
            <PageHeader title="App Notifications" description="Send a notification to everyone who uses the Al-Asad app. Pick something you published, or write an announcement." />

            <Section title="Announce something new" hint="Tap one to fill in the message below." icon={Sparkles}>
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
            </Section>

            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_320px]">
                <Section title="Message" icon={BellRing}>
                    <TextField id="p-title" label="Title" required big value={form.title} max={LIMITS.title} onChange={(v) => set('title', v)} placeholder="New audio: Tafsir, part 7" />
                    <TextField id="p-body" label="Message" note="(optional)" rows={3} value={form.body} max={LIMITS.body} onChange={(v) => set('body', v)} placeholder="Now available to listen and download." />
                    <TextField id="p-image" label="Picture link" note="(optional)" type="url" inputMode="url" value={form.image} onChange={(v) => set('image', v)} placeholder="https://…" />
                    <TextField id="p-path" label="Opens this page" icon={Link2} value={form.path} onChange={(v) => set('path', v)} placeholder="/media/audios" hint="A page of this website, such as /media/audios or /events." />
                    <button type="button" onClick={send} disabled={sending} className="ui-press flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#d17600] px-6 text-[13.5px] font-bold text-white hover:bg-[#432e16] disabled:opacity-50 md:w-auto">
                        {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />} Send notification
                    </button>
                </Section>

                <aside className="h-fit rounded-[22px] bg-[#432e16] p-4 text-white md:p-6">
                    <h2 className="mb-4 flex items-center gap-2.5 font-agency text-[19px] leading-tight"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-[#f6c27a]"><Smartphone className="h-4 w-4" aria-hidden="true" /></span> On their phone</h2>
                    <div className="overflow-hidden rounded-2xl bg-white ">
                        <div className="flex items-start gap-3 p-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#d17600]"><LionHead centred className="h-5 w-auto text-white" /></div>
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

            <Section title="Sent recently" icon={History}>
                {history === null ? <div className="space-y-3" aria-busy="true">{[0, 1].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-gray-100" />)}</div>
                    : !history.length ? <p className="text-sm text-gray-500">No notifications sent yet.</p>
                    : <ul className="divide-y divide-gray-100">{history.map((p) => (
                        <li key={p.id} className="py-3 first:pt-0 last:pb-0">
                            <p className="text-sm font-bold text-[#432e16]">{p.title}</p>
                            {p.body && <p className="mt-0.5 text-xs text-gray-600">{p.body}</p>}
                            <p className="mt-1 text-[11px] text-gray-400">{when(p.sentAt)}{p.by ? ` · by ${p.by}` : ''} · opens {p.path}</p>
                        </li>))}</ul>}
            </Section>
        </div>
    );
}
