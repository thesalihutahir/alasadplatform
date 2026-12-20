"use client";

import { useState } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * Newsletter sign-up. Saves the email to Firestore (newsletter_subscribers);
 * administrators see the list under Admin → Subscribers.
 * `variant="hero"` = homepage band, `variant="sidebar"` = Articles page widget.
 */
export default function NewsletterForm({ source, variant = 'hero' }) {
    const [email, setEmail] = useState('');
    const [state, setState] = useState('idle'); // idle | sending | done | error
    const [message, setMessage] = useState('');

    const onSubmit = async (e) => {
        e.preventDefault();
        const value = email.trim().toLowerCase();
        if (!EMAIL_RE.test(value) || value.length > 200) {
            setState('error');
            setMessage('Please enter a valid email address.');
            return;
        }
        setState('sending');
        setMessage('');
        try {
            await addDoc(collection(db, 'newsletter_subscribers'), {
                email: value, source, status: 'Subscribed', createdAt: serverTimestamp(),
            });
            setState('done');
            setEmail('');
            setMessage('Jazakumullahu khairan! You are subscribed.');
        } catch {
            setState('error');
            setMessage('We could not subscribe you right now. Please try again later.');
        }
    };

    const id = `newsletter-${source}`;
    const status = message && (
        <p role="status" className={`text-sm ${variant === 'hero' ? 'mt-4 text-center' : 'mt-2'} ${state === 'error' ? 'text-red-200' : 'text-brand-gold'}`}>{message}</p>
    );

    if (variant === 'sidebar') {
        return (
            <form onSubmit={onSubmit} noValidate>
                <label htmlFor={id} className="sr-only">Email address</label>
                <input
                    id={id} type="email" autoComplete="email" required value={email}
                    onChange={(e) => setEmail(e.target.value)} placeholder="Email Address"
                    className="w-full px-4 py-2 rounded-lg bg-white/10 border border-white/20 text-white placeholder-white/40 mb-3 text-sm focus:outline-none focus:border-brand-gold"
                />
                <button type="submit" disabled={state === 'sending'} className="w-full py-2 bg-brand-gold text-white font-bold text-sm rounded-lg uppercase tracking-wide hover:bg-white hover:text-brand-brown-dark transition-colors disabled:opacity-60">
                    {state === 'sending' ? 'Subscribing…' : 'Subscribe'}
                </button>
                {status}
            </form>
        );
    }

    return (
        <div className="max-w-lg mx-auto">
            <form onSubmit={onSubmit} noValidate className="flex flex-col sm:flex-row gap-4">
                <label htmlFor={id} className="sr-only">Email address</label>
                <input
                    id={id} type="email" autoComplete="email" required value={email}
                    onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email address"
                    className="flex-grow px-6 py-4 rounded-full bg-white/10 border border-white/20 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-brand-gold focus:bg-white/20 transition-all text-sm md:text-base"
                />
                <button type="submit" disabled={state === 'sending'} className="px-10 py-4 rounded-full bg-brand-gold text-white font-bold text-sm md:text-base uppercase tracking-wider hover:bg-white hover:text-brand-brown-dark transition-colors shadow-lg whitespace-nowrap disabled:opacity-60">
                    {state === 'sending' ? 'Subscribing…' : 'Subscribe'}
                </button>
            </form>
            {status}
        </div>
    );
}
