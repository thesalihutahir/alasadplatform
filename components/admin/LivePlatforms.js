"use client";

import React from 'react';
import { Share2, Route } from 'lucide-react';
import { Switch, Choices } from '@/components/admin/editor';

const ROWS = [
    { id: 'facebook', label: 'Facebook', note: 'The foundation\'s Page. Set up already.' },
    { id: 'youtube', label: 'YouTube', key: true, note: 'YouTube Studio › Go live › Stream › Stream key (choose a reusable key).' },
    { id: 'instagram', label: 'Instagram', note: 'Instagram gives a new key for every live (Live Producer on a computer, or Professional dashboard). The broadcaster pastes it on the Go live screen.' },
    { id: 'tiktok', label: 'TikTok', key: true, server: true, note: 'TikTok LIVE Studio or Live Center › Stream key. Only some accounts get one; it may change.' },
];

/** The form state used by the Live settings section: { on, server, key, clearKey } per platform, plus path. */
export function platformsForm(info) {
    const d = info.destinations || {};
    const form = {};
    for (const r of ROWS) form[r.id] = { on: Boolean(d[r.id]?.on), server: d[r.id]?.server || '', key: '' };
    return { dest: form, path: info.path === 'relay' ? 'relay' : 'direct' };
}

export function platformsBody(settings) {
    const destinations = {};
    for (const r of ROWS) {
        const f = settings.dest[r.id];
        destinations[r.id] = { on: f.on };
        if (r.key && f.key.trim()) destinations[r.id].key = f.key.trim();
        if (r.server && f.server.trim()) destinations[r.id].server = f.server.trim();
    }
    return { destinations, path: settings.path };
}

const input = 'h-11 w-full rounded-xl border border-gray-200 px-3 text-sm';

export default function LivePlatforms({ info, settings, setSettings }) {
    const d = info.destinations || {};
    const edit = (id, k, v) => setSettings((s) => ({ ...s, dest: { ...s.dest, [id]: { ...s.dest[id], [k]: v } } }));
    const count = ROWS.filter((r) => settings.dest[r.id].on).length;
    return (
        <div className="space-y-5">
            <div>
                <p className="mb-1 flex items-center gap-2 text-[13px] font-bold text-[#432e16]"><Share2 className="h-4 w-4 text-[#d17600]" />Where lives go</p>
                <p className="mb-3 text-[12px] text-gray-500">Ticked platforms are chosen by default on the Go live screen. The broadcaster can still untick any of them for one live. Private tests always go to Facebook only.</p>
                <div className="space-y-2">
                    {ROWS.map((r) => {
                        const f = settings.dest[r.id];
                        const saved = d[r.id] || {};
                        return (
                            <div key={r.id} className="rounded-2xl border border-gray-200 p-3">
                                <div className="flex items-center gap-3">
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[14px] font-bold text-[#432e16]">{r.label}</p>
                                        <p className="text-[12px] text-gray-500">{r.note}</p>
                                    </div>
                                    <Switch label={`Go live on ${r.label} by default`} checked={f.on} onChange={(v) => edit(r.id, 'on', v)} />
                                </div>
                                {(r.key || r.server) && (
                                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                        {r.server && <input aria-label={`${r.label} server address`} className={input} value={f.server} placeholder="Server address (rtmp://…)" onChange={(e) => edit(r.id, 'server', e.target.value)} />}
                                        {r.key && <input aria-label={`${r.label} stream key`} type="password" autoComplete="off" className={`${input} ${r.server ? '' : 'sm:col-span-2'}`} value={f.key}
                                            placeholder={saved.ready ? `Saved (${saved.keyHint}). Paste a new key to replace it.` : 'Paste the stream key'} onChange={(e) => edit(r.id, 'key', e.target.value)} />}
                                    </div>
                                )}
                                {r.key && f.on && !saved.ready && !f.key.trim() && <p className="mt-2 text-[12px] font-bold text-[#b45309]">No key saved yet, so {r.label} will be skipped.</p>}
                            </div>
                        );
                    })}
                </div>
            </div>
            <div>
                <p className="mb-1 flex items-center gap-2 text-[13px] font-bold text-[#432e16]"><Route className="h-4 w-4 text-[#d17600]" />How the phone sends</p>
                <Choices label="Sending path" value={settings.path} onChange={(v) => setSettings((s) => ({ ...s, path: v }))}
                    options={[{ value: 'direct', label: 'Direct' }, { value: 'relay', label: 'Through the relay' }]} />
                <p className="mt-2 rounded-2xl bg-[#F8F6F2] px-4 py-3 text-[12px] leading-relaxed text-gray-600">
                    {settings.path === 'direct'
                        ? `Direct: the phone sends a separate copy to each platform (${count} chosen now). Each copy needs about 3 Mbps of upload at 720p, or about 5 Mbps at 1080p. No outside service is used, but it needs more upload speed, battery and data.`
                        : 'Through the relay: the phone sends one copy to the foundation\'s Cloudflare account, and Cloudflare passes it on to every chosen platform. Best for weak internet or three or more platforms.'}
                </p>
                {settings.path === 'relay' && !info.relayReady && (
                    <p className="mt-2 rounded-2xl bg-amber-50 px-4 py-3 text-[12px] font-bold text-[#92400e]">The relay is not switched on yet: the website still needs its Cloudflare settings. Until then, keep Direct, or going live will stop with a message.</p>
                )}
            </div>
        </div>
    );
}
