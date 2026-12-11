"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Clock, ChevronDown } from 'lucide-react';

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const pad = (n) => String(n).padStart(2, '0');

function parse(value) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(value || '');
    if (!m) return { h12: 10, min: 0, pm: false, valid: false };
    const h = Number(m[1]);
    return { h12: h % 12 === 0 ? 12 : h % 12, min: Number(m[2]), pm: h >= 12, valid: true };
}
function build(h12, min, pm) {
    const h24 = (h12 % 12) + (pm ? 12 : 0);
    return `${pad(h24)}:${pad(min)}`;
}

/** Brand time picker. value / onChange use 24-hour "HH:MM". */
export default function CustomTimePicker({ label, value, onChange, className = '', id }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    const t = parse(value);

    useEffect(() => {
        const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
        const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('pointerdown', close);
        document.addEventListener('keydown', esc);
        return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
    }, []);

    const set = (patch) => onChange(build(patch.h12 ?? t.h12, patch.min ?? t.min, patch.pm ?? t.pm));
    const display = t.valid ? `${t.h12}:${pad(t.min)} ${t.pm ? 'PM' : 'AM'}` : 'Select time';
    const cell = (active) => `rounded-lg px-2 py-1.5 text-sm text-center ${active ? 'bg-brand-gold text-white font-bold' : 'text-gray-600 hover:bg-brand-sand/50'}`;

    return (
        <div className={`relative ${className}`} ref={ref}>
            {label && <label htmlFor={id} className="block text-xs font-bold text-gray-500 uppercase mb-2">{label}</label>}
            <button id={id} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}
                className={`w-full px-3 py-3 bg-white border rounded-xl text-sm flex justify-between items-center gap-2 outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/40 ${open ? 'ring-2 ring-brand-gold/20 border-brand-gold' : 'border-gray-200 hover:border-brand-gold/50'}`}>
                <span className="flex items-center gap-2"><Clock className="w-4 h-4 text-brand-gold" aria-hidden="true" /><span className={t.valid ? 'text-gray-900 font-medium' : 'text-gray-400'}>{display}</span></span>
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {open && (
                <div role="dialog" aria-label="Choose a time" className="absolute z-[60] mt-2 w-64 rounded-xl border border-gray-100 bg-white p-3 shadow-xl">
                    <div className="grid grid-cols-3 gap-2">
                        <div>
                            <p className="mb-1 text-center text-[10px] font-bold uppercase text-gray-400">Hour</p>
                            <div className="max-h-44 space-y-0.5 overflow-y-auto overscroll-contain">{HOURS.map((h) => <button key={h} type="button" onClick={() => set({ h12: h })} className={`block w-full ${cell(t.h12 === h && t.valid)}`}>{h}</button>)}</div>
                        </div>
                        <div>
                            <p className="mb-1 text-center text-[10px] font-bold uppercase text-gray-400">Min</p>
                            <div className="max-h-44 space-y-0.5 overflow-y-auto overscroll-contain">{MINUTES.map((m) => <button key={m} type="button" onClick={() => set({ min: m })} className={`block w-full ${cell(t.min === m && t.valid)}`}>{pad(m)}</button>)}</div>
                        </div>
                        <div>
                            <p className="mb-1 text-center text-[10px] font-bold uppercase text-gray-400">AM/PM</p>
                            <div className="space-y-0.5">{['AM', 'PM'].map((p) => <button key={p} type="button" onClick={() => set({ pm: p === 'PM' })} className={`block w-full ${cell(t.valid && t.pm === (p === 'PM'))}`}>{p}</button>)}</div>
                        </div>
                    </div>
                    <button type="button" onClick={() => setOpen(false)} className="mt-3 w-full rounded-lg bg-brand-brown-dark py-2 text-xs font-bold text-white hover:bg-brand-gold">Done</button>
                </div>
            )}
        </div>
    );
}
