"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { PersonCard, EmptyState } from '@/components/site/detail';
import { DarkHero, LightHero, SectionTitle } from '@/components/site/ui';
import CustomSelect from '@/components/CustomSelect'; 
import { useModal } from '@/context/ModalContext'; 
// Firebase
import { db } from '@/lib/firebase';
import { collection, query, orderBy, doc } from 'firebase/firestore';
import { submitPublicForm, formErrorMessage } from '@/lib/forms/client';
import { useFormGuard } from '@/components/FormGuard';
import { getDocs, getDoc } from '@/lib/publicReads';
import { MapPin, Phone, Mail, Globe, Facebook, Youtube, Instagram, Twitter, MessageCircle, Loader2, Send, Info, BadgeCheck, Users } from 'lucide-react';

import TikTokIcon from '@/components/TikTokIcon';
export default function ContactPage() {
    const { showSuccess, showError } = useModal();

    // --- STATE ---
    const [loading, setLoading] = useState(true);

    // Dynamic Data
    const [sortedTeam, setSortedTeam] = useState([]); 

    // Contact Info State
    const [contactInfo, setContactInfo] = useState({
        address: 'Loading address...',
        email: 'Loading email...',
        phone: 'Loading phone...',
        facebook: '', twitter: '', instagram: '', youtube: '', tiktok: 'https://www.tiktok.com/@alasad_tv', telegram: '',
        mapLatitude: '12.970758', 
        mapLongitude: '7.636398' 
    });

    // Form State
    const [isSubmitting, setIsSubmitting] = useState(false);
    const guard = useFormGuard();
    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        subject: '',
        message: ''
    });

    const subjects = ["General Inquiry", "Media & Press", "Volunteering", "Donation Support", "Other"];

    // --- 1. FETCH DATA ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                // A. Fetch Contact Settings
                const infoSnap = await getDoc(doc(db, "general_settings", "contact_info"));
                if (infoSnap.exists()) {
                    const data = infoSnap.data();
                    setContactInfo(prev => ({
                        ...prev,
                        ...data,
                        mapLatitude: data.mapLatitude || '12.970758',
                        mapLongitude: data.mapLongitude || '7.636398'
                    }));
                }

                // B. Fetch Team Members & Sort
                const teamQ = query(collection(db, "team_members"), orderBy("createdAt", "desc"));
                const teamSnap = await getDocs(teamQ);
                let allMembers = teamSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

                // Sorting Logic: 
                // 1. Team Lead
                // 2. Regular Roles (Operations, Content, etc.)
                // 3. Esteemed Members (Last)
                
                const teamLeads = allMembers.filter(m => m.primaryRole === "Team Lead");
                const esteemedMembers = allMembers.filter(m => m.primaryRole === "Esteemed Member");
                const regularMembers = allMembers.filter(m => m.primaryRole !== "Team Lead" && m.primaryRole !== "Esteemed Member");

                const sortedList = [
                    ...teamLeads,
                    ...regularMembers,
                    ...esteemedMembers
                ];

                setSortedTeam(sortedList);

            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    // --- 2. HANDLE FORM SUBMISSION ---
    const handleFormSubmit = async (e) => {
        e.preventDefault();

        if (!formData.fullName || !formData.email || !formData.message || !formData.subject) {
            showError({ title: 'Missing details', message: 'Please fill in all required fields.' });
            return;
        }

        setIsSubmitting(true);

        try {
            const result = await submitPublicForm('contact', formData, guard.extras());
            if (!result.ok) { showError(formErrorMessage(result)); return; }
            const emailed = result.emailed;
            guard.reset();

            setFormData({ fullName: '', email: '', subject: '', message: '' });
            showSuccess({
                title: "Message Sent!",
                message: emailed
                    ? "Thank you for reaching out. We've emailed you a copy, and our team will get back to you shortly."
                    : "Thank you for reaching out. Our team will get back to you shortly.",
                confirmText: "Close"
            });

        } catch (error) {
            console.error("Error sending message:", error);
            showError('We could not send your message. Please check your connection and try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Helper for Socials
    const socialLinks = [
        { icon: Facebook, href: contactInfo.facebook },
        { icon: Twitter, href: contactInfo.twitter },
        { icon: Instagram, href: contactInfo.instagram },
        { icon: Youtube, href: contactInfo.youtube },
        { icon: TikTokIcon, href: contactInfo.tiktok },
        { icon: Send, href: contactInfo.telegram },
    ].filter(link => link.href && link.href.length > 2); 

    // Dynamic Map URL
    const mapEmbedUrl = `https://maps.google.com/maps?q=${contactInfo.mapLatitude},${contactInfo.mapLongitude}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato text-brand-brown-dark">
            <Header />

            <main className="flex-grow pb-16">

                {/* 1. HERO SECTION */}
                <DarkHero image="/images/heroes/contact-hero.webp" title={"Get in Touch"} subtitle={"Have questions, want to get involved, or need media resources? We are here to listen and assist you."} badge="Contact" />

                {/* 2. CONTACT INFO & FORM GRID */}
                <section className="px-5 md:px-8 pb-3 md:pb-6">
                    <div className="max-w-6xl mx-auto grid grid-cols-3 gap-2.5 md:gap-5">
                        {[
                            { href: `tel:${contactInfo.phone}`, label: 'Call', icon: Phone },
                            { href: `mailto:${contactInfo.email}`, label: 'Email', icon: Mail },
                            { href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contactInfo.address || 'Al-Asad Education Foundation')}`, label: 'Directions', icon: MapPin },
                        ].map(({ href, label, icon: Icon }) => (
                            <a key={label} href={href} target={label === 'Directions' ? '_blank' : undefined} rel="noopener noreferrer" className="ui-lift ui-press flex flex-col items-center gap-1.5 rounded-[20px] bg-white py-3.5 md:py-6">
                                <span className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-brand-gold/10 flex items-center justify-center"><Icon className="w-5 h-5 text-brand-gold" /></span>
                                <span className="text-[12px] md:text-sm font-bold text-brand-brown-dark">{label}</span>
                            </a>
                        ))}
                    </div>
                </section>

                <section className="px-5 md:px-8 pt-3 md:pt-6 pb-8 md:pb-16 max-w-6xl mx-auto relative z-20 w-full">
                    <div className="flex flex-col lg:flex-row gap-3 md:gap-6">

                        {/* LEFT: Contact Information & Map */}
                        <div className="flex-1 space-y-3 md:space-y-6">
                            <div className="bg-white p-5 md:p-10 rounded-[22px]">
                                <h2 className="font-agency text-[23px] text-brand-brown-dark mb-4 md:text-3xl">Contact information</h2>
                                <div className="space-y-5">
                                    <div className="flex items-start gap-5 group">
                                        <div className="w-10 h-10 rounded-xl bg-brand-sand flex items-center justify-center text-brand-gold mt-0.5 flex-shrink-0 group-hover:bg-brand-gold group-hover:text-white transition-colors duration-300"><MapPin className="w-5 h-5" /></div>
                                        <div>
                                            <p className="font-bold text-[13.5px] text-brand-brown-dark mb-1">Office Address</p>
                                            <p className="font-lato text-[13.5px] text-gray-500 leading-relaxed whitespace-pre-wrap">{contactInfo.address}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-5 group">
                                        <div className="w-10 h-10 rounded-xl bg-brand-sand flex items-center justify-center text-brand-gold mt-0.5 flex-shrink-0 group-hover:bg-brand-gold group-hover:text-white transition-colors duration-300"><Phone className="w-5 h-5" /></div>
                                        <div>
                                            <p className="font-bold text-[13.5px] text-brand-brown-dark mb-1">Direct Contacts</p>
                                            <a href={`mailto:${contactInfo.email}`} className="block font-lato text-[13.5px] text-gray-500 hover:text-brand-gold transition-colors break-all mb-1">{contactInfo.email}</a>
                                            <a href={`tel:${contactInfo.phone}`} className="block font-lato text-[13.5px] text-gray-500 hover:text-brand-gold transition-colors">{contactInfo.phone}</a>
                                        </div>
                                    </div>
                                    {socialLinks.length > 0 && (
                                        <div className="flex items-start gap-5 pt-4 border-t border-gray-50">
                                            <div className="w-10 h-10 rounded-xl bg-brand-sand flex items-center justify-center text-brand-gold mt-0.5 flex-shrink-0"><Globe className="w-5 h-5" /></div>
                                            <div>
                                                <p className="font-bold text-[13.5px] text-brand-brown-dark mb-2">Connect Online</p>
                                                <div className="flex gap-3 flex-wrap">
                                                    {socialLinks.map((social, idx) => {
                                                        const Icon = social.icon;
                                                        return (
                                                            <Link key={idx} href={social.href} target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-full bg-brand-brown-dark text-white flex items-center justify-center hover:bg-brand-gold transition-all transform hover:-translate-y-1 shadow-md">
                                                                <Icon className="w-5 h-5" />
                                                            </Link>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="bg-white p-2 rounded-[22px]">
                                <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-gray-100">
                                    <iframe src={mapEmbedUrl} width="100%" height="100%" style={{ border: 0 }} allowFullScreen="" loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="absolute inset-0"></iframe>
                                </div>
                            </div>
                        </div>

                        {/* RIGHT: Contact Form */}
                        <div className="flex-1 bg-white rounded-[22px] p-5 md:p-10 h-fit relative">
                            <h2 className="font-agency text-[23px] md:text-3xl text-brand-brown-dark mb-4">Send us a message</h2>
                            <form onSubmit={handleFormSubmit} className="space-y-4 relative">
                                {guard.element}
                                <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Full Name</label><input type="text" className="w-full bg-brand-sand border border-transparent focus:bg-white rounded-2xl px-4 py-3 text-brand-brown-dark focus:outline-none focus:ring-2 focus:ring-brand-gold/50 transition-all focus:border-brand-gold" placeholder="Enter your name" value={formData.fullName} onChange={(e) => setFormData({...formData, fullName: e.target.value})} required /></div>
                                <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Email Address</label><input type="email" className="w-full bg-brand-sand border border-transparent focus:bg-white rounded-2xl px-4 py-3 text-brand-brown-dark focus:outline-none focus:ring-2 focus:ring-brand-gold/50 transition-all focus:border-brand-gold" placeholder="Enter your email" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} required /></div>
                                <CustomSelect label="Subject" options={subjects} value={formData.subject} onChange={(val) => setFormData({...formData, subject: val})} placeholder="Select Subject" />
                                <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Message</label><textarea rows="5" className="w-full bg-brand-sand border border-transparent focus:bg-white rounded-2xl px-4 py-3 text-brand-brown-dark focus:outline-none focus:ring-2 focus:ring-brand-gold/50 transition-all focus:border-brand-gold resize-none" placeholder="How can we help you?" value={formData.message} onChange={(e) => setFormData({...formData, message: e.target.value})} required></textarea></div>
                                <button type="submit" disabled={isSubmitting} className="ui-press w-full h-12 bg-brand-brown-dark text-white text-[14px] font-bold rounded-full hover:bg-brand-gold transition-colors flex items-center justify-center gap-2 disabled:opacity-70">
                                    {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Send Message <Send className="w-4 h-4" /></>}
                                </button>
                                <div className="bg-brand-sand/10 border border-brand-gold/20 rounded-xl p-4 mt-6 flex gap-3 items-start">
                                    <Info className="w-5 h-5 text-brand-gold flex-shrink-0 mt-0.5" />
                                    <div className="space-y-2">
                                        <p className="text-xs text-brand-brown leading-relaxed">This contact form is intended for general inquiries, feedback, and non-urgent communication.</p>
                                        <p className="text-[10px] text-gray-400 uppercase tracking-wide pt-1">Thank you for your understanding.</p>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                </section>
                {/* 3. MEDIA TEAM */}
                <section className="px-5 md:px-8 pb-10 md:pb-20">
                    <div className="max-w-6xl mx-auto">
                        <p className="text-brand-gold text-[10.5px] font-bold tracking-[0.2em] uppercase">Behind the scenes</p>
                        <h2 className="font-agency text-[23px] md:text-4xl text-brand-brown-dark mb-3 md:mb-6">Our Media Team</h2>
                        {loading ? <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-brand-gold" /></div> : (
                            sortedTeam.length > 0 ? (
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
                                    {sortedTeam.map((member) => (
                                        <PersonCard key={member.id} image={member.image} name={member.name}
                                            role={member.primaryRole && member.primaryRole !== 'Esteemed Member' ? member.primaryRole : null}
                                            tags={member.responsibilities || []} />
                                    ))}
                                </div>
                            ) : (
                                <EmptyState icon={Users} title="Coming soon" text="Our media team directory is being updated." />
                            )
                        )}
                    </div>
                </section>

            </main>
            <Footer />
        </div>
    );
}
