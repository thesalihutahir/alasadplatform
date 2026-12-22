"use client";

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Mail, Handshake, Users, Heart, Activity, X, CheckCheck, ChevronRight, Loader2 } from 'lucide-react';
import Overlay from '@/components/admin/Overlay';
import ActivityDetails from '@/components/admin/ActivityDetails';
import { useAuth } from '@/context/AuthContext';
import { loadAdminNotifications, getSeenAt, markAllSeen } from '@/lib/adminNotifications';

const ICONS = {
    message: { icon: Mail, cls: 'bg-blue-50 text-blue-600' },
    partner: { icon: Handshake, cls: 'bg-amber-50 text-amber-700' },
    volunteer: { icon: Users, cls: 'bg-emerald-50 text-emerald-600' },
    donation: { icon: Heart, cls: 'bg-[#d17600]/10 text-[#d17600]' },
    activity: { icon: Activity, cls: 'bg-gray-100 text-gray-500' },
};
const REFRESH_MS = 2 * 60 * 1000;

function ago(ms) {
    const d = Date.now() - ms;
    if (d < 60e3) return 'Just now';
    if (d < 3600e3) return `${Math.floor(d / 60e3)} min ago`;
    if (d < 86400e3) return `${Math.floor(d / 3600e3)} h ago`;
    if (d < 7 * 86400e3) return `${Math.floor(d / 86400e3)} d ago`;
    return new Date(ms).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });
}

/** Bell with an unread count; opens the notifications list in a modal. tone: 'light' (white header) or 'dark' (sidebar). */
export default function NotificationsBell({ tone = 'light', className = '', media }) {
    const { user: authUser } = useAuth();
    const [fits, setFits] = useState(!media);
    useEffect(() => {
        if (!media) return undefined;
        const mq = window.matchMedia(media);
        const on = () => setFits(mq.matches);
        on(); mq.addEventListener('change', on);
        return () => mq.removeEventListener('change', on);
    }, [media]);
    const user = fits ? authUser : null; // only one bell (header or sidebar) loads at a time
    const pathname = usePathname();
    const [items, setItems] = useState(null);
    const [seenAt, setSeenAt] = useState(0);
    const [open, setOpen] = useState(false);
    const [entry, setEntry] = useState(null);

    const refresh = useCallback(async () => {
        if (!user) return;
        setItems(await loadAdminNotifications(user));
    }, [user]);

    useEffect(() => {
        if (!user) return undefined;
        setSeenAt(getSeenAt(user.uid));
        refresh();
        const t = setInterval(refresh, REFRESH_MS);
        return () => clearInterval(t);
    }, [user, refresh]);

    useEffect(() => { setOpen(false); }, [pathname]);

    const unread = (items || []).filter((n) => n.at > seenAt).length;
    const close = () => {
        setOpen(false);
        const newest = items?.[0]?.at || Date.now();
        markAllSeen(user?.uid, newest);
        setSeenAt(newest);
    };

    const btn = tone === 'dark'
        ? 'bg-white/10 text-white hover:bg-white/20'
        : 'bg-[#F8F6F2] text-[#432e16] hover:bg-[#d17600]/10';

    if (!fits) return null;
    return (
        <>
            <button type="button" onClick={() => { setOpen(true); refresh(); }} aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
                className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors ${btn} ${className}`}>
                <Bell className="w-5 h-5" />
                {unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#d17600] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">{unread > 9 ? '9+' : unread}</span>
                )}
            </button>

            {open && (
                <Overlay layer="sheet" label="Notifications" onClose={close}>
                    <div className="ui-sheet bg-[#F8F6F2] w-full md:max-w-lg rounded-t-[28px] md:rounded-[28px] overflow-hidden flex flex-col max-h-[88dvh] shadow-2xl">
                        <div className="relative bg-[#432e16] text-white px-4 pt-3 pb-4 md:p-5 shrink-0">
                            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/30 md:hidden" aria-hidden="true" />
                            <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"><X className="w-4 h-4" /></button>
                            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f0a64a]">Admin</p>
                            <h2 className="font-agency text-[22px] leading-tight">Notifications</h2>
                            <p className="text-[12px] text-white/60 mt-0.5">{unread ? `${unread} new since you last looked` : 'You are up to date'}</p>
                        </div>
                        <div className="flex-1 overflow-y-auto overscroll-contain p-3 md:p-4">
                            {items === null ? (
                                <div className="py-14 flex justify-center text-[#d17600]"><Loader2 className="w-6 h-6 animate-spin" /></div>
                            ) : !items.length ? (
                                <div className="py-14 text-center">
                                    <CheckCheck className="mx-auto w-9 h-9 text-gray-300 mb-2" />
                                    <p className="text-[13px] text-gray-500">Nothing new in the last 30 days.</p>
                                </div>
                            ) : (
                                <ul className="bg-white rounded-2xl divide-y divide-gray-100 overflow-hidden">
                                    {items.map((n) => {
                                        const ic = ICONS[n.type] || ICONS.activity; const Icon = ic.icon;
                                        const isNew = n.at > seenAt;
                                        const inner = (
                                            <>
                                                <span className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center ${ic.cls}`}><Icon className="w-[18px] h-[18px]" /></span>
                                                <span className="min-w-0 flex-1">
                                                    <span className={`block text-[13.5px] leading-snug text-[#432e16] line-clamp-2 ${isNew ? 'font-bold' : ''}`}>{n.title}</span>
                                                    <span className="flex items-baseline gap-1.5 text-[11.5px] text-gray-400 mt-0.5">
                                                        {n.body && <span className="truncate min-w-0">{n.body}</span>}
                                                        <span className="shrink-0">{n.body ? '· ' : ''}{ago(n.at)}</span>
                                                    </span>
                                                </span>
                                                {isNew && <span className="w-2 h-2 rounded-full bg-[#d17600] shrink-0" aria-label="New" />}
                                                <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
                                            </>
                                        );
                                        const cls = 'flex w-full items-center gap-3 px-3.5 py-3 text-left hover:bg-[#F8F6F2] focus:outline-none focus-visible:bg-[#F8F6F2]';
                                        return (
                                            <li key={n.id}>
                                                {n.href ? <Link href={n.href} onClick={close} className={cls}>{inner}</Link>
                                                    : <button type="button" onClick={() => setEntry(n.entry)} className={cls}>{inner}</button>}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>
                    </div>
                </Overlay>
            )}
            <ActivityDetails entry={entry} onClose={() => setEntry(null)} />
        </>
    );
}
