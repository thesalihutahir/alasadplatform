"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Loader from '@/components/Loader';
// Firebase Imports
import { db } from '@/lib/firebase';
import { collection, query, orderBy, limit, where } from 'firebase/firestore';
import { getDocs } from '@/lib/publicReads';
import { PenTool, Newspaper, ScrollText, ArrowRight, Calendar, User } from 'lucide-react';

export default function BlogsPage() {

    // --- STATE ---
    const [featuredPost, setFeaturedPost] = useState(null);
    const [recentPostsList, setRecentPostsList] = useState([]);
    const [loading, setLoading] = useState(true);

    // Blog Categories (Static Navigation)
    const categories = [
        {
            id: 'articles',
            title: 'Articles',
            description: 'Reflections on faith, society, and personal growth.',
            link: '/blogs/articles',
            icon: PenTool,
            bg: "bg-blue-50",
            text: "text-blue-600"
        },
        {
            id: 'updates',
            title: 'News & Updates',
            description: 'Latest happenings, events, and foundation announcements.',
            link: '/blogs/updates',
            icon: Newspaper,
            bg: "bg-orange-50",
            text: "text-orange-600"
        },
        {
            id: 'research',
            title: 'Research & Papers',
            description: 'Scholarly publications and academic discourses.',
            link: '/blogs/research-and-publications',
            icon: ScrollText,
            bg: "bg-purple-50",
            text: "text-purple-600"
        }
    ];

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchAllContent = async () => {
            try {
                // We want a mix of latest content from all 3 collections
                // Since we can't query across collections easily without a Group Query (which requires index),
                // we'll fetch latest 3 from each and sort them in memory.
                
                const fetchLatest = async (colName, typeLabel) => {
                    const q = query(
                        collection(db, colName), 
                        where("status", "==", "Published"), 
                        orderBy("createdAt", "desc"), 
                        limit(3)
                    );
                    const snap = await getDocs(q);
                    return snap.docs.map(doc => ({
                        id: doc.id,
                        type: typeLabel, // 'Article', 'News', 'Research'
                        ...doc.data()
                    }));
                };

                const [articles, news, research] = await Promise.all([
                    fetchLatest('articles', 'Article'),
                    fetchLatest('news', 'News'),
                    fetchLatest('research', 'Research')
                ]);

                // Combine and Sort by Date
                const allPosts = [...articles, ...news, ...research].sort((a, b) => {
                    const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(0);
                    const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(0);
                    return dateB - dateA; // Descending
                });

                if (allPosts.length > 0) {
                    setFeaturedPost(allPosts[0]); // Most recent is Featured
                    setRecentPostsList(allPosts.slice(1, 7)); // Next 6 are Recent list
                }

            } catch (error) {
                console.error("Error fetching blog posts:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchAllContent();
    }, []);

    // --- HELPER: Format Date ---
    const formatDate = (dateInput) => {
        try {
            if (!dateInput) return '';
            const date = dateInput.toDate ? dateInput.toDate() : new Date(dateInput);
            return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        } catch (e) {
            return '';
        }
    };

    // --- HELPER: Get Title (Handles different field names) ---
    const getTitle = (post) => post.title || post.headline || post.researchTitle;
    
    // --- HELPER: Get Excerpt (Handles different field names) ---
    const getExcerpt = (post) => post.excerpt || post.shortDescription || post.abstract;

    // --- HELPER: Get Author (Handles different field names) ---
    const getAuthor = (post) => post.author || post.authors || "Admin";

    return (
        <div className="min-h-screen flex flex-col bg-white font-lato">
            <Header />

            <main className="flex-grow pb-16">

                {/* 1. HERO SECTION */}
                <section className="w-full relative bg-white mb-8 md:mb-16">
                    <div className="relative w-full aspect-[2.5/1] md:aspect-[3.5/1] lg:aspect-[4/1]">
                        <Image
                            src="/images/heroes/blogs-overview-hero.webp" 
                            alt="Blogs Hero"
                            fill
                            className="object-cover object-center"
                            priority
                        />
                        {/* Gradient Overlay */}
                        <div className="absolute inset-0 bg-gradient-to-t from-white via-brand-gold/40 to-transparent "></div>
                    </div>

                    <div className="relative -mt-16 md:-mt-32 text-center px-6 z-10 max-w-4xl mx-auto">
                        <h1 className="font-agency text-4xl md:text-6xl lg:text-7xl text-brand-brown-dark mb-4 drop-shadow-md">
                            Insights & Updates
                        </h1>
                        <div className="w-16 md:w-24 h-1 bg-brand-gold mx-auto rounded-full mb-6"></div>
                        <p className="font-lato text-brand-brown text-sm md:text-xl max-w-2xl mx-auto leading-relaxed font-medium">
                            Read our latest thoughts, foundation news, and scholarly research. A hub for intellectual and spiritual growth.
                        </p>
                    </div>
                </section>

                {/* 2. CATEGORY NAV CARDS */}
                <section className="px-6 md:px-12 lg:px-24 mb-16 md:mb-24 max-w-7xl mx-auto">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-8">
                        {categories.map((cat) => {
                            const Icon = cat.icon;
                            return (
                                <Link 
                                    key={cat.id} 
                                    href={cat.link}
                                    className="flex md:flex-col md:items-center md:text-center items-center p-4 md:p-8 bg-brand-sand/40 rounded-xl md:rounded-3xl border border-transparent hover:border-brand-gold/30 hover:bg-brand-sand transition-all group"
                                >
                                    <div className={`w-12 h-12 md:w-16 md:h-16 flex-shrink-0 bg-white rounded-full flex items-center justify-center shadow-sm ${cat.text} group-hover:scale-110 transition-transform mb-0 md:mb-4`}>
                                        <Icon className="w-6 h-6 md:w-8 md:h-8" />
                                    </div>
                                    <div className="ml-4 md:ml-0">
                                        <h3 className="font-agency text-xl md:text-2xl text-brand-brown-dark leading-none mb-1 md:mb-3 group-hover:text-brand-gold transition-colors">
                                            {cat.title}
                                        </h3>
                                        <p className="font-lato text-xs md:text-sm text-brand-brown leading-tight md:leading-relaxed">
                                            {cat.description}
                                        </p>
                                    </div>
                                    <div className="ml-auto md:ml-0 md:mt-4 text-brand-brown-dark/30 group-hover:text-brand-gold transition-colors">
                                        <ArrowRight className="w-5 h-5 md:hidden" />
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                </section>

                {/* LOADING STATE */}
                {loading ? (
                    <div className="flex justify-center items-center py-20">
                        <Loader size="md" />
                    </div>
                ) : (
                    <>
                        {/* 3. FEATURED STORY */}
                        {featuredPost && (
                            <section className="px-6 md:px-12 lg:px-24 mb-16 md:mb-24 max-w-7xl mx-auto">
                                <h2 className="font-agency text-2xl md:text-4xl text-brand-brown-dark mb-6 md:mb-8 border-l-4 border-brand-gold pl-3 md:pl-6">
                                    Latest Featured
                                </h2>

                                <Link href={`/blogs/read/${featuredPost.id}`} className="block group">
                                    <div className="flex flex-col lg:flex-row gap-6 md:gap-10">
                                        {/* Image Side */}
                                        <div className="relative w-full lg:w-3/5 aspect-video rounded-2xl overflow-hidden shadow-lg bg-gray-100">
                                            <Image
                                                src={featuredPost.featuredImage || (featuredPost.type === 'Research' ? "/images/research-placeholder.jpg" : "/fallback.webp")}
                                                alt={getTitle(featuredPost)}
                                                fill
                                                className="object-cover transition-transform duration-700 group-hover:scale-105"
                                            />
                                            <div className="absolute top-3 left-3 bg-brand-gold text-white text-[10px] md:text-xs font-bold px-3 py-1.5 rounded shadow-sm uppercase tracking-widest">
                                                {featuredPost.type}
                                            </div>
                                        </div>

                                        {/* Text Side */}
                                        <div className="lg:w-2/5 flex flex-col justify-center">
                                            <div className="flex items-center gap-3 text-xs text-gray-400 mb-2 md:mb-3">
                                                <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {formatDate(featuredPost.createdAt)}</span>
                                                <span>•</span>
                                                <span className="flex items-center gap-1"><User className="w-3 h-3" /> {getAuthor(featuredPost)}</span>
                                            </div>
                                            <h3 className="font-agency text-2xl md:text-4xl text-brand-brown-dark leading-tight mb-3 md:mb-4 group-hover:text-brand-gold transition-colors">
                                                {getTitle(featuredPost)}
                                            </h3>
                                            <p className="font-lato text-sm md:text-lg text-brand-brown line-clamp-3 md:line-clamp-4 mb-4 leading-relaxed">
                                                {getExcerpt(featuredPost)}
                                            </p>
                                            <span className="text-xs font-bold text-gray-400 uppercase tracking-widest group-hover:text-brand-brown-dark transition-colors flex items-center gap-2">
                                                Read More <ArrowRight className="w-4 h-4" />
                                            </span>
                                        </div>
                                    </div>
                                </Link>
                            </section>
                        )}

                        {/* 4. RECENT POSTS LIST */}
                        {recentPostsList.length > 0 && (
                            <section className="px-6 md:px-12 lg:px-24 max-w-7xl mx-auto">
                                <h3 className="font-agency text-xl md:text-3xl text-brand-brown-dark mb-6 md:mb-8 opacity-80 border-b border-gray-100 pb-2">
                                    Recent Posts
                                </h3>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
                                    {recentPostsList.map((item) => (
                                        <Link href={`/blogs/read/${item.id}`} key={item.id} className="group flex md:flex-col gap-4 items-start md:bg-white md:rounded-2xl md:overflow-hidden md:shadow-md md:hover:shadow-xl md:border md:border-gray-100 transition-all">

                                            {/* Thumbnail */}
                                            <div className="relative w-24 h-24 md:w-full md:h-48 flex-shrink-0 rounded-lg md:rounded-none overflow-hidden bg-brand-sand">
                                                <Image 
                                                    src={item.featuredImage || (item.type === 'Research' ? "/images/research-placeholder.jpg" : "/fallback.webp")} 
                                                    alt={getTitle(item)}
                                                    fill 
                                                    className="object-cover transition-transform duration-500 group-hover:scale-110" 
                                                />
                                                {/* Desktop Date Badge */}
                                                <div className="hidden md:block absolute bottom-0 left-0 bg-white/90 px-3 py-1 text-xs font-bold text-brand-brown-dark rounded-tr-lg">
                                                    {formatDate(item.createdAt)}
                                                </div>
                                            </div>

                                            {/* Content */}
                                            <div className="md:p-5 md:flex-grow">
                                                <span className={`text-[10px] md:text-xs font-bold uppercase tracking-widest px-2 py-0.5 rounded ${
                                                    item.type === 'Article' ? 'text-blue-600 bg-blue-50' : 
                                                    item.type === 'News' ? 'text-orange-600 bg-orange-50' : 'text-purple-600 bg-purple-50'
                                                }`}>
                                                    {item.type}
                                                </span>
                                                <h4 className="font-agency text-lg md:text-xl text-brand-brown-dark leading-tight mb-1 md:mt-2 line-clamp-2 md:line-clamp-3 group-hover:text-brand-gold transition-colors">
                                                    {getTitle(item)}
                                                </h4>
                                                <span className="text-[10px] text-gray-400 md:hidden">{formatDate(item.createdAt)}</span>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            </section>
                        )}

                        {/* Fallback if no posts exist yet */}
                        {!featuredPost && (
                            <div className="text-center py-12">
                                <p className="text-gray-400 font-lato">No posts published yet.</p>
                            </div>
                        )}
                    </>
                )}

            </main>

            <Footer />
        </div>
    );
}