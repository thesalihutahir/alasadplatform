"use client";

import React, { useState } from 'react';
import { CalendarClock, Loader2, Trash2 } from 'lucide-react';
import { adminPut } from '@/lib/adminApi';
import { useModal } from '@/context/ModalContext';
import { Section, TextField, Switch, Choices } from '@/components/admin/editor';

const btn = 'inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-bold disabled:opacity-50';
const pad = (n) => String(n).padStart(2, '0');
// <input type="datetime-local"> works in the admin's own time; we send an exact moment.
const toLocal = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const when = (ms) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(ms));

/** Admin › Live Broadcast › Next live: the planned live the apps show as "Coming up". */
export default function LiveSchedule({ next, onSaved }) {
    const { showConfirm, showSuccess, showError } = useModal();
    const [at, setAt] = useState(next ? toLocal(next.at) : '');
    const [title, setTitle] = useState(next?.title || '');
    const [orientation, setOrientation] = useState(next?.orientation || 'landscape');
    const [notify, setNotify] = useState(!next);
    const [busy, setBusy] = useState('');

    const save = async () => {
        setBusy('save');
        try {
            const r = await adminPut('/api/admin/live/schedule', { at: new Date(at).getTime(), title, orientation, notify });
            showSuccess({ title: 'Live planned', message: `${r.notified ? 'App users were told. ' : ''}They get a reminder about 15 minutes before it starts.` });
            setNotify(false);
            onSaved?.(r.next);
        } catch (e) { showError({ title: 'Not saved', message: e.message }); }
        finally { setBusy(''); }
    };
    const clear = () => showConfirm({
        title: 'Remove the planned live?', message: 'The app stops showing "Coming up". Nobody is notified.', confirmText: 'Remove',
        onConfirm: async () => {
            try { await adminPut('/api/admin/live/schedule', { clear: true }); setAt(''); setTitle(''); setNotify(true); onSaved?.(null); }
            catch (e) { showError({ title: 'Not removed', message: e.message }); }
        },
    });

    return (
        <Section title="Next live" icon={CalendarClock}
            hint={next ? `Planned for ${when(next.at)}. The app shows it as "Coming up".` : 'Plan the next live so the app can show "Coming up" and remind people before it starts.'}>
            <div className="grid gap-4 sm:grid-cols-2">
                <TextField id="lv-next-title" label="Title" value={title} onChange={setTitle} placeholder="e.g. Tafsir, week 12" />
                <TextField id="lv-next-at" label="Date and time" type="datetime-local" value={at} onChange={setAt} hint="In your phone or computer's time." />
            </div>
            <Choices label="Shape" value={orientation} onChange={setOrientation} options={[{ value: 'landscape', label: 'Landscape' }, { value: 'portrait', label: 'Portrait' }]} />
            <div className="flex items-center gap-3 rounded-2xl bg-[#faf6f0] px-4 py-3">
                <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-bold text-[#432e16]">Tell app users now</span>
                    <span className="block text-[12px] text-gray-500">Sends a notification with the title and time. A reminder goes out about 15 minutes before either way.</span>
                </span>
                <Switch label="Tell app users now" checked={notify} onChange={setNotify} />
            </div>
            <div className="flex flex-wrap gap-3">
                <button type="button" onClick={save} disabled={busy === 'save' || !title.trim() || !at} className={`${btn} bg-[#432e16] text-white hover:bg-[#d17600]`}>
                    {busy === 'save' && <Loader2 className="h-4 w-4 animate-spin" />}{next ? 'Save changes' : 'Plan this live'}
                </button>
                {next && <button type="button" onClick={clear} className={`${btn} bg-red-50 text-red-700 hover:bg-red-100`}><Trash2 className="h-4 w-4" />Remove</button>}
            </div>
        </Section>
    );
}
