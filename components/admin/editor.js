"use client";

// One look and one behaviour for every "new" and "edit" page in the admin:
// a header with the main button (a bar at the bottom of the screen on phones), white section cards,
// the same fields, cover picker, publishing choices and "Notify app users" switch everywhere.
// Each form in components/admin/forms is used by both its "new" and its "edit" page.

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import { collection, doc, getDoc, orderBy, query, where } from 'firebase/firestore';
import { ArrowLeft, Loader2, ImagePlus, UploadCloud, X, RefreshCw, BellRing, Check, Plus, AlertCircle, Send, FileCheck2 } from 'lucide-react';
import { db } from '@/lib/firebase';
import { addDoc, updateDoc } from '@/lib/adminWrites';
import { getDocs } from '@/lib/adminReads';
import { adminPost } from '@/lib/adminApi';
import { uploadFile, checkFile, IMAGE_TYPES } from '@/lib/adminUpload';
import { useModal } from '@/context/ModalContext';
import CustomSelect from '@/components/CustomSelect';
import CustomDatePicker from '@/components/CustomDatePicker';
import LionHead from '@/components/LionHead';
import VersionHistory from '@/components/admin/VersionHistory';
import { publishFields, toLocalInput } from '@/components/admin/PublishPanel';
import { fmtDate } from '@/components/admin/kit';
import { LIMITS } from '@/lib/push/message';
import { notifyBody, notifyTitle } from '@/lib/push/content';

export const LANGUAGES = ['English', 'Hausa', 'Arabic'];
export const NO_COVER = '/fallback.webp';
export const isArabic = (t) => /[\u0600-\u06FF]/.test(t || '');
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const mb = (bytes) => `${(bytes / 1048576).toFixed(2)} MB`;
/** "02_Tafsir-Al Kahf.mp3" becomes "02 Tafsir Al Kahf". */
export const titleFromFile = (name) => name.replace(/\.[^/.]+$/, '').replace(/[_]+/g, ' ').replace(/(\S)-(\S)/g, '$1 $2').replace(/\s+/g, ' ').trim();

const Attempt = createContext(false); // true once Publish was pressed while something was missing
const control = 'w-full rounded-xl border bg-white px-3.5 text-[14px] text-[#432e16] placeholder:text-gray-400 outline-none transition-colors focus:border-[#d17600] focus:ring-2 focus:ring-[#d17600]/20';

// ------------------------------------------------------------------ pages ----------
/** A "new" page. "Add another" starts again with an empty form. */
export function newPage(Form, props) {
    return function NewPage() {
        const [round, setRound] = useState(0);
        return <Form key={round} {...props} onAgain={() => setRound((n) => n + 1)} />;
    };
}

/** An "edit" page: loads the item, then shows the same form as the "new" page. */
export function editPage(Form, col, back, props) {
    return function EditPage() {
        const { id } = useParams();
        return <LoadItem col={col} id={id} back={back}>{(item) => <Form item={item} {...props} />}</LoadItem>;
    };
}

