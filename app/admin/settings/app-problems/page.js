"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Bug, Loader2, Trash2 } from 'lucide-react';
import { adminGet, adminPost } from '@/lib/adminApi';
import { useAuth } from '@/context/AuthContext';
import { useModal } from '@/context/ModalContext';
import PageHeader from '@/components/admin/PageHeader';
import ReadOnlyNotice from '@/components/admin/ReadOnlyNotice';

const when = (ms) => (ms ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }).format(new Date(ms)) : '');

/** Settings › App problem reports (Super Admins): errors the two apps sent, repeats grouped. */
export default function AppProblemsPage() {
    const { isSuper } = useAuth();
    const { showConfirm, showSuccess, showError } = useModal();
    const [info, setInfo] = useState(null);
    const [open, setOpen] = useState('');
    const load = useCallback(() => adminGet('/api/admin/app-errors').then(setInfo).catch((e) => setInfo({ error: e.message })), []);
    useEffect(() => { if (isSuper) load(); }, [isSuper, load]);

    if (!isSuper) return <div className="pb-20"><PageHeader title="App problem reports" /><ReadOnlyNotice>Only Super Admins can see app problem reports.</ReadOnlyNotice></div>;
    if (!info) return <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#d17600]" /></div>;
    if (info.error) return <ReadOnlyNotice>{info.error}</ReadOnlyNotice>;

    const clear = () => showConfirm({
        title: 'Clear all reports?', message: 'Use this after a fixed app version is out, so only new problems show.', confirmText: 'Clear all',
        onConfirm: async () => { try { await adminPost('/api/admin/app-errors', { action: 'clear' }); showSuccess({ title: 'Cleared' }); load(); } catch (e) { showError({ title: 'Not cleared', message: e.message }); } },
    });

    return (
        <div className="mx-auto max-w-4xl space-y-4 pb-16 font-lato">
            <PageHeader title="App problem reports" description={`Errors the two apps sent by themselves. No personal details. Kept for ${info.keepDays} days.`} />
            {info.reports.length === 0 ? (
                <div className="rounded-[18px] bg-white p-8 text-center text-[14px] text-gray-500"><Bug className="mx-auto mb-2 h-6 w-6 text-gray-300" />No problems reported.</div>
            ) : (
                <>
                    <div className="flex justify-end"><button type="button" onClick={clear} className="inline-flex items-center gap-1.5 rounded-full border border-gray-300 bg-white px-4 py-2 text-[12px] font-bold text-gray-600 hover:text-red-600"><Trash2 className="h-4 w-4" />Clear all</button></div>
                    <ul className="space-y-2">
                        {info.reports.map((r) => (
                            <li key={r.id} className="rounded-[18px] bg-white p-3">
                                <button type="button" onClick={() => setOpen(open === r.id ? '' : r.id)} className="flex w-full items-start gap-3 text-left">
                                    <span className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${r.app === 'admin' ? 'bg-[#432e16] text-white' : 'bg-orange-50 text-[#d17600]'}`}>{r.app === 'admin' ? 'Admin app' : 'Al-Asad app'}</span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block break-words text-[13px] font-bold text-[#432e16]">{r.message}</span>
                                        <span className="block text-[12px] text-gray-500">{r.count > 1 ? `${r.count} times · ` : ''}last {when(r.lastAt)}{r.versions.length ? ` · version ${r.versions.join(', ')}` : ''}{r.android ? ` · Android ${r.android}` : ''}</span>
                                    </span>
                                </button>
                                {open === r.id && r.stack && <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-[#F8F6F2] p-3 text-[11px] text-gray-600">{r.stack}</pre>}
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
}
