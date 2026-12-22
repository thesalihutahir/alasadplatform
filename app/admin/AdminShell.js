"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import LogoReveal from '@/components/logo-reveal';
import LionHead from '@/components/LionHead';
import AccessRestricted from '@/components/AccessRestricted';
import VersionHistory from '@/components/admin/VersionHistory';
import NotificationsBell from '@/components/admin/NotificationsBell';
import { NAV_GROUPS, guardFor, titleFor, EDIT_ROUTE_COLLECTIONS } from '@/lib/adminNav';
import { can } from '@/lib/permissions';
import { RESTRICTED_MESSAGE } from '@/lib/permissions';
import { ROLE_LABEL } from '@/lib/roles';
import { LogOut, Menu, X, Lock } from 'lucide-react';

const IDLE_MS = 30 * 60 * 1000; // sign out after 30 minutes without activity

export default function AdminShell({ children }) {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const pathname = usePathname();
    const router = useRouter();
    const { user, logout, loading } = useAuth();
    const idleTimer = useRef(null);
    const isLogin = pathname === '/admin/login';

    // Guard: must be a verified administrator (the server confirmed this in AuthContext).
    useEffect(() => {
        if (!loading && !isLogin && !user) router.push(`/admin/login?next=${encodeURIComponent(pathname)}`);
    }, [user, loading, isLogin, pathname, router]);

    // Browser tab title: "<Page> | Admin"
    useEffect(() => {
        if (!isLogin) document.title = `${titleFor(pathname)} | Admin`;
    }, [pathname, isLogin]);

    // Idle timeout for shared computers.
    const resetIdle = useCallback(() => {
        if (idleTimer.current) clearTimeout(idleTimer.current);
        idleTimer.current = setTimeout(async () => {
            await logout();
            router.push('/admin/login?error=idle');
        }, IDLE_MS);
    }, [logout, router]);

    useEffect(() => {
        if (!user || isLogin) return undefined;
        const events = ['pointerdown', 'keydown', 'scroll', 'visibilitychange'];
        events.forEach((e) => window.addEventListener(e, resetIdle, { passive: true }));
        resetIdle();
        return () => {
            events.forEach((e) => window.removeEventListener(e, resetIdle));
            if (idleTimer.current) clearTimeout(idleTimer.current);
        };
    }, [user, isLogin, resetIdle]);

    if (isLogin) return <>{children}</>;

    if (loading) {
        return (
            <div className="h-dvh w-full flex items-center justify-center bg-white">
                <div className="w-full max-w-sm px-10"><LogoReveal /></div>
            </div>
        );
    }
    if (!user) return null;

    const needed = guardFor(pathname);
    const allowed = !needed || can(user, needed);
    const roleLabel = user.isPrimary ? 'Primary Super Admin' : (ROLE_LABEL[user.role] || 'Admin');
    const getInitials = (name) => (name ? name.charAt(0).toUpperCase() : 'A');
    const editCollection = EDIT_ROUTE_COLLECTIONS.find(([re]) => re.test(pathname))?.[1];
    const editId = editCollection ? pathname.split('/').filter(Boolean).pop() : null;
    const pageTitle = titleFor(pathname);

    return (
        <div className="min-h-screen bg-[#F8F6F2] flex font-lato">
            <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[300] focus:bg-white focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-lg">Skip to content</a>

            <div
                className={`fixed inset-0 bg-black/50 z-40 lg:hidden transition-opacity ${isSidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                onClick={() => setIsSidebarOpen(false)}
                aria-hidden="true"
            />

            <aside
                aria-label="Admin navigation"
                className={`fixed lg:sticky top-0 left-0 h-dvh w-72 bg-[#432e16] text-white z-50 transform transition-transform duration-300 ease-in-out lg:translate-x-0 flex flex-col shadow-2xl ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
            >
                <div className="p-6 border-b border-white/10 flex items-center justify-between gap-4 bg-[#3a2813]">
                    <div className="flex items-center gap-3">
                        <button onClick={() => setIsSidebarOpen(false)} aria-label="Close menu" className="lg:hidden text-white/70 hover:text-white"><X className="w-6 h-6" /></button>
                        <span className="font-agency text-lg tracking-wide pt-1 whitespace-nowrap">Admin Panel</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                        <NotificationsBell tone="dark" media="(min-width: 1024px)" />
                        <LionHead className="h-10 w-auto shrink-0 text-[#d17600]" />
                    </div>
                </div>

                <nav className="flex-grow min-h-0 p-4 overflow-y-auto overscroll-contain scrollbar-thin scrollbar-thumb-white/20">
                    {NAV_GROUPS.map((group) => (
                        <div key={group.label} className="mb-4">
                            <p className="px-4 py-1 text-[10px] font-bold text-white/40 uppercase tracking-widest">{group.label}</p>
                            <div className="space-y-0.5">
                                {group.items.map((item) => {
                                    const Icon = item.icon;
                                    const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                                    const locked = item.cap && !can(user, item.cap);
                                    return (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            onClick={() => setIsSidebarOpen(false)}
                                            aria-current={isActive ? 'page' : undefined}
                                            className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 group focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                                                isActive ? 'bg-[#d17600] text-white font-bold shadow-lg' : 'text-white/70 hover:bg-white/10 hover:text-white'
                                            }`}
                                        >
                                            <Icon className={`w-[18px] h-[18px] ${isActive ? 'text-white' : 'text-white/60 group-hover:text-white'}`} />
                                            <span className="text-sm flex-grow">{item.name}</span>
                                            {locked && (
                                                <span className="flex items-center gap-1 text-[9px] uppercase tracking-wider text-white/40" title="Restricted to Super Admins">
                                                    <Lock className="w-3 h-3" /><span className="sr-only">Restricted to Super Admins</span>
                                                </span>
                                            )}
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </nav>

                <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-white/10 bg-[#3a2813] flex-shrink-0">
                    <Link href="/admin/profile" className="flex items-center gap-3 p-2 rounded-lg mb-3 hover:bg-white/5 transition-colors group">
                        <div className="relative w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white font-bold border-2 border-white/20 overflow-hidden group-hover:border-[#d17600]">
                            {user?.photoURL ? <Image src={user.photoURL} alt="" fill className="object-cover" /> : <span>{getInitials(user?.displayName)}</span>}
                        </div>
                        <div className="flex-grow min-w-0">
                            <p className="text-sm font-bold text-white truncate">{user?.displayName || 'Admin'}</p>
                            <p className="text-[10px] text-white/50 truncate">{roleLabel}</p>
                        </div>
                    </Link>
                    <button
                        onClick={() => logout()}
                        className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-red-500/10 text-red-300 hover:bg-red-500 hover:text-white transition-all text-xs font-bold uppercase tracking-wider border border-red-500/20"
                    >
                        <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                </div>
            </aside>

            <div className="flex-grow flex flex-col min-w-0 h-dvh overflow-y-auto bg-[#F8F6F2]">
                <header className="lg:hidden bg-white/95 backdrop-blur px-4 py-3 flex items-center justify-between sticky top-0 z-30 shadow-[0_1px_0_rgba(67,46,22,.06)]">
                    <div className="flex items-center gap-3 min-w-0">
                        <button onClick={() => setIsSidebarOpen(true)} aria-label="Open menu" className="w-10 h-10 flex items-center justify-center bg-[#F8F6F2] rounded-full text-[#432e16] hover:bg-[#d17600]/10"><Menu className="w-5 h-5" /></button>
                        <span className="font-agency text-xl text-[#432e16] pt-1 truncate min-w-0">{pageTitle}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <NotificationsBell media="(max-width: 1023.98px)" />
                        <button onClick={() => logout()} aria-label="Sign out" title="Sign out" className="p-2 rounded-lg text-red-500 hover:bg-red-50"><LogOut className="w-5 h-5" /></button>
                        <Link href="/admin/profile" aria-label="My profile" className="relative w-9 h-9 rounded-full bg-[#432e16] text-white flex items-center justify-center text-sm font-bold overflow-hidden ring-2 ring-[#d17600]/30">
                            {user?.photoURL ? <Image src={user.photoURL} alt="" fill sizes="36px" className="object-cover" /> : <span>{getInitials(user?.displayName)}</span>}
                        </Link>
                    </div>
                </header>
                <main id="admin-main" className="flex-grow px-4 py-5 md:p-8 max-w-7xl mx-auto w-full">
                    {allowed ? children : <AccessRestricted role={roleLabel} message={RESTRICTED_MESSAGE} />}
                </main>
                {allowed && editCollection && editId && <VersionHistory path={`${editCollection}/${editId}`} />}
            </div>
        </div>
    );
}
