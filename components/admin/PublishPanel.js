"use client";

import CustomSelect from '@/components/CustomSelect';
import CustomDatePicker from '@/components/CustomDatePicker';
import CustomTimePicker from '@/components/CustomTimePicker';
import { CalendarClock } from 'lucide-react';

const pad = (n) => String(n).padStart(2, '0');
// The publish time is kept as "YYYY-MM-DDTHH:mm" in the browser's local time; we store an exact instant.
export function toLocalInput(value) {
    if (!value) return '';
    const ms = typeof value.toMillis === 'function' ? value.toMillis() : (value.seconds ? value.seconds * 1000 : new Date(value).getTime());
    if (!Number.isFinite(ms)) return '';
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const OPTIONS = [
    { value: 'Published', label: 'Published (visible now)' },
    { value: 'Draft', label: 'Draft (hidden from the public)' },
    { value: 'Scheduled', label: 'Scheduled (publish later)' },
];

/**
 * Publishing control: Draft / Published / Scheduled (+ date & time), built from the
 * brand dropdown, calendar and time picker (no browser-native widgets).
 */
export default function PublishPanel({ value, onChange, disabled = false, bare = false }) {
    const status = value?.status || 'Published';
    const [datePart = '', timePart = ''] = (value?.publishAt || '').split('T');
    const set = (patch) => onChange({ status, publishAt: value?.publishAt || '', ...patch });
    const setWhen = (d, t) => set({ publishAt: d ? `${d}T${t || '09:00'}` : '' });

    return (
        <fieldset disabled={disabled} className={bare ? 'rounded-xl border border-gray-100 bg-gray-50 p-4' : 'rounded-2xl border border-gray-100 bg-white p-5 shadow-sm'}>
            <legend className="px-1 text-xs font-bold uppercase tracking-wider text-[#432e16]">Publishing</legend>
            <CustomSelect label="Visibility" options={OPTIONS} value={status} onChange={(v) => set({ status: v, publishAt: v === 'Scheduled' ? (value?.publishAt || '') : '' })} />
            {status === 'Scheduled' && (
                <div className="mt-3 space-y-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-gray-500"><CalendarClock className="h-3.5 w-3.5" aria-hidden="true" /> Publish on (your local time)</p>
                    <CustomDatePicker label="Date" value={datePart} onChange={(d) => setWhen(d, timePart)} />
                    <CustomTimePicker label="Time" value={timePart} onChange={(t) => setWhen(datePart || new Date().toISOString().slice(0, 10), t)} />
                    <p className="text-[11px] text-gray-400">The item goes live automatically at this time.</p>
                </div>
            )}
        </fieldset>
    );
}

/** Fields to merge into the save payload. */
export function publishFields(value) {
    const status = value?.status || 'Published';
    if (status === 'Scheduled') {
        const ms = new Date(value.publishAt).getTime();
        return { status, publishAt: Number.isFinite(ms) ? new Date(ms) : null };
    }
    return { status };
}
