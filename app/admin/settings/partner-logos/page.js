"use client";

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { setDoc } from '@/lib/adminWrites';
import { uploadFile, checkFile, IMAGE_TYPES } from '@/lib/adminUpload';
import { useAuth } from '@/context/AuthContext';
import { useModal } from '@/context/ModalContext';
import ReadOnlyNotice from '@/components/admin/ReadOnlyNotice';
import { AdminTitle, AdminButton, AdminLoading, AdminEmpty, AdminRow, RowAction, InfoSheet, withTimeout } from '@/components/admin/kit';
import { Building2, Plus, Save, Loader2, Trash2, ArrowUp, ArrowDown, Eye, EyeOff, Pencil, ImagePlus, ExternalLink } from 'lucide-react';

const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export default function PartnerLogosPage() {
    const { can } = useAuth();
    const editable = can('settings.write');
    const { showSuccess, showError, showConfirm } = useModal();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);
    const [items, setItems] = useState([]);
    const [dirty, setDirty] = useState(false);
    const [editing, setEditing] = useState(null); // partner being edited (copy)
    const [viewing, setViewing] = useState(null);
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        withTimeout(getDoc(doc(db, 'general_settings', 'partners')))
            .then((s) => { if (!s) setLoadFailed(true); if (s?.exists() && Array.isArray(s.data().items)) setItems([...s.data().items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))); })
            .catch(() => setLoadFailed(true))
            .finally(() => setLoading(false));
    }, []);

    const update = (next) => { setItems(next); setDirty(true); };
    const move = (i, by) => {
        const j = i + by;
        if (j < 0 || j >= items.length) return;
        const next = [...items];
        [next[i], next[j]] = [next[j], next[i]];
        update(next);
    };

    const saveAll = async () => {
        setSaving(true);
        try {
            await setDoc(doc(db, 'general_settings', 'partners'), {
                items: items.map((p, i) => ({ id: p.id, name: p.name.trim(), logo: p.logo || '', url: (p.url || '').trim(), description: (p.description || '').trim(), visible: p.visible !== false, order: i })),
            });
            setDirty(false);
            showSuccess({ title: 'Saved', message: 'Partners are updated on the website and in the apps.' });
        } catch (e) {
            showError(e?.message || 'Could not save. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    const uploadLogo = async (file) => {
        const err = checkFile(file, { types: IMAGE_TYPES, maxMB: 5 });
        if (err) { showError(err); return; }
        setUploading(true);
        try {
            const url = await uploadFile(file, 'settings/partners');
            setEditing((e) => ({ ...e, logo: url }));
        } catch {
            showError('The logo could not be uploaded. Please try again.');
        } finally {
            setUploading(false);
        }
    };

    const commitEdit = () => {
        if (!editing.name?.trim()) { showError('Enter the partner’s name.'); return; }
        if (editing.url && !/^https?:\/\//i.test(editing.url.trim())) { showError('The website must start with https://'); return; }
        const exists = items.some((p) => p.id === editing.id);
        update(exists ? items.map((p) => (p.id === editing.id ? editing : p)) : [...items, editing]);
        setEditing(null);
    };

    const remove = (p) => showConfirm({
        title: 'Remove this partner?',
        message: `“${p.name}” will be removed when you save.`,
        confirmText: 'Remove', type: 'danger',
        onConfirm: () => { update(items.filter((x) => x.id !== p.id)); setViewing(null); },
    });

    if (loading) return <div className="max-w-4xl mx-auto"><AdminLoading /></div>;

    return (
        <div className="max-w-4xl mx-auto space-y-4 pb-28">
            <AdminTitle title="Partner Logos" subtitle="Partners appear on the About page and in the apps. With none added, the section stays hidden." count={items.length}>
                {editable && <AdminButton icon={Plus} onClick={() => setEditing({ id: newId(), name: '', logo: '', url: '', description: '', visible: true })}>Add partner</AdminButton>}
            </AdminTitle>
            {!editable && <ReadOnlyNotice />}
            {loadFailed && (
                <div role="alert" className="rounded-2xl bg-amber-50 text-amber-800 px-4 py-3 text-[13px] font-bold">
                    The saved version could not be loaded, so saving is turned off to protect it. Check your connection and reload the page.
                </div>
            )}

            {items.length === 0 ? (
                <AdminEmpty icon={Building2} title="No partners yet" text="Nothing is shown publicly until you add one and save." />
            ) : (
                <div className="grid grid-cols-1 gap-2">
                    {items.map((p, i) => (
                        <AdminRow key={p.id} image={p.logo || undefined} icon={Building2} title={p.name}
                            meta={p.url ? p.url.replace(/^https?:\/\//, '') : 'No website'}
                            chips={[p.visible === false ? 'Hidden' : 'Shown', `#${i + 1}`]}
                            onOpen={() => setViewing(p)} phoneActions
                            actions={editable && (
                                <>
                                    <RowAction icon={ArrowUp} label="Move up" onClick={() => move(i, -1)} />
                                    <RowAction icon={ArrowDown} label="Move down" onClick={() => move(i, 1)} />
                                    <RowAction icon={Pencil} label="Edit" onClick={() => setEditing({ ...p })} />
                                </>
                            )} />
                    ))}
                </div>
            )}

            {/* Details */}
            <InfoSheet open={!!viewing} onClose={() => setViewing(null)} image={viewing?.logo || undefined} kicker="Partner" title={viewing?.name}
                chips={[viewing?.visible === false ? 'Hidden' : 'Shown on site']}
                facts={[{ label: 'Website', value: viewing?.url, wide: true }]} description={viewing?.description}
                actions={editable ? [
                    viewing?.url && { label: 'Visit', icon: ExternalLink, href: viewing.url, external: true, tone: 'sand' },
                    { label: viewing?.visible === false ? 'Show' : 'Hide', icon: viewing?.visible === false ? Eye : EyeOff, tone: 'sand', onClick: () => { update(items.map((x) => (x.id === viewing.id ? { ...x, visible: x.visible === false } : x))); setViewing(null); } },
                    { label: 'Edit', icon: Pencil, tone: 'primary', onClick: () => { setEditing({ ...viewing }); setViewing(null); } },
                    { label: 'Remove', icon: Trash2, tone: 'danger', onClick: () => remove(viewing) },
                ].filter(Boolean) : []} />

            {/* Add / edit */}
            {editing && (
                <InfoSheet open onClose={() => setEditing(null)} image={editing.logo || undefined} kicker={items.some((p) => p.id === editing.id) ? 'Edit partner' : 'New partner'} title={editing.name || 'Partner name'}
                    actions={[{ label: 'Cancel', tone: 'sand', onClick: () => setEditing(null) }, { label: 'Done', icon: Save, tone: 'primary', onClick: commitEdit }]}>
                    <div className="bg-white rounded-2xl p-3.5 space-y-3">
                        <label className="flex items-center gap-3 cursor-pointer">
                            <span className="relative w-20 h-20 rounded-2xl bg-[#F8F6F2] overflow-hidden flex items-center justify-center text-[#d17600] shrink-0">
                                {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : editing.logo ? <Image src={editing.logo} alt="" fill sizes="80px" className="object-contain p-1.5" /> : <ImagePlus className="w-6 h-6" />}
                            </span>
                            <span className="text-[12.5px] text-gray-500"><b className="text-[#432e16]">{editing.logo ? 'Change logo' : 'Upload logo'}</b><br />PNG with a transparent background looks best. 5 MB max. Optional.</span>
                            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { if (e.target.files?.[0]) uploadLogo(e.target.files[0]); e.target.value = ''; }} />
                        </label>
                        <Input label="Name" value={editing.name} max={100} onChange={(v) => setEditing({ ...editing, name: v })} />
                        <Input label="Website (optional)" value={editing.url} placeholder="https://" onChange={(v) => setEditing({ ...editing, url: v })} />
                        <Input label="Short description (optional)" value={editing.description} max={240} rows={3} onChange={(v) => setEditing({ ...editing, description: v })} />
                        <label className="flex items-center gap-2 text-[13px] font-bold text-[#432e16]">
                            <input type="checkbox" checked={editing.visible !== false} onChange={(e) => setEditing({ ...editing, visible: e.target.checked })} className="w-4 h-4 accent-[#d17600]" />
                            Show on the website and apps
                        </label>
                    </div>
                </InfoSheet>
            )}

            {editable && dirty && (
                <div className="fixed bottom-4 left-0 right-0 lg:left-72 z-30 px-4 pointer-events-none">
                    <div className="max-w-4xl mx-auto flex items-center justify-end gap-3 pointer-events-auto">
                        <span className="hidden sm:inline text-[12px] font-bold text-gray-500 bg-white rounded-full px-3 h-9 leading-9">Unsaved changes</span>
                        <AdminButton onClick={saveAll} disabled={saving || loadFailed} icon={saving ? Loader2 : Save} className="h-12 px-6 shadow-lg">{saving ? 'Saving…' : 'Save changes'}</AdminButton>
                    </div>
                </div>
            )}
        </div>
    );
}

function Input({ label, value, onChange, max, rows, placeholder }) {
    const cls = 'w-full rounded-xl bg-[#F8F6F2] px-3.5 text-[14px] text-[#432e16] outline-none border border-transparent focus:border-[#d17600]/40 focus:bg-white';
    return (
        <label className="block">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">{label}</span>
            {rows ? <textarea rows={rows} value={value || ''} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`${cls} py-2.5`} />
                : <input value={value || ''} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`${cls} h-11`} />}
        </label>
    );
}
