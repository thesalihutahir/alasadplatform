"use client";

import { useEffect, useState } from 'react';
import { doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getDoc } from '@/lib/publicReads';
import { publicStatus } from './status';

/** Reads general_settings/live now and every `everyMs` while the tab is visible. */
export function useLiveStatus(everyMs = 60_000, enabled = true) {
  const [status, setStatus] = useState({ active: false, title: '', videoUrl: '', startedAt: null, loaded: false });
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const read = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      getDoc(doc(db, 'general_settings', 'live'))
        .then((s) => { if (alive) setStatus({ ...publicStatus(s.exists() ? s.data() : null), loaded: true }); })
        .catch(() => { if (alive) setStatus((p) => ({ ...p, loaded: true })); });
    };
    read();
    const t = setInterval(read, everyMs);
    const onVis = () => { if (!document.hidden) read(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [everyMs, enabled]);
  return status;
}
