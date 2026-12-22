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
import { AdminTitle, AdminButton, AdminLoading, withTimeout } from '@/components/admin/kit';
import { ABOUT_LANGS } from '@/lib/aboutContent';
import { CHAIRMAN_LIMITS as LIM, DEFAULT_CHAIRMAN } from '@/lib/chairmanContent';
import { Save, ExternalLink, ImagePlus, Loader2, RotateCcw } from 'lucide-react';

// Raw saved values (not merged), so Hausa/Arabic stay empty until someone writes them.
function fromSaved(s) {
    const v = s || {};
    const lang = (id) => (v[id] ? { quote: v[id].quote || '', message: v[id].message || '' } : { ...DEFAULT_CHAIRMAN[id] });
    return {
        photo: v.photo || DEFAULT_CHAIRMAN.photo,
        name: v.name || DEFAULT_CHAIRMAN.name,
        role: v.role || DEFAULT_CHAIRMAN.role,
        signature: typeof v.signature === 'string' ? v.signature : DEFAULT_CHAIRMAN.signature,
        en: lang('en'), ha: lang('ha'), ar: lang('ar'),
    };
}

export default function ChairmanSettingsPage() {
    const { can } = useAuth();
    const editable = can('settings.write');
    const { showSuccess, showError, showConfirm } = useModal();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);
    const [lang, setLang] = useState('en');
    const [data, setData] = useState(() => fromSaved(null));

    useEffect(() => {
        withTimeout(getDoc(doc(db, 'general_settings', 'chairman')))
            .then((s) => { if (!s) setLoadFailed(true); if (s?.exists()) setData(fromSaved(s.data())); })
            .catch(() => setLoadFailed(true))
            .finally(() => setLoading(false));
    }, []);

    const t = data[lang];
    const dir = ABOUT_LANGS.find((l) => l.id === lang)?.dir || 'ltr';
    const setTop = (k, v) => setData((d) => ({ ...d, [k]: v }));
    const setText = (k, v) => setData((d) => ({ ...d, [lang]: { ...d[lang], [k]: v } }));

    const changePhoto = async (file) => {
        if (!file) return;
        const err = checkFile(file, { types: IMAGE_TYPES, maxMB: 10 });
        if (err) { showError(err); return; }
        setUploading(true);
        try {
            setTop('photo', await uploadFile(file, 'settings/chairman'));
        } catch (e) {
            console.error(e);
            showError('The photo could not be uploaded. Please try again.');
        } finally {
            setUploading(false);
        }
    };

    const save = async () => {
        if (!data.name.trim()) { showError('Enter the chairman’s name.'); return; }
        if (!data.en.message.trim()) { showError('Write the English message. Hausa and Arabic are optional.'); return; }
        setSaving(true);
        try {
            await setDoc(doc(db, 'general_settings', 'chairman'), {
                photo: data.photo, name: data.name.trim(), role: data.role.trim(), signature: data.signature.trim(),
                en: data.en, ha: data.ha, ar: data.ar,
            });
            showSuccess({ title: 'Saved', message: 'The About page and the apps now show this message.' });
        } catch (e) {
            showError(e?.message || 'Could not save. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    const resetEnglish = () => showConfirm({
        title: 'Restore the original message?',
        message: `This puts the original ${ABOUT_LANGS.find((l) => l.id === lang).label} quote and message back in the form. Nothing changes on the site until you save.`,
        confirmText: 'Restore', type: 'warning',
        onConfirm: () => setData((d) => ({ ...d, [lang]: { ...DEFAULT_CHAIRMAN[lang] } })),
    });

    if (loading) return <div className="max-w-3xl mx-auto"><AdminLoading /></div>;

    return (
        <div className="max-w-3xl mx-auto space-y-4 pb-28">
            <AdminTitle title="Chairman’s Message" subtitle="Shown on the About page and in the apps. Only Super Admins can change it.">
                <AdminButton href="/about#chairman" tone="light" icon={ExternalLink}>View page</AdminButton>
            </AdminTitle>
            {!editable && <ReadOnlyNotice />}
            {loadFailed && (
                <div role="alert" className="rounded-2xl bg-amber-50 text-amber-800 px-4 py-3 text-[13px] font-bold">
                    The saved version could not be loaded, so saving is turned off to protect it. Check your connection and reload the page.
                </div>
            )}

            <fieldset disabled={!editable} className="space-y-4 disabled:opacity-90">
                <Card title="Chairman" hint="Photo, name and title are the same in every language.">
                    <div className="flex flex-col sm:flex-row gap-4">
                        <div className="shrink-0">
                            <span className="relative block w-28 h-36 rounded-2xl overflow-hidden bg-[#432e16]">
                                {data.photo && <Image src={data.photo} alt="" fill sizes="112px" className="object-cover object-top" />}
                                {uploading && <span className="absolute inset-0 bg-black/40 flex items-center justify-center text-white"><Loader2 className="w-6 h-6 animate-spin" /></span>}
                            </span>
                            {editable && (
                                <label className="mt-2 cursor-pointer inline-flex items-center gap-1.5 text-[12px] font-bold text-[#d17600]">
                                    <ImagePlus className="w-4 h-4" />Change photo
                                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => { changePhoto(e.target.files?.[0]); e.target.value = ''; }} />
                                </label>
                            )}
                        </div>
                        <div className="flex-1 grid gap-3">
                            <Field label="Name" value={data.name} max={LIM.name} onChange={(v) => setTop('name', v)} />
                            <div className="grid sm:grid-cols-2 gap-3">
                                <Field label="Title" value={data.role} max={LIM.role} onChange={(v) => setTop('role', v)} />
                                <Field label="Signature in Arabic (optional)" value={data.signature} max={LIM.signature} onChange={(v) => setTop('signature', v)} rtl />
                            </div>
                        </div>
                    </div>
                </Card>

                <div className="sticky top-[72px] lg:top-2 z-20 bg-white rounded-full p-1 flex shadow-[0_6px_18px_-12px_rgba(67,46,22,.4)]">
                    {ABOUT_LANGS.map((l) => (
                        <button key={l.id} type="button" onClick={() => setLang(l.id)} aria-pressed={lang === l.id}
                            className={`flex-1 h-10 rounded-full text-[13px] font-bold transition-colors ${l.id === 'ar' ? 'font-tajawal text-[14px]' : ''} ${lang === l.id ? 'bg-[#432e16] text-white' : 'text-gray-500 hover:text-[#432e16]'}`}>{l.label}</button>
                    ))}
                </div>

                <div dir={dir}>
                    <Card title="Message" hint={lang === 'en' ? 'Leave a blank line between paragraphs.' : 'Leave a blank line between paragraphs. The Hausa and Arabic texts are draft translations: have them checked before relying on them.'}
                        action={editable && <button type="button" onClick={resetEnglish} className="inline-flex items-center gap-1 text-[12px] font-bold text-gray-400 hover:text-[#d17600]" dir="ltr"><RotateCcw className="w-3.5 h-3.5" />Original text</button>}>
                        <Field label="Highlighted quote" hint="One or two sentences, shown large at the top." value={t.quote} max={LIM.quote} rows={3} onChange={(v) => setText('quote', v)} />
                        <Field label="Message" value={t.message} max={LIM.message} rows={10} onChange={(v) => setText('message', v)} />
                    </Card>
                </div>
            </fieldset>

            {editable && (
                <div className="fixed bottom-4 left-0 right-0 lg:left-72 z-30 px-4 pointer-events-none">
                    <div className="max-w-3xl mx-auto flex justify-end pointer-events-auto">
                        <AdminButton onClick={save} disabled={saving || uploading || loadFailed} icon={saving ? Loader2 : Save} className="h-12 px-6 shadow-lg">
                            {saving ? 'Saving…' : 'Save changes'}
                        </AdminButton>
                    </div>
                </div>
            )}
        </div>
    );
}

