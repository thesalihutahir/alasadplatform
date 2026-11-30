"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { doc } from 'firebase/firestore';
import { getDoc } from '@/lib/publicReads';
import { db } from '@/lib/firebase';
import { HeartHandshake } from 'lucide-react';

/** Reads Admin → Site Status. `variant="gate"` replaces its children; `variant="banner"` adds a notice above them. */
export default function DonationsGate({ children, variant = 'gate' }) {
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    getDoc(doc(db, 'general_settings', 'site_status'))
      .then((s) => setEnabled(!s.exists() || s.data().donationsEnabled !== false))
      .catch(() => setEnabled(true));
  }, []);

  const notice = (
    <div role="status" className="mx-auto my-8 max-w-2xl rounded-2xl border border-brand-gold/30 bg-brand-sand/30 p-8 text-center">
      <HeartHandshake className="mx-auto mb-3 h-10 w-10 text-brand-gold" aria-hidden="true" />
      <h2 className="font-agency text-2xl text-brand-brown-dark">Online donations are temporarily unavailable</h2>
      <p className="mt-2 text-sm text-gray-600">We are setting up our payment system. Jazakumullahu khairan for your generosity. To give in the meantime, please <Link href="/contact" className="font-bold text-brand-gold hover:underline">contact us</Link> and we will gladly help.</p>
    </div>
  );

  if (enabled) return children;
  return variant === 'banner' ? <>{notice}{children}</> : notice;
}
