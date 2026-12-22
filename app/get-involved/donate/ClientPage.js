"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DarkHero } from '@/components/site/ui';
import Loader from '@/components/Loader';
// Firebase
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy } from 'firebase/firestore';
import { getDocs } from '@/lib/publicReads';
import { 
    Heart, ArrowRight, ShieldCheck, Globe, 
    PieChart, MessageCircle, ChevronRight, Gift 
} from 'lucide-react';

export default function DonateOverviewPage() {
    const [funds, setFunds] = useState([]);
    const [loading, setLoading] = useState(true);

    // --- FETCH FUNDS ---
    useEffect(() => {
        const fetchFunds = async () => {
            try {
                // Fetch only ACTIVE and PUBLIC funds
                const q = query(
                    collection(db, "donation_funds"),
                    where("status", "==", "Active"), 
                    where("visibility", "==", "Public"),
                    orderBy("createdAt", "desc")
                );
                
                const snapshot = await getDocs(q);
                const fetchedFunds = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                setFunds(fetchedFunds);
            } catch (error) {
                console.error("Error fetching funds:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchFunds();
    }, []);

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow">
                
                <DarkHero image="/images/heroes/get-involved-donate-hero.webp" badge="Donate" BadgeIcon={Heart}
                    title="Invest in Humanity" subtitle="Your gift funds education, essential resources and stronger communities.">
                    <div className="mt-5 grid grid-cols-2 gap-2.5 max-w-sm mx-auto">
                        <Link href="#funds" className="ui-press inline-flex items-center justify-center gap-2 h-11 rounded-full bg-brand-gold text-white text-[13px] font-bold hover:bg-white hover:text-brand-brown-dark transition-colors">Give now <ArrowRight className="w-4 h-4" /></Link>
                        <Link href="/about" className="ui-press inline-flex items-center justify-center h-11 rounded-full bg-white/10 border border-white/20 text-white text-[13px] font-bold hover:bg-white hover:text-brand-brown-dark transition-colors">Our work</Link>
                    </div>
                </DarkHero>

                {/* 2. TRUST INDICATORS */}
                <section className="pb-4 md:py-12">
                    <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-8">
                        <div className="flex items-start gap-4">
                            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center text-green-600 flex-shrink-0">
                                <ShieldCheck className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="font-bold text-gray-800 text-lg">Secure & Transparent</h3>
                                <p className="text-sm text-gray-500 mt-1">We use encrypted payment gateways and provide clear reporting on all fund usage.</p>
                            </div>
                        </div>
                        <div className="flex items-start gap-4">
                            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 flex-shrink-0">
                                <PieChart className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="font-bold text-gray-800 text-lg">Direct Impact</h3>
                                <p className="text-sm text-gray-500 mt-1">Our administrative costs are covered separately, maximizing the value of your gift.</p>
                            </div>
                        </div>
                        <div className="flex items-start gap-4">
                            <div className="w-12 h-12 bg-brand-sand/50 rounded-full flex items-center justify-center text-brand-brown-dark flex-shrink-0">
                                <Globe className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="font-bold text-gray-800 text-lg">Community Focused</h3>
                                <p className="text-sm text-gray-500 mt-1">Rooted in local values, we solve real problems for real people in our community.</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 3. FUNDS GRID */}
                <section id="funds" className="py-10 md:py-28 max-w-7xl mx-auto px-6">
                    <div className="text-center mb-8 md:mb-16">
                        <h2 className="font-agency text-[28px] text-brand-brown-dark mb-4 md:text-4xl">Choose a Cause</h2>
                        <div className="w-20 h-1 bg-brand-gold mx-auto rounded-full"></div>
                        <p className="mt-4 text-gray-500 max-w-lg mx-auto">Select a specific fund to support, or contribute to our general mission.</p>
                    </div>

                    {loading ? (
                        <div className="flex justify-center py-10 md:py-20">
                            <Loader size="lg" />
                        </div>
                    ) : funds.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                            {/* DYNAMIC FUNDS */}
                            {funds.map(fund => (
                                <FundCard key={fund.id} fund={fund} />
                            ))}
                        </div>
                    ) : (
                        // --- NO FUNDS AVAILABLE STATE ---
                        <div className="flex flex-col items-center justify-center text-center py-10 bg-gray-50 rounded-3xl border border-gray-100 max-w-2xl mx-auto md:py-16">
                            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm mb-4 border border-gray-100">
                                <Heart className="w-8 h-8 text-gray-300" />
                            </div>
                            <h3 className="font-agency text-[21px] text-gray-600 mb-2 md:text-2xl">No Active Online Campaigns</h3>
                            <p className="text-gray-500 max-w-md mb-8 px-4">
                                We currently do not have specific funds listed for online payment. However, your support is vital to our mission. Please reach out to us directly to make a contribution.
                            </p>
                            <Link href="/contact" className="inline-flex items-center gap-2 px-6 py-3 bg-brand-brown-dark text-white font-bold rounded-xl hover:bg-brand-gold transition-colors shadow-md">
                                <MessageCircle className="w-4 h-4" /> Contact Team to Donate
                            </Link>
                        </div>
                    )}
                </section>

                {/* 4. OFFLINE DONATION CTA */}
                <section className="bg-brand-brown-dark text-white py-10 md:py-16">
                    <div className="max-w-4xl mx-auto px-6 text-center">
                        <h2 className="font-agency text-[26px] mb-4 md:text-3xl">Prefer In-Kind Donations?</h2>
                        <p className="text-white/70 mb-8 font-lato">
                            We gratefully accept in-kind support, like food, clothing, stationeries, and other resources. 
                            Contact our support team for arrangement.
                        </p>
                        <Link href="/contact" className="inline-flex items-center gap-2 text-brand-gold font-bold hover:text-white transition-colors border-b-2 border-brand-gold pb-1 hover:border-white">
                            Contact Support Team <ChevronRight className="w-4 h-4" />
                        </Link>
                    </div>
                </section>

            </main>
            <Footer />
        </div>
    );
}