function Card({ title, hint, action, children }) {
    return (
        <section className="bg-white rounded-[22px] p-4 md:p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h2 className="font-agency text-[20px] text-[#432e16] leading-tight">{title}</h2>
                    {hint && <p className="text-[12px] text-gray-400 mt-0.5">{hint}</p>}
                </div>
                {action}
            </div>
            {children}
        </section>
    );
}

function Field({ label, hint, value, onChange, max, rows, rtl }) {
    const len = (value || '').length;
    const cls = `w-full rounded-xl px-3.5 text-[14px] text-[#432e16] outline-none border border-transparent focus:border-[#d17600]/40 focus:bg-white bg-[#F8F6F2] ${rtl ? 'font-tajawal text-right' : ''}`;
    return (
        <label className="block">
            <span className="flex items-baseline justify-between gap-2 mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{label}</span>
                {max && <span className={`text-[10.5px] ${len > max * 0.9 ? 'text-[#d17600]' : 'text-gray-300'}`} dir="ltr">{len}/{max}</span>}
            </span>
            {rows ? (
                <textarea rows={rows} value={value || ''} maxLength={max} onChange={(e) => onChange(e.target.value)} className={`${cls} py-2.5 leading-relaxed resize-y`} />
            ) : (
                <input value={value || ''} maxLength={max} dir={rtl ? 'rtl' : undefined} onChange={(e) => onChange(e.target.value)} className={`${cls} h-11`} />
            )}
            {hint && <span className="block text-[11px] text-gray-400 mt-1">{hint}</span>}
        </label>
    );
}
