"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, ShieldCheck, Smartphone, Trash2 } from 'lucide-react';
import { adminGet, adminPut } from '@/lib/adminApi';
import { useAuth } from '@/context/AuthContext';
import { useModal } from '@/context/ModalContext';
import PageHeader from '@/components/admin/PageHeader';
import ReadOnlyNotice from '@/components/admin/ReadOnlyNotice';
import { Section, Switch } from '@/components/admin/editor';

const day = (ms) => (ms ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(ms)) : '');

/** Settings › Two-step sign-in (Super Admins). */
export default function SecurityPage() {
    const { isSuper } = useAuth();
    const { showConfirm, showSuccess, showError } = useModal();
    const [info, setInfo] = useState(null);
    const [busy, setBusy] = useState('');

    const load = useCallback(() => adminGet('/api/admin/second-step').then(setInfo).catch((e) => setInfo({ error: e.message })), []);
    useEffect(() => { load(); }, [load]);

    const toggle = (enabled) => showConfirm({
        title: enabled ? 'Turn on two-step sign-in?' : 'Turn off two-step sign-in?',
        message: enabled
            ? 'Every Super Admin will need a code from their email the first time they sign in on a new phone or computer. If this device is not trusted yet, we will email you a code first.'
            : 'Super Admins will sign in with their password only.',
        confirmText: enabled ? 'Turn on' : 'Turn off',
        onConfirm: async () => {
            setBusy('toggle');
            try { await adminPut('/api/admin/second-step', { enabled }); showSuccess({ title: enabled ? 'Two-step sign-in is on' : 'Two-step sign-in is off' }); load(); }
            catch (e) { showError({ title: 'Not changed', message: e.message }); }
            finally { setBusy(''); }
        },
    });
    const remove = (d) => showConfirm({
        title: `Remove "${d.name}"?`, message: d.current ? 'This is the device you are using now. You will be asked for a code again.' : 'That device will be asked for a code next time.',
        confirmText: 'Remove',
        onConfirm: async () => {
            try { await adminPut('/api/admin/second-step', { removeDevice: d.id }); load(); }
            catch (e) { showError({ title: 'Not removed', message: e.message }); }
        },
    });

    if (!info) return <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#d17600]" /></div>;
    if (info.error) return <ReadOnlyNotice>{info.error}</ReadOnlyNotice>;

    return (
        <div className="mx-auto max-w-3xl space-y-5 pb-24">
            <PageHeader title="Two-step sign-in" description="Protects Super Admin accounts: on a new phone or computer, a code sent to the admin's email is needed as well as the password." />
            <Section title={info.enabled ? 'On for all Super Admins' : 'Off'} icon={ShieldCheck}
                hint={info.enabled ? 'A trusted device is remembered for 90 days, or until that admin signs out.' : 'Super Admins sign in with their password only.'}>
                <div className="flex items-center gap-3 rounded-2xl bg-[#faf6f0] px-4 py-3">
                    <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-bold text-[#432e16]">Ask Super Admins for an emailed code</span>
                        <span className="block text-[12px] text-gray-500">{info.emailReady ? 'Codes come from the website’s email service.' : 'Email is not set up on the website, so this cannot be turned on yet.'}</span>
                    </span>
                    <Switch label="Two-step sign-in" checked={info.enabled} disabled={!isSuper || busy === 'toggle' || (!info.enabled && !info.emailReady)} onChange={toggle} />
                </div>
                {!isSuper && <p className="text-[13px] text-gray-600">Only Super Admins can change this. Regular admins are not asked for a code.</p>}
            </Section>
            {info.applies && (
                <Section title="Your trusted devices" icon={Smartphone} hint="Phones and computers where you entered a code. Remove one you no longer use.">
                    {info.devices.length === 0 ? <p className="text-[13px] text-gray-600">None yet.</p> : (
                        <ul className="divide-y divide-gray-100">
                            {info.devices.map((d) => (
                                <li key={d.id} className="flex items-center gap-3 py-3">
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[14px] font-bold text-[#432e16]">{d.name}{d.current && <span className="ml-2 rounded-full bg-green-50 px-2 py-0.5 text-[11px] text-green-700">This device</span>}</span>
                                        <span className="block text-[12px] text-gray-500">Added {day(d.createdAt)} · last used {day(d.lastUsedAt)} · until {day(d.expiresAt)}</span>
                                    </span>
                                    <button type="button" onClick={() => remove(d)} aria-label={`Remove ${d.name}`} className="rounded-full p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>
            )}
        </div>
    );
}
