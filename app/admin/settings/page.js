"use client";

import React from 'react';
import Link from 'next/link';
import { Users, Globe, ChevronRight, Briefcase, LayoutTemplate, ShieldAlert, BarChart3, Power, Lock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import PageHeader from '@/components/admin/PageHeader';

const OPTIONS = [
    { title: 'Contact & Social', description: 'Office address, phone numbers, emails and social media links shown across the site.', icon: Globe, href: '/admin/settings/contact', color: 'text-blue-600', bg: 'bg-blue-50', cap: 'settings.read' },
    { title: 'Homepage', description: 'Hero section, announcement ticker, featured content and which sections appear.', icon: LayoutTemplate, href: '/admin/settings/homepage', color: 'text-emerald-600', bg: 'bg-emerald-50', cap: 'settings.read' },
    { title: 'Media Team', description: 'Team members displayed on the contact page.', icon: Users, href: '/admin/settings/team', color: 'text-purple-600', bg: 'bg-purple-50', cap: 'directory.read' },
    { title: 'Leadership', description: 'Executive profiles for the "About Us" leadership section.', icon: Briefcase, href: '/admin/settings/leadership', color: 'text-amber-600', bg: 'bg-amber-50', cap: 'directory.read' },
    { title: 'Site Status', description: 'Maintenance mode and the online-donations switch.', icon: Power, href: '/admin/settings/site-status', color: 'text-rose-600', bg: 'bg-rose-50', cap: 'settings.read' },
    { title: 'Analytics', description: 'Google Analytics and Meta Pixel tracking IDs.', icon: BarChart3, href: '/admin/settings/integrations', color: 'text-indigo-600', bg: 'bg-indigo-50', cap: 'settings.read' },
    { title: 'Admins & Roles', description: 'Invite administrators, assign roles and control access.', icon: ShieldAlert, href: '/admin/settings/admin-users', color: 'text-red-600', bg: 'bg-red-50', cap: 'admins.read' },
];

export default function SettingsPage() {
    const { can } = useAuth();
    return (
        <div className="space-y-8 max-w-6xl mx-auto pb-12 font-lato">
            <PageHeader title="Settings & Configuration" description="Manage how the website looks, who it contacts and who can administer it." />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {OPTIONS.map((o) => {
                    const locked = !can(o.cap);
                    return (
                        <Link key={o.href} href={o.href} className="group rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition-all hover:border-brand-gold/30 hover:shadow-md">
                            <div className="mb-4 flex items-center justify-between">
                                <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${o.bg} ${o.color}`}><o.icon className="h-6 w-6" aria-hidden="true" /></div>
                                {locked ? <span className="flex items-center gap-1 rounded-full bg-gray-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-500"><Lock className="h-3 w-3" aria-hidden="true" />Super Admin</span>
                                    : <ChevronRight className="h-5 w-5 text-gray-300 transition-colors group-hover:text-brand-gold" aria-hidden="true" />}
                            </div>
                            <h2 className="mb-2 font-agency text-xl text-brand-brown-dark">{o.title}</h2>
                            <p className="text-sm leading-relaxed text-gray-500">{o.description}</p>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
