"use client";

import { useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { useLiveStatus } from '@/lib/live/useLiveStatus';

/** A small "Live now" pill on every public page while a broadcast is on (not on /live itself). */
export default function LiveBanner({ hidden }) {
  const live = useLiveStatus(120_000, !hidden);
  const [closedFor, setClosedFor] = useState(null);
  if (hidden || !live.active || closedFor === live.startedAt) return null;
  return (
    <div className="fixed z-[60] left-1/2 -translate-x-1/2 bottom-4 md:bottom-6 w-[calc(100%-2rem)] max-w-md">
      <div className="ui-rise flex items-center gap-2 rounded-full bg-brand-brown-dark text-white shadow-xl pl-2 pr-1.5 py-1.5">
        <Link href="/live" className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-bold tracking-[0.14em] uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" /> Live
          </span>
          <span className="truncate text-[13px] font-bold">{live.title || 'We are live now'}</span>
          <span className="shrink-0 ml-auto rounded-full bg-brand-gold px-3 py-1 text-[12px] font-bold">Watch</span>
        </Link>
        <button type="button" onClick={() => setClosedFor(live.startedAt)} aria-label="Hide" className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-white/60 hover:text-white">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