export function LoadItem({ col, id, back, children }) {
    const router = useRouter();
    const { showError } = useModal();
    const [item, setItem] = useState(null);
    useEffect(() => {
        let alive = true;
        getDoc(doc(db, col, id)).then((snap) => {
            if (!alive) return;
            const data = snap.exists() ? snap.data() : null;
            if (data && !data.trashed) { setItem({ ...data, id: snap.id }); return; }
            showError(data ? { title: 'This item is in the Trash', message: 'Restore it from the Trash page before editing.' } : { title: 'Not found', message: 'This item no longer exists.' });
            router.push(data ? '/admin/trash' : back);
        }).catch(() => { if (alive) { showError({ title: 'Could not open this item', message: 'Check your connection and try again.' }); router.push(back); } });
        return () => { alive = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [col, id]);
    if (!item) {
        return (
            <div aria-busy="true" aria-label="Loading" className="mx-auto grid max-w-6xl grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
                <div className="h-80 animate-pulse rounded-[22px] bg-white" /><div className="h-56 animate-pulse rounded-[22px] bg-white" />
            </div>
        );
    }
    return children(item);
}

/** Everything in a collection (for "which series?" lists and name checks). */
export function useItems(col) {
    const [items, setItems] = useState([]);
    useEffect(() => {
        let alive = true;
        getDocs(query(collection(db, col), orderBy('createdAt', 'desc')))
            .then((s) => alive && setItems(s.docs.map((d) => ({ id: d.id, ...d.data() }))))
            .catch((e) => console.error('Could not load', col, e));
        return () => { alive = false; };
    }, [col]);
    return [items, setItems];
}

/** True when another item already has this title. Waits until typing stops. */
export function useSameTitle(col, title, exceptId, field = 'title') {
    const [taken, setTaken] = useState('');
    const name = (title || '').trim();
    useEffect(() => {
        if (!name) return undefined;
        let alive = true;
        const id = setTimeout(() => {
            getDocs(query(collection(db, col), where(field, '==', name)))
                .then((s) => alive && setTaken(s.docs.some((d) => d.id !== exceptId) ? name : ''))
                .catch(() => {});
        }, 500);
        return () => { alive = false; clearTimeout(id); };
    }, [col, field, name, exceptId]);
    return !!name && taken === name;
}

// ------------------------------------------------------------------ saving ----------
/**
 * Saves the item, then tells app users about it when asked.
 * col: collection, item: the item being edited (none when new), back: the list page,
 * noun: "Audio", drafts: whether this kind of item has Draft / Published / Scheduled.
 */
export function useSaver({ col, item, back, noun, onAgain, drafts = true }) {
    const router = useRouter();
    const { showSuccess, showError } = useModal();
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState(0);
    const [saved, setSaved] = useState(false);

    /** build() uploads what is needed and returns { data, image }. */
    const save = async ({ pub, notify, build, after }) => {
        if (busy) return;
        const status = drafts ? pub.status : 'Published';
        if (status === 'Scheduled' && !(new Date(pub.publishAt).getTime() > Date.now())) {
            showError({ title: 'Choose a later date and time', message: 'Pick when this should be published. It must be in the future.' });
            return;
        }
        setBusy(true); setProgress(0);
        try {
            const { data, image, id: savedId } = await build(setProgress);
            const push = notify?.on && status !== 'Draft' ? { title: notify.title, body: notify.body, image: /^https:\/\//.test(image || '') ? image : '' } : null;
            const payload = { ...data, ...(drafts ? { ...publishFields(pub), notifyOnPublish: status === 'Scheduled' ? push : null } : {}) };
            let id = item?.id || savedId;
            if (item) await updateDoc(doc(db, col, item.id), payload);
            else if (!savedId) ({ id } = await addDoc(collection(db, col), payload));
            setSaved(true);
            const extra = await after?.(id);

            let told = '';
            if (push && status === 'Published') {
                try { await adminPost('/api/admin/push', { ...push, item: { collection: col, id } }); told = ' App users have been notified.'; }
                catch (e) { told = ` But the notification was not sent: ${e.message} You can send it from App Notifications.`; }
            } else if (push) told = ' App users will be notified at that time.';
            const what = status === 'Draft' ? ['Draft saved', 'Only administrators can see it for now.']
                : status === 'Scheduled' ? [`${noun} scheduled`, `It goes live on ${fmtDate(pub.publishAt, true)}.`]
                    : item ? ['Changes saved', `The ${noun.toLowerCase() === 'ebook' ? 'eBook' : noun.toLowerCase()} is up to date.`] : [`${noun} published`, 'It is now on the website and in the app.'];
            showSuccess({
                title: what[0], message: `${what[1]}${extra ? ` ${extra}` : ''}${told}`, confirmText: 'Done', onConfirm: () => router.push(back),
                ...(onAgain && !item ? { cancelText: 'Add another', onCancel: onAgain } : {}),
            });
        } catch (e) {
            console.error(`Could not save ${noun}:`, e);
            showError({ title: 'Not saved', message: `${e?.message || 'Something went wrong.'} Your changes are still on this page, so you can try again.` });
        } finally { setBusy(false); }
    };
    return { busy, progress, saved, save, isNew: !item, back, drafts, col, item };
}

/** Uploads a newly chosen cover, or keeps the one that is there. */
export async function saveCover(cover, folder, fallback = '') {
    return cover.file ? uploadFile(cover.file, folder) : cover.url || fallback;
}

/** Not published yet, so publishing it is news. */
const isFirstTime = (item) => !item || ['Draft', 'Scheduled'].includes(item.status);
const snapshot = (v) => JSON.stringify(v, (k, x) => (typeof File !== 'undefined' && x instanceof File ? `${x.name}${x.size}` : x));

// ------------------------------------------------------------------- shell ----------
/**
 * title, subtitle: heading. saver: from useSaver. pub, notify: current choices.
 * need: [[id, 'a title', isMissing]] what must be there before publishing (the first is also needed for a draft).
 * waiting: text shown instead of the buttons' hint while something is still uploading. watch: values that count as changes.
 */
export function EditorShell({ title, subtitle, saver, pub, notify, need = [], waiting, watch, onSave, children, side }) {
    const { busy, progress, saved, isNew, back, drafts, col, item } = saver;
    const router = useRouter();
    const { showConfirm } = useModal();
    const [attempted, setAttempted] = useState(false);
    const [first] = useState(() => snapshot(watch));
    const dirty = !saved && snapshot(watch) !== first;

    // Leaving with unsaved changes asks first (closing the tab, or any link on the page).
    useEffect(() => {
        if (!dirty) return undefined;
        const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
        const onLink = (e) => {
            const a = e.target.closest?.('a[href]');
            if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || a.origin !== window.location.origin) return;
            e.preventDefault(); e.stopPropagation();
            showConfirm({ title: 'Leave without saving?', message: 'What you changed on this page will be lost.', confirmText: 'Leave', cancelText: 'Stay', onConfirm: () => router.push(a.pathname + a.search) });
        };
        window.addEventListener('beforeunload', warn);
        document.addEventListener('click', onLink, true);
        return () => { window.removeEventListener('beforeunload', warn); document.removeEventListener('click', onLink, true); };
    }, [dirty, router, showConfirm]);

    const status = drafts ? pub?.status || 'Published' : 'Published';
    const press = (asDraft) => {
        const draft = asDraft || status === 'Draft';
        const missing = need.filter(([, , empty], i) => empty && (!draft || i === 0));
        if (missing.length) {
            setAttempted(true);
            const el = document.getElementById(missing[0][0]);
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            (el?.matches?.('input,textarea') ? el : null)?.focus({ preventScroll: true });
            return;
        }
        onSave(asDraft ? { status: 'Draft', publishAt: '' } : pub);
    };
    const missing = need.filter(([, , empty]) => empty).map(([, name]) => name);
    const hint = waiting || (missing.length && status !== 'Draft' ? `Still needed: ${missing.join(', ')}` : dirty ? 'Not saved yet' : '');
    const on = notify?.on && status !== 'Draft';
    const label = busy ? (progress > 0 && progress < 100 ? `Saving ${Math.round(progress)}%` : 'Saving')
        : status === 'Draft' ? 'Save draft'
            : status === 'Scheduled' ? 'Schedule'
                : isFirstTime(item) ? (on ? 'Publish and notify' : 'Publish') : on ? 'Save and notify' : 'Save changes';
    const canDraft = drafts && status !== 'Draft' && (isNew || item?.status === 'Draft');
    const buttons = (
        <>
            {canDraft && (
                <button type="button" onClick={() => press(true)} disabled={busy || !!waiting}
                    className="ui-press h-12 shrink-0 rounded-full bg-[#F8F6F2] px-5 text-[13.5px] font-bold text-[#432e16] hover:bg-[#d17600]/10 disabled:opacity-50 lg:bg-white">Save draft</button>
            )}
            <button type="button" onClick={() => press(false)} disabled={busy || !!waiting}
                className="ui-press inline-flex h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#d17600] px-6 text-[13.5px] font-bold text-white transition-colors hover:bg-[#432e16] disabled:opacity-50 lg:flex-none">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : on && status === 'Published' ? <Send className="h-4 w-4" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}{label}
            </button>
        </>
    );

    return (
        <Attempt.Provider value={attempted}>
            <div className="mx-auto max-w-6xl pb-32 font-lato lg:pb-10">
                <div className="z-30 -mx-4 mb-4 flex items-center gap-3 px-4 lg:sticky lg:top-0 lg:-mx-8 lg:mb-6 lg:bg-[#F8F6F2]/95 lg:px-8 lg:py-4">
                    <a href={back} onClick={(e) => { if (!e.defaultPrevented) { e.preventDefault(); router.push(back); } }} aria-label="Back to the list"
                        className="ui-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#432e16] hover:text-[#d17600]"><ArrowLeft className="h-5 w-5" /></a>
                    <div className="min-w-0 flex-1">
                        <h1 className="truncate font-agency text-[24px] leading-tight text-[#432e16] lg:text-[30px]">{title}</h1>
                        {subtitle && <p className="truncate text-[12.5px] text-gray-500">{subtitle}</p>}
                    </div>
                    {item && <VersionHistory path={`${col}/${item.id}`} />}
                    <div className="hidden items-center gap-2.5 lg:flex">
                        {hint && <p role="status" className="max-w-[230px] text-right text-[12px] leading-snug text-gray-500">{hint}</p>}
                        {buttons}
                    </div>
                </div>

                <fieldset disabled={busy} className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
                    <div className="min-w-0 space-y-4">{children}</div>
                    <div className="min-w-0 space-y-4">{side}</div>
                </fieldset>

                <div className="fixed inset-x-0 bottom-0 z-30 rounded-t-[22px] bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-12px_rgba(67,46,22,.25)] lg:hidden">
                    {hint && <p role="status" className="mb-2 truncate text-center text-[12px] text-gray-500">{hint}</p>}
                    <div className="flex gap-2.5">{buttons}</div>
                </div>
            </div>
        </Attempt.Provider>
    );
}

/** A white section of the page. */
export function Section({ title, hint, icon: Icon, children, id, className = '' }) {
    return (
        <section id={id} className={`rounded-[22px] bg-white p-4 md:p-6 ${className}`}>
            {title && (
                <div className="mb-4 flex items-center gap-2.5">
                    {Icon && <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#d17600]/10 text-[#d17600]"><Icon className="h-4 w-4" aria-hidden="true" /></span>}
                    <div className="min-w-0"><h2 className="font-agency text-[19px] leading-tight text-[#432e16]">{title}</h2>{hint && <p className="text-[12px] text-gray-500">{hint}</p>}</div>
                </div>
            )}
            <div className="space-y-4">{children}</div>
        </section>
    );
}

// ------------------------------------------------------------------ fields ----------
/** Label above a field, with a hint or an error below. */
export function Field({ id, label, required, note, hint, error, warning, count, max, children, dir }) {
    return (
        <div className="min-w-0" dir={dir}>
            {label && (
                <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <label htmlFor={id} className={`text-[13px] font-bold text-[#432e16] ${dir === 'rtl' ? 'font-tajawal' : ''}`}>{label}{required && <span className="text-[#d17600]"> *</span>}{note && <span className="ml-1 font-normal text-gray-500">{note}</span>}</label>
                    {max && count > max * 0.7 && <span className="text-[11px] tabular-nums text-gray-400">{count}/{max}</span>}
                </div>
            )}
            {children}
            {error ? <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-[12px] font-bold text-red-600"><AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{error}</p>
                : warning ? <p role="status" className="mt-1.5 flex items-center gap-1.5 text-[12px] font-bold text-[#a35c00]"><AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{warning}</p>
                    : hint ? <p className="mt-1.5 text-[12px] text-gray-500">{hint}</p> : null}
        </div>
    );
}

/** One line or several (rows). Arabic text turns right to left by itself. onChange receives the text. */
export function TextField({ id, label, value, onChange, required, note, hint, warning, error, rows, max, placeholder, big, icon: Icon, dir, type = 'text', inputMode }) {
    const attempted = useContext(Attempt);
    const text = value ?? '';
    const empty = required && !String(text).trim();
    const rtl = dir ? dir === 'rtl' : isArabic(String(text));
    const bad = error || (attempted && empty ? 'Please fill this in.' : '');
    const cls = `${control} ${bad ? 'border-red-400' : 'border-gray-200'} ${Icon && !rows ? 'pl-10' : ''} ${big ? 'text-[16px] font-bold' : ''} ${rtl ? (rows ? 'font-arabic text-[17px] leading-[1.8]' : 'font-tajawal') : ''}`;
    const common = { id, value: text, placeholder, maxLength: max, dir: rtl ? 'rtl' : 'ltr', lang: rtl ? 'ar' : undefined, 'aria-invalid': !!bad, 'aria-required': required, onChange: (e) => onChange(e.target.value) };
    return (
        <Field id={id} label={label} required={required} note={note} hint={hint} warning={warning} error={bad} count={String(text).length} max={max} dir={dir}>
            {rows ? <textarea rows={rows} {...common} className={`${cls} resize-y py-3 leading-relaxed`} />
                : <div className="relative">{Icon && <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#d17600]" aria-hidden="true" />}<input type={type} inputMode={inputMode} {...common} className={`${cls} h-12`} /></div>}
        </Field>
    );
}

export function SelectField({ id, label, value, onChange, options, placeholder, icon, hint, required, note, dir }) {
    return <Field id={id} label={label} required={required} note={note} hint={hint} dir={dir}><CustomSelect id={id} ariaLabel={typeof label === 'string' ? label : undefined} options={options} value={value} onChange={onChange} placeholder={placeholder} icon={icon} dir={dir} /></Field>;
}

export const DateField = ({ label, value, onChange, required, dir }) => <Field label={label} required={required} dir={dir}><CustomDatePicker value={value} onChange={onChange} dir={dir} /></Field>;

/** A few choices side by side (language, status). options: ['A'] or [{ value, label, icon }]. */
export function Choices({ label, value, onChange, options, hint }) {
    const list = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
    return (
        <Field label={label} hint={hint}>
            <div role="radiogroup" aria-label={label} className="grid gap-1 rounded-2xl bg-[#F8F6F2] p-1" style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))` }}>
                {list.map(({ value: v, label: text, icon: Icon }) => (
                    <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
                        className={`flex h-10 items-center justify-center gap-1.5 rounded-xl px-1 text-[13px] font-bold transition-colors ${value === v ? 'bg-white text-[#432e16] shadow-sm' : 'text-gray-500 hover:text-[#432e16]'}`}>
                        {Icon && <Icon className={`h-4 w-4 shrink-0 ${value === v ? 'text-[#d17600]' : ''}`} aria-hidden="true" />}<span className="truncate">{text}</span>
                    </button>
                ))}
            </div>
        </Field>
    );
}
export const LanguageField = (props) => <Choices label="Language" options={LANGUAGES} {...props} />;

/**
 * Which series / playlist / show / collection an item belongs to, in the chosen language.
 * A new one can be created here without leaving the page.
 */
export function GroupField({ col, noun, label, value, onChange, language, extra = {} }) {
    const { showError } = useModal();
    const [groups, setGroups] = useItems(col);
    const [name, setName] = useState(null); // null: closed
    const [busy, setBusy] = useState(false);
    const list = groups.filter((g) => g.category === language || g.title === value);
    const create = async () => {
        const title = (name || '').trim();
        if (!title || busy) return;
        const same = groups.find((g) => g.title === title);
        if (same) { if (same.category !== language) { showError({ title: 'That name is taken', message: `There is already a ${noun} with this name in ${same.category}.` }); return; } onChange(title); setName(null); return; }
        setBusy(true);
        try {
            const data = { title, description: '', category: language, cover: NO_COVER, status: 'Active', ...extra };
            const { id } = await addDoc(collection(db, col), data);
            setGroups((g) => [{ id, ...data }, ...g]); onChange(title); setName(null);
        } catch (e) { showError({ title: 'Not created', message: e.message }); } finally { setBusy(false); }
    };
    return (
        <Field id={`${col}-pick`} label={label} note="(optional)">
            <CustomSelect id={`${col}-pick`} ariaLabel={label} value={value} onChange={onChange} placeholder={`No ${noun}`}
                options={[{ value: '', label: `No ${noun}` }, ...list.map((g) => ({ value: g.title, label: g.title }))]} />
            {name === null
                ? <button type="button" onClick={() => setName('')} className="mt-2 inline-flex h-9 items-center gap-1.5 text-[12.5px] font-bold text-[#d17600] hover:text-[#432e16]"><Plus className="h-4 w-4" aria-hidden="true" /> New {noun}</button>
                : (
                    <div className="mt-2 flex gap-2">
                        <input autoFocus aria-label={`Name of the new ${noun}`} value={name} maxLength={160} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } if (e.key === 'Escape') setName(null); }}
                            placeholder={`Name of the new ${noun}`} dir={isArabic(name) ? 'rtl' : 'ltr'} className={`${control} h-11 min-w-0 flex-1 border-gray-200`} />
                        <button type="button" onClick={create} disabled={!name.trim() || busy} className="ui-press h-11 rounded-full bg-[#432e16] px-4 text-[12.5px] font-bold text-white hover:bg-[#d17600] disabled:opacity-40">{busy ? 'Adding' : 'Add'}</button>
                        <button type="button" onClick={() => setName(null)} aria-label="Cancel" className="ui-press flex h-11 w-9 shrink-0 items-center justify-center text-gray-400 hover:text-[#432e16]"><X className="h-4 w-4" /></button>
                    </div>
                )}
        </Field>
    );
}

// ------------------------------------------------------------------- files ----------
/** A local file's address for previews, cleaned up afterwards. */
export function useFileUrl(file) {
    const [url, setUrl] = useState('');
    useEffect(() => {
        if (!file) { setUrl(''); return undefined; }
        const u = URL.createObjectURL(file);
        setUrl(u);
        return () => URL.revokeObjectURL(u);
    }, [file]);
    return url;
}

/** Tap or drop area for files. onFiles(File[]) */
export function DropZone({ id, icon: Icon = UploadCloud, title, hint, accept, multiple, onFiles, busy, error, compact, className = '' }) {
    const [over, setOver] = useState(false);
    const take = (list) => { const files = Array.from(list || []); if (files.length) onFiles(multiple ? files : files.slice(0, 1)); };
    return (
        <label id={id} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed px-4 text-center transition-colors focus-within:border-[#d17600] ${compact ? 'py-5' : 'py-9'} ${over ? 'border-[#d17600] bg-[#d17600]/5' : error ? 'border-red-300 bg-red-50/40' : 'border-[#e6dccf] bg-[#FCFBF9] hover:border-[#d17600]/60'} ${busy ? 'pointer-events-none opacity-60' : ''} ${className}`}>
            <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-full bg-[#d17600]/10 text-[#d17600]">{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Icon className="h-5 w-5" aria-hidden="true" />}</span>
            <span className="text-[14px] font-bold text-[#432e16]">{title}</span>
            {hint && <span className="text-[12px] text-gray-500">{hint}</span>}
            <input type="file" accept={accept} multiple={multiple} className="sr-only" onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
        </label>
    );
}

/** One document or audio file: choose, see it, replace it. current: { name, size } */
export function FileField({ id, label, required, note, current, onPick, onRemove, accept, title, hint, icon, busy, children, removeLabel = 'Remove' }) {
    const attempted = useContext(Attempt);
    const bad = attempted && required && !current;
    return (
        <Field label={label} required={required} note={note} error={bad ? 'Please choose a file.' : ''}>
            {current ? (
                <div id={id} className="rounded-2xl bg-[#F8F6F2] p-3">
                    <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#d17600]">{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileCheck2 className="h-5 w-5" aria-hidden="true" />}</span>
                        <div className="min-w-0 flex-1"><p className="truncate text-[13.5px] font-bold text-[#432e16]">{current.name}</p>{current.size && <p className="text-[12px] text-gray-500">{current.size}</p>}</div>
                        <label className="ui-press inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-bold text-[#432e16] focus-within:ring-2 focus-within:ring-[#d17600]/40 hover:text-[#d17600]">
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Change
                            <input type="file" accept={accept} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick(f); }} />
                        </label>
                        {onRemove && <button type="button" onClick={onRemove} aria-label={removeLabel} title={removeLabel} className="ui-press -ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-white hover:text-red-600"><X className="h-4 w-4" /></button>}
                    </div>
                    {children}
                </div>
            ) : <DropZone id={id} icon={icon} title={title} hint={hint} accept={accept} busy={busy} error={bad} onFiles={([f]) => onPick(f)} />}
        </Field>
    );
}

