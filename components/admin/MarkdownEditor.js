"use client";

import { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Bold, Italic, Heading2, Quote, List, ListOrdered, Link as LinkIcon, Eye, Pencil } from 'lucide-react';

/**
 * A friendly formatting editor for non-technical writers. The stored text is still
 * Markdown (what the public pages already render), but nobody needs to know the syntax:
 * select text and press a button, then use Preview to see how it will look.
 */
export default function MarkdownEditor({ value, onChange, rows = 15, placeholder, isRTL = false, id = 'body-editor', label = 'Content' }) {
    const ref = useRef(null);
    const [preview, setPreview] = useState(false);

    const apply = (before, after = '', placeholderText = 'text', block = false) => {
        const el = ref.current;
        if (!el) return;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const selected = value.slice(start, end) || placeholderText;
        let prefix = before;
        if (block && start > 0 && value[start - 1] !== '\n') prefix = `\n${before}`;
        const next = `${value.slice(0, start)}${prefix}${selected}${after}${value.slice(end)}`;
        onChange(next);
        requestAnimationFrame(() => {
            el.focus();
            const from = start + prefix.length;
            el.setSelectionRange(from, from + selected.length);
        });
    };

    const [linkOpen, setLinkOpen] = useState(false);
    const [linkUrl, setLinkUrl] = useState('');
    const [linkError, setLinkError] = useState('');
    const link = () => { setLinkUrl(''); setLinkError(''); setLinkOpen(true); };
    const insertLink = (e) => {
        e.preventDefault();
        if (!/^https?:\/\/\S+$/i.test(linkUrl.trim())) { setLinkError('The address must start with https://'); return; }
        apply('[', `](${linkUrl.trim()})`, 'link text');
        setLinkOpen(false);
    };

    const TOOLS = [
        { id: 'bold', label: 'Bold', icon: Bold },
        { id: 'italic', label: 'Italic', icon: Italic },
        { id: 'heading', label: 'Heading', icon: Heading2 },
        { id: 'quote', label: 'Quote', icon: Quote },
        { id: 'bullets', label: 'Bullet list', icon: List },
        { id: 'numbers', label: 'Numbered list', icon: ListOrdered },
        { id: 'link', label: 'Link', icon: LinkIcon },
    ];
    const runTool = (id) => {
        if (id === 'bold') apply('**', '**', 'bold text');
        else if (id === 'italic') apply('*', '*', 'italic text');
        else if (id === 'heading') apply('## ', '', 'Heading', true);
        else if (id === 'quote') apply('> ', '', 'Quotation', true);
        else if (id === 'bullets') apply('- ', '', 'List item', true);
        else if (id === 'numbers') apply('1. ', '', 'List item', true);
        else if (id === 'link') link();
    };

    return (
        <div className="rounded-xl border border-gray-200 bg-gray-50 focus-within:ring-2 focus-within:ring-brand-gold/50">
            <div className="flex flex-wrap items-center gap-1 border-b border-gray-200 bg-white p-2 rounded-t-xl" role="toolbar" aria-label="Formatting">
                {TOOLS.map((t) => (
                    <button key={t.label} type="button" onClick={() => runTool(t.id)} disabled={preview} title={t.label} aria-label={t.label}
                        className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-[#432e16] disabled:opacity-30"><t.icon className="h-4 w-4" aria-hidden="true" /></button>
                ))}
                <button type="button" onClick={() => setPreview(!preview)} aria-pressed={preview}
                    className="ml-auto flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#d17600] hover:bg-[#d17600]/10">
                    {preview ? <><Pencil className="h-3.5 w-3.5" aria-hidden="true" />Edit</> : <><Eye className="h-3.5 w-3.5" aria-hidden="true" />Preview</>}
                </button>
            </div>
            {linkOpen && (
                <form onSubmit={insertLink} className="flex flex-wrap items-center gap-2 border-b border-gray-200 bg-white px-3 py-2">
                    <label htmlFor={`${id}-link`} className="sr-only">Web address</label>
                    <input id={`${id}-link`} autoFocus value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://…" className="min-w-0 flex-1 rounded-lg border border-gray-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/40" />
                    <button type="submit" className="rounded-lg bg-brand-brown-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-gold">Add link</button>
                    <button type="button" onClick={() => setLinkOpen(false)} className="rounded-lg px-3 py-1.5 text-xs font-bold text-gray-500 hover:bg-gray-100">Cancel</button>
                    {linkError && <p role="alert" className="w-full text-xs font-bold text-red-600">{linkError}</p>}
                </form>
            )}
            {preview ? (
                <div dir={isRTL ? 'rtl' : 'ltr'} className="prose prose-sm max-w-none p-4 min-h-[12rem]">
                    {value.trim() ? <ReactMarkdown>{value}</ReactMarkdown> : <p className="text-gray-400">Nothing to preview yet.</p>}
                </div>
            ) : (
                <>
                    <label htmlFor={id} className="sr-only">{label}</label>
                    <textarea id={id} ref={ref} value={value} rows={rows} placeholder={placeholder} dir={isRTL ? 'rtl' : 'ltr'}
                        onChange={(e) => onChange(e.target.value)}
                        className={`w-full bg-transparent p-4 text-base leading-relaxed focus:outline-none ${isRTL ? 'text-right font-arabic' : ''}`} />
                </>
            )}
        </div>
    );
}
