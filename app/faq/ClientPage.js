"use client";

import React, { useState } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DarkHero } from '@/components/site/ui';
import { ChevronDown, MessageCircle, HelpCircle, Search } from 'lucide-react';

export default function FAQPage() {

    const faqs = [
        {
            id: 'general',
            category: "General",
            questions: [
                { q: "What is the primary mission of Al-Asad Foundation?", a: "Our mission is to expand access to knowledge through Qur'an-centered and community-driven education, bridging the gap between traditional Islamic sciences and modern learning." },
                { q: "Where is the foundation located?", a: "Our headquarters are located in Katsina State, Nigeria. We operate various centers and outreach programs within the region." },
                { q: "Is the foundation affiliated with any political group?", a: "No, Al-Asad Education Foundation is a non-partisan, non-governmental organization focused solely on education, spiritual development, and community welfare." },
            ]
        },
        {
            id: 'donations',
            category: "Donations & Zakat",
            questions: [
                { q: "Is my donation Zakat eligible?", a: "Yes, we have a dedicated Zakat Fund. Please ensure you donate to the specific account labeled for Zakat or specify 'Zakat' in your transfer description so it is distributed strictly according to Shari'ah." },
                { q: "Can I donate anonymously?", a: "Absolutely. You can make a direct bank transfer without notifying us, or use 'Anonymous' when filling out our future online donation forms." },
                { q: "How are the funds utilized?", a: "We maintain a 100% transparency policy. Funds are allocated to scholarships, teacher salaries, facility maintenance, and welfare programs. An annual report is published for transparency." },
            ]
        },
        {
            id: 'volunteering',
            category: "Volunteering",
            questions: [
                { q: "How can I join the volunteer team?", a: "You can apply through the 'Get Involved > Volunteer' page on this website. Fill out the application form, and our team will review your skills and availability." },
                { q: "Do I need specific qualifications to volunteer?", a: "Not necessarily. While we need professionals (teachers, medics, tech), we also need general support for logistics and welfare distribution. Sincerity and dedication are the most important qualifications." },
                { q: "Can I volunteer remotely?", a: "Yes! We have roles for graphic designers, content writers, and social media managers that can be done from anywhere." },
            ]
        },
        {
            id: 'education',
            category: "Educational Programs",
            questions: [
                { q: "How do I enroll my child in the Ma'ahad?", a: "Enrollment forms are available at our administrative office. We typically admit new students at the beginning of the academic session in September." },
                { q: "Do you offer adult classes?", a: "Yes, we have weekend and evening classes tailored for adults who wish to learn Qur'an memorization, Tajweed, and Fiqh." },
            ]
        }
    ];

    // Optional: State for active category (for desktop sidebar highlighting)
    const [activeCategory, setActiveCategory] = useState('general');
    const [faqSearch, setFaqSearch] = useState('');
    const term = faqSearch.trim().toLowerCase();
    const shownFaqs = term
        ? faqs.map((sec) => ({ ...sec, questions: sec.questions.filter((x) => `${x.q} ${x.a}`.toLowerCase().includes(term)) })).filter((sec) => sec.questions.length)
        : faqs;

    const scrollToSection = (id) => {
        const element = document.getElementById(id);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
            setActiveCategory(id);
        }
    };

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow pb-10 md:pb-20">

                <DarkHero image="/images/heroes/faq-hero.webp" badge="Help" title="Questions & Answers" subtitle="About our work, donations, volunteering and classes." />

                <div className="px-5 md:px-8">
                <div className="max-w-xl mx-auto mb-6 md:mb-12 relative">
                    <label className="sr-only" htmlFor="faq-search">Search the questions</label>
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                    <input id="faq-search" type="search" value={faqSearch} onChange={(e) => setFaqSearch(e.target.value)} placeholder="Search the questions…"
                        className="w-full h-12 pl-11 pr-4 rounded-full bg-white border border-transparent focus:border-brand-gold/40 outline-none text-[14px]" />
                </div>

                <div className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-7 lg:gap-20">
                    
                    {/* LEFT COLUMN: Sidebar Navigation (Desktop) */}
                    <div className="hidden lg:block lg:w-1/4">
                        <div className="sticky top-32 space-y-2">
                            <h3 className="font-agency text-xl text-gray-400 mb-4 pl-4 uppercase tracking-widest">Categories</h3>
                            {faqs.map((section) => (
                                <button 
                                    key={section.id}
                                    onClick={() => scrollToSection(section.id)}
                                    className={`w-full text-left px-4 py-3 rounded-xl transition-all font-bold text-sm ${activeCategory === section.id ? 'bg-brand-brown-dark text-white shadow-md' : 'text-gray-500 hover:bg-gray-50'}`}
                                >
                                    {section.category}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* RIGHT COLUMN: FAQ Accordions */}
                    <div className="lg:w-3/4 space-y-8 md:space-y-12">
                        {shownFaqs.length === 0 && <p className="text-center text-gray-500 py-10">No questions match “{faqSearch}”.</p>}
                        {shownFaqs.map((section) => (
                            <div key={section.id} id={section.id} className="scroll-mt-32">
                                <h2 className="font-agency text-[23px] md:text-3xl text-brand-brown-dark mb-3">
                                    {section.category}
                                </h2>
                                <div className="space-y-2.5">
                                    {section.questions.map((item, qIdx) => (
                                        <details key={qIdx} className="group bg-white rounded-[18px] transition-all duration-300">
                                            <summary className="flex justify-between items-center gap-3 font-bold text-[14px] md:text-base text-brand-brown-dark p-4 md:p-5 cursor-pointer list-none hover:text-brand-gold transition-colors">
                                                <span>{item.q}</span>
                                                <span className="bg-gray-100 rounded-full p-1 text-gray-400 group-open:bg-brand-gold group-open:text-white transition-all transform group-open:rotate-180">
                                                    <ChevronDown className="w-5 h-5" />
                                                </span>
                                            </summary>
                                            <div lang="en" className="typeset px-4 md:px-5 pb-5 pt-0 font-lato text-[14px] md:text-base text-gray-600 leading-relaxed">
                                                <div className="h-px w-full bg-gray-100 mb-4"></div>
                                                {item.a}
                                            </div>
                                        </details>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Still have questions? */}
                <div className="text-center mt-10 md:mt-20 bg-brand-brown-dark text-white rounded-[22px] p-6 md:p-12 max-w-3xl mx-auto">
                    <MessageCircle className="w-9 h-9 text-brand-gold mx-auto mb-3" />
                    <h3 className="font-agency text-[23px] md:text-3xl mb-1">Still have questions?</h3>
                    <p className="font-lato text-[13px] md:text-base text-white/70 mb-5">Can't find the answer you're looking for? Please chat to our friendly team.</p>
                    <a href="/contact" className="ui-press inline-flex items-center h-11 px-6 bg-brand-gold text-white text-[13px] font-bold rounded-full hover:bg-white hover:text-brand-brown-dark transition-colors">
                        Contact Support
                    </a>
                </div>

                </div>
            </main>

            <Footer />
        </div>
    );
}
