"use client";

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { doc } from 'firebase/firestore';
import { getDoc } from '@/lib/publicReads';
import { db } from '@/lib/firebase';
import LiveBanner from '@/components/LiveBanner';

const GA_RE = /^G-[A-Z0-9]{6,14}$/;
const PIXEL_RE = /^\d{8,20}$/;

/**
 * Small public-site helpers that must run on every page:
 *  - publishes scheduled content when its time has come (idempotent, throttled)
 *  - loads Google Analytics / Meta Pixel when IDs are set in Admin → Analytics
 * Nothing here runs inside the admin panel.
 */
export default function SiteExtras() {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith('/admin');
  const [ids, setIds] = useState({ ga: '', pixel: '' });

  useEffect(() => {
    if (isAdmin) return;
    try {
      const last = Number(window.sessionStorage.getItem('aef_tick') || 0);
      if (Date.now() - last > 60_000) {
        window.sessionStorage.setItem('aef_tick', String(Date.now()));
        fetch('/api/tick').catch(() => {});
      }
    } catch { /* storage unavailable */ }
  }, [isAdmin, pathname]);

  // Sections fade up as they scroll into view (styles in globals.css; off for reduced motion).
  useEffect(() => {
    if (isAdmin || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const root = document.documentElement;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('ui-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.04 });
    const scan = () => document.querySelectorAll('main > section:not([data-seen]), [data-reveal]:not([data-seen])').forEach((el) => { el.setAttribute('data-seen', ''); io.observe(el); });
    scan();
    root.classList.add('ui-reveal-ready');
    let t;
    const mo = new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 60); });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); clearTimeout(t); };
  }, [isAdmin, pathname]);

  useEffect(() => {
    if (isAdmin) return;
    getDoc(doc(db, 'general_settings', 'integrations')).then((s) => {
      if (!s.exists()) return;
      const d = s.data();
      setIds({
        ga: GA_RE.test(String(d.gaMeasurementId || '')) ? d.gaMeasurementId : '',
        pixel: PIXEL_RE.test(String(d.metaPixelId || '')) ? String(d.metaPixelId) : '',
      });
    }).catch(() => {});
  }, [isAdmin]);

  if (isAdmin) return null;
  return (
    <>
      <LiveBanner hidden={pathname === '/live'} />
      {ids.ga && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ids.ga}`} strategy="afterInteractive" />
          <Script id="ga-init" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ids.ga}');`}</Script>
        </>
      )}
      {ids.pixel && (
        <Script id="meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${ids.pixel}');fbq('track','PageView');`}</Script>
      )}
    </>
  );
}