const SHAPES = { wide: 'aspect-video', square: 'aspect-square max-w-[220px] mx-auto', book: 'aspect-[2/3] max-w-[170px] mx-auto' };
/** Cover picture. value: { url, file }. */
export function CoverField({ id = 'cover', label, value, onChange, shape = 'wide', required, note, hint, taken = '', busy }) { // taken: the picture used when none is chosen
    const attempted = useContext(Attempt);
    const { showError } = useModal();
    const local = useFileUrl(value.file);
    const shown = value.file ? local : value.url && value.url !== NO_COVER ? value.url : taken;
    const automatic = !!taken && shown === taken;
    const bad = attempted && required && !shown;
    const pick = (file) => {
        const problem = checkFile(file, { types: IMAGE_TYPES, maxMB: 15 });
        if (problem) showError({ title: 'Choose another picture', message: problem }); else onChange({ ...value, file });
    };
    return (
        <Field label={label} required={required} note={note} hint={shown ? '' : hint} error={bad ? 'Please choose a picture.' : ''}>
            {shown ? (
                <div id={id} className={`relative overflow-hidden rounded-2xl bg-[#F8F6F2] ${SHAPES[shape]}`}>
                    <Image src={shown} alt="Cover preview" fill sizes="340px" unoptimized={shown.startsWith('blob:')} className="object-cover" />
                    {automatic && <span className="absolute left-2 top-2 rounded-full bg-[#2b1d0d]/80 px-2.5 py-1 text-[11px] font-bold text-white">From the video</span>}
                    <div className="absolute inset-x-2 bottom-2 flex justify-end gap-1.5">
                        <label className="ui-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white/95 px-3 text-[12px] font-bold text-[#432e16] shadow focus-within:ring-2 focus-within:ring-[#d17600] hover:text-[#d17600]">
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Change<input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) pick(f); }} />
                        </label>
                        {!automatic && <button type="button" onClick={() => onChange({ url: '', file: null })} aria-label="Remove the picture" className="ui-press flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-gray-500 shadow hover:text-red-600"><X className="h-4 w-4" /></button>}
                    </div>
                </div>
            ) : busy ? <div id={id} role="status" className={`flex flex-col items-center justify-center gap-2 rounded-2xl bg-[#F8F6F2] text-[12px] text-gray-500 ${SHAPES[shape]}`}><Loader2 className="h-5 w-5 animate-spin text-[#d17600]" aria-hidden="true" />Taking a picture from the video</div>
            : <DropZone id={id} icon={ImagePlus} title="Choose a picture" accept="image/*" compact error={bad} onFiles={([f]) => pick(f)} />}
        </Field>
    );
}

