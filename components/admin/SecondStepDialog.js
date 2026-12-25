"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MailCheck, ShieldCheck } from 'lucide-react';
import Overlay from '@/components/admin/Overlay';
import { adminPost, saveDeviceToken } from '@/lib/adminApi';

function guessDeviceName() {
    if (typeof navigator === 'undefined') return 'This device';
    const ua = navigator.userAgent;
    const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
    const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
    return os ? `${browser} on ${os}` : browser;
}

/**
 * Two-step sign-in: asks a Super Admin for the 6-digit code we email them, then remembers this
 * device for 90 days. onDone(true) once trusted, onDone(false) to sign out instead.
 */
export default function SecondStepDialog({ onDone }) {
    const [sentTo, setSentTo] = useState('');
    const [code, setCode] = useState('');
    const [name, setName] = useState(guessDeviceName);
    const [busy, setBusy] = useState('send');
    const [error, setError] = useState('');
    const [note, setNote] = useState('');
    const started = useRef(false);

    const send = async () => {
        setBusy('send'); setError(''); setNote('');
        try { const r = await adminPost('/api/admin/second-step/start'); setSentTo(r.email); setNote(sentTo ? 'A new code is on its way.' : ''); }
        catch (e) { setError(e.message); }
        finally { setBusy(''); }
    };
    useEffect(() => { if (!started.current) { started.current = true; send(); } })

    const verify = async (e) => {
        e.preventDefault();
        setBusy('verify'); setError(''); setNote('');
        try {
            const r = await adminPost('/api/admin/second-step/verify', { code, deviceName: name });
            saveDeviceToken(r.deviceToken);
            onDone(true);
        } catch (err) { setError(err.message); setBusy(''); }
    };

    return (
        <Overlay zIndex={1100} label="Enter your sign-in code" onClose={() => onDone(false)} closeOnBackdrop={false}>
            <form onSubmit={verify} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
                <div className="mb-4 flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d17600]/10 text-[#d17600]"><ShieldCheck className="h-5 w-5" /></span>
                    <h2 className="font-agency text-2xl text-[#432e16]">Enter your sign-in code</h2>
                </div>
                <p className="mb-4 text-sm text-gray-600">
                    {busy === 'send' && !sentTo ? 'Sending a code to your email…'
                        : sentTo ? <>We emailed a 6-digit code to <b className="text-[#432e16]">{sentTo}</b>. It works for 10 minutes.</>
                            : 'We could not send the code yet.'}
                </p>
                <label htmlFor="ss-code" className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#432e16]">Code</label>
                <input id="ss-code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="••••••"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-center font-mono text-2xl tracking-[0.5em] text-[#432e16] focus:outline-none focus:ring-2 focus:ring-[#d17600]/50" />
                <label htmlFor="ss-name" className="mb-1 mt-4 block text-xs font-bold uppercase tracking-wider text-[#432e16]">Remember this device as</label>
                <input id="ss-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#d17600]/50" />
                <p className="mt-1 text-[11px] text-gray-500">You won&apos;t be asked again on this device for 90 days, or until you sign out.</p>
                {error && <p role="alert" className="mt-3 text-xs font-bold text-red-600">{error}</p>}
                {note && <p className="mt-3 flex items-center gap-1 text-xs font-bold text-green-700"><MailCheck className="h-4 w-4" />{note}</p>}
                <button type="submit" disabled={busy !== '' || code.length !== 6} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#432e16] py-3 text-sm font-bold text-white hover:bg-[#d17600] disabled:opacity-50">
                    {busy === 'verify' && <Loader2 className="h-4 w-4 animate-spin" />} Continue
                </button>
                <div className="mt-4 flex items-center justify-between text-xs">
                    <button type="button" onClick={send} disabled={busy !== ''} className="font-bold text-[#d17600] hover:underline disabled:opacity-50">Send a new code</button>
                    <button type="button" onClick={() => onDone(false)} className="text-gray-500 hover:text-red-600">Sign out</button>
                </div>
            </form>
        </Overlay>
    );
}