// --- SUB-COMPONENT: FUND CARD ---
function FundCard({ fund }) {
    return (
        <div className="group flex flex-col bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-sm transition-all duration-300 hover:-translate-y-2 hover:shadow-xl">
            
            {/* Image Header */}
            <div className="relative w-full h-56 bg-gray-200 overflow-hidden">
                <Image 
                    src={fund.coverImage || "/fallback.webp"} 
                    alt={fund.title} 
                    fill 
                    className="object-cover transition-transform duration-700 group-hover:scale-110" 
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                
                {/* Badge */}
                <div className="absolute top-4 left-4">
                    <span className="bg-white/90 backdrop-blur text-brand-brown-dark text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider shadow-sm">
                        Active Fund
                    </span>
                </div>
            </div>

            {/* Content */}
            <div className="p-5 flex flex-col flex-grow md:p-8">
                <h3 className="font-agency text-[21px] text-brand-brown-dark mb-2 group-hover:text-brand-gold transition-colors md:text-2xl">
                    {fund.title}
                </h3>
                {fund.tagline && (
                    <p className="text-xs font-bold text-brand-gold uppercase tracking-wide mb-4">
                        {fund.tagline}
                    </p>
                )}
                <p className="text-gray-500 text-sm leading-relaxed mb-6 line-clamp-3 flex-grow">
                    {fund.description}
                </p>

                {/* Action */}
                <Link 
                    href={`/get-involved/donate/${fund.id}`} 
                    className="w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all bg-gray-50 text-gray-700 hover:bg-brand-brown-dark hover:text-white"
                >
                    <Heart className="w-4 h-4" />
                    Donate Now
                </Link>
            </div>
        </div>
    );
}