"use client";

import React, { useState, useEffect, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext'; 
import { requestPasswordReset } from '@/lib/passwordReset';
import { Eye, EyeOff, Lock, Mail, Loader2, ArrowLeft, ShieldAlert, CheckCircle2 } from 'lucide-react';

// Only ever redirect to a page inside the admin area (prevents open redirects).
const safeNext = (value) => (typeof value === 'string' && /^\/admin(\/[A-Za-z0-9\-_/\[\]]*)?$/.test(value) ? value : '/admin/dashboard');

// --- INTERNAL COMPONENT: HANDLING LOGIC ---
function LoginContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { login, user, authError } = useAuth(); 

    // Form State
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [statusMessage, setStatusMessage] = useState('Sign In');
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    // Messages from redirects (idle sign-out, etc.)
    useEffect(() => {
        const reason = searchParams.get('error');
        if (reason === 'idle') setError('You were signed out after a period of inactivity. Please sign in again.');
        else if (reason) setError('Your session has ended. Please sign in again.');
    }, [searchParams]);

    // Server-side refusals (not an admin, suspended, revoked)
    useEffect(() => { if (authError) setError(authError); }, [authError]);

    // Already signed in and verified: go straight to the dashboard
    useEffect(() => {
        if (user) router.replace(safeNext(searchParams.get('next')));
    }, [user, router, searchParams]);

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setNotice('');
        setStatusMessage('Authenticating...');

        try {
            // Firebase checks the password; the server then verifies this is an active administrator.
            await login(email.trim(), password);
            setStatusMessage('Verifying Access...');
        } catch (err) {
            console.error("Login Error:", err);
            if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
                setError('Incorrect email or password.');
            } else if (err.code === 'auth/too-many-requests') {
                setError('Too many failed attempts. Try again later or reset your password.');
            } else if (err.code === 'auth/user-disabled') {
                setError('This account has been disabled. Contact a Super Admin.');
            } else {
                setError('Connection failed. Please try again.');
            }
            setStatusMessage('Sign In');
            setLoading(false);
        }
    };

    // The spinner stops once the server decision arrives (success redirects; failure shows authError).
    useEffect(() => { if (authError) { setLoading(false); setStatusMessage('Sign In'); } }, [authError]);

    const handleForgot = async () => {
        setError(''); setNotice('');
        if (!email.trim()) { setError('Enter your email address above first, then choose "Forgot password".'); return; }
        try { await requestPasswordReset(email.trim()); } catch (e) { if (e?.message?.startsWith('Too many')) { setError(e.message); return; } /* never reveal whether an account exists */ }
        setNotice('If that address belongs to an administrator, a password reset link has been sent.');
    };

    return (
        <div className="w-full max-w-md bg-white/15 backdrop-blur-xl rounded-3xl shadow-xl p-6 sm:p-8 md:p-10 relative z-10 border border-white/50">

            <div className="flex justify-end mb-8">
                <div className="relative w-40 h-16">
                    <Image src="/headerlogo.svg" alt="Al-Asad Logo" fill className="object-contain object-right" />
                </div>
            </div>

            <div className="text-center mb-8">
                <h1 className="font-agency text-2xl sm:text-3xl text-[#432e16] mb-1">Admin Portal</h1>
                <p className="font-lato text-sm text-gray-600">Secure access for authorized staff only.</p>
            </div>

            {notice && (
                <div role="status" className="mb-6 bg-green-50 border border-green-200 text-green-700 text-xs font-bold px-4 py-3 rounded-xl flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
                    <span>{notice}</span>
                </div>
            )}
            {error && (
                <div role="alert" className="mb-6 bg-red-50 border border-red-200 text-red-700 text-xs font-bold px-4 py-3 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
                    <ShieldAlert className="w-5 h-5 flex-shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            <form onSubmit={handleLogin} className="space-y-5">
                <div>
                    <label htmlFor="login-email" className="block text-xs font-bold text-[#432e16] uppercase tracking-wider mb-2">Email Address</label>
                    <div className="relative">
                        <input 
                            id="login-email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-white/60 border border-white/70 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#d17600]/50 focus:bg-white transition-all text-[#432e16]"
                            placeholder="name@alasadfoundation.org"
                        />
                        <Mail className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    </div>
                </div>

                <div>
                    <label htmlFor="login-password" className="block text-xs font-bold text-[#432e16] uppercase tracking-wider mb-2">Password</label>
                    <div className="relative">
                        <input 
                            id="login-password" type={showPassword ? "text" : "password"} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
                            className="w-full pl-10 pr-12 py-3 bg-white/60 border border-white/70 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#d17600]/50 focus:bg-white transition-all text-[#432e16]"
                            placeholder="••••••••"
                        />
                        <Lock className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#d17600] transition-colors p-1" tabIndex="-1">
                            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                    </div>
                </div>

                <button 
                    type="submit" disabled={loading}
                    className={`w-full py-3 rounded-xl font-agency text-xl tracking-wide text-white transition-all shadow-lg flex justify-center items-center gap-2 ${loading ? 'bg-gray-400 cursor-not-allowed' : 'bg-[#432e16] hover:bg-[#d17600]'}`}
                >
                    {loading && <Loader2 className="animate-spin h-5 w-5 text-white" />}
                    {statusMessage}
                </button>
                <div className="text-center">
                    <button type="button" onClick={handleForgot} className="text-xs font-bold text-gray-500 hover:text-[#d17600] underline-offset-2 hover:underline">Forgot password?</button>
                </div>
            </form>

            <div className="mt-8 text-center border-t border-white/40 pt-6">
                <Link href="/" className="text-xs text-gray-600 hover:text-[#d17600] transition-colors flex items-center justify-center gap-1">
                    <ArrowLeft className="w-3 h-3" /> Back to Website
                </Link>
            </div>
        </div>
    );
}

// --- MAIN PAGE COMPONENT: WRAPPER ---
export default function AdminLoginPage() {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#f8f5f0] relative overflow-hidden px-4">
            
            {/* Background Pattern */}
            <div className="absolute inset-0 z-0 opacity-40">
                <Image src="/images/chairman/sheikh1.webp" alt="Pattern" fill className="object-cover" />
            </div>

            {/* Suspense Boundary for useSearchParams */}
            <Suspense fallback={
                <div className="relative z-10 p-8 bg-white/80 backdrop-blur-sm rounded-3xl shadow-xl border border-[#d17600]/10">
                    <Loader2 className="w-10 h-10 animate-spin text-[#432e16]" />
                </div>
            }>
                <LoginContent />
            </Suspense>

            <p className="mt-6 text-[10px] text-gray-600 font-mono z-10 opacity-70">
                System v2.2 • Authorised staff only
            </p>
        </div>
    );
}