"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DarkHero, LightHero, SectionTitle } from '@/components/site/ui';
import Loader from '@/components/Loader';
import { ItemRow } from '@/components/site/detail';
// Firebase
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy, limit } from 'firebase/firestore';
import { getDocs } from '@/lib/publicReads';

import { 
    GraduationCap, 
    HandHeart, 
    Lightbulb,
    ArrowRight,
    Calendar,
    MapPin,
    Layers
} from 'lucide-react';

export default function ProgramsPage() {

    // --- STATE ---
    const [recentPrograms, setRecentPrograms] = useState([]);
    const [loading, setLoading] = useState(true);

    // --- FETCH RECENT PROGRAMS ---
    useEffect(() => {
        const fetchRecent = async () => {
            try {
                // Fetch 3 latest 'Active' programs from ANY category
                const q = query(
                    collection(db, "programs"),
                    where("status", "==", "Active"),
                    orderBy("createdAt", "desc"),
                    limit(3)
                );

                const snapshot = await getDocs(q);
                const data = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                setRecentPrograms(data);
            } catch (error) {
                console.error("Error fetching recent programs:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchRecent();
    }, []);

    // Static Category Configuration
    const categories = [
        {
            id: 'education',
            title: 'Educational Support',
            description: 'Nurturing minds through Qur’anic values, scholarships, and academic excellence initiatives.',
            link: '/programs/educational-support',
            image: '/images/heroes/programs-educational-support-hero.webp', 
            icon: GraduationCap 
        },
        {
            id: 'community',
            title: 'Community Development',
            description: 'Empowering society through welfare, hunger relief, and sustainable aid projects.',
            link: '/programs/community-development',
            image: '/images/heroes/programs-community-development-hero.webp', 
            icon: HandHeart
        },
        {
            id: 'training',
            title: 'Training & Innovation',
            description: 'Equipping the future generation with digital skills, workshops, and modern vocational training.',
            link: '/programs/training-and-innovation',
            image: '/images/heroes/programs-training-innovation-hero.webp', 
            icon: Lightbulb
        }
    ];

    // Helper: Format Date
    const formatDate = (timestamp) => {
        if (!timestamp) return '';
        const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp.seconds * 1000); // Handle Firestore Timestamp
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato text-brand-brown-dark">
            <Header />

            <main className="flex-grow pb-16">

                {/* 1. HERO SECTION (Redesigned) */}
                <DarkHero image="/images/heroes/programs-overview-hero.webp" title={"Impact & Outreach"} subtitle={"A holistic approach to serving humanity\u2014building minds, supporting lives, and innovating for the future."} badge="Our Initiatives" />
                {/* 2. PROGRAM PILLARS */}
                <section className="px-5 md:px-8 mt-5 max-w-6xl mx-auto">
                    <SectionTitle title="Our pillars" size="sm" className="mb-3" />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
                        {categories.map((cat) => {
                            const IconComponent = cat.icon;
                            return (
                                <Link key={cat.id} href={cat.link} data-reveal
                                    className="ui-lift group flex md:flex-col items-center md:items-stretch gap-3 p-2.5 md:p-0 bg-white rounded-[22px] overflow-hidden">
                                    <span className="relative shrink-0 w-24 h-24 md:w-full md:h-40 rounded-2xl md:rounded-none overflow-hidden bg-brand-sand">
                                        <Image src={cat.image} alt="" fill sizes="(max-width:768px) 96px, 33vw" className="object-cover group-hover:scale-105 transition-transform duration-700" />
                                        <span className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/35 backdrop-blur text-white flex items-center justify-center"><IconComponent className="w-4 h-4" /></span>
                                    </span>
                                    <span className="min-w-0 flex-1 md:p-4 md:pt-1">
                                        <span className="block font-agency text-[20px] md:text-[22px] leading-tight text-brand-brown-dark group-hover:text-brand-gold transition-colors">{cat.title}</span>
                                        <span className="block text-[12.5px] text-gray-500 leading-relaxed mt-1 line-clamp-2">{cat.description}</span>
                                        <span className="inline-flex items-center gap-1 mt-2 text-[11.5px] font-bold text-brand-gold">Explore <ArrowRight className="w-3 h-3" /></span>
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                </section>

                {/* 3. RECENT INITIATIVES */}
                {!loading && recentPrograms.length > 0 && (
                    <section className="px-5 md:px-8 mt-9 max-w-6xl mx-auto">
                        <SectionTitle title="Recent initiatives" size="sm" className="mb-3" />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {recentPrograms.map((program) => (
                                <ItemRow key={program.id} href={`/programs/${program.id}`} image={program.coverImage || '/fallback.webp'} shape="wide"
                                    title={program.title} badge={program.category}
                                    meta={[program.location, program.createdAt && formatDate(program.createdAt)].filter(Boolean).join(' · ')} />
                            ))}
                        </div>
                    </section>
                )}

                {/* 4. CTA */}
                <section className="px-5 md:px-8 mt-9 max-w-6xl mx-auto">
                    <div data-reveal className="bg-brand-brown-dark rounded-[22px] p-6 md:p-10 text-center text-white relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-48 h-48 bg-brand-gold/10 rounded-full blur-3xl -mr-12 -mt-12 pointer-events-none"></div>
                        <HandHeart className="relative w-7 h-7 text-brand-gold mx-auto mb-3" />
                        <h3 className="relative font-agency text-[24px] md:text-[32px] mb-2">Support our mission</h3>
                        <p className="relative text-[13.5px] md:text-[15px] text-white/75 mb-5 max-w-xl mx-auto leading-relaxed">Your contribution fuels these initiatives and brings hope to communities.</p>
                        <Link href="/get-involved/donate" className="ui-press relative inline-flex items-center gap-2 h-11 px-6 rounded-full bg-brand-gold text-white text-[13.5px] font-bold hover:bg-white hover:text-brand-brown-dark transition-colors">
                            Donate now <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>
                </section>

            </main>

            <Footer />
        </div>
    );
}
