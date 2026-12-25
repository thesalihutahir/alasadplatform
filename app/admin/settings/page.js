"use client";

import React from 'react';
import Link from 'next/link';
import { Users, Globe, ChevronRight, ShieldCheck, Briefcase, LayoutTemplate, ShieldAlert, BarChart3, Power, Lock, BookOpenText, Building2, Quote, Bug, KeyRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import PageHeader from '@/components/admin/PageHeader';

const OPTIONS = [
    { title: 'Contact & Social', description: 'Office address, phone numbers, emails and social media links shown across the site.', icon: Globe, href: '/admin/settings/contact', color: 'text-blue-600', bg: 'bg-blue-50', cap: 'settings.read' },
    { title: 'Homepage', description: 'Hero section, announcement ticker, featured content and which sections appear.', icon: LayoutTemplate, href: '/admin/settings/homepage', color: 'text-emerald-600', bg: 'bg-emerald-50', cap: 'settings.read' },
    { title: 'About & Mission', description: 'About text in English, Hausa and Arabic, mission, vision and photos. Also feeds the homepage and the apps.', icon: BookOpenText, href: '/admin/settings/about', color: 'text-amber-700', bg: 'bg-amber-50', cap: 'settings.read' },
    { title: 'Chairman’s Message', description: 'The chairman’s photo, name and message on the About page and in the apps.', icon: Quote, href: '/admin/settings/chairman', color: 'text-[#d17600]', bg: 'bg-orange-50', cap: 'settings.read' },
    { title: 'Partner Logos', description: 'Partner organisations and logos for the About page. Hidden while the list is empty.', icon: Building2, href: '/admin/settings/partner-logos', color: 'text-teal-600', bg: 'bg-teal-50', cap: 'settings.read' },
    { title: 'Media Team', description: 'Team members displayed on the contact page.', icon: Users, href: '/admin/settings/team', color: 'text-purple-600', bg: 'bg-purple-50', cap: 'directory.read' },
    { title: 'Leadership', description: 'Executive profiles for the "About Us" leadership section.', icon: Briefcase, href: '/admin/settings/leadership', color: 'text-amber-600', bg: 'bg-amber-50', cap: 'directory.read' },
    { title: 'Site Status', description: 'Maintenance mode and the online-donations switch.', icon: Power, href: '/admin/settings/site-status', color: 'text-rose-600', bg: 'bg-rose-50', cap: 'settings.read' },
    { title: 'Analytics', description: 'Google Analytics and Meta Pixel tracking IDs.', icon: BarChart3, href: '/admin/settings/integrations', color: 'text-indigo-600', bg: 'bg-indigo-50', cap: 'settings.read' },
    { title: 'Two-step sign-in', description: 'An emailed code for Super Admins on each new device, and the devices you trust.', icon: ShieldCheck, href: '/admin/settings/security', color: 'text-green-700', bg: 'bg-green-50', cap: 'admins.read' },
    { title: 'App problem reports', description: 'Errors the Al-Asad app and the Admin app send by themselves, so they get fixed quickly.', icon: Bug, href: '/admin/settings/app-problems', color: 'text-slate-600', bg: 'bg-slate-100', cap: 'admins.read' },
    { title: 'iPhone notification keys', description: 'Make the one pair of keys the iPhone versions need for notifications.', icon: KeyRound, href: '/admin/settings/web-push-keys', color: 'text-sky-700', bg: 'bg-sky-50', cap: 'admins.read' },
    { title: 'Admins & Roles', description: 'Invite administrators, assign roles and control access.', icon: ShieldAlert, href: '/admin/settings/admin-users', color: 'text-red-600', bg: 'bg-red-50', cap: 'admins.read' },
];

export default function SettingsPage() {
    const { can } = useAuth();
    return (
        <div className="space-y-4 max-w-5xl mx-auto pb-12 font-lato">
            <PageHeader title="Settings & Configuration" description="Manage how the website looks, who it contacts and who can administer it." />
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {OPTIONS.map((o) => {
                    const locked = !can(o.cap);
                    return (
                        <Link key={o.href} href={o.href} className="ui-press group flex items-center gap-3 rounded-[18px] bg-white p-3 transition-shadow hover:shadow-[0_8px_22px_-14px_rgba(67,46,22,.35)]">
                            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${o.bg} ${o.color}`}><o.icon className="h-5 w-5" aria-hidden="true" /></span>
                            <span className="min-w-0 flex-1">
                                <span className="block text-[14px] font-bold text-[#432e16] group-hover:text-[#d17600]">{o.title}</span>
                                <span className="block text-[12px] leading-snug text-gray-500 line-clamp-2">{o.description}</span>
                            </span>
                            {locked ? <span className="flex shrink-0 items-center gap-1 rounded-full bg-gray-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-500"><Lock className="h-3 w-3" aria-hidden="true" />Super Admin</span>
                                : <ChevronRight className="h-5 w-5 shrink-0 text-gray-300 group-hover:text-[#d17600]" aria-hidden="true" />}
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
