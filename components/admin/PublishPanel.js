"use client";

import { CalendarClock } from 'lucide-react';

const pad = (n) => String(n).padStart(2, '0');
// <input type="datetime-local"> works in the browser's local time; we store an exact instant.
export function toLocalInput(value) {
    if (!value) return '';
    const ms = typeof value.toMillis === 'function' ? value.toMillis() : (value.seconds ? value.seconds * 1000 : new Date(value).getTime());
    if (!Number.isFinite(ms)) return '';
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Publishing control: Draft / Published / Scheduled (+ date & time).
 * value = { status, publishAt }  ->  onChange({ status, publishAt })
 * `publishAt` is a datetime-local string while editing; use publishAtForSave() when saving.
 */
export default function PublishPanel({ value, onChange, disabled = false, bare = false }) {
    const status = value?.status || 'Published';
    const set = (patch) => onChange({ status, publishAt: value?.publishAt || '', ...patch });
    return (
        <fieldset disabled={disabled} className={bare ? 'rounded-xl border border-gray-100 bg-gray-50 p-4' : 'rounded-2xl border border-gray-100 bg-white p-5 shadow-sm'}>
            <legend className="px-1 text-xs font-bold uppercase tracking-wider text-[#432e16]">Publishing</legend>
            <label htmlFor="publish-status" className="mb-1 block text-xs font-bold text-gray-500">Visibility</label>
            <select id="publish-status" value={status} onChange={(e) => set({ status: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#d17600]/40">
                <option value="Published">Published (visible now)</option>
                <option value="Draft">Draft (hidden from the public)</option>
                <option value="Scheduled">Scheduled (publish later)</option>
            </select>
            {status === 'Scheduled' && (
                <div className="mt-3">
                    <label htmlFor="publish-at" className="mb-1 flex items-center gap-1.5 text-xs font-bold text-gray-500"><CalendarClock className="h-3.5 w-3.5" aria-hidden="true" /> Publish on (your local time)</label>
                    <input id="publish-at" type="datetime-local" required value={value?.publishAt || ''} onChange={(e) => set({ publishAt: e.target.value })}
                        className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#d17600]/40" />
                    <p className="mt-1 text-[11px] text-gray-400">The item goes live automatically at this time.</p>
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
