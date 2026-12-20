"use client";

import { useEffect } from 'react';
import Link from 'next/link';

// Shown when a page fails to render. Header and Footer are left out on purpose,
// in case they are what failed.
export default function Error({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="min-h-screen flex items-center justify-center px-6 py-24 bg-white">
      <div className="max-w-lg text-center">
        <p className="text-brand-gold text-xs font-bold tracking-[0.2em] uppercase mb-4">Something went wrong</p>
        <h1 className="font-agency text-4xl md:text-5xl text-brand-brown-dark mb-4">This page didn&apos;t load properly</h1>
        <p className="font-lato text-gray-600 mb-10">Please try again. If it keeps happening, check your connection or come back a little later.</p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button type="button" onClick={() => reset()} className="px-8 py-3 rounded-full bg-brand-brown-dark text-white font-bold text-sm uppercase tracking-wider hover:bg-brand-gold transition-colors">Try again</button>
          <Link href="/" className="px-8 py-3 rounded-full border border-brand-brown-dark text-brand-brown-dark font-bold text-sm uppercase tracking-wider hover:bg-brand-brown-dark hover:text-white transition-colors">Go home</Link>
        </div>
      </div>
    </main>
  );
}
