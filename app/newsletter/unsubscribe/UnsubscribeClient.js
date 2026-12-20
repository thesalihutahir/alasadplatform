"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

// A button rather than an automatic unsubscribe, so link scanners in mail
// systems can't unsubscribe people just by opening the link.
export default function UnsubscribeClient() {
  const params = useSearchParams();
  const email = params.get('e') || '';
  const token = params.get('t') || '';
  const [state, setState] = useState('idle'); // idle | busy | done | error

  const confirm = async () => {
    setState('busy');
    try {
      const res = await fetch('/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ e: email, t: token }),
      });
      setState(res.ok ? 'done' : 'error');
    } catch {
      setState('error');
    }
  };

  return (
    <div className="max-w-md text-center">
      <h1 className="font-agency text-3xl md:text-4xl text-brand-brown-dark mb-4">Newsletter</h1>
      {state === 'done' ? (
        <p role="status" className="font-lato text-gray-600 mb-8">You have been unsubscribed{email ? ` (${email})` : ''}. You will not receive further newsletter emails.</p>
      ) : (
        <>
          <p className="font-lato text-gray-600 mb-8">
            {email ? <>Unsubscribe <strong>{email}</strong> from Al-Asad Education Foundation updates?</> : 'This unsubscribe link is incomplete.'}
          </p>
          {email && token && (
            <button type="button" onClick={confirm} disabled={state === 'busy'} className="px-8 py-3 rounded-full bg-brand-brown-dark text-white font-bold text-sm uppercase tracking-wider hover:bg-brand-gold transition-colors disabled:opacity-60">
              {state === 'busy' ? 'Unsubscribing…' : 'Unsubscribe'}
            </button>
          )}
          {state === 'error' && <p role="status" className="mt-4 text-sm text-red-600">That link didn&apos;t work. Please use the link from your most recent email, or contact us.</p>}
        </>
      )}
      <p className="mt-10"><Link href="/" className="text-brand-gold font-bold text-sm">Back to the website</Link></p>
    </div>
  );
}
