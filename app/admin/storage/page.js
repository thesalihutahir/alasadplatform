"use client";

import React, { useState } from 'react';
import { adminGet, adminPost } from '@/lib/adminApi';
import { useModal } from '@/context/ModalContext';
import PageHeader from '@/components/admin/PageHeader';
import { HardDrive, Search, Trash2, Loader2, CheckCircle2 } from 'lucide-react';

const size = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export default function StorageHealthPage() {
    const { showConfirm, showError, showSuccess } = useModal();
    const [scan, setScan] = useState(null);
    const [busy, setBusy] = useState('');
    const [picked, setPicked] = useState(new Set());

    const run = async () => {
        setBusy('scan'); setPicked(new Set());
        try { setScan(await adminGet('/api/admin/storage')); }
        catch (e) { showError({ message: e.message }); }
        finally { setBusy(''); }
    };
    const toggle = (p) => setPicked((s) => { const n = new Set(s); n.has(p) ? n.delete(p) : n.add(p); return n; });
    const del = () => showConfirm({
        title: `Delete ${picked.size} unused file(s)?`, message: 'These files are not used by any page or version history. This cannot be undone.', confirmText: 'Delete files',
        onConfirm: async () => {
            setBusy('del');
            try { const r = await adminPost('/api/admin/storage', { action: 'delete', paths: [...picked] }); showSuccess({ title: 'Done', message: `${r.deleted} file(s) deleted.` }); await run(); }
            catch (e) { showError({ message: e.message }); }
            finally { setBusy(''); }
        },
    });

    return (
        <div className="space-y-6 pb-20">
            <PageHeader title="Storage Health" description="Finds uploaded files that no page uses any more (for example after a failed save). Files from the last 24 hours and files kept by version history are never listed.">
                <button onClick={run} disabled={!!busy} className="flex items-center gap-2 rounded-xl bg-[#432e16] px-5 py-3 text-sm font-bold text-white hover:bg-[#d17600] disabled:opacity-60">
                    {busy === 'scan' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" aria-hidden="true" />}{scan ? 'Scan again' : 'Scan storage'}
                </button>
            </PageHeader>
            {!scan && !busy && <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-14 text-center"><HardDrive className="mx-auto mb-3 h-10 w-10 text-gray-300" aria-hidden="true" /><p className="text-sm text-gray-500">Run a scan to see how much storage is used and whether anything can be cleaned up.</p></div>}
            {scan && (
                <>
                    <div className="grid gap-4 sm:grid-cols-3">
                        {[['Files stored', scan.fileCount], ['Total size', size(scan.totalBytes)], ['Unused files', `${scan.orphanCount} (${size(scan.orphanBytes)})`]].map(([k, v]) => (
                            <div key={k} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"><p className="text-xs font-bold uppercase tracking-wider text-gray-400">{k}</p><p className="mt-1 font-agency text-3xl text-[#432e16]">{v}</p></div>
                        ))}
                    </div>
                    {!scan.orphans.length ? <p className="flex items-center justify-center gap-2 rounded-2xl bg-green-50 p-6 text-sm font-bold text-green-700"><CheckCircle2 className="h-5 w-5" aria-hidden="true" />Everything in storage is in use.</p> : (
                        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                            <div className="flex items-center justify-between border-b border-gray-100 p-4">
                                <label className="flex items-center gap-2 text-xs font-bold text-gray-600"><input type="checkbox" checked={picked.size === scan.orphans.length} onChange={(e) => setPicked(e.target.checked ? new Set(scan.orphans.map((o) => o.path)) : new Set())} />Select all</label>
                                <button onClick={del} disabled={!picked.size || !!busy} className="flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-40">{busy === 'del' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}Delete selected ({picked.size})</button>
                            </div>
                            <ul className="divide-y divide-gray-100">{scan.orphans.map((o) => (
                                <li key={o.path}><label className="flex cursor-pointer items-center gap-3 p-4 hover:bg-gray-50"><input type="checkbox" checked={picked.has(o.path)} onChange={() => toggle(o.path)} /><span className="min-w-0 flex-1 truncate text-sm text-gray-700">{o.path}</span><span className="text-xs text-gray-400">{size(o.size)}</span></label></li>))}</ul>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
