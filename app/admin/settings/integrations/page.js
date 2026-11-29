"use client";

import React, { useState, useEffect } from 'react';
import { db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { setDoc, serverTimestamp } from '@/lib/adminWrites';
import { useModal } from '@/context/ModalContext';
import PageHeader from '@/components/admin/PageHeader';
import { Save, Loader2, BarChart3, Info } from 'lucide-react';

export default function AnalyticsSettingsPage() {
    const { showSuccess, showError } = useModal();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({ gaMeasurementId: '', metaPixelId: '' });

    useEffect(() => {
        (async () => {
            try {
                let snap = await getDoc(doc(db, 'general_settings', 'integrations'));
                if (snap.exists()) {
                    const d = snap.data();
                    setForm({ gaMeasurementId: d.gaMeasurementId || '', metaPixelId: d.metaPixelId || '' });
                } else {
                    // Older private copy (before the migration): pre-fill what was saved there.
                    snap = await getDoc(doc(db, 'settings', 'integrations'));
                    const a = snap.exists() ? snap.data().analytics || {} : {};
                    setForm({ gaMeasurementId: a.googleAnalyticsId || '', metaPixelId: a.metaPixelId || '' });
                }
            } catch (e) { console.error(e); }
            finally { setLoading(false); }
        })();
    }, []);

    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await setDoc(doc(db, 'general_settings', 'integrations'), {
                gaMeasurementId: form.gaMeasurementId.trim().toUpperCase(),
                metaPixelId: form.metaPixelId.trim(),
                updatedAt: serverTimestamp(),
            });
            showSuccess({ title: 'Analytics saved', message: 'Tracking is applied to the public website within a minute. It is never loaded inside the admin panel.' });
        } catch (err) {
            showError({ title: 'Could not save', message: err.message });
        } finally { setSaving(false); }
    };

    if (loading) return <div className="flex h-96 items-center justify-center"><Loader2 className="h-10 w-10 animate-spin text-brand-gold" /></div>;

    return (
        <form onSubmit={save} className="mx-auto max-w-3xl space-y-8 pb-20">
            <PageHeader title="Analytics" description="Add Google Analytics and the Meta (Facebook) Pixel to understand how people use the website."
                crumbs={[{ label: 'Settings', href: '/admin/settings' }, { label: 'Analytics' }]}>
                <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-brand-gold px-6 py-3 text-sm font-bold text-white hover:bg-brand-brown-dark disabled:opacity-60">
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" aria-hidden="true" />}{saving ? 'Saving…' : 'Save changes'}
                </button>
            </PageHeader>

            <div className="space-y-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
                <h2 className="flex items-center gap-2 font-agency text-xl text-brand-brown-dark"><BarChart3 className="h-5 w-5 text-brand-gold" aria-hidden="true" />Tracking IDs</h2>
                <div>
                    <label htmlFor="ga" className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-500">Google Analytics measurement ID</label>
                    <input id="ga" value={form.gaMeasurementId} onChange={(e) => setForm({ ...form, gaMeasurementId: e.target.value })} placeholder="G-XXXXXXXXXX" className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/40" />
                    <p className="mt-1 text-[11px] text-gray-400">Found in Google Analytics → Admin → Data streams. Leave empty to turn it off.</p>
                </div>
                <div>
                    <label htmlFor="px" className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-500">Meta Pixel ID</label>
                    <input id="px" inputMode="numeric" value={form.metaPixelId} onChange={(e) => setForm({ ...form, metaPixelId: e.target.value })} placeholder="1234567890123456" className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/40" />
                    <p className="mt-1 text-[11px] text-gray-400">Found in Meta Events Manager. Leave empty to turn it off.</p>
                </div>
            </div>
            <p className="flex items-start gap-2 rounded-xl bg-blue-50 p-4 text-xs text-blue-800"><Info className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />These tools collect visitor data. Make sure the website&apos;s privacy policy mentions analytics and advertising cookies.</p>
        </form>
    );
}