// ------------------------------------------------------------------ notify ----------
/** Turn a switch on or off. */
export function Switch({ checked, onChange, disabled, label }) {
    return (
        <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
            className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d17600]/50 disabled:opacity-40 ${checked ? 'bg-[#d17600]' : 'bg-gray-300'}`}>
            <span className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
        </button>
    );
}

/** The state behind <NotifyField>. The wording follows the title until the admin changes it. */
export function useNotify({ kind, title, body, item, on = true }) {
    const planned = item?.notifyOnPublish || null;
    const [state, setState] = useState({ on: item?.status === 'Scheduled' ? !!planned : isFirstTime(item) && !item?.notifiedAt && on, title: planned?.title ?? null, body: planned?.body ?? null });
    return {
        on: state.on, title: (state.title ?? notifyTitle(kind, title)).trim() || notifyTitle(kind, title), body: state.body ?? notifyBody(body),
        raw: state, set: (patch) => setState((s) => ({ ...s, ...patch })), at: item?.notifiedAt, isNew: isFirstTime(item), hasTitle: !!(title || '').trim(),
    };
}

/** "Notify app users": every notification goes to everyone who uses the app. */
export function NotifyField({ value, status = 'Published', image }) {
    const [editing, setEditing] = useState(false);
    const draft = status === 'Draft';
    const on = value.on && !draft;
    const when = draft ? 'Not for drafts. You can notify when you publish.' : status === 'Scheduled' ? 'Sent to everyone when it goes live.' : `Sent to everyone as soon as you ${value.isNew ? 'publish' : 'save'}.`;
    return (
        <section className={`rounded-[22px] p-4 transition-colors md:p-5 ${on ? 'bg-[#432e16] text-white' : 'bg-white text-[#432e16]'}`}>
            <div className="flex items-center gap-3">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${on ? 'bg-white/10 text-[#f0a64a]' : 'bg-[#d17600]/10 text-[#d17600]'}`}><BellRing className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div className="min-w-0 flex-1"><h2 className="font-agency text-[19px] leading-tight">Notify app users</h2><p className={`text-[12px] leading-snug ${on ? 'text-white/70' : 'text-gray-500'}`}>{when}</p></div>
                <Switch checked={on} disabled={draft} onChange={(v) => value.set({ on: v })} label="Notify app users" />
            </div>
            {value.at && <p className={`mt-3 text-[12px] ${on ? 'text-[#f0a64a]' : 'text-gray-500'}`}>Users were last notified on {fmtDate(value.at, true)}.{on ? ' They will get another notification.' : ''}</p>}
            {on && (editing ? (
                <div className="mt-4 space-y-3 rounded-2xl bg-white p-3 text-[#432e16]">
                    <TextField id="notify-title" label="Title" max={LIMITS.title} value={value.raw.title ?? value.title} onChange={(v) => value.set({ title: v })} />
                    <TextField id="notify-body" label="Message" rows={3} max={LIMITS.body} value={value.body} onChange={(v) => value.set({ body: v })} />
                    <div className="flex justify-between"><button type="button" onClick={() => { value.set({ title: null, body: null }); setEditing(false); }} className="h-9 text-[12.5px] font-bold text-gray-500 hover:text-[#432e16]">Use the ready-made text</button>
                        <button type="button" onClick={() => setEditing(false)} className="h-9 text-[12.5px] font-bold text-[#d17600]">Done</button></div>
                </div>
            ) : (
                <button type="button" onClick={() => setEditing(true)} aria-label="Change the notification text" className="mt-4 block w-full rounded-2xl bg-white p-3 text-left text-[#432e16]">
                    <span className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#d17600] text-white"><LionHead centred className="h-5 w-auto" /></span>
                        <span className="min-w-0 flex-1" dir={isArabic(value.title) ? 'rtl' : 'ltr'}>
                            <span className="block text-[11px] text-gray-500" dir="ltr">Al-Asad · now</span>
                            <span className={`block text-[13px] font-bold leading-snug ${isArabic(value.title) ? 'font-tajawal' : ''}`}>{value.hasTitle || value.raw.title ? value.title : 'The title appears here'}</span>
                            {value.body && <span className={`line-clamp-2 text-[12px] text-gray-600 ${isArabic(value.body) ? 'font-tajawal' : ''}`}>{value.body}</span>}
                        </span>
                        {image && image !== NO_COVER && <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-[#F8F6F2]"><Image src={image} alt="" fill sizes="44px" unoptimized={image.startsWith('blob:')} className="object-cover" /></span>}
                    </span>
                    <span className="mt-2 block text-center text-[12px] font-bold text-[#d17600]">Tap to change the text</span>
                </button>
            ))}
        </section>
    );
}

/** The picture the notification shows, for its preview. */
export function useCoverPreview(cover) { const local = useFileUrl(cover.file); return cover.file ? local : cover.url; }

/** Handy state for simple forms: [values, set('name')(value), patch]. */
export function useForm(initial) {
    const [form, setForm] = useState(initial);
    const patch = useCallback((p) => setForm((f) => ({ ...f, ...(typeof p === 'function' ? p(f) : p) })), []);
    const setters = useRef({});
    const set = useCallback((k) => (setters.current[k] ||= (v) => patch({ [k]: v })), [patch]);
    return [form, set, patch];
}

/** Only the named fields of an item, with defaults for the missing ones. */
export const pick = (item, defaults) => Object.fromEntries(Object.entries(defaults).map(([k, d]) => [k, item?.[k] ?? d]));
/** Draft / Published / Scheduled of an item. New items start as Published. */
export const usePub = (item) => useState(() => (item ? { status: ['Draft', 'Scheduled'].includes(item.status) ? item.status : 'Published', publishAt: toLocalInput(item.publishAt) } : { status: 'Published', publishAt: '' }));
