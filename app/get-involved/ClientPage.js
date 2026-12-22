"use client";

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DarkHero, LightHero, SectionTitle } from '@/components/site/ui';
import { Heart, Users, Handshake, ArrowRight, ShieldCheck, Globe, Star } from 'lucide-react';

export default function GetInvolvedPage() {

    const actions = [
        {
            id: 'donate',
            title: "Make a Donation",
            description: "Your Sadaqah and Zakat help us sustain our schools, feed the hungry, and spread beneficial knowledge to those who need it most.",
            link: "/get-involved/donate",
            icon: Heart, 
            color: "text-red-500",
            bgColor: "bg-red-50",
            btnText: "Donate Now",
            btnStyle: "bg-brand-gold text-white hover:bg-brand-brown-dark"
        },
        {
            id: 'volunteer',
            title: "Become a Volunteer",
            description: "Dedicate your time and skills. Whether you are a teacher, medic, engineer, or creative, your service matters to the Ummah.",
            link: "/get-involved/volunteer",
            icon: Users,
            color: "text-blue-500",
            bgColor: "bg-blue-50",
            btnText: "Join the Team",
            btnStyle: "bg-brand-brown-dark text-white hover:bg-brand-gold"
        },
        {
            id: 'partner',
            title: "Partner With Us",
            description: "Collaborate with us as an organization, corporate body, or institution to create larger scale impact and sustainable development.",
            link: "/get-involved/partner-with-us",
            icon: Handshake,
            color: "text-green-600",
            bgColor: "bg-green-50",
            btnText: "Collaborate",
            btnStyle: "bg-brand-sand text-brand-brown-dark hover:bg-brand-brown-dark hover:text-white"
        }
    ];

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow pb-16">

                {/* 1. HERO SECTION */}
                <LightHero image="/images/heroes/get-involved-overview-hero.webp" title={"Get Involved"} subtitle={"\"The best of people are those that bring most benefit to the rest of mankind.\" \u2014 Prophet Muhammad (SAW)"} />

                {/* 2. ACTIONS: same row card as the homepage "Get Involved" */}
                <section className="px-5 md:px-8 mb-8 md:mb-16">
                    <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-2.5 md:gap-5">
                        {actions.map((action) => {
                            const Icon = action.icon;
                            return (
                                <Link key={action.id} href={action.link} data-reveal className="ui-lift group flex flex-col gap-3 rounded-[22px] bg-white p-4 md:p-6">
                                    <span className="flex items-center gap-3">
                                        <span className={`w-11 h-11 md:w-14 md:h-14 rounded-2xl ${action.bgColor} flex items-center justify-center shrink-0`}><Icon className={`w-5 h-5 md:w-7 md:h-7 ${action.color}`} /></span>
                                        <span className="font-agency text-[20px] md:text-2xl leading-tight text-brand-brown-dark">{action.title}</span>
                                    </span>
                                    <span lang="en" className="typeset block text-[13.5px] md:text-sm leading-relaxed text-gray-500 flex-1">{action.description}</span>
                                    <span className="self-start inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-brand-gold text-white text-[13px] font-bold group-hover:bg-brand-brown-dark transition-colors">{action.btnText} <ArrowRight className="w-4 h-4" /></span>
                                </Link>
                            );
                        })}
                    </div>
                </section>

                {/* 3. WHY SUPPORT (no figures until the foundation confirms them) */}
                <section className="px-5 md:px-8 max-w-6xl mx-auto">
                    <div className="bg-brand-brown-dark rounded-[22px] p-5 md:p-8 text-white relative overflow-hidden">
                        <div className="absolute -top-12 -right-12 w-40 h-40 bg-brand-gold/15 rounded-full blur-2xl" />
                        <h2 className="relative font-agency text-[23px] md:text-4xl mb-4 md:mb-6">Why support Al-Asad?</h2>
                        <ul className="relative grid gap-3 md:grid-cols-3 md:gap-5">
                            {[
                                { icon: ShieldCheck, title: 'Trust and accountability', text: 'You choose the fund your gift supports, and we use it for that purpose.' },
                                { icon: Globe, title: 'Close to the community', text: 'Qur’an classes, Ramadan support, orphans, widows and skills training in Katsina.' },
                                { icon: Star, title: 'Sadaqah Jariyah', text: 'Knowledge that keeps benefiting people is a reward that does not stop.' },
                            ].map(({ icon: Icon, title, text }) => (
                                <li key={title} className="flex items-start gap-3 rounded-2xl bg-white/[0.06] p-3.5 md:p-5">
                                    <span className="w-10 h-10 rounded-xl bg-white/10 text-brand-gold flex items-center justify-center shrink-0"><Icon className="w-5 h-5" /></span>
                                    <span className="min-w-0">
                                        <span className="block font-bold text-[14px] md:text-[15px] text-white">{title}</span>
                                        <span className="block mt-0.5 text-[12.5px] md:text-[13px] leading-relaxed text-white/65">{text}</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

            </main>

            <Footer />
        </div>
    );
}