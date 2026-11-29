"use client";

import React, { useState, useEffect } from 'react';
import { db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { setDoc, serverTimestamp } from '@/lib/adminWrites';
import { useModal } from '@/context/ModalContext';
import PageHeader from '@/components/admin/PageHeader';
import { Save, Loader2, Power, HeartHandshake, AlertTriangle } from 'lucide-react';

function Toggle({ id, checked, onChange, label, description, tone = 'gold' }) {
    return (
        <div className="flex items-start justify-between gap-6 py-4">
            <div><label htmlFor={id} className="block text-sm font-bold text-[#432e16]">{label}</label><p className="mt-1 text-xs text-gray-500">{description}</p></div>
            <button id={id} type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
                className={`relative h-7 w-12 flex-shrink-0 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#d17600] ${checked ? (tone === 'red' ? 'bg-red-500' : 'bg-green-500') : 'bg-gray-300'}`}>
                <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
            </button>
        </div>
    );
}

export default function SiteStatusPage() {
    const { showSuccess, showError, showConfirm } = useModal();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({ maintenanceMode: false, maintenanceMessage: '', donationsEnabled: true });

    useEffect(() => {
        getDoc(doc(db, 'general_settings', 'site_status')).then((s) => {
            if (s.exists()) {
                const d = s.data();
                setForm({ maintenanceMode: !!d.maintenanceMode, maintenanceMessage: d.maintenanceMessage || '', donationsEnabled: d.donationsEnabled !== false });
            }
        }).catch(() => {}).finally(() => setLoading(false));
    }, []);

    const doSave = async () => {
        setSaving(true);
        try {
            await setDoc(doc(db, 'general_settings', 'site_status'), { ...form, updatedAt: serverTimestamp() });
            showSuccess({ title: 'Site status saved', message: 'Changes reach visitors within about a minute. The admin panel stays available.' });
        } catch (e) { showError({ title: 'Could not save', message: e.message }); }
        finally { setSaving(false); }
    };
    const save = (e) => {
        e.preventDefault();
        if (form.maintenanceMode) {
            showConfirm({ title: 'Put the public website in maintenance mode?', message: 'Visitors will see a "We\u2019ll be right back" page instead of the website. You can switch it off here at any time.', type: 'danger', confirmText: 'Turn on maintenance mode', onConfirm: doSave });
        } else doSave();
    };

    if (loading) return <div className="flex h-96 items-center justify-center"><Loader2 className="h-10 w-10 animate-spin text-brand-gold" /></div>;

    return (
        <form onSubmit={save} className="mx-auto max-w-3xl space-y-8 pb-20">
            <PageHeader title="Site Status" description="Temporary switches for the public website." crumbs={[{ label: 'Settings', href: '/admin/settings' }, { label: 'Site Status' }]}>
                <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-brand-gold px-6 py-3 text-sm font-bold text-white hover:bg-brand-brown-dark disabled:opacity-60">
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" aria-hidden="true" />}{saving ? 'Saving…' : 'Save changes'}
                </button>
            </PageHeader>

            {form.maintenanceMode && <p role="status" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700"><AlertTriangle className="h-4 w-4" aria-hidden="true" />Maintenance mode is ON: visitors currently see the maintenance page.</p>}

            <div className="divide-y divide-gray-100 rounded-2xl border border-gray-100 bg-white px-6 shadow-sm sm:px-8">
                <div className="py-5"><h2 className="flex items-center gap-2 font-agency text-xl text-brand-brown-dark"><Power className="h-5 w-5 text-brand-gold" aria-hidden="true" />Maintenance mode</h2></div>
                <Toggle id="maint" tone="red" checked={form.maintenanceMode} onChange={(v) => setForm({ ...form, maintenanceMode: v })} label="Show the maintenance page to visitors" description="Use while making big changes. The admin panel is never affected." />
                <div className="py-4">
                    <label htmlFor="maint-msg" className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-500">Message to visitors (optional)</label>
                    <textarea id="maint-msg" rows={3} maxLength={400} value={form.maintenanceMessage} onChange={(e) => setForm({ ...form, maintenanceMessage: e.target.value })} placeholder="We are making improvements and will be back shortly, in shaa Allah." className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/40" />
                </div>
            </div>

            <div className="divide-y divide-gray-100 rounded-2xl border border-gray-100 bg-white px-6 shadow-sm sm:px-8">
                <div className="py-5"><h2 className="flex items-center gap-2 font-agency text-xl text-brand-brown-dark"><HeartHandshake className="h-5 w-5 text-brand-gold" aria-hidden="true" />Online donations</h2></div>
                <Toggle id="don" checked={form.donationsEnabled} onChange={(v) => setForm({ ...form, donationsEnabled: v })} label="Accept online donations" description="When off, donation pages explain that online giving is temporarily unavailable. Useful until your payment account is fully set up." />
            </div>
        </form>
    );
}
