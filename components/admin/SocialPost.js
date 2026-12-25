"use client";

import React, { useEffect, useState } from 'react';
import { Share2 } from 'lucide-react';
import { adminGet, adminPost } from '@/lib/adminApi';
import { Switch, TextField } from '@/components/admin/editor';

const ICON = {
    facebook: <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden="true"><path d="M13.5 22v-8h2.7l.4-3.2h-3.1V8.8c0-.9.3-1.5 1.6-1.5h1.7V4.4c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.3H7.4V14h2.8v8h3.3z" /></svg>,
    youtube: <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden="true"><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3L10 15z" /></svg>,
    instagram: <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>,
    tiktok: <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden="true"><path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-1.8-2.5V9.7a5.7 5.7 0 1 0 4.9 5.7V9a7.3 7.3 0 0 0 4.3 1.4V7.3a4.3 4.3 0 0 1-3.2-1.5z" /></svg>,
};

/** The state behind <SocialField>: one switch per place, all off each time, and the caption. */
export function useSocial(defaultCaption = '') {
    const [on, setOn] = useState({});
    const [caption, setCaption] = useState(null);
    return { on, set: (id, v) => setOn((o) => ({ ...o, [id]: v })), caption: caption ?? defaultCaption, setCaption, any: Object.values(on).some(Boolean), platforms: Object.keys(on).filter((k) => on[k]) };
}

/**
 * "Also post to": Facebook, YouTube, Instagram, TikTok, each with its own switch (owner, 25 Dec 2026).
 * kind: 'video' | 'image'. Posting happens when the item is published now.
 */
export default function SocialField({ value, kind = 'video', status = 'Published' }) {
    const [info, setInfo] = useState(null);
    useEffect(() => { adminGet('/api/admin/social').then(setInfo).catch(() => setInfo({ platforms: [] })); }, []);
    const later = status !== 'Published';
    const list = (info?.platforms || []).filter((p) => p.kinds.includes(kind));
    return (
        <section className="rounded-[22px] bg-white p-4 md:p-5">
            <div className="mb-3 flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#d17600]/10 text-[#d17600]"><Share2 className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div className="min-w-0 flex-1"><h2 className="font-agency text-[19px] leading-tight text-[#432e16]">Also post to</h2>
                    <p className="text-[12px] leading-snug text-gray-500">{later ? 'Only when you publish now. Drafts and scheduled items are not posted.' : 'Posted right after it is published. Choose each place.'}</p></div>
            </div>
            {!info ? <p className="py-2 text-[12px] text-gray-400">Checking…</p> : (
                <ul className="divide-y divide-gray-100">
                    {list.map((p) => (
                        <li key={p.id} className="flex items-center gap-3 py-2.5">
                            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${p.ready ? 'bg-[#432e16] text-white' : 'bg-gray-100 text-gray-400'}`}>{ICON[p.id]}</span>
                            <span className="min-w-0 flex-1">
                                <span className={`block text-[13.5px] font-bold ${p.ready ? 'text-[#432e16]' : 'text-gray-400'}`}>{p.label}</span>
                                {p.note && <span className="block text-[11.5px] leading-snug text-gray-500">{p.note}</span>}
                            </span>
                            <Switch checked={!!value.on[p.id] && p.ready && !later} disabled={!p.ready || later} onChange={(v) => value.set(p.id, v)} label={`Post to ${p.label}`} />
                        </li>
                    ))}
                </ul>
            )}
            {value.any && !later && (
                <div className="mt-3"><TextField id="social-caption" label="Caption" rows={4} max={2200} value={value.caption} onChange={value.setCaption} /></div>
            )}
        </section>
    );
}

/** Posts after saving. Returns a sentence for the "saved" message. */
export async function postSocial(value, { media, title, item }) {
    if (!value.any) return '';
    try {
        const r = await adminPost('/api/admin/social/post', { media, title, caption: value.caption, platforms: value.platforms, item });
        const name = (id) => id[0].toUpperCase() + id.slice(1);
        const ok = r.results.filter((x) => x.ok).map((x) => name(x.id) + (x.note ? ` (${x.note})` : ''));
        const bad = r.results.filter((x) => !x.ok).map((x) => `${name(x.id)}: ${x.note}`);
        return [ok.length ? `Posted to ${ok.join(', ')}.` : '', bad.length ? `Not posted to ${bad.join(' ')}` : ''].filter(Boolean).join(' ');
    } catch (e) { return `It was not posted to social media: ${e.message}`; }
}
