"use client";

import React, { Suspense, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { verifyPasswordResetCode, confirmPasswordReset } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { Eye, EyeOff, Lock, Loader2, ShieldAlert, CheckCircle2, ArrowLeft, Check } from 'lucide-react';

const RULES = [
    ['At least 8 characters', (p) => p.length >= 8],
    ['A letter and a number', (p) => /[A-Za-z]/.test(p) && /\d/.test(p)],
];

const field = 'w-full pl-10 pr-12 py-3 bg-white/60 border border-white/70 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#d17600]/50 focus:bg-white transition-all text-[#432e16]';

function SetPasswordContent() {
    const params = useSearchParams();
    const code = params.get('oobCode') || '';
    const invite = params.get('mode') === 'invite';
    const [stage, setStage] = useState('checking'); // checking | ready | saving | done | bad
    const [email, setEmail] = useState(params.get('email') || '');
    const [pw, setPw] = useState('');
    const [again, setAgain] = useState('');
    const [show, setShow] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        let gone = false;
        if (!code) { setStage('bad'); return undefined; }
        verifyPasswordResetCode(auth, code)
            .then((e) => { if (!gone) { setEmail(e); setStage('ready'); } })
            .catch(() => { if (!gone) setStage('bad'); });
        return () => { gone = true; };
    }, [code]);

    const okRules = RULES.every(([, test]) => test(pw));
    const save = async (e) => {
        e.preventDefault();
        setError('');
        if (!okRules) { setError('Choose a password with at least 8 characters, including a letter and a number.'); return; }
        if (pw !== again) { setError('The two passwords are not the same.'); return; }
        setStage('saving');
        try { await confirmPasswordReset(auth, code, pw); setStage('done'); }
        catch (err) {
            setStage(err?.code === 'auth/weak-password' ? 'ready' : 'bad');
            if (err?.code === 'auth/weak-password') setError('That password is too easy to guess. Please choose a stronger one.');
        }
    };

    const title = invite ? 'Welcome to the team' : 'Choose a new password';
    const lead = invite ? 'Set a password to finish creating your admin account.' : 'Enter a new password for your admin account.';

    return (
        <div className="w-full max-w-md bg-white/15 backdrop-blur-xl rounded-3xl shadow-xl p-6 sm:p-8 md:p-10 relative z-10 border border-white/50">
            <div className="flex justify-end mb-8">
                <div className="relative w-40 h-16"><Image src="/headerlogo.svg" alt="Al-Asad Education Foundation" fill className="object-contain object-right" /></div>
            </div>

            {stage === 'checking' && (
                <div className="flex flex-col items-center gap-3 py-10 text-[#432e16]"><Loader2 className="h-8 w-8 animate-spin" /><p className="text-sm">Checking your link…</p></div>
            )}

            {stage === 'bad' && (
                <div className="text-center">
                    <ShieldAlert className="mx-auto mb-4 h-10 w-10 text-[#d17600]" />
                    <h1 className="font-agency text-2xl sm:text-3xl text-[#432e16] mb-2">This link has expired</h1>
                    <p className="font-lato text-sm text-gray-600 mb-6">Links work once, for a limited time. Ask for a new one from the sign-in page, or ask a Super Admin to send your invitation again.</p>
                    <Link href="/admin/login" className="inline-flex w-full justify-center rounded-xl bg-[#432e16] py-3 font-agency text-xl tracking-wide text-white hover:bg-[#d17600]">Go to sign in</Link>
                </div>
            )}

            {stage === 'done' && (
                <div className="text-center">
                    <CheckCircle2 className="mx-auto mb-4 h-10 w-10 text-green-600" />
                    <h1 className="font-agency text-2xl sm:text-3xl text-[#432e16] mb-2">Password saved</h1>
                    <p className="font-lato text-sm text-gray-600 mb-6">You can now sign in{email ? ` as ${email}` : ''} on the website or in the Admin app.</p>
                    <Link href="/admin/login" className="inline-flex w-full justify-center rounded-xl bg-[#432e16] py-3 font-agency text-xl tracking-wide text-white hover:bg-[#d17600]">Sign in</Link>
                </div>
            )}

            {(stage === 'ready' || stage === 'saving') && (
                <>
                    <div className="text-center mb-7">
                        <h1 className="font-agency text-2xl sm:text-3xl text-[#432e16] mb-1">{title}</h1>
                        <p className="font-lato text-sm text-gray-600">{lead}</p>
                        {email && <p className="mt-3 inline-flex rounded-full bg-white/70 px-3 py-1 text-xs font-bold text-[#432e16]">{email}</p>}
                    </div>
                    {error && (
                        <div role="alert" className="mb-5 bg-red-50 border border-red-200 text-red-700 text-xs font-bold px-4 py-3 rounded-xl flex items-center gap-3"><ShieldAlert className="w-5 h-5 flex-shrink-0" /><span>{error}</span></div>
                    )}
                    <form onSubmit={save} className="space-y-5">
                        <input type="email" autoComplete="username" value={email} readOnly hidden />
                        <div>
                            <label htmlFor="sp-new" className="block text-xs font-bold text-[#432e16] uppercase tracking-wider mb-2">New password</label>
                            <div className="relative">
                                <input id="sp-new" type={show ? 'text' : 'password'} required autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className={field} placeholder="••••••••" />
                                <Lock className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#d17600] p-1" tabIndex="-1">{show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button>
                            </div>
                            <ul className="mt-2 space-y-1">
                                {RULES.map(([label, test]) => (
                                    <li key={label} className={`flex items-center gap-2 text-xs ${test(pw) ? 'text-green-700' : 'text-gray-500'}`}><Check className="h-3.5 w-3.5" />{label}</li>
                                ))}
                            </ul>
                        </div>
                        <div>
                            <label htmlFor="sp-again" className="block text-xs font-bold text-[#432e16] uppercase tracking-wider mb-2">Type it again</label>
                            <div className="relative">
                                <input id="sp-again" type={show ? 'text' : 'password'} required autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={field} placeholder="••••••••" />
                                <Lock className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            </div>
                        </div>
                        <button type="submit" disabled={stage === 'saving'} className={`w-full py-3 rounded-xl font-agency text-xl tracking-wide text-white shadow-lg flex justify-center items-center gap-2 ${stage === 'saving' ? 'bg-gray-400' : 'bg-[#432e16] hover:bg-[#d17600]'}`}>
                            {stage === 'saving' && <Loader2 className="animate-spin h-5 w-5" />}Save password
                        </button>
                    </form>
                </>
            )}

            <div className="mt-8 text-center border-t border-white/40 pt-6">
                <Link href="/" className="text-xs text-gray-600 hover:text-[#d17600] flex items-center justify-center gap-1"><ArrowLeft className="w-3 h-3" /> Back to Website</Link>
            </div>
        </div>
    );
}

export default function SetPasswordPage() {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#f8f5f0] relative overflow-hidden px-4">
            <div className="absolute inset-0 z-0 opacity-40"><Image src="/images/chairman/sheikh1.webp" alt="" fill className="object-cover" /></div>
            <Suspense fallback={<div className="relative z-10 p-8 bg-white/80 rounded-3xl shadow-xl"><Loader2 className="w-10 h-10 animate-spin text-[#432e16]" /></div>}>
                <SetPasswordContent />
            </Suspense>
            <p className="mt-6 text-[10px] text-gray-600 font-mono z-10 opacity-70">Authorised staff only</p>
        </div>
    );
}
