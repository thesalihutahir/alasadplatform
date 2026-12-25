"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Cast, Radio, Captions, Image as ImageIcon, KeyRound, Users, Link2, Loader2, Plus, Trash2, Smartphone, Square, Eye } from 'lucide-react';
import { adminGet, adminPost, adminPut } from '@/lib/adminApi';
import { useModal } from '@/context/ModalContext';
import PageHeader from '@/components/admin/PageHeader';
import ReadOnlyNotice from '@/components/admin/ReadOnlyNotice';
import { Section, TextField, Switch, Choices } from '@/components/admin/editor';
import LiveTestPreview from '@/components/admin/LiveTestPreview';
import LiveAudience from '@/components/admin/LiveAudience';
import LiveSchedule from '@/components/admin/LiveSchedule';
import LivePlatforms, { platformsForm, platformsBody } from '@/components/admin/LivePlatforms';

const LANGS = [['en', 'English'], ['ha', 'Hausa'], ['ar', 'Arabic']];
const since = (ms) => {
    if (!ms) return '';
    const m = Math.max(1, Math.round((Date.now() - ms) / 60000));
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};

const btn = 'inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-bold disabled:opacity-50';

/**
 * Admin › Live Broadcast. Going live happens in the Admin app (camera); here any admin allowed to go live
 * can follow the live, change what is drawn on it (Live control) and end it. Super Admins also set the
 * Facebook stream key, who may go live, and the saved speakers for the lower third.
 */
