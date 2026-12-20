"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import CustomSelect from '@/components/CustomSelect'; 
import { useModal } from '@/context/ModalContext'; 
// Firebase
import { db } from '@/lib/firebase';
import { collection, query, orderBy, doc } from 'firebase/firestore';
import { submitPublicForm, formErrorMessage } from '@/lib/forms/client';
import { useFormGuard } from '@/components/FormGuard';
import { getDocs, getDoc } from '@/lib/publicReads';
import { MapPin, Phone, Mail, Globe, Facebook, Youtube, Instagram, Twitter, MessageCircle, Loader2, Send, Info, BadgeCheck } from 'lucide-react';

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
        <div className="min-h-screen flex flex-col bg-white font-lato text-brand-brown-dark">
            <Header />

            <main className="flex-grow pb-16">

                {/* 1. HERO SECTION */}
                <section className="relative h-[50vh] min-h-[400px] w-full flex items-center justify-center overflow-hidden bg-brand-brown-dark">
                    <Image
                        src="/images/heroes/contact-hero.webp"
                        alt="Contact Us"
                        fill
                        className="object-cover object-center opacity-40 mix-blend-overlay"
                        priority
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-brand-brown-dark via-transparent to-transparent"></div>
                    
                    <div className="relative z-10 text-center px-6 max-w-4xl mx-auto">
                        <span className="inline-block py-1 px-3 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-brand-gold text-xs font-bold uppercase tracking-widest mb-6">
                            24/7 Support
                        </span>
                        <h1 className="font-agency text-5xl md:text-7xl lg:text-8xl text-white mb-6 leading-none drop-shadow-xl">
                            Get in Touch
                        </h1>
                        <p className="font-lato text-white/80 text-lg md:text-xl max-w-2xl mx-auto leading-relaxed font-light">
                            Have questions, want to get involved, or need media resources? We are here to listen and assist you.
                        </p>
                    </div>
                </section>

                {/* 2. CONTACT INFO & FORM GRID */}
                <section className="px-6 md:px-12 lg:px-24 py-16 md:py-24 max-w-7xl mx-auto -mt-20 relative z-20">
                    <div className="flex flex-col lg:flex-row gap-12 lg:gap-20">

                        {/* LEFT: Contact Information & Map */}
                        <div className="flex-1 space-y-8">
                            <div className="bg-white p-8 md:p-10 rounded-3xl border border-gray-100 shadow-xl">
                                <h2 className="font-agency text-3xl text-brand-brown-dark mb-8 border-b border-gray-100 pb-4">Contact Information</h2>
                                <div className="space-y-8">
                                    <div className="flex items-start gap-5 group">
                                        <div className="w-12 h-12 rounded-2xl bg-brand-sand flex items-center justify-center text-brand-gold shadow-inner mt-1 flex-shrink-0 group-hover:bg-brand-gold group-hover:text-white transition-colors duration-300"><MapPin className="w-6 h-6" /></div>
                                        <div>
                                            <p className="font-agency text-xl text-brand-brown-dark leading-none mb-2">Office Address</p>
                                            <p className="font-lato text-base text-gray-500 leading-relaxed whitespace-pre-wrap">{contactInfo.address}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-5 group">
                                        <div className="w-12 h-12 rounded-2xl bg-brand-sand flex items-center justify-center text-brand-gold shadow-inner mt-1 flex-shrink-0 group-hover:bg-brand-gold group-hover:text-white transition-colors duration-300"><Phone className="w-6 h-6" /></div>
                                        <div>
                                            <p className="font-agency text-xl text-brand-brown-dark leading-none mb-2">Direct Contacts</p>
                                            <a href={`mailto:${contactInfo.email}`} className="block font-lato text-base text-gray-500 hover:text-brand-gold transition-colors break-all mb-1">{contactInfo.email}</a>
                                            <a href={`tel:${contactInfo.phone}`} className="block font-lato text-base text-gray-500 hover:text-brand-gold transition-colors">{contactInfo.phone}</a>
                                        </div>
                                    </div>
                                    {socialLinks.length > 0 && (
                                        <div className="flex items-start gap-5 pt-4 border-t border-gray-50">
                                            <div className="w-12 h-12 rounded-2xl bg-brand-sand flex items-center justify-center text-brand-gold shadow-inner mt-1 flex-shrink-0"><Globe className="w-6 h-6" /></div>
                                            <div>
                                                <p className="font-agency text-xl text-brand-brown-dark leading-none mb-4">Connect Online</p>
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
                            <div className="bg-white p-2 rounded-3xl shadow-lg border border-gray-100">
                                <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-gray-100">
                                    <iframe src={mapEmbedUrl} width="100%" height="100%" style={{ border: 0 }} allowFullScreen="" loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="absolute inset-0"></iframe>
                                </div>
                            </div>
                        </div>

                        {/* RIGHT: Contact Form */}
                        <div className="flex-1 bg-white rounded-3xl shadow-2xl p-8 md:p-12 border-t-8 border-brand-gold h-fit relative">
                            <h2 className="font-agency text-2xl md:text-4xl text-brand-brown-dark mb-6">Send us a Message</h2>
                            <form onSubmit={handleFormSubmit} className="space-y-6 relative">
                                {guard.element}
                                <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Full Name</label><input type="text" className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-brand-brown-dark focus:outline-none focus:ring-2 focus:ring-brand-gold/50 transition-all focus:border-brand-gold" placeholder="Enter your name" value={formData.fullName} onChange={(e) => setFormData({...formData, fullName: e.target.value})} required /></div>
                                <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Email Address</label><input type="email" className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-brand-brown-dark focus:outline-none focus:ring-2 focus:ring-brand-gold/50 transition-all focus:border-brand-gold" placeholder="Enter your email" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} required /></div>
                                <CustomSelect label="Subject" options={subjects} value={formData.subject} onChange={(val) => setFormData({...formData, subject: val})} placeholder="Select Subject" />
                                <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Message</label><textarea rows="5" className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-brand-brown-dark focus:outline-none focus:ring-2 focus:ring-brand-gold/50 transition-all focus:border-brand-gold resize-none" placeholder="How can we help you?" value={formData.message} onChange={(e) => setFormData({...formData, message: e.target.value})} required></textarea></div>
                                <button type="submit" disabled={isSubmitting} className="w-full py-4 bg-brand-brown-dark text-white font-agency text-xl rounded-xl hover:bg-brand-gold transition-all duration-300 shadow-lg hover:shadow-xl transform hover:-translate-y-1 flex items-center justify-center gap-2 disabled:opacity-70">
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
                {/* 3. MEDIA TEAM (Redesigned Cards) */}
                <section className="px-6 md:px-12 lg:px-24 mb-16 md:mb-24 max-w-7xl mx-auto border-t border-gray-100 pt-20">
                    <div className="text-center mb-16">
                        <span className="text-brand-gold text-xs font-bold tracking-[0.2em] uppercase mb-3 block">Behind the Scenes</span>
                        <h2 className="font-agency text-4xl md:text-5xl text-brand-brown-dark">Our Media Team</h2>
                        <div className="w-24 h-1 bg-brand-gold mx-auto mt-6 rounded-full"></div>
                    </div>

                    {loading ? <div className="flex justify-center py-12"><Loader2 className="w-10 h-10 animate-spin text-brand-gold" /></div> : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                            {sortedTeam.length > 0 ? (
                                sortedTeam.map((member) => (
                                    <div key={member.id} className="group bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-sm hover:shadow-2xl transition-all duration-500 flex flex-col h-full hover:-translate-y-2">
                                        
                                        {/* Image Header */}
                                        <div className="relative w-full h-72 bg-brand-sand/30 overflow-hidden">
                                            {member.image ? (
                                                <Image 
                                                    src={member.image} 
                                                    alt={member.name} 
                                                    fill 
                                                    className="object-cover transition-transform duration-700 group-hover:scale-105" 
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-gray-300">
                                                    <span className="font-agency text-4xl opacity-20">PHOTO</span>
                                                </div>
                                            )}
                                            
                                            {/* Role Badge (Floating) */}
                                            {member.primaryRole && member.primaryRole !== "Esteemed Member" && (
                                                <div className="absolute top-4 left-4">
                                                    <span className="bg-white/90 backdrop-blur-md text-brand-brown-dark text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full shadow-sm border border-gray-100">
                                                        {member.primaryRole}
                                                    </span>
                                                </div>
                                            )}

                                            {/* Gradient for Text Contrast */}
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity"></div>
                                            
                                            {/* Name Overlay */}
                                            <div className="absolute bottom-0 left-0 w-full p-6 text-white translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
                                                <h3 className="font-agency text-2xl leading-none text-shadow-sm">{member.name}</h3>
                                            </div>
                                        </div>

                                        {/* Body Content */}
                                        <div className="p-6 flex flex-col flex-grow bg-white relative z-10">
                                            {/* Responsibilities Section */}
                                            <div className="flex-grow">
                                                <div className="flex items-center gap-2 mb-3 opacity-60">
                                                    <BadgeCheck className="w-3.5 h-3.5 text-brand-gold" />
                                                    <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Core Focus</span>
                                                </div>
                                                <div className="flex flex-wrap gap-2">
                                                    {member.responsibilities && member.responsibilities.length > 0 ? (
                                                        member.responsibilities.slice(0, 3).map((res, i) => (
                                                            <span key={i} className="text-[10px] font-medium text-brand-brown-dark bg-brand-sand px-2 py-1 rounded border border-brand-gold/10">
                                                                {res}
                                                            </span>
                                                        ))
                                                    ) : (
                                                        <span className="text-xs text-gray-400 italic">General Support</span>
                                                    )}
                                                    {member.responsibilities && member.responsibilities.length > 3 && (
                                                        <span className="text-[10px] font-bold text-brand-gold px-1 py-1">+{member.responsibilities.length - 3}</span>
                                                    )}
                                                </div>
                                            </div>
                                            
                                            {/* Decorative Bottom Bar */}
                                            <div className="mt-6 w-full h-1 bg-gradient-to-r from-brand-gold/0 via-brand-gold/50 to-brand-gold/0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="col-span-4 py-16 text-center bg-gray-50 rounded-3xl border border-dashed border-gray-200">
                                    <p className="text-gray-400 font-agency text-xl">Media team directory is being updated.</p>
                                </div>
                            )}
                        </div>
                    )}
                </section>

            </main>
            <Footer />
        </div>
    );
}
