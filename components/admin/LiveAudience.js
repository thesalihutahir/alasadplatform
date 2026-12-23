"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Eye, MessageCircle, EyeOff } from 'lucide-react';
import { adminGet } from '@/lib/adminApi';

const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));
const ago = (ms) => {
    const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    return s < 60 ? `${s}s` : `${Math.round(s / 60)} min`;
};

/**
 * Public live on the Facebook Page: how many are watching now, and the latest comments.
 * Only admins see this; nothing here goes into the video or the public app.
 */
export default function LiveAudience() {
    const [viewers, setViewers] = useState(null);
    const [comments, setComments] = useState([]);
    const [note, setNote] = useState('');
    const [hidden, setHidden] = useState(false);
    const last = useRef('');
    const box = useRef(null);

    useEffect(() => {
        let stop = false; let t;
        const tick = () => adminGet(`/api/admin/live/audience${last.current ? `?after=${encodeURIComponent(last.current)}` : ''}`)
            .then((r) => {
                if (stop) return;
                setNote(r.available ? (r.note || '') : (r.note || 'Viewers and comments are not available for this live.'));
                if (typeof r.viewers === 'number') setViewers(r.viewers);
                if (r.comments?.length) {
                    last.current = r.comments[r.comments.length - 1].id;
                    setComments((c) => [...c, ...r.comments].slice(-100));
                }
            })
            .catch(() => {})
            .finally(() => { if (!stop) t = setTimeout(tick, 4000); });
        tick();
        return () => { stop = true; clearTimeout(t); };
    }, []);

    useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [comments]);

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#432e16] px-3 py-1.5 text-[13px] font-bold text-white">
                    <Eye className="h-4 w-4" />{viewers === null ? '–' : fmt(viewers)} watching on Facebook
                </span>
                <span className="inline-flex items-center gap-2 text-[13px] text-gray-600"><MessageCircle className="h-4 w-4" />{comments.length} comments</span>
                <button type="button" onClick={() => setHidden((h) => !h)} className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#faf6f0] px-3 py-1.5 text-[12px] font-bold text-[#432e16]">
                    {hidden ? <MessageCircle className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}{hidden ? 'Show comments' : 'Hide comments'}
                </button>
            </div>
            {note && <p className="rounded-2xl bg-amber-50 px-4 py-2.5 text-[12px] text-amber-800">{note}</p>}
            {!hidden && (
                <div ref={box} className="max-h-80 space-y-2 overflow-y-auto rounded-2xl bg-[#faf6f0] p-3" aria-live="polite">
                    {comments.length === 0 && <p className="px-1 py-2 text-[13px] text-gray-500">No comments yet. New ones appear here within a few seconds.</p>}
                    {comments.map((c) => (
                        <div key={c.id} className={`rounded-xl px-3 py-2 shadow-sm ${c.fromPage ? 'bg-[#fdf1e2]' : 'bg-white'}`}>
                            <p className="flex items-baseline gap-2 text-[12px]"><span className="font-bold text-[#432e16]">{c.name || 'Facebook user'}</span>{c.fromPage && <span className="rounded-full bg-[#d17600] px-2 text-[10px] font-bold uppercase text-white">Page</span>}<span className="text-gray-400">{ago(c.at)}</span></p>
                            <p className="whitespace-pre-wrap break-words text-[13px] text-gray-800" dir="auto">{c.message}</p>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
