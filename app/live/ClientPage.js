"use client";

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { doc } from 'firebase/firestore';
import { Facebook, Radio, PlayCircle, ExternalLink } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { db } from '@/lib/firebase';
import { getDoc } from '@/lib/publicReads';
import { useLiveStatus } from '@/lib/live/useLiveStatus';
import { facebookEmbed } from '@/lib/live/status';

const FALLBACK_PAGE = 'https://www.facebook.com/';

function since(ms) {
  if (!ms) return '';
  const m = Math.max(1, Math.round((Date.now() - ms) / 60000));
  return m < 60 ? `Started ${m} min ago` : `Started ${Math.floor(m / 60)} h ${m % 60} min ago`;
}

export default function LivePage() {
  const live = useLiveStatus(30_000);
  const [pageUrl, setPageUrl] = useState('');

  useEffect(() => {
    getDoc(doc(db, 'general_settings', 'contact_info'))
      .then((s) => { if (s.exists() && /^https:\/\/(www\.|m\.)?facebook\.com\//.test(s.data().facebook || '')) setPageUrl(s.data().facebook); })
      .catch(() => {});
  }, []);

  const watchUrl = live.videoUrl || pageUrl || FALLBACK_PAGE;
  const embed = live.active && live.videoUrl ? facebookEmbed({ videoUrl: live.videoUrl }) : '';

  return (
    <div className="min-h-screen flex flex-col bg-brand-sand font-lato text-brand-brown-dark">
      <Header />
      <main className="flex-grow pb-16">
        <section className="px-5 md:px-8 pt-3 md:pt-6">
          <div className="max-w-5xl mx-auto">
            {!live.loaded ? (
              <div className="rounded-[28px] bg-white/70 h-[320px] md:h-[480px] animate-pulse" />
            ) : live.active ? (
              <div className="rounded-[28px] overflow-hidden bg-[#1c130a] text-white">
                <div className="flex items-center justify-between gap-3 px-4 md:px-6 py-3">
                  <span className="inline-flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-[11px] font-bold tracking-[0.14em] uppercase">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" aria-hidden="true" /> Live
                  </span>
                  <span className="text-[12px] text-white/60">{since(live.startedAt)}</span>
                </div>
                <h1 className="px-4 md:px-6 pb-3 font-agency text-[22px] md:text-3xl leading-tight">{live.title || 'We are live'}</h1>
                {/* Landscape (16:9) frame, or a 9:16 one when the phone streams upright: Facebook's player when the live link is known,
                    otherwise a branded card that opens the live on Facebook. */}
                <div className={live.orientation === 'portrait'
                  ? 'relative mx-auto aspect-[9/16] h-[min(78vh,720px)] max-w-full bg-black'
                  : 'relative mx-auto w-full max-w-[calc(72vh*16/9)] aspect-video bg-black'}>
                  {live.videoUrl ? (
                    <iframe src={embed} title={live.title || 'Live video'} className="absolute inset-0 w-full h-full border-0"
                      allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowFullScreen />
                  ) : (
                    <a href={watchUrl} target="_blank" rel="noopener noreferrer" className="group absolute inset-0 flex items-center justify-center">
                      <Image src="/images/chairman/sheikh2.webp" alt="" fill sizes="(min-width: 1024px) 1024px, 100vw" className="object-cover opacity-45" />
                      <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/40" aria-hidden="true" />
                      <span className="relative flex flex-col items-center gap-3 text-center px-6">
                        <span className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-[#1877F2] flex items-center justify-center shadow-xl transition-transform group-hover:scale-105">
                          <PlayCircle className="w-8 h-8 md:w-10 md:h-10" />
                        </span>
                        <span className="text-[14px] md:text-lg font-bold">Tap to watch live on Facebook</span>
                      </span>
                    </a>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2.5 px-4 md:px-6 py-4">
                  <a href={watchUrl} target="_blank" rel="noopener noreferrer"
                    className="ui-press inline-flex items-center gap-2 rounded-full bg-[#1877F2] px-5 py-2.5 text-[13px] font-bold">
                    <Facebook className="w-4 h-4" /> Watch on Facebook <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                  </a>
                  {!live.videoUrl && <p className="text-[12px] text-white/60">The live is at the top of our Facebook Page.</p>}
                </div>
              </div>
            ) : (
              <div className="rounded-[28px] bg-white px-6 py-10 md:py-16 text-center">
                <span className="mx-auto mb-4 w-14 h-14 rounded-full bg-brand-gold/10 flex items-center justify-center"><Radio className="w-6 h-6 text-brand-gold" /></span>
                <h1 className="font-agency text-[28px] md:text-4xl leading-none">We are not live right now</h1>
                <p className="mt-3 text-[14px] text-brand-brown max-w-md mx-auto leading-relaxed">
                  Our lectures and programmes go live on our Facebook Page. Turn on notifications in our app to hear when we start.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                  <a href={pageUrl || FALLBACK_PAGE} target="_blank" rel="noopener noreferrer"
                    className="ui-press inline-flex items-center gap-2 rounded-full bg-[#1877F2] text-white px-5 py-2.5 text-[13px] font-bold">
                    <Facebook className="w-4 h-4" /> Our Facebook Page
                  </a>
                  <Link href="/media/videos" className="ui-press inline-flex items-center gap-2 rounded-full bg-brand-brown-dark text-white px-5 py-2.5 text-[13px] font-bold">
                    <PlayCircle className="w-4 h-4" /> Past lectures
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
