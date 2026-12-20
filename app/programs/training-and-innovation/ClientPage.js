"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Loader from '@/components/Loader';
// Firebase Imports
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy } from 'firebase/firestore';
import { getDocs } from '@/lib/publicReads';
import { Laptop, Briefcase, Cpu, Code, ArrowRight, CheckCircle, Target, Calendar, MapPin, Users } from 'lucide-react';

export default function TrainingInnovationPage() {

    // --- STATE ---
    const [programs, setPrograms] = useState([]);
    const [loading, setLoading] = useState(true);

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchPrograms = async () => {
            try {
                // Fetch only 'Training & Innovation' programs
                const q = query(
                    collection(db, "programs"),
                    where("category", "==", "Training & Innovation"),
                    orderBy("createdAt", "desc")
                );

                const snapshot = await getDocs(q);
                const data = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                setPrograms(data);
            } catch (error) {
                console.error("Error fetching training programs:", error);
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
        <div className="min-h-screen flex flex-col bg-white font-lato text-brand-brown-dark">
            <Header />

            <main className="flex-grow pb-16">

                {/* 1. HERO SECTION (Refined Design) */}
                <section className="relative h-[60vh] min-h-[500px] w-full flex items-center justify-center overflow-hidden bg-brand-brown-dark mb-20">
                    <Image
                        src="/images/heroes/programs-training-innovation-hero.webp" 
                        alt="Training & Innovation"
                        fill
                        className="object-cover object-center opacity-40 mix-blend-luminosity"
                        priority
                    />
                    {/* Gradient Overlay specific to this page */}
                    <div className="absolute inset-0 bg-gradient-to-br from-brand-brown-dark via-brand-brown-dark/80 to-brand-gold/20"></div>
                    
                    <div className="relative z-10 text-center px-6 max-w-5xl mx-auto">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-white/20 bg-white/5 backdrop-blur-md text-brand-gold text-xs font-bold uppercase tracking-widest mb-6">
                            <Laptop className="w-4 h-4" /> Core Pillar
                        </div>
                        <h1 className="font-agency text-5xl md:text-7xl lg:text-8xl text-white mb-6 leading-none drop-shadow-2xl">
                            Training & Innovation
                        </h1>
                        <p className="font-lato text-white/90 text-lg md:text-2xl max-w-3xl mx-auto leading-relaxed font-light">
                            Bridging the gap between traditional knowledge and modern skills to create self-reliant, future-ready leaders.
                        </p>
                    </div>
                </section>

                {/* 2. AIMS & OBJECTIVES */}
                <section className="px-6 md:px-12 lg:px-24 mb-24 md:mb-32">
                    <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-24 items-center">
                        <div className="space-y-8">
                            <h2 className="font-agency text-3xl md:text-5xl lg:text-6xl text-brand-brown-dark leading-[0.9]">
                                Empowering Minds,<br />
                                <span className="text-brand-gold">Building Futures.</span>
                            </h2>
                            <div className="space-y-6 text-lg text-gray-600 leading-relaxed font-lato">
                                <p>
                                    In a rapidly evolving world, religious education must be paired with practical capability. Our Training & Innovation programs are designed to equip students and community members with the digital, vocational, and entrepreneurial skills needed to thrive in the modern economy.
                                </p>
                                <p>
                                    We aim to foster a culture of self-reliance and innovation, ensuring that our graduates are not only spiritually grounded but also economically empowered contributors to society.
                                </p>
                            </div>

                            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6">
                                {['Digital Literacy', 'Vocational Skills', 'Entrepreneurship', 'Tech Innovation'].map((item, i) => (
                                    <li key={i} className="flex items-center gap-3 text-brand-brown-dark font-bold text-sm bg-gray-50 px-5 py-4 rounded-xl border border-gray-100 hover:border-brand-gold/30 transition-colors">
                                        <CheckCircle className="w-5 h-5 text-green-500" /> {item}
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div className="relative h-[600px] w-full rounded-[2.5rem] overflow-hidden shadow-2xl border-8 border-white transform rotate-2 hover:rotate-0 transition-transform duration-700">
                            <Image 
                                src="/images/heroes/programs-training-innovation-hero.webp" 
                                alt="Vocational Training" 
                                fill 
                                className="object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"></div>
                            <div className="absolute bottom-8 left-8 text-white max-w-sm">
                                <p className="font-agency text-3xl mb-2">Skills for Life</p>
                                <p className="text-sm opacity-90 leading-relaxed">Creating sustainable livelihoods through practical education.</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 3. DYNAMIC PROGRAMS LIST (Active - Beautiful Cards) */}
                <section className="px-6 md:px-12 lg:px-24 max-w-7xl mx-auto mb-24">
                    <div className="flex flex-col md:flex-row justify-between items-end mb-12 border-b border-gray-100 pb-6">
                        <div>
                            <span className="text-brand-gold text-xs font-bold tracking-[0.2em] uppercase mb-2 block">Skill Development</span>
                            <h3 className="font-agency text-4xl md:text-5xl text-brand-brown-dark">
                                Active Programs
                            </h3>
                        </div>
                    </div>

                    {loading ? (
                        <div className="flex justify-center py-20"><Loader size="md" /></div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
                            {/* ACTIVE PROGRAMS GRID */}
                            {activePrograms.length > 0 ? (
                                activePrograms.map((program) => (
                                    <div key={program.id} className="group relative bg-white rounded-[2rem] overflow-hidden shadow-lg border border-gray-100 hover:shadow-2xl transition-all duration-500 flex flex-col h-full hover:-translate-y-2">
                                        
                                        {/* Image Section */}
                                        <div className="relative h-72 w-full overflow-hidden">
                                            <Image 
                                                src={program.coverImage || "/fallback.webp"} 
                                                alt={program.title} 
                                                fill 
                                                className="object-cover transition-transform duration-700 group-hover:scale-105"
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity"></div>
                                            
                                            {/* Status Badge */}
                                            <div className="absolute top-4 left-4 bg-white/95 backdrop-blur px-3 py-1.5 rounded-full text-[10px] font-bold text-brand-brown-dark uppercase tracking-wider flex items-center gap-2 shadow-sm z-10">
                                                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div> Active
                                            </div>

                                            {/* Location Badge */}
                                            {program.location && (
                                                <div className="absolute bottom-4 left-4 flex items-center gap-1.5 text-white/90 text-xs font-medium bg-black/30 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10">
                                                    <Briefcase className="w-3.5 h-3.5 text-brand-gold" /> {program.location}
                                                </div>
                                            )}
                                        </div>

                                        {/* Content Section */}
                                        <div className="p-8 flex flex-col flex-grow">
                                            <h4 className="font-agency text-3xl text-brand-brown-dark mb-4 leading-tight group-hover:text-brand-gold transition-colors">
                                                {program.title}
                                            </h4>

                                            <p className="font-lato text-base text-gray-600 leading-relaxed mb-6 line-clamp-3 flex-grow">
                                                {program.excerpt}
                                            </p>

                                            <div className="pt-6 border-t border-gray-100 flex items-center justify-between mt-auto">
                                                <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-wider">
                                                    <Target className="w-4 h-4 text-brand-gold" />
                                                    {program.beneficiaries || 'Open Enrollment'}
                                                </div>
                                                
                                                <Link 
                                                    href={`/programs/${program.id}`}
                                                    className="inline-flex items-center gap-2 text-sm font-bold text-brand-brown-dark bg-brand-sand/50 px-5 py-2.5 rounded-full hover:bg-brand-brown-dark hover:text-white transition-all"
                                                >
                                                    View Details <ArrowRight className="w-4 h-4" />
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="col-span-2 text-center py-20 bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200">
                                    <p className="text-gray-400 font-agency text-xl">No active training programs at the moment.</p>
                                </div>
                            )}
                        </div>
                    )}
                </section>

                {/* 4. UPCOMING / COMPLETED (Grid) */}
                {!loading && otherPrograms.length > 0 && (
                    <section className="px-6 md:px-12 lg:px-24 mb-24 max-w-7xl mx-auto border-t border-gray-100 pt-20">
                        <div className="text-center mb-16">
                            <span className="text-gray-400 text-xs font-bold tracking-[0.2em] uppercase mb-3 block">Workshops & Seminars</span>
                            <h3 className="font-agency text-2xl md:text-4xl text-brand-brown-dark">
                                Upcoming & Past Projects
                            </h3>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                            {otherPrograms.map((prog) => (
                                <Link href={`/programs/${prog.id}`} key={prog.id} className="group bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-xl transition-all duration-300 flex flex-col h-full hover:-translate-y-1">
                                    <div className="relative h-52 w-full bg-gray-200 overflow-hidden">
                                        <Image src={prog.coverImage || "/fallback.webp"} alt={prog.title} fill className="object-cover group-hover:scale-105 transition-transform duration-700" />
                                        <div className={`absolute top-4 right-4 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-sm z-10 ${
                                            prog.status === 'Upcoming' ? 'bg-yellow-100 text-yellow-800 border border-yellow-200' : 'bg-gray-100 text-gray-600 border border-gray-200'
                                        }`}>
                                            {prog.status}
                                        </div>
                                    </div>
                                    <div className="p-6 flex flex-col flex-grow">
                                        <h4 className="font-agency text-xl text-brand-brown-dark mb-2 line-clamp-2 leading-tight group-hover:text-brand-gold transition-colors">{prog.title}</h4>
                                        <p className="text-sm text-gray-500 line-clamp-3 mb-4 flex-grow leading-relaxed">{prog.excerpt}</p>
                                        <div className="mt-auto pt-4 border-t border-gray-50 flex items-center text-xs font-bold text-brand-gold uppercase tracking-widest group-hover:underline">
                                            Read Details <ArrowRight className="w-3 h-3 ml-1" />
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </section>
                )}

                {/* 5. IMPACT STATS */}
                <section className="py-24 bg-brand-sand/30 border-y border-brand-gold/10">
                    <div className="max-w-4xl mx-auto px-6 grid grid-cols-2 gap-12 text-center divide-x divide-brand-brown-dark/10">
                        <div className="p-4">
                            <h3 className="font-agency text-4xl md:text-6xl lg:text-7xl text-brand-gold mb-2">150+</h3>
                            <p className="font-lato text-brand-brown-dark text-sm uppercase tracking-widest font-bold opacity-80">
                                Youths Trained
                            </p>
                        </div>
                        <div className="p-4">
                            <h3 className="font-agency text-4xl md:text-6xl lg:text-7xl text-brand-gold mb-2">10+</h3>
                            <p className="font-lato text-brand-brown-dark text-sm uppercase tracking-widest font-bold opacity-80">
                                Workshops Held
                            </p>
                        </div>
                    </div>
                </section>

                {/* 6. CTA */}
                <section className="px-6 my-24">
                    <div className="max-w-5xl mx-auto bg-brand-brown-dark rounded-[3rem] p-12 md:p-20 text-center text-white relative overflow-hidden shadow-2xl">
                        {/* Background Deco */}
                        <div className="absolute top-0 right-0 w-64 h-64 bg-brand-gold opacity-10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>

                        <Laptop className="w-16 h-16 text-brand-gold mx-auto mb-8 animate-bounce-slow" />

                        <h3 className="font-agency text-3xl md:text-5xl lg:text-6xl mb-6 relative z-10">Partner for Impact</h3>
                        <p className="font-lato text-lg md:text-xl text-white/80 mb-10 relative z-10 italic max-w-2xl mx-auto leading-relaxed">
                            "Do you have skills to share or resources to support our vocational training programs?"
                        </p>
                        <Link
                            href="/get-involved/partner-with-us"
                            className="inline-flex items-center gap-3 py-4 px-12 font-agency text-xl text-brand-brown-dark bg-white rounded-full shadow-lg hover:bg-brand-gold hover:text-white transition-all transform hover:scale-105 relative z-10"
                        >
                            Become a Partner <ArrowRight className="w-5 h-5" />
                        </Link>
                    </div>
                </section>

            </main>

            <Footer />
        </div>
    );
}
