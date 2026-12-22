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
import { ABOUT_LANGS, ABOUT_LIMITS as LIM, DEFAULT_ABOUT, mergeAbout } from '@/lib/aboutContent';
import { Save, ExternalLink, Plus, Trash2, ImagePlus, ArrowUp, ArrowDown, RotateCcw, Loader2 } from 'lucide-react';



export default function AboutSettingsPage() {
    const { can } = useAuth();
    const editable = can('settings.write');
    const { showSuccess, showError, showConfirm } = useModal();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);
    const [uploading, setUploading] = useState(0);
    const [lang, setLang] = useState('en');
    const [data, setData] = useState(() => mergeAbout(null));

    useEffect(() => {
        withTimeout(getDoc(doc(db, 'general_settings', 'about')))
            .then((s) => { if (!s) setLoadFailed(true); if (s?.exists()) setData(mergeAbout(s.data())); })
            .catch(() => setLoadFailed(true))
            .finally(() => setLoading(false));
    }, []);

    const t = data[lang];
    const dir = ABOUT_LANGS.find((l) => l.id === lang)?.dir || 'ltr';
    const setField = (k, v) => setData((d) => ({ ...d, [lang]: { ...d[lang], [k]: v } }));
    const setTop = (k, v) => setData((d) => ({ ...d, [k]: v }));
    const setPillar = (i, k, v) => setField('pillars', t.pillars.map((p, j) => (j === i ? { ...p, [k]: v } : p)));

    const addPhotos = async (files) => {
        const list = Array.from(files || []).slice(0, LIM.photos - data.photos.length);
        for (const file of list) {
            const err = checkFile(file, { types: IMAGE_TYPES, maxMB: 10 });
            if (err) { showError(err); continue; }
            setUploading((n) => n + 1);
            try {
                const url = await uploadFile(file, 'settings/about');
                setData((d) => ({ ...d, photos: [...d.photos, { url, caption: '' }] }));
            } catch (e) {
                console.error(e);
                showError('That photo could not be uploaded. Please try again.');
            } finally {
                setUploading((n) => n - 1);
            }
        }
    };
    const movePhoto = (i, by) => setData((d) => {
        const p = [...d.photos]; const j = i + by;
        if (j < 0 || j >= p.length) return d;
        [p[i], p[j]] = [p[j], p[i]];
        return { ...d, photos: p };
    });

    const save = async () => {
        setSaving(true);
        try {
            await setDoc(doc(db, 'general_settings', 'about'), {
                established: data.en.established, location: data.en.location, registration: data.registration,
                photos: data.photos.map((p) => ({ url: p.url, caption: p.caption || '' })),
                en: data.en, ha: data.ha, ar: data.ar,
            });
            showSuccess({ title: 'Saved', message: 'The About page, the homepage summary and the apps now show this text.' });
        } catch (e) {
            showError(e?.message || 'Could not save. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    const resetLang = () => showConfirm({
        title: 'Restore the default text?',
        message: `This replaces the ${ABOUT_LANGS.find((l) => l.id === lang).label} text in the form with the default wording. Nothing changes on the site until you save.`,
        confirmText: 'Restore', type: 'warning',
        onConfirm: () => setData((d) => ({ ...d, [lang]: JSON.parse(JSON.stringify(DEFAULT_ABOUT[lang])) })),
    });

    if (loading) return <div className="max-w-4xl mx-auto"><AdminLoading /></div>;

    return (
        <div className="max-w-4xl mx-auto space-y-4 pb-28">
            <AdminTitle title="About & Mission" subtitle="The About page, the homepage “Who we are” card and the apps all read this text.">
                <AdminButton href="/about" tone="light" icon={ExternalLink}>View page</AdminButton>
            </AdminTitle>
            {!editable && <ReadOnlyNotice />}
            {loadFailed && (
                <div role="alert" className="rounded-2xl bg-amber-50 text-amber-800 px-4 py-3 text-[13px] font-bold">
                    The saved version could not be loaded, so saving is turned off to protect it. Check your connection and reload the page.
                </div>
            )}

            <fieldset disabled={!editable} className="space-y-4 disabled:opacity-90">
                {/* Facts shared by all languages */}
                <Card title="Registration" hint="Shown in every language. Only publish facts you can confirm.">
                    <Field label="Registration number" value={data.registration} max={LIM.registration} onChange={(v) => setTop('registration', v)} />
                </Card>

                {/* Language tabs */}
                <div className="sticky top-[72px] lg:top-2 z-20 bg-white rounded-full p-1 flex shadow-[0_6px_18px_-12px_rgba(67,46,22,.4)]">
                    {ABOUT_LANGS.map((l) => (
                        <button key={l.id} type="button" onClick={() => setLang(l.id)} aria-pressed={lang === l.id}
                            className={`flex-1 h-10 rounded-full text-[13px] font-bold transition-colors ${l.id === 'ar' ? 'font-tajawal text-[14px]' : ''} ${lang === l.id ? 'bg-[#432e16] text-white' : 'text-gray-500 hover:text-[#432e16]'}`}>{l.label}</button>
                    ))}
                </div>

                <div dir={dir} className="space-y-4">
                    <Card title="Introduction" hint={lang === 'en' ? 'The summary is the homepage “Who we are” text.' : 'Leave a field empty to show the default text.'}
                        action={editable && <button type="button" onClick={resetLang} className="inline-flex items-center gap-1 text-[12px] font-bold text-gray-400 hover:text-[#d17600]" dir="ltr"><RotateCcw className="w-3.5 h-3.5" />Default text</button>}>
                        <Field label="Tagline" value={t.tagline} max={LIM.tagline} onChange={(v) => setField('tagline', v)} />
                        <Field label="Summary (homepage)" value={t.summary} max={LIM.summary} rows={4} onChange={(v) => setField('summary', v)} />
                        <Field label="Our story" hint="Leave a blank line between paragraphs." value={t.story} max={LIM.story} rows={12} onChange={(v) => setField('story', v)} />
                    </Card>

                    <Card title="Key facts" hint="Written in this language. Only publish facts you can confirm.">
                        <div className="grid sm:grid-cols-2 gap-3">
                            <Field label="Established" value={t.established} max={LIM.established} onChange={(v) => setField('established', v)} />
                            <Field label="Based in" value={t.location} max={LIM.location} onChange={(v) => setField('location', v)} />
                        </div>
                    </Card>

                    <Card title="Mission and vision">
                        <div className="grid md:grid-cols-2 gap-3">
                            <Field label="Mission" value={t.mission} max={LIM.mission} rows={4} onChange={(v) => setField('mission', v)} />
                            <Field label="Vision" value={t.vision} max={LIM.vision} rows={4} onChange={(v) => setField('vision', v)} />
                        </div>
                    </Card>

                    <Card title="What we do" hint={`Up to ${LIM.pillars} areas of work, shown as cards.`}
                        action={editable && t.pillars.length < LIM.pillars && (
                            <button type="button" onClick={() => setField('pillars', [...t.pillars, { title: '', text: '' }])} className="inline-flex items-center gap-1 text-[12px] font-bold text-[#d17600]" dir="ltr"><Plus className="w-3.5 h-3.5" />Add area</button>
                        )}>
                        <div className="grid md:grid-cols-2 gap-3">
                            {t.pillars.map((p, i) => (
                                <div key={i} className="bg-[#F8F6F2] rounded-2xl p-3 space-y-2">
                                    <div className="flex items-start gap-2">
                                        <div className="flex-1"><Field label={`Area ${i + 1}`} value={p.title} max={LIM.pillarTitle} onChange={(v) => setPillar(i, 'title', v)} light /></div>
                                        {editable && <button type="button" aria-label="Remove area" onClick={() => setField('pillars', t.pillars.filter((_, j) => j !== i))} className="mt-6 w-9 h-9 rounded-full text-gray-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"><Trash2 className="w-4 h-4" /></button>}
                                    </div>
                                    <Field label="Description" value={p.text} max={LIM.pillarText} rows={3} onChange={(v) => setPillar(i, 'text', v)} light />
                                </div>
                            ))}
                        </div>
                    </Card>

                    <Card title="Closing line">
                        <Field label="Closing statement" value={t.closing} max={LIM.closing} rows={3} onChange={(v) => setField('closing', v)} />
                    </Card>
                </div>

                {/* Photos */}
                <Card title="Photos" hint={`Up to ${LIM.photos} photos, shown as a swipeable strip on the About page. JPG, PNG or WebP, 10 MB max.`}>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {data.photos.map((p, i) => (
                            <div key={p.url} className="bg-[#F8F6F2] rounded-2xl p-2">
                                <span className="relative block aspect-[4/3] rounded-xl overflow-hidden bg-white">
                                    <Image src={p.url} alt="" fill sizes="240px" className="object-cover" />
                                    {editable && (
                                        <span className="absolute top-1.5 right-1.5 flex gap-1">
                                            <IconChip label="Move left" onClick={() => movePhoto(i, -1)} icon={ArrowUp} rotate />
                                            <IconChip label="Move right" onClick={() => movePhoto(i, 1)} icon={ArrowDown} rotate />
                                            <IconChip label="Remove photo" danger onClick={() => setTop('photos', data.photos.filter((_, j) => j !== i))} icon={Trash2} />
                                        </span>
                                    )}
                                </span>
                                <input value={p.caption || ''} maxLength={LIM.caption} placeholder="Caption (optional)"
                                    onChange={(e) => setTop('photos', data.photos.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))}
                                    className="mt-2 w-full h-9 rounded-xl bg-white px-3 text-[12.5px] outline-none focus:ring-2 focus:ring-[#d17600]/30" />
                            </div>
                        ))}
                        {editable && data.photos.length < LIM.photos && (
                            <label className="cursor-pointer aspect-[4/3] sm:aspect-auto min-h-[140px] rounded-2xl border-2 border-dashed border-[#d17600]/30 bg-[#F8F6F2] flex flex-col items-center justify-center gap-1.5 text-[#d17600] hover:bg-[#d17600]/5">
                                {uploading > 0 ? <Loader2 className="w-6 h-6 animate-spin" /> : <ImagePlus className="w-6 h-6" />}
                                <span className="text-[12px] font-bold">{uploading > 0 ? 'Uploading…' : 'Add photos'}</span>
                                <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
                            </label>
                        )}
                    </div>
                </Card>
            </fieldset>

            {editable && (
                <div className="fixed bottom-4 left-0 right-0 lg:left-72 z-30 px-4 pointer-events-none">
                    <div className="max-w-4xl mx-auto flex justify-end pointer-events-auto">
                        <AdminButton onClick={save} disabled={saving || uploading > 0 || loadFailed} icon={saving ? Loader2 : Save} className="h-12 px-6 shadow-lg">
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

function Field({ label, hint, value, onChange, max, rows, light }) {
    const len = (value || '').length;
    const cls = `w-full rounded-xl px-3.5 text-[14px] text-[#432e16] outline-none border border-transparent focus:border-[#d17600]/40 focus:bg-white ${light ? 'bg-white' : 'bg-[#F8F6F2]'}`;
    return (
        <label className="block">
            <span className="flex items-baseline justify-between gap-2 mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{label}</span>
                {max && <span className={`text-[10.5px] ${len > max * 0.9 ? 'text-[#d17600]' : 'text-gray-300'}`} dir="ltr">{len}/{max}</span>}
            </span>
            {rows ? (
                <textarea rows={rows} value={value || ''} maxLength={max} onChange={(e) => onChange(e.target.value)} className={`${cls} py-2.5 leading-relaxed resize-y`} />
            ) : (
                <input value={value || ''} maxLength={max} onChange={(e) => onChange(e.target.value)} className={`${cls} h-11`} />
            )}
            {hint && <span className="block text-[11px] text-gray-400 mt-1">{hint}</span>}
        </label>
    );
}

function IconChip({ icon: Icon, label, onClick, danger, rotate }) {
    return (
        <button type="button" aria-label={label} title={label} onClick={onClick}
            className={`w-7 h-7 rounded-full bg-white/90 flex items-center justify-center ${danger ? 'text-red-600' : 'text-[#432e16]'}`}>
            <Icon className={`w-3.5 h-3.5 ${rotate ? '-rotate-90' : ''}`} />
        </button>
    );
}
