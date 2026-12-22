"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DarkHero, LightHero, SectionTitle } from '@/components/site/ui';
import Loader from '@/components/Loader';
import { ItemRow, EmptyState } from '@/components/site/detail';
// Firebase Imports
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy } from 'firebase/firestore';
import { getDocs } from '@/lib/publicReads';
import { Heart, Users, CheckCircle, MapPin, ArrowRight, Gift } from 'lucide-react';

export default function CommunityDevelopmentPage() {

    // --- STATE ---
    const [programs, setPrograms] = useState([]);
    const [loading, setLoading] = useState(true);

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchPrograms = async () => {
            try {
                // Fetch only 'Community Development' programs
                const q = query(
                    collection(db, "programs"),
                    where("category", "==", "Community Development"),
                    orderBy("createdAt", "desc")
                );

                const snapshot = await getDocs(q);
                const data = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                setPrograms(data);
            } catch (error) {
                console.error("Error fetching community programs:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchPrograms();
    }, []);

    // Filter Active vs Others
    const activePrograms = programs.filter(p => p.status === 'Active');
    const otherPrograms = programs.filter(p => p.status !== 'Active');

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato text-brand-brown-dark">
            <Header />

            <main className="flex-grow pb-16">

                {/* 1. HERO SECTION (Refined Design) */}
                <DarkHero image="/images/heroes/programs-community-development-hero.webp" title={"Community Development"} subtitle={"Extending the mercy of Islam through tangible support, welfare, and humanitarian services to uplift the most vulnerable."} badge="Program pillar" />

                {/* 2. AIMS & OBJECTIVES */}
                <section className="px-5 md:px-8 mt-6">
                    <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-24 items-center">
                        <div className="space-y-8">
                            <h2 className="font-agency text-[26px] md:text-5xl lg:text-6xl text-brand-brown-dark leading-[0.9]">
                                Serving Humanity,<br />
                                <span className="text-brand-gold">Strengthening Bonds.</span>
                            </h2>
                            <div lang="en" className="typeset space-y-3 text-[15px] text-gray-600 leading-relaxed font-lato">
                                <p>
                                    At Al-Asad Foundation, we believe that spiritual growth and physical well-being are inseparable. Our community development initiatives are designed to be the "hands and feet" of our faith—translating the Quranic injunctions of charity (Sadaqah) and brotherhood (Ukhuwwah) into concrete actions.
                                </p>
                                <p>
                                    Our primary objective is to eradicate hunger, provide clean water, and offer social safety nets for widows and orphans. We strive to build a resilient community where no neighbor sleeps hungry.
                                </p>
                            </div>

                            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6">
                                {['Hunger Relief', 'Clean Water Access', 'Orphan Care', 'Crisis Response'].map((item, i) => (
                                    <li key={i} className="flex items-center gap-3 text-brand-brown-dark font-bold text-sm bg-gray-50 px-5 py-4 rounded-xl border border-gray-100 hover:border-brand-gold/30 transition-colors">
                                        <CheckCircle className="w-5 h-5 text-green-500" /> {item}
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div data-reveal className="relative h-[300px] md:h-[460px] w-full rounded-[22px] overflow-hidden">
                            <Image 
                                src="/images/heroes/programs-community-development-hero.webp" 
                                alt="Food Distribution" 
                                fill 
                                className="object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"></div>
                            <div className="absolute bottom-5 left-5 right-5 text-white max-w-sm">
                                <p className="font-agency text-[22px] mb-1 md:text-3xl">Compassion in Action</p>
                                <p className="text-sm opacity-90 leading-relaxed">Bringing hope to those who need it most.</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 3. DYNAMIC PROGRAMS LIST (Active - Beautiful Cards) */}
                <section className="px-5 md:px-8 mt-9 max-w-6xl mx-auto">
                    <SectionTitle eyebrow="Ongoing efforts" title="Active projects" size="sm" className="mb-3" />
                    {loading ? (
                        <div className="flex justify-center py-12"><Loader size="md" /></div>
                    ) : activePrograms.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {activePrograms.map((program) => (
                                <ItemRow key={program.id} href={`/programs/${program.id}`} image={program.coverImage || '/fallback.webp'} shape="wide"
                                    title={program.title} badge="Active" meta={[program.location, program.beneficiaries].filter(Boolean).join(' · ')} />
                            ))}
                        </div>
                    ) : (
                        <EmptyState icon={Heart} title="Nothing active right now" text="No active welfare projects at the moment." />
                    )}
                </section>

                {!loading && otherPrograms.length > 0 && (
                    <section className="px-5 md:px-8 mt-9 max-w-6xl mx-auto">
                        <SectionTitle eyebrow="Archive and planning" title="Past and planned" size="sm" className="mb-3" />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {otherPrograms.map((prog) => (
                                <ItemRow key={prog.id} href={`/programs/${prog.id}`} image={prog.coverImage || '/fallback.webp'} shape="wide"
                                    title={prog.title} badge={prog.status} meta={prog.location} />
                            ))}
                        </div>
                    </section>
                )}

                {/* 5. IMPACT STATS */}
                <section className="mt-9 py-8 bg-white/60 md:py-14">
                    <div className="max-w-4xl mx-auto px-6 grid grid-cols-2 gap-7 text-center divide-x divide-brand-brown-dark/10 md:gap-12">
                        <div className="p-4">
                            <h3 className="font-agency text-[34px] md:text-6xl text-brand-gold mb-2">1000+</h3>
                            <p className="font-lato text-brand-brown-dark text-[10.5px] md:text-sm uppercase tracking-wider font-bold opacity-70">
                                Meals Served
                            </p>
                        </div>
                        <div className="p-4">
                            <h3 className="font-agency text-[34px] md:text-6xl text-brand-gold mb-2">50+</h3>
                            <p className="font-lato text-brand-brown-dark text-[10.5px] md:text-sm uppercase tracking-wider font-bold opacity-70">
                                Widows Supported
                            </p>
                        </div>
                    </div>
                </section>

                {/* 6. CTA */}
                <section className="px-5 md:px-8 mt-9 mb-4">
                    <div className="max-w-5xl mx-auto bg-brand-brown-dark rounded-[22px] p-6 md:p-10 text-center text-white relative overflow-hidden">
                        {/* Background Deco */}
                        <div className="absolute top-0 right-0 w-64 h-64 bg-brand-gold opacity-10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>

                        <Users className="w-8 h-8 text-brand-gold mx-auto mb-3" />

                        <h3 className="font-agency text-[24px] md:text-[32px] mb-2 relative z-10">Be the Helping Hand</h3>
                        <p className="font-lato text-[14px] md:text-[16px] text-white/80 mb-5 relative z-10 italic max-w-2xl mx-auto leading-relaxed">
                            "The best of people are those that bring most benefit to the rest of mankind."
                        </p>
                        <Link
                            href="/get-involved/donate"
                            className="ui-press relative z-10 inline-flex items-center gap-2 h-11 px-6 rounded-full bg-brand-gold text-white text-[13.5px] font-bold hover:bg-white hover:text-brand-brown-dark transition-colors"
                        >
                            Donate to Welfare <ArrowRight className="w-5 h-5" />
                        </Link>
                    </div>
                </section>

            </main>

            <Footer />
        </div>
    );
}
