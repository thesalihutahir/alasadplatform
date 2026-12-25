"use client";

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, KeyRound, Loader2 } from 'lucide-react';
import { adminGet } from '@/lib/adminApi';
import { useAuth } from '@/context/AuthContext';
import PageHeader from '@/components/admin/PageHeader';
import ReadOnlyNotice from '@/components/admin/ReadOnlyNotice';

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Makes a Web Push (VAPID) key pair in this browser. Nothing is sent or stored: the admin copies both into Vercel. */
async function makeKeys() {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const raw = await crypto.subtle.exportKey('raw', pair.publicKey);
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    return { publicKey: b64u(raw), privateKey: jwk.d };
}

function KeyRow({ name, value, secret }) {
    const [copied, setCopied] = useState(false);
    const copy = async () => { try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* select by hand */ } };
    return (
        <div className="rounded-2xl bg-[#F8F6F2] p-3">
            <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-mono text-[12px] font-bold text-[#432e16]">{name}</span>
                <button type="button" onClick={copy} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[12px] font-bold text-[#d17600]">{copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Copied' : 'Copy'}</button>
            </div>
            <p className="break-all font-mono text-[12px] text-gray-600">{value}</p>
            {secret && <p className="mt-1 text-[11.5px] text-red-600">Secret. Put it only in Vercel. Never send it in a message.</p>}
        </div>
    );
}

/** Settings › iPhone notification keys (Super Admins). */
export default function WebPushKeysPage() {
    const { isSuper } = useAuth();
    const [info, setInfo] = useState(null);
    const [keys, setKeys] = useState(null);
    useEffect(() => { if (isSuper) adminGet('/api/admin/web-push-status').then(setInfo).catch((e) => setInfo({ error: e.message })); }, [isSuper]);

    if (!isSuper) return <div className="pb-20"><PageHeader title="iPhone notification keys" /><ReadOnlyNotice>Only Super Admins can see this.</ReadOnlyNotice></div>;
    if (!info) return <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#d17600]" /></div>;
    if (info.error) return <ReadOnlyNotice>{info.error}</ReadOnlyNotice>;

    return (
        <div className="mx-auto max-w-3xl space-y-4 pb-16 font-lato">
            <PageHeader title="iPhone notification keys" description="The iPhone versions of the apps need one pair of keys to receive notifications. Make it once." />
            {info.configured ? (
                <section className="rounded-[22px] bg-white p-4 md:p-5">
                    <p className="mb-3 flex items-center gap-2 text-[14px] font-bold text-green-700"><CheckCircle2 className="h-5 w-5" />The keys are set on the website.</p>
                    <KeyRow name="WEB_PUSH_KEY (for the app build)" value={info.publicKey} />
                    <p className="mt-3 text-[12px] text-gray-500">Do not make new keys now: everyone who turned on notifications on an iPhone would have to turn them on again.</p>
                </section>
            ) : (
                <section className="rounded-[22px] bg-white p-4 md:p-5">
                    {!keys ? (
                        <>
                            <p className="mb-3 text-[13.5px] text-gray-600">Press the button. The keys are made on this device and are not saved anywhere until you paste them into Vercel.</p>
                            <button type="button" onClick={() => makeKeys().then(setKeys)} className="inline-flex h-11 items-center gap-2 rounded-full bg-[#d17600] px-5 text-[14px] font-bold text-white"><KeyRound className="h-4 w-4" />Make the keys</button>
                        </>
                    ) : (
                        <div className="space-y-3">
                            <p className="text-[13.5px] text-gray-600">In Vercel › Settings › Environment Variables, add these three, then redeploy. Copy the first one into GitHub too, as WEB_PUSH_KEY.</p>
                            <KeyRow name="WEB_PUSH_PUBLIC_KEY" value={keys.publicKey} />
                            <KeyRow name="WEB_PUSH_PRIVATE_KEY" value={keys.privateKey} secret />
                            <KeyRow name="WEB_PUSH_SUBJECT" value="mailto:info@alasadfoundation.org" />
                            <p className="text-[12px] text-gray-500">Keep this page open until all three are saved. If you leave, press the button again and use the new pair.</p>
                        </div>
                    )}
                </section>
            )}
        </div>
    );
}
