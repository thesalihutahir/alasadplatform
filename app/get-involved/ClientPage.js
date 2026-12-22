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
                                <Link key={action.id} href={action.link} data-reveal className="ui-lift group flex md:flex-col md:items-start items-center gap-3.5 rounded-[22px] bg-white p-3.5 md:p-6">
                                    <span className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl ${action.bgColor} flex items-center justify-center shrink-0`}><Icon className={`w-6 h-6 md:w-7 md:h-7 ${action.color}`} /></span>
                                    <span className="flex-1 min-w-0">
                                        <span className="block font-agency text-lg md:text-2xl leading-tight text-brand-brown-dark">{action.title}</span>
                                        <span className="block text-[12px] md:text-sm text-gray-500 line-clamp-2 md:line-clamp-none md:mt-1">{action.description}</span>
                                    </span>
                                    <span className="shrink-0 inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-brand-gold text-white text-[12px] md:text-sm font-bold group-hover:bg-brand-brown-dark transition-colors">{action.btnText} <ArrowRight className="w-3.5 h-3.5" /></span>
                                </Link>
                            );
                        })}
                    </div>
                </section>

                {/* 3. IMPACT PREVIEW / MOTIVATION */}
                <section className="px-6 md:px-12 lg:px-24 max-w-7xl mx-auto">
                    <div className="bg-brand-brown-dark rounded-3xl p-6 md:p-16 text-center text-white relative overflow-hidden shadow-2xl">
                        <div className="absolute top-0 left-0 w-64 h-64 bg-white opacity-5 rounded-full blur-3xl -ml-20 -mt-20"></div>
                        <div className="absolute bottom-0 right-0 w-64 h-64 bg-brand-gold opacity-10 rounded-full blur-3xl -mr-20 -mb-20"></div>

                        <h2 className="font-agency text-[21px] md:text-4xl mb-8 relative z-10">
                            Why Support Al-Asad?
                        </h2>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12 mt-8 md:mt-12 relative z-10 divide-y md:divide-y-0 md:divide-x divide-white/10">

                            {/* Stat 1 */}
                            <div className="flex flex-col items-center pt-8 md:pt-0">
                                <div className="mb-4 bg-white/10 p-3 rounded-full text-brand-gold">
                                    <ShieldCheck className="w-8 h-8" />
                                </div>
                                <h3 className="text-[28px] md:text-5xl font-agency text-brand-gold mb-2">100%</h3>
                                <p className="text-xs md:text-sm font-lato uppercase tracking-widest opacity-80">Transparent & Accountable</p>
                            </div>

                            {/* Stat 2 */}
                            <div className="flex flex-col items-center pt-8 md:pt-0">
                                <div className="mb-4 bg-white/10 p-3 rounded-full text-brand-gold">
                                    <Globe className="w-8 h-8" />
                                </div>
                                <h3 className="text-[28px] md:text-5xl font-agency text-brand-gold mb-2">500+</h3>
                                <p className="text-xs md:text-sm font-lato uppercase tracking-widest opacity-80">Lives Impacted Annually</p>
                            </div>

                            {/* Stat 3 */}
                            <div className="flex flex-col items-center pt-8 md:pt-0">
                                <div className="mb-4 bg-white/10 p-3 rounded-full text-brand-gold">
                                    <Star className="w-8 h-8" />
                                </div>
                                <h3 className="text-[28px] md:text-5xl font-agency text-brand-gold mb-2">Jariyah</h3>
                                <p className="text-xs md:text-sm font-lato uppercase tracking-widest opacity-80">Endless Reward</p>
                            </div>
                        </div>
                    </div>
                </section>

            </main>

            <Footer />
        </div>
    );
}