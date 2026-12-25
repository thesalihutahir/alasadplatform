"use client";

import { useEffect, useRef } from 'react';

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * The apps open this page (Android WebView, or a hidden frame in the iPhone web apps) to get a Turnstile token
 * for their forms and comments. The answer is the token, or 'none' when the check is not switched on, or 'error'.
 * It goes to window.AefCheck.postMessage (Android WebView channel) and, when framed, to the parent page on the same site.
 */
function send(value) {
  try { window.AefCheck?.postMessage(value); } catch { /* not in the Android app */ }
  try { if (window.parent !== window) window.parent.postMessage({ aefCheck: value }, window.location.origin); } catch { /* not framed */ }
}

export default function AppCheck() {
  const ref = useRef(null);
  useEffect(() => {
    if (!SITE_KEY) { send('none'); return undefined; }
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onerror = () => send('error');
    s.onload = () => {
      try {
        window.turnstile.render(ref.current, {
          sitekey: SITE_KEY,
          appearance: 'interaction-only',
          callback: (t) => send(t),
          'error-callback': () => send('error'),
          'expired-callback': () => send('error'),
        });
      } catch { send('error'); }
    };
    document.head.appendChild(s);
    return () => { s.remove(); };
  }, []);
  return (
    <div style={{ minHeight: '100vh', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div ref={ref} />
    </div>
  );
}
