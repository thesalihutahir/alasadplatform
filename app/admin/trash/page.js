"use client";

import React, { useEffect, useState } from 'react';
import { listTrash, trashAction } from '@/lib/adminApi';
import { useAuth } from '@/context/AuthContext';
import { useModal } from '@/context/ModalContext';
import PageHeader from '@/components/admin/PageHeader';
import { Trash2, RotateCcw, Loader2, Clock } from 'lucide-react';

const when = (ms) => new Date(ms).toLocaleDateString('en-NG', { dateStyle: 'medium', timeZone: 'Africa/Lagos' });

export default function TrashPage() {
    const { can } = useAuth();
    const { showConfirm, showError, showSuccess } = useModal();
    const [items, setItems] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState('');
    const canPurge = can('trash.purge');

    const load = () => listTrash().then((r) => setItems(r.items)).catch((e) => { setError(e.message); setItems([]); });
    useEffect(() => { load(); }, []);

    const act = async (key, payload, ok) => {
        setBusy(key);
        try { await trashAction(payload); if (ok) showSuccess({ title: 'Done', message: ok }); await load(); }
        catch (e) { showError({ message: e.message }); }
        finally { setBusy(''); }
    };

    return (
        <div className="space-y-6 pb-20">
            <PageHeader title="Trash" description="Deleted items are kept for 30 days, then removed automatically together with their files. Restore anything you deleted by mistake.">
                {canPurge && items?.length > 0 && (
                    <button onClick={() => showConfirm({ title: 'Empty the Trash?', message: `All ${items.length} item(s) and their files will be permanently deleted. This cannot be undone.`, confirmText: 'Empty Trash', onConfirm: () => act('empty', { action: 'empty' }, 'Trash emptied.') })}
                        className="flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-xs font-bold text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" aria-hidden="true" />Empty Trash</button>
                )}
            </PageHeader>
            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                {items === null ? <div className="space-y-3 p-5" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-gray-100" />)}</div>
                    : error ? <p role="alert" className="p-8 text-center text-sm text-red-600">{error}</p>
                    : !items.length ? <div className="p-14 text-center"><Trash2 className="mx-auto mb-3 h-10 w-10 text-gray-300" aria-hidden="true" /><p className="text-sm text-gray-500">The Trash is empty.</p></div>
                    : <ul className="divide-y divide-gray-100">{items.map((it) => (
                        <li key={it.path} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-bold text-[#432e16]">{it.title}</p>
                                <p className="text-xs text-gray-500">{it.label} · deleted {when(it.trashedAt)}{it.trashedBy ? ` by ${it.trashedBy}` : ''}</p>
                            </div>
                            <span className="flex items-center gap-1 text-[11px] text-gray-400"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{it.daysLeft} day{it.daysLeft === 1 ? '' : 's'} left</span>
                            <div className="flex gap-2">
                                <button onClick={() => act(`r-${it.path}`, { action: 'restore', path: it.path }, 'Item restored.')} disabled={!!busy}
                                    className="flex items-center gap-1.5 rounded-lg border border-green-200 px-3 py-1.5 text-xs font-bold text-green-700 hover:bg-green-50 disabled:opacity-50">
                                    {busy === `r-${it.path}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}Restore
                                </button>
                                {canPurge && (
                                    <button onClick={() => showConfirm({ title: 'Delete permanently?', message: `"${it.title}" and its files will be removed for good. This cannot be undone.`, confirmText: 'Delete forever', onConfirm: () => act(`p-${it.path}`, { action: 'purge', path: it.path }, 'Permanently deleted.') })} disabled={!!busy}
                                        className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" />Delete forever</button>
                                )}
                            </div>
                        </li>))}</ul>}
            </div>
        </div>
    );
}
