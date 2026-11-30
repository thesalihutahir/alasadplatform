"use client";

import { useState, useEffect, useCallback } from 'react';
import { History, X, RotateCcw, Loader2, Clock } from 'lucide-react';
import { getRevisions, writeOps } from '@/lib/adminApi';
import { useModal } from '@/context/ModalContext';

const when = (ms) => (ms ? new Date(ms).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }) : '');
const ACTION = { update: 'Edited', trash: 'Moved to Trash', restore: 'Restored a version' };

/** Floating "Version history" button + drawer, shown on every edit page. */
export default function VersionHistory({ path }) {
    const { showConfirm, showError, showSuccess } = useModal();
    const [open, setOpen] = useState(false);
    const [items, setItems] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState('');

    const load = useCallback(async () => {
        setItems(null); setError('');
        try { setItems((await getRevisions(path)).revisions); }
        catch (e) { setError(e.message); setItems([]); }
    }, [path]);

    useEffect(() => { if (open) load(); }, [open, load]);

    const restore = (rev) => showConfirm({
        title: 'Restore this version?',
        message: `The content will go back to how it was on ${when(rev.savedAt)}. Your current version is kept in the history, so you can undo this.`,
        type: 'success', confirmText: 'Restore',
        onConfirm: async () => {
            setBusy(rev.id);
            try {
                await writeOps([{ op: 'restoreRevision', path, revisionId: rev.id }]);
                showSuccess({ title: 'Version restored', message: 'The page will reload to show the restored content.', onConfirm: () => window.location.reload() });
            } catch (e) { showError({ message: e.message }); }
            finally { setBusy(''); }
        },
    });

    return (
        <>
            <button
                onClick={() => setOpen(true)}
                className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-[#432e16] px-4 py-3 text-xs font-bold text-white shadow-xl hover:bg-[#d17600] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d17600]"
            >
                <History className="h-4 w-4" aria-hidden="true" /> Version history
            </button>
            {open && (
                <div className="fixed inset-0 z-[90] flex justify-end bg-black/40" role="dialog" aria-modal="true" aria-label="Version history" onClick={() => setOpen(false)}>
                    <div className="h-full w-full max-w-sm overflow-y-auto bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="font-agency text-2xl text-[#432e16]">Version history</h2>
                            <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-lg p-1 text-gray-400 hover:bg-gray-100"><X className="h-5 w-5" /></button>
                        </div>
                        <p className="mb-4 text-xs text-gray-500">Every save keeps the previous version. The latest 20 are available.</p>
                        {items === null && <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-[#d17600]" /></div>}
                        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
                        {items && !items.length && !error && <p className="py-10 text-center text-sm text-gray-400">No earlier versions yet. They appear after the first edit.</p>}
                        <ul className="space-y-3">
                            {(items || []).map((r) => (
                                <li key={r.id} className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                                    <p className="flex items-center gap-2 text-xs font-bold text-[#432e16]"><Clock className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />{when(r.savedAt)}</p>
                                    <p className="mt-1 text-xs text-gray-500">{ACTION[r.action] || 'Saved'} by {r.savedBy || 'unknown'}</p>
                                    {r.title && <p className="mt-2 line-clamp-2 text-sm font-semibold text-gray-700">{r.title}</p>}
                                    <button onClick={() => restore(r)} disabled={!!busy}
                                        className="mt-3 flex items-center gap-1.5 rounded-lg border border-[#d17600]/40 px-3 py-1.5 text-xs font-bold text-[#d17600] hover:bg-[#d17600] hover:text-white disabled:opacity-50">
                                        {busy === r.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />} Restore this version
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            )}
        </>
    );
}
