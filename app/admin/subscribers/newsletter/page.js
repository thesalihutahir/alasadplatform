"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Eye, Send, FlaskConical, Plus, X, Search, RotateCw, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useModal } from '@/context/ModalContext';
import { adminGet, adminPost } from '@/lib/adminApi';
import ReadOnlyNotice from '@/components/admin/ReadOnlyNotice';

const MAX_ITEMS = 6;
const input = 'w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#d17600]/40';
const label = 'block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5';
const when = (v) => (v ? new Date(v).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }) : '');
const STATUS = { sent: ['Sent', 'bg-green-50 text-green-700'], partial: ['Part sent', 'bg-amber-50 text-amber-700'], sending: ['Sending', 'bg-blue-50 text-blue-700'], failed: ['Not sent', 'bg-red-50 text-red-700'] };

/** Admin › Subscribers › Send a newsletter (Super Admins). */
export default function NewsletterPage() {
    const { can } = useAuth();
    const allowed = can('newsletter.send');
    const { showConfirm, showSuccess, showError } = useModal();

    const [form, setForm] = useState({ subject: '', eyebrow: 'Newsletter', title: '', intro: '', ctaLabel: 'Visit the media library', ctaUrl: '/media' });
    const [items, setItems] = useState([]);
    const [catalog, setCatalog] = useState(null);
    const [pick, setPick] = useState(false);
    const [find, setFind] = useState('');
    const [preview, setPreview] = useState('');
    const [busy, setBusy] = useState('');
    const [history, setHistory] = useState(null);
    const [count, setCount] = useState(null);

    const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
    const issue = () => ({
        subject: form.subject, eyebrow: form.eyebrow, title: form.title, intro: form.intro,
        items: items.map((i) => ({ kind: i.t, title: i.title, url: i.href, image: i.img || '', meta: i.sub ? i.sub.slice(0, 80) : '' })),
        cta: form.ctaUrl ? { label: form.ctaLabel, url: form.ctaUrl } : null,
    });

    const loadHistory = () => adminGet('/api/admin/newsletter').then((r) => { setHistory(r.issues || []); setCount(r.subscribers ?? 0); }).catch(() => setHistory([]));
    useEffect(() => { if (allowed) loadHistory(); }, [allowed]);

    useEffect(() => {
        if (!pick || catalog) return;
        fetch('/api/search-index').then((r) => r.json()).then((r) => setCatalog(r.items || [])).catch(() => setCatalog([]));
    }, [pick, catalog]);
    const results = useMemo(() => {
        const q = find.trim().toLowerCase();
        return (catalog || []).filter((i) => !items.some((x) => x.href === i.href) && (!q || `${i.title} ${i.t} ${i.sub}`.toLowerCase().includes(q))).slice(0, 30);
    }, [catalog, find, items]);

    const run = async (action, extra = {}) => {
        setBusy(action);
        try { return await adminPost('/api/admin/newsletter', { action, issue: issue(), ...extra }); }
        catch (e) { showError({ title: 'Something went wrong', message: e.message }); return null; }
        finally { setBusy(''); }
    };

    const doPreview = async () => { const r = await run('preview'); if (r?.html) setPreview(r.html); };
    const doTest = async () => { const r = await run('test'); if (r?.ok) showSuccess({ title: 'Test sent', message: `A test copy was sent to ${r.to}. Check how it looks before sending to everyone.` }); };
    const doSend = () => showConfirm({
        type: 'warning',
        title: `Send to ${count ?? 'all'} subscribers?`,
        message: 'Everyone on the list will receive this email. This cannot be undone. Send yourself a test first if you have not.',
        confirmText: 'Send now',
        onConfirm: async () => {
            const r = await run('send');
            if (!r) return;
            loadHistory();
            if (r.status === 'sent') showSuccess({ title: 'Newsletter sent', message: `Sent to ${r.sentCount} subscribers.` });
            else showError({ title: r.status === 'partial' ? 'Part of the list was sent' : 'Not sent', message: `${r.sentCount} of ${r.total} sent. ${r.error || ''} You can continue from the list below.` });
        },
    });
    const doResume = async (id) => {
        setBusy(`resume-${id}`);
        try {
            const r = await adminPost('/api/admin/newsletter', { action: 'resume', id });
            loadHistory();
            if (r.status === 'sent') showSuccess({ title: 'Finished', message: `The newsletter has now reached ${r.sentCount} subscribers.` });
            else showError({ title: 'Still not finished', message: `${r.sentCount} of ${r.total} sent. ${r.error || ''}` });
        } catch (e) { showError({ message: e.message }); } finally { setBusy(''); }
    };

    if (!allowed) return <div className="pb-20"><ReadOnlyNotice>Only a Super Admin can send newsletters.</ReadOnlyNotice></div>;

    return (
        <div className="pb-24 space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <Link href="/admin/subscribers" className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-[#d17600]"><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />Subscribers</Link>
                    <h1 className="font-agency text-[30px] leading-tight text-[#432e16]">Send a newsletter</h1>
                    <p className="text-[13px] text-gray-500">{count === null ? 'Counting subscribers…' : `${count} active subscriber${count === 1 ? '' : 's'} will receive it. Each email has its own unsubscribe link.`}</p>
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-4 rounded-[22px] bg-white p-5">
                    <div><label htmlFor="nl-subject" className={label}>Subject line</label><input id="nl-subject" maxLength={120} value={form.subject} onChange={set('subject')} placeholder="e.g. New Tafseer and a new eBook" className={input} /></div>
                    <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
                        <div><label htmlFor="nl-eyebrow" className={label}>Small heading</label><input id="nl-eyebrow" maxLength={40} value={form.eyebrow} onChange={set('eyebrow')} className={input} /></div>
                        <div><label htmlFor="nl-title" className={label}>Title (optional)</label><input id="nl-title" maxLength={140} value={form.title} onChange={set('title')} placeholder="Same as the subject if empty" className={input} /></div>
                    </div>
                    <div><label htmlFor="nl-intro" className={label}>Message</label><textarea id="nl-intro" rows={7} maxLength={4000} value={form.intro} onChange={set('intro')} placeholder={'Assalamu alaikum…\n\nLeave an empty line between paragraphs.'} className={`${input} leading-relaxed`} /></div>

                    <div>
                        <div className="mb-1.5 flex items-center justify-between"><span className={label + ' mb-0'}>Featured items ({items.length}/{MAX_ITEMS})</span>
                            {items.length < MAX_ITEMS && <button type="button" onClick={() => setPick(true)} className="inline-flex items-center gap-1 text-xs font-bold text-[#d17600]"><Plus className="h-3.5 w-3.5" aria-hidden="true" />Add from the website</button>}</div>
                        {items.length ? <ul className="space-y-2">{items.map((i) => (
                            <li key={i.href} className="flex items-center gap-3 rounded-xl border border-gray-100 p-2">
                                {i.img ? <img src={i.img} alt="" className="h-11 w-11 flex-shrink-0 rounded-lg object-cover" /> : <span className="h-11 w-11 flex-shrink-0 rounded-lg bg-[#F8F6F2]" />}
                                <span className="min-w-0 flex-1"><span className="block text-[10px] font-bold uppercase tracking-wider text-[#d17600]">{i.t}</span><span className="block truncate text-sm font-bold text-[#432e16]" dir="auto">{i.title}</span></span>
                                <button type="button" onClick={() => setItems(items.filter((x) => x.href !== i.href))} aria-label={`Remove ${i.title}`} className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"><X className="h-4 w-4" /></button>
                            </li>))}</ul> : <p className="rounded-xl bg-[#F8F6F2] p-3 text-xs text-gray-500">Optional: add new lectures, books, articles or programmes. They show as cards with their pictures.</p>}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div><label htmlFor="nl-cta" className={label}>Button text</label><input id="nl-cta" maxLength={40} value={form.ctaLabel} onChange={set('ctaLabel')} className={input} /></div>
                        <div><label htmlFor="nl-cta-url" className={label}>Button link</label><input id="nl-cta-url" value={form.ctaUrl} onChange={set('ctaUrl')} placeholder="/media or https://…" className={input} /></div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                        <button type="button" onClick={doPreview} disabled={!!busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#F8F6F2] px-4 text-[13px] font-bold text-[#432e16] disabled:opacity-50">{busy === 'preview' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}Preview</button>
                        <button type="button" onClick={doTest} disabled={!!busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#432e16] px-4 text-[13px] font-bold text-white disabled:opacity-50">{busy === 'test' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FlaskConical className="h-4 w-4" />}Send me a test</button>
                        <button type="button" onClick={doSend} disabled={!!busy || !count} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#d17600] px-4 text-[13px] font-bold text-white disabled:opacity-50">{busy === 'send' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Send to {count ?? '…'} subscribers</button>
                    </div>
                </div>

                <div className="rounded-[22px] bg-white p-3">
                    {preview ? <iframe title="Newsletter preview" srcDoc={preview} sandbox="" className="h-[720px] w-full rounded-2xl border-0 bg-[#F8F6F2]" />
                        : <div className="flex h-full min-h-[240px] items-center justify-center rounded-2xl bg-[#F8F6F2] p-8 text-center text-sm text-gray-500">Press Preview to see the email exactly as subscribers will receive it.</div>}
                </div>
            </div>

            <section className="rounded-[22px] bg-white p-5">
                <h2 className="font-agency text-2xl text-[#432e16]">Sent newsletters</h2>
                {history === null ? <div className="mt-3 h-12 animate-pulse rounded-xl bg-gray-100" />
                    : !history.length ? <p className="mt-2 text-sm text-gray-500">Nothing sent yet.</p>
                        : <ul className="mt-3 divide-y divide-gray-100">{history.map((h) => {
                            const [txt, cls] = STATUS[h.status] || [h.status, 'bg-gray-100 text-gray-600'];
                            return (
                                <li key={h.id} className="flex flex-wrap items-center gap-3 py-3">
                                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-[#432e16]">{h.subject}</span>
                                        <span className="block text-xs text-gray-500">{h.sentCount} of {h.total} · {when(h.sentAt || h.createdAt)}{h.by ? ` · ${h.by}` : ''}</span>
                                        {h.error && h.status !== 'sent' && <span className="block text-xs text-amber-700">{h.error}</span>}</span>
                                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${cls}`}>{txt}</span>
                                    {(h.status === 'partial' || h.status === 'failed' || h.status === 'sending') && <button type="button" onClick={() => doResume(h.id)} disabled={!!busy} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#d17600] px-3 text-xs font-bold text-white disabled:opacity-50">{busy === `resume-${h.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCw className="h-3.5 w-3.5" />}Continue</button>}
                                </li>);
                        })}</ul>}
            </section>

            {pick && (
                <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Add an item" onClick={() => setPick(false)}>
                    <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-[22px] bg-white sm:rounded-[22px]" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-2 border-b border-gray-100 p-4">
                            <Search className="h-4 w-4 text-gray-400" aria-hidden="true" />
                            <input autoFocus value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search lectures, books, articles…" className="flex-1 text-sm focus:outline-none" aria-label="Search the website" />
                            <button type="button" onClick={() => setPick(false)} aria-label="Close" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100"><X className="h-4 w-4" /></button>
                        </div>
                        <ul className="flex-1 overflow-y-auto p-2">
                            {catalog === null ? <li className="p-6 text-center text-sm text-gray-400">Loading…</li>
                                : !results.length ? <li className="p-6 text-center text-sm text-gray-400">Nothing found.</li>
                                    : results.map((i) => (
                                        <li key={i.href}><button type="button" onClick={() => { setItems((x) => [...x, i].slice(0, MAX_ITEMS)); setPick(false); setFind(''); }} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-[#F8F6F2]">
                                            {i.img ? <img src={i.img} alt="" className="h-10 w-10 flex-shrink-0 rounded-lg object-cover" /> : <span className="h-10 w-10 flex-shrink-0 rounded-lg bg-[#F8F6F2]" />}
                                            <span className="min-w-0 flex-1"><span className="block text-[10px] font-bold uppercase tracking-wider text-[#d17600]">{i.t}</span><span className="block truncate text-sm font-bold text-[#432e16]" dir="auto">{i.title}</span></span>
                                        </button></li>))}
                        </ul>
                    </div>
                </div>
            )}
        </div>
    );
}