export default function LivePage() {
    const { showConfirm, showSuccess, showError } = useModal();
    const [info, setInfo] = useState(null);
    const [live, setLive] = useState(null); // live control state from the server
    const [lt, setLt] = useState({ show: false, name: '', topic: '', lang: 'en' });
    const [title, setTitle] = useState('');
    const [tagText, setTagText] = useState('');
    const [dirty, setDirty] = useState(false);
    const [busy, setBusy] = useState('');
    const [link, setLink] = useState('');
    const [settings, setSettings] = useState(null);
    const rev = useRef(0);

    const adopt = useCallback((s, force) => {
        setLive(s);
        if (force || s.rev !== rev.current) {
            rev.current = s.rev;
            setLt(s.lowerThird); setTitle(s.title || ''); setDirty(false);
            if (s.tag?.text) setTagText(s.tag.text);
        }
    }, []);

    const load = useCallback(async () => {
        try {
            const r = await adminGet('/api/admin/live');
            setInfo(r);
            if (r.canGoLive) {
                adopt(r.live, true);
                setLink(r.status?.videoUrl || '');
                if (r.canManage) setSettings({ key: '', allowed: r.allowed || [], speakers: r.speakers || [], ...platformsForm(r) });
            }
        } catch (e) { setInfo({ error: e.message }); }
    }, [adopt]);
    useEffect(() => { load(); }, [load]);

    // Back from Google after "Connect YouTube".
    useEffect(() => {
        const q = new URLSearchParams(window.location.search);
        const yt = q.get('youtube');
        if (!yt) return;
        if (yt === 'connected') showSuccess({ title: 'YouTube connected', message: `Lives will now be created on "${q.get('channel') || 'your channel'}" with their own titles.` });
        else showError({ title: 'YouTube not connected', message: q.get('msg') || 'Please try again.' });
        window.history.replaceState(null, '', window.location.pathname);
    }, [showSuccess, showError]);

    // Follow changes made on the phones (every 3 s while live, every 15 s otherwise). Typing pauses it.
    useEffect(() => {
        if (!info?.canGoLive) return undefined;
        const t = setInterval(() => {
            if (document.hidden || dirty) return;
            adminGet('/api/admin/live/state').then((s) => adopt(s)).catch(() => {});
        }, live?.state === 'live' ? 3000 : 15000);
        return () => clearInterval(t);
    }, [info?.canGoLive, live?.state, dirty, adopt]);

    const patch = async (p, what) => {
        setBusy(what);
        try { adopt(await adminPost('/api/admin/live/state', { patch: p, baseRev: rev.current }), true); }
        catch (e) { showError({ title: 'Not changed', message: e.message }); }
        finally { setBusy(''); }
    };
    const editLt = (k, v) => { setLt((x) => ({ ...x, [k]: v })); setDirty(true); };

    const endLive = () => showConfirm({
        title: 'End the live?',
        message: 'The live disappears from the app, and the phone stops sending to Facebook within a few seconds. The phone keeps recording until the broadcaster ends it there.',
        confirmText: 'End live',
        onConfirm: async () => {
            try { await adminPost('/api/admin/live/status', { state: 'ended' }); showSuccess({ title: 'Live ended' }); load(); }
            catch (e) { showError({ title: 'Not ended', message: e.message }); }
        },
    });

    const saveLink = async () => {
        setBusy('link');
        try { await adminPost('/api/admin/live/status', { state: 'live', videoUrl: link }); showSuccess({ title: 'Saved', message: 'The app now plays this live inside the app.' }); }
        catch (e) { showError({ title: 'Not saved', message: e.message }); }
        finally { setBusy(''); }
    };

    const saveSettings = async () => {
        setBusy('settings');
        const body = { allowed: settings.allowed, speakers: settings.speakers.filter((s) => s.name.trim()), ...platformsBody(settings) };
        if (settings.key.trim()) body.key = settings.key.trim();
        try { await adminPut('/api/admin/live', body); showSuccess({ title: 'Live settings saved' }); load(); }
        catch (e) { showError({ title: 'Not saved', message: e.message }); }
        finally { setBusy(''); }
    };



    if (!info) return <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#d17600]" /></div>;
    if (info.error) return <ReadOnlyNotice>{info.error}</ReadOnlyNotice>;
    if (!info.canGoLive) return <div className="pb-20"><PageHeader title="Live Broadcast" /><ReadOnlyNotice>Only Super Admins, and the admins they choose, can control live broadcasts.</ReadOnlyNotice></div>;

    const on = live?.state === 'live';
    const status = info.status || {};
    const speakers = info.speakers || [];

    return (
        <div className="pb-24 space-y-5">
            <PageHeader title="Live Broadcast" description="Lives are started from the Admin app on a phone and are watched in the Al-Asad app. Here you can follow a live, change the lower third, title, label and imprint, and end it." />

            <Section title={on ? (live.test ? 'Private test on air' : 'On air now') : 'Not live'} icon={on ? Radio : Smartphone}
                hint={on ? `${live.title || 'Live'} · ${since(status.startedAt)}${status.orientation === 'portrait' ? ' · Portrait' : ''}` : 'To go live, open the Admin app on your phone and tap Go live.'}>
                {on ? (
                    <>
                        <div className="flex flex-wrap items-center gap-3">
                            <span className="inline-flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-white"><span className="h-2 w-2 animate-pulse rounded-full bg-white" />Live</span>
                            {live.test && <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-800">Private test · not public</span>}
                            {live.updatedBy && <span className="text-[12px] text-gray-500">Last change by {live.updatedBy}</span>}
                            <button type="button" onClick={endLive} className={`${btn} ml-auto bg-red-50 text-red-700 hover:bg-red-100`}><Square className="h-4 w-4" />End live</button>
                        </div>
                        {live.test && <p className="text-[13px] text-gray-600">This test is hidden on Facebook, so it does not show on the Page. Watch it below. Nobody was notified and it is not shown in the app. It is deleted from Facebook when it ends.</p>}
                        {info.mode !== 'page' && <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                            <TextField id="lv-link" label="Facebook link of this live" note="(lets the app play it inside the app)" icon={Link2} type="url" inputMode="url"
                                value={link} onChange={setLink} placeholder="https://www.facebook.com/…/videos/…" hint="On Facebook, open the live, tap Share › Copy link, and paste it here." />
                            <button type="button" onClick={saveLink} disabled={busy === 'link'} className={`${btn} bg-[#432e16] text-white`}>{busy === 'link' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Save link</button>
                        </div>}
                    </>
                ) : (
                    <p className="text-[13px] text-gray-600">The controls below work while someone is live. You can prepare the lower third now.</p>
                )}
            </Section>

            {!on && <LiveSchedule key={info.next?.at || 'none'} next={info.next || null} onSaved={(next) => setInfo((i) => ({ ...i, next }))} />}

            {info.mode === 'page' && on && !live.test && (
                <Section title="Viewers and comments" hint="From the live on the Facebook Page. Only admins see this here; it is not added to the video." icon={Eye}>
                    <LiveAudience />
                </Section>
            )}

            {info.mode === 'page' && !(on && !live.test) && (
                <Section title={on ? 'Watch the private test' : 'Private test check'} hint="Facebook keeps a private test hidden, so it does not show on the Page. Watch it and see each step here." icon={Radio}>
                    <LiveTestPreview />
                </Section>
            )}

            <div className="grid gap-5 lg:grid-cols-2">
                <Section title="Lower third" hint="The name strip at the bottom of the picture. Arabic shows on the right." icon={Captions}>
                    <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#faf6f0] px-4 py-3">
                        <span className="text-[13px] font-bold text-[#432e16]">{lt.show ? 'Showing on the live' : 'Hidden'}</span>
                        <Switch label="Show the lower third" checked={lt.show} disabled={!on || busy === 'show' || (!lt.name.trim() && !lt.show)}
                            onChange={(v) => patch({ lowerThird: { ...lt, show: v } }, 'show')} />
                    </div>
                    {speakers.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {speakers.map((s) => (
                                <button key={`${s.name}-${s.topic}`} type="button" onClick={() => { setLt((x) => ({ ...x, name: s.name, topic: s.topic, lang: s.lang })); setDirty(true); }}
                                    dir={s.lang === 'ar' ? 'rtl' : undefined}
                                    className={`rounded-full border px-3 py-1.5 text-[12px] font-bold ${lt.name === s.name ? 'border-[#d17600] bg-[#d17600]/10 text-[#a35c00]' : 'border-gray-200 text-gray-600'}`}>{s.name}</button>
                            ))}
                        </div>
                    )}
                    <TextField id="lt-name" label="Name" value={lt.name} max={80} onChange={(v) => editLt('name', v)} dir={lt.lang === 'ar' ? 'rtl' : undefined} placeholder="Sheikh Goni Dr. Muneer Ja‘afar" />
                    <TextField id="lt-topic" label="Topic or role" note="(optional)" value={lt.topic} max={120} onChange={(v) => editLt('topic', v)} dir={lt.lang === 'ar' ? 'rtl' : undefined} placeholder="Tafsir Surah Al-Kahf" />
                    <Choices label="Language" options={LANGS.map(([value, label]) => ({ value, label }))} value={lt.lang} onChange={(v) => editLt('lang', v)} />
                    <button type="button" disabled={!dirty || !lt.name.trim() || busy === 'lt'} onClick={() => patch({ lowerThird: lt }, 'lt')} className={`${btn} w-full bg-[#d17600] text-white`}>
                        {busy === 'lt' && <Loader2 className="h-4 w-4 animate-spin" />}{on && lt.show ? 'Update on the live' : 'Save'}
                    </button>
                </Section>

                <Section title="Title, imprint and label" icon={ImageIcon}>
                    <TextField id="lv-title" label="Live title" value={title} max={120} onChange={(v) => { setTitle(v); setDirty(true); }} hint="Shown in the app and on the notification." />
                    <button type="button" disabled={!on || !dirty || !title.trim() || busy === 'title'} onClick={() => patch({ title }, 'title')} className={`${btn} w-full bg-[#432e16] text-white`}>
                        {busy === 'title' && <Loader2 className="h-4 w-4 animate-spin" />}Save title
                    </button>
                    <div className="flex items-center gap-3 rounded-2xl bg-[#faf6f0] px-4 py-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={status.orientation === 'portrait' ? '/imprint/portrait.png' : '/imprint/landscape.png'} alt="" className={`shrink-0 rounded-md bg-[#2a2016] object-contain ${status.orientation === 'portrait' ? 'h-16 w-9' : 'h-9 w-16'}`} />
                        <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-bold text-[#432e16]">Foundation imprint</span>
                            <span className="block text-[12px] text-gray-500">The foundation&apos;s frame on the picture. The phone picks landscape or portrait by itself.</span>
                        </span>
                        <Switch label="Show the imprint" checked={live?.logo?.show !== false} disabled={!on || busy === 'logo'} onChange={(v) => patch({ logo: { show: v } }, 'logo')} />
                    </div>
                    <TextField id="lv-tag" label="Label (top left)" note="(optional, e.g. Karatun Mako)" value={tagText} onChange={setTagText} max={60}
                        hint="A short label shown at the top left of the picture." />
                    <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#faf6f0] px-4 py-3">
                        <span className="text-[13px] font-bold text-[#432e16]">{live?.tag?.show ? `Showing "${live.tag.text}"` : 'Label hidden'}</span>
                        <Switch label="Show the label" checked={live?.tag?.show === true} disabled={!on || busy === 'tag' || (!tagText.trim() && !live?.tag?.show)}
                            onChange={(v) => patch({ tag: { show: v, text: tagText.trim() } }, 'tag')} />
                    </div>
                </Section>
            </div>


            {info.canManage && settings && (
                <Section title="Live settings" hint="Super Admins only. Every change is in the activity log." icon={KeyRound}>
                    {info.mode === 'page' ? (
                        <p className="rounded-2xl bg-green-50 px-4 py-3 text-[13px] font-bold text-green-800">Connected to the Facebook Page. Each live is created on the Page automatically, and its link reaches the app by itself.</p>
                    ) : <div>
                        <TextField id="lv-key" label="Facebook stream key" type="password" value={settings.key} onChange={(v) => setSettings((s) => ({ ...s, key: v }))}
                            placeholder={info.keySet ? `Saved (${info.keyHint}). Paste a new key to replace it.` : 'Paste the persistent stream key'}
                            hint="Facebook › Live Producer › Use a persistent stream key. It is never shown again here; only the Admin app receives it when going live." />
                    </div>}
                    <LivePlatforms info={info} settings={settings} setSettings={setSettings} reload={load} onError={(m) => showError({ title: 'YouTube', message: m })} />
                    <div>
                        <p className="mb-2 flex items-center gap-2 text-[13px] font-bold text-[#432e16]"><Users className="h-4 w-4 text-[#d17600]" />Who can go live</p>
                        <p className="mb-2 text-[12px] text-gray-500">Super Admins always can. Tick the admins who may too.</p>
                        {(info.admins || []).length === 0 ? <p className="text-[13px] text-gray-500">No other admins yet.</p> : (
                            <div className="grid gap-2 sm:grid-cols-2">
                                {info.admins.map((a) => (
                                    <label key={a.uid} className="flex items-center gap-3 rounded-xl border border-gray-200 px-3 py-2.5 text-[13px]">
                                        <input type="checkbox" className="h-4 w-4 accent-[#d17600]" checked={settings.allowed.includes(a.uid)}
                                            onChange={(e) => setSettings((s) => ({ ...s, allowed: e.target.checked ? [...s.allowed, a.uid] : s.allowed.filter((u) => u !== a.uid) }))} />
                                        <span className="font-bold text-[#432e16]">{a.name || 'Admin'}</span>
                                    </label>
                                ))}
                            </div>
                        )}
                    </div>
                    <div>
                        <p className="mb-2 flex items-center gap-2 text-[13px] font-bold text-[#432e16]"><Cast className="h-4 w-4 text-[#d17600]" />Saved speakers</p>
                        <p className="mb-2 text-[12px] text-gray-500">Ready-made lower thirds, picked with one tap on the phones and here.</p>
                        <div className="space-y-2">
                            {settings.speakers.map((s, i) => (
                                <div key={i} className="grid gap-2 rounded-xl border border-gray-200 p-2.5 sm:grid-cols-[1.2fr_1.2fr_auto_auto] sm:items-center">
                                    <input aria-label="Name" value={s.name} maxLength={80} dir={s.lang === 'ar' ? 'rtl' : undefined} placeholder="Name" className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                        onChange={(e) => setSettings((x) => ({ ...x, speakers: x.speakers.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)) }))} />
                                    <input aria-label="Topic" value={s.topic} maxLength={120} dir={s.lang === 'ar' ? 'rtl' : undefined} placeholder="Topic or role" className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                        onChange={(e) => setSettings((x) => ({ ...x, speakers: x.speakers.map((y, j) => (j === i ? { ...y, topic: e.target.value } : y)) }))} />
                                    <select aria-label="Language" value={s.lang} className="rounded-lg border border-gray-200 px-2 py-2 text-sm"
                                        onChange={(e) => setSettings((x) => ({ ...x, speakers: x.speakers.map((y, j) => (j === i ? { ...y, lang: e.target.value } : y)) }))}>
                                        {LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                                    </select>
                                    <button type="button" aria-label="Remove" onClick={() => setSettings((x) => ({ ...x, speakers: x.speakers.filter((_, j) => j !== i) }))} className="justify-self-end rounded-full p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                                </div>
                            ))}
                            <button type="button" onClick={() => setSettings((x) => ({ ...x, speakers: [...x.speakers, { name: '', topic: '', lang: 'en' }] }))}
                                className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-gray-300 px-4 py-2 text-[12px] font-bold text-gray-600 hover:border-[#d17600] hover:text-[#d17600]"><Plus className="h-4 w-4" />Add a speaker</button>
                        </div>
                    </div>
                    <button type="button" onClick={saveSettings} disabled={busy === 'settings'} className={`${btn} bg-[#d17600] text-white`}>{busy === 'settings' && <Loader2 className="h-4 w-4 animate-spin" />}Save live settings</button>
                </Section>
            )}
        </div>
    );
}
