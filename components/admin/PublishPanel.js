"use client";

import CustomDatePicker from '@/components/CustomDatePicker';
import CustomTimePicker from '@/components/CustomTimePicker';
import { CalendarClock, EyeOff, Globe } from 'lucide-react';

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
    { value: 'Published', label: 'Now', icon: Globe, text: 'Everyone can see it.' },
    { value: 'Scheduled', label: 'Later', icon: CalendarClock, text: 'It goes live by itself at the time you choose.' },
    { value: 'Draft', label: 'Draft', icon: EyeOff, text: 'Only administrators can see it.' },
];

/** When an item goes live: now, later (date and time) or not yet. */
export default function PublishPanel({ value, onChange }) {
    const status = value?.status || 'Published';
    const [datePart = '', timePart = ''] = (value?.publishAt || '').split('T');
    const set = (patch) => onChange({ status, publishAt: value?.publishAt || '', ...patch });
    const setWhen = (d, t) => set({ publishAt: d ? `${d}T${t || '09:00'}` : '' });

    return (
        <section className="rounded-[22px] bg-white p-4 md:p-5">
            <h2 className="mb-3 font-agency text-[19px] leading-tight text-[#432e16]">Publish</h2>
            <div role="radiogroup" aria-label="Publish" className="grid grid-cols-3 gap-1 rounded-2xl bg-[#F8F6F2] p-1">
                {OPTIONS.map(({ value: v, label, icon: Icon }) => (
                    <button key={v} type="button" role="radio" aria-checked={status === v} onClick={() => set({ status: v, publishAt: v === 'Scheduled' ? (value?.publishAt || '') : '' })}
                        className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-[13px] font-bold transition-colors ${status === v ? 'bg-white text-[#432e16] shadow-sm' : 'text-gray-500 hover:text-[#432e16]'}`}>
                        <Icon className={`h-4 w-4 ${status === v ? 'text-[#d17600]' : ''}`} aria-hidden="true" />{label}
                    </button>
                ))}
            </div>
            <p className="mt-2 text-[12px] text-gray-500">{OPTIONS.find((o) => o.value === status)?.text}</p>
            {status === 'Scheduled' && (
                <div className="mt-3 grid grid-cols-1 gap-3">
                    <div><p className="mb-1.5 text-[13px] font-bold text-[#432e16]">Date</p><CustomDatePicker value={datePart} onChange={(d) => setWhen(d, timePart)} /></div>
                    <div><p className="mb-1.5 text-[13px] font-bold text-[#432e16]">Time</p><CustomTimePicker value={timePart} onChange={(t) => setWhen(datePart || new Date().toISOString().slice(0, 10), t)} /></div>
                </div>
            )}
        </section>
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
