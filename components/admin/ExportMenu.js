"use client";

import { useEffect, useRef, useState } from 'react';
import { Download, FileText, Table, Loader2, ChevronDown } from 'lucide-react';

/**
 * "Export" button with a brand dropdown offering CSV and PDF.
 * onExport(format) is called with "csv" or "pdf" and may be async.
 */
export default function ExportMenu({ onExport, disabled = false, label = 'Export', className = '', variant = 'light' }) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState('');
    const ref = useRef(null);

    useEffect(() => {
        const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
        const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('pointerdown', close);
        document.addEventListener('keydown', esc);
        return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
    }, []);

    const run = async (format) => {
        setOpen(false);
        setBusy(format);
        try { await onExport(format); } finally { setBusy(''); }
    };

    const tone = variant === 'dark'
        ? 'bg-brand-brown-dark text-white hover:bg-brand-gold border-transparent'
        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50';

    return (
        <div className={`relative ${className}`} ref={ref}>
            <button type="button" disabled={disabled || !!busy} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}
                className={`flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold disabled:opacity-40 ${tone}`}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
                {busy ? 'Preparing…' : label}
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {open && (
                <div role="menu" className="absolute right-0 z-[60] mt-2 w-44 overflow-hidden rounded-xl border border-gray-100 bg-white py-1 shadow-xl">
                    <button role="menuitem" onClick={() => run('pdf')} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-brand-sand/40"><FileText className="h-4 w-4 text-red-500" aria-hidden="true" />PDF document</button>
                    <button role="menuitem" onClick={() => run('csv')} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-brand-sand/40"><Table className="h-4 w-4 text-green-600" aria-hidden="true" />CSV spreadsheet</button>
                </div>
            )}
        </div>
    );
}
