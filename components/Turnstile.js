"use client";

import { useEffect, useRef } from 'react';

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
let scriptPromise;

function loadScript() {
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = () => resolve(window.turnstile);
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

/**
 * Cloudflare Turnstile spam check. Renders nothing when NEXT_PUBLIC_TURNSTILE_SITE_KEY
 * is not set, so forms work before it's configured. Calls onToken(token|null).
 */
export default function Turnstile({ onToken, resetKey = 0, className = '' }) {
  const ref = useRef(null);
  const widget = useRef(null);
  const cb = useRef(onToken);
  useEffect(() => { cb.current = onToken; }, [onToken]);

  useEffect(() => {
    if (!SITE_KEY || !ref.current) return undefined;
    let cancelled = false;
    loadScript().then((ts) => {
      if (cancelled || !ts || !ref.current) return;
      widget.current = ts.render(ref.current, {
        sitekey: SITE_KEY,
        appearance: 'interaction-only',
        callback: (t) => cb.current?.(t),
        'expired-callback': () => cb.current?.(null),
        'error-callback': () => cb.current?.(null),
      });
    }).catch(() => cb.current?.(null));
    return () => {
      cancelled = true;
      try { if (widget.current != null) window.turnstile?.remove(widget.current); } catch { /* ignore */ }
      widget.current = null;
    };
  }, [resetKey]);

  if (!SITE_KEY) return null;
  return <div ref={ref} className={className} />;
}

export const turnstileEnabled = Boolean(SITE_KEY);
