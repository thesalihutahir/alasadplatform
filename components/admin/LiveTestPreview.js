"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, ExternalLink } from 'lucide-react';
import { adminGet, adminToken } from '@/lib/adminApi';

const PLAYER = 'https://reference.dashif.org/dash.js/latest/samples/dash-if-reference-player/index.html';

/**
 * Private test: shows whether Facebook is receiving the picture and plays Facebook's hidden preview.
 * The test is unpublished, so it does not appear on the Page or in anyone's feed; this is where admins watch it.
 */
export default function LiveTestPreview() {
    const [p, setP] = useState(null);
    const [err, setErr] = useState('');
    const [playErr, setPlayErr] = useState('');
    const [url, setUrl] = useState('');
    const video = useRef(null);
    const [mode, setMode] = useState('direct'); // 'direct' from Facebook, or 'proxy' through our website
    const [directErr, setDirectErr] = useState('');
    const [probe, setProbe] = useState(null);

    useEffect(() => {
        let stop = false;
        let t;
        const check = () => adminGet('/api/admin/live/preview')
            .then((r) => { if (stop) return; setP(r); setErr(''); if (r.receiving && r.previewUrl) setUrl((u) => u || r.previewUrl); t = setTimeout(check, 5000); })
            .catch((e) => { if (stop) return; setP(null); setErr(e.message || 'The website did not answer.'); t = setTimeout(check, 10000); });
        check();
        return () => { stop = true; clearTimeout(t); };
    }, []);

    // Plays Facebook's preview directly; if the browser can't, finds out why and plays it through our website.
    useEffect(() => {
        if (!url || !video.current) return undefined;
        let player; let gone = false;
        import('dashjs').then(({ MediaPlayer }) => {
            if (gone) return;
            player = MediaPlayer().create();
            if (mode === 'proxy') {
                player.addRequestInterceptor(async (req) => {
                    if (!req.url.startsWith('/')) {
                        req.url = `/api/admin/live/preview/proxy?u=${encodeURIComponent(req.url)}`;
                        req.headers = { ...(req.headers || {}), Authorization: `Bearer ${await adminToken()}` };
                    }
                    return req;
                });
            }
            player.on('error', (e) => {
                const why = `${e?.error?.code ?? ''}${e?.error?.message ? `: ${String(e.error.message).replace(/https?:\/\/\S+/g, '[address]').slice(0, 160)}` : ''}`;
                if (mode === 'direct') {
                    setDirectErr(why || 'unknown');
                    adminGet('/api/admin/live/preview/probe').then((r) => setProbe(r.probe || r)).catch(() => {});
                    setMode('proxy');
                } else setPlayErr(`The preview could not be played through the website either (${why || 'unknown'}).`);
            });
            player.initialize(video.current, url, true);
        }).catch(() => setPlayErr('The preview player could not be loaded.'));
        return () => { gone = true; try { player?.reset(); } catch { /* already gone */ } };
    }, [url, mode]);

    if (err) return <p className="rounded-2xl bg-[#faf6f0] px-4 py-3 text-[13px] text-gray-700">{err}</p>;
    if (!p) return <p className="flex items-center gap-2 text-[13px] text-gray-500"><Loader2 className="h-4 w-4 animate-spin" />Asking Facebook…</p>;

    return (
        <div className="space-y-3">
            <div className={`rounded-2xl px-4 py-3 text-[13px] font-bold ${p.receiving ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-800'}`}>
                {p.receiving
                    ? `Facebook is receiving the picture${p.width ? ` (${p.width}×${p.height}${p.kbps ? `, ${p.kbps} kbps` : ''})` : ''}.`
                    : 'Facebook has not received any picture yet. Check that the phone shows it is live and has internet.'}
                {p.note && <span className="mt-1 block font-normal">Facebook says: {p.note}</span>}
            </div>
            <ol className="space-y-1.5 rounded-2xl bg-[#faf6f0] px-4 py-3 text-[13px]">
                {[
                    ['Test created on Facebook (hidden) and its address given to the phone', true],
                    [p.appSaidLive || !p.statusError ? 'The phone said it went live' : `The phone tried to say it went live, but the website refused: ${p.statusError}`, p.appSaidLive],
                    ['Facebook is receiving the picture', p.receiving],
                    ['Facebook has a preview ready', Boolean(p.previewUrl)],
                ].map(([label, done], i) => (
                    <li key={label} className={done ? 'text-green-800' : 'text-gray-500'}>
                        <span className="mr-2 font-bold">{done ? '✓' : `${i + 1}.`}</span>{label}
                    </li>
                ))}
            </ol>
            {(p.facebookError || p.partial || (p.addressMatches === false && !p.receiving) || (p.messages || []).length > 0) && (
                <div className="space-y-1 rounded-2xl border border-gray-200 px-4 py-3 text-[12px] text-gray-700">
                    <p className="font-bold text-[#432e16]">What Facebook reports</p>
                    {p.facebookError && <p>Facebook refused the check: {p.facebookError}</p>}
                    {p.partial && <p>Part of the check was refused: {p.partial}</p>}
                    {p.addressMatches === false && !p.receiving && <p className="text-red-700">The stream address given to the phone is not one Facebook lists for this test.</p>}
                    {(p.messages || []).map((m) => <p key={`${m.at}-${m.message}`}>{m.at ? `${new Date(m.at).toLocaleTimeString()} · ` : ''}{m.message || m.type}{m.code ? ` (code ${m.code})` : ''}</p>)}
                </div>
            )}
            <p className="text-[11px] text-gray-400">Facebook status: {p.status || 'unknown'} · live {p.facebookId} · started {Math.round((p.ageSeconds || 0) / 60)} min ago{p.ingestCount !== undefined ? ` · ${p.ingestCount} ingest` : ''}</p>
            {url && (
                <div className="overflow-hidden rounded-2xl bg-black">
                    <video ref={video} controls muted playsInline className="mx-auto block max-h-[68svh] w-full" style={{ aspectRatio: p.width && p.height ? `${p.width} / ${p.height}` : '16 / 9' }} />
                </div>
            )}
            {playErr && !directErr && <p className="text-[13px] text-gray-600">{playErr}</p>}
            {directErr && (
                <div className="space-y-1 rounded-2xl border border-gray-200 px-4 py-3 text-[12px] text-gray-700">
                    <p className="font-bold text-[#432e16]">{playErr ? 'The preview does not play' : 'Playing through the website'}</p>
                    <p>This browser could not play Facebook&apos;s preview directly (player error {directErr}).{!playErr && ' It is now passed through our website instead.'}</p>
                    {probe && probe.ok === false && <p>Check: {probe.error}</p>}
                    {probe && probe.ok && (
                        <p>Check: Facebook answered {probe.httpStatus}{probe.isManifest ? ' with the video list' : ' without a video list'}; it {probe.allowOrigin ? `allows ${probe.allowOrigin === '*' ? 'every website' : probe.allowOrigin}` : 'does not allow other websites to play it (no cross-origin permission)'}; video from {[probe.host, ...(probe.segmentHosts || [])].filter((h, k, a) => a.indexOf(h) === k).join(', ')}.</p>
                    )}
                    {playErr && <p>{playErr}{' '}
                        <a className="inline-flex items-center gap-1 font-bold text-[#432e16] underline" target="_blank" rel="noreferrer noopener"
                            href={`${PLAYER}?url=${encodeURIComponent(url)}`}>Open the preview in a DASH player<ExternalLink className="h-3.5 w-3.5" /></a></p>}
                </div>
            )}
            <p className="text-[12px] text-gray-500">Only admins see this. The test is not on the Page, not in anyone&apos;s feed and not in the app. It is deleted from Facebook when it ends.</p>
        </div>
    );
}
