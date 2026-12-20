"use client";

import { useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import NewsletterForm from '@/components/NewsletterForm';
import { useHomeData, textProps, shortDate, toDate } from '@/lib/homeData';
import { ArrowRight, ArrowLeft, ArrowUpRight, Play, Mic, Headphones, FileText, MapPin } from 'lucide-react';

const explore = [
    { href: '/media/videos', label: 'Videos' },
    { href: '/media/audios', label: 'Audios' },
    { href: '/media/podcasts', label: 'Podcasts' },
    { href: '/media/ebooks', label: 'eBooks' },
    { href: '/blogs', label: 'Blogs' },
    { href: '/programs', label: 'Programs' },
    { href: '/about', label: 'About us' },
    { href: '/contact', label: 'Contact' },
];

export default function HomePage() {
    const { home, show, loading, latestUpdates, latestAudios, latestVideo, latestPodcast, featuredProgram, upcomingEvents } = useHomeData();
    const rowRef = useRef(null);

    // One mixed row of the newest content, newest kinds first.
    const feed = [
        show('showLectures') && latestVideo && { key: 'v' + latestVideo.id, href: `/media/videos/${latestVideo.id}`, title: latestVideo.title, image: latestVideo.thumbnail, tag: 'Video', Icon: Play },
        show('showLectures') && latestPodcast && { key: 'p' + latestPodcast.id, href: `/media/podcasts/play/${latestPodcast.id}`, title: latestPodcast.title, image: latestPodcast.thumbnail, tag: 'Podcast', Icon: Mic },
        ...(show('showAudios') ? latestAudios.slice(0, 2).map((a) => ({ key: 'a' + a.id, href: `/media/audios/play/${a.id}`, title: a.title, image: a.thumbnail, tag: 'Audio', Icon: Headphones })) : []),
        ...(show('showUpdates') ? latestUpdates.map((u) => ({ key: 'u' + u.id, href: `/blogs/read/${u.id}?type=${u.type}`, title: u.title, image: u.image, tag: u.displayCategory || 'Article', Icon: FileText, date: u.date })) : []),
    ].filter(Boolean);

    const scrollRow = (dir) => rowRef.current?.scrollBy({ left: dir * rowRef.current.clientWidth * 0.8, behavior: 'smooth' });

    return (
        <div className="min-h-screen flex flex-col bg-[#EDE8E0] font-lato text-brand-brown-dark">
            <Header />
            <main className="flex-grow">
                {home?.ticker?.enabled && home.ticker.text && (
                    <div role="region" aria-label="Announcement" className="bg-brand-brown-dark text-white text-center text-[13px] py-2.5 px-4">
                        {home.ticker.link ? <Link href={home.ticker.link} className="font-semibold hover:text-brand-gold">{home.ticker.text} →</Link> : <span className="font-semibold">{home.ticker.text}</span>}
                    </div>
                )}

                {/* HERO */}
                <section className="relative h-[64svh] min-h-[440px] max-h-[640px] bg-brand-brown-dark">
                    <Image src={home?.hero?.image || '/images/heroes/home-main-hero.webp'} alt={home?.hero?.imageAlt || 'Al-Asad Education Foundation'} fill priority sizes="100vw" className="object-cover object-top" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1c130a]/85 via-[#1c130a]/25 to-transparent md:bg-gradient-to-r md:from-[#1c130a]/80 md:via-[#1c130a]/30" />
                    <div className="relative h-full max-w-6xl mx-auto px-5 md:px-10 flex flex-col justify-end pb-16 md:pb-24">
                        <h1 className="font-agency text-white text-[44px] md:text-[72px] leading-[0.98] max-w-[12ch]">Explore the Al&#8209;Asad Platform</h1>
                        <Link href="/media" className="mt-5 self-start inline-flex items-center gap-2 rounded-full bg-[#F3E3C9] px-5 py-2.5 text-[14px] font-bold text-brand-brown-dark hover:bg-white transition-colors">Start with the library <ArrowRight className="w-4 h-4" /></Link>
                    </div>
                </section>

                {/* SHEET */}
                <div className="relative -mt-8 md:-mt-12 px-2 md:px-6">
                    <div className="max-w-6xl mx-auto rounded-[28px] md:rounded-[36px] bg-white px-5 py-7 md:p-10">
                        <div className="grid gap-8 md:grid-cols-[0.9fr_1.1fr_1.3fr] md:gap-10">
                            {/* Explore list */}
                            <nav aria-label="Explore">
                                <h2 className="text-[13px] font-bold text-brand-brown">Explore</h2>
                                <ul className="mt-3 grid grid-cols-2 md:grid-cols-1 gap-x-6">
                                    {explore.map((l) => (
                                        <li key={l.href}>
                                            <Link href={l.href} className="group flex items-center justify-between border-b border-brand-brown-dark/10 py-2.5 text-[15px] font-semibold hover:text-brand-gold transition-colors">
                                                {l.label}<ArrowUpRight className="w-4 h-4 text-brand-brown/40 group-hover:text-brand-gold" />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </nav>

                            {/* Feature: active program, otherwise the mission */}
                            <div>
                                <h2 className="text-[13px] font-bold text-brand-brown">{featuredProgram ? 'Now running' : 'Our mission'}</h2>
                                {featuredProgram ? (
                                    <Link href={`/programs/${featuredProgram.id}`} className="group block mt-3">
                                        <span {...textProps(featuredProgram.title, 'font-agency')} className={`block text-[26px] md:text-[30px] leading-tight group-hover:text-brand-gold transition-colors ${textProps(featuredProgram.title, 'font-agency').className}`}>{featuredProgram.title}</span>
                                        {featuredProgram.excerpt && <span {...textProps(featuredProgram.excerpt)} className={`block mt-2 text-[15px] leading-relaxed text-brand-brown line-clamp-3 ${textProps(featuredProgram.excerpt).className}`}>{featuredProgram.excerpt}</span>}
                                        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand-brown-dark px-4 py-2 text-[13px] font-bold text-white group-hover:bg-brand-gold transition-colors">View program <ArrowRight className="w-3.5 h-3.5" /></span>
                                    </Link>
                                ) : (
                                    <p className="mt-3 font-agency text-[24px] md:text-[28px] leading-snug">Expanding access to knowledge through Qur&apos;an-centered, community driven education that nurtures both mind and soul.</p>
                                )}
                            </div>

                            {/* Dark promo card */}
                            <div className="relative overflow-hidden rounded-[24px] bg-brand-brown-dark text-white p-6 md:p-8 min-h-[220px] flex flex-col justify-end">
                                <Image src="/images/heroes/get-involved-donate-hero.webp" alt="" fill sizes="(max-width: 768px) 100vw, 40vw" className="object-cover opacity-30" />
                                <div className="relative">
                                    <h2 className="font-agency text-[30px] md:text-[34px] leading-[1.05]">Help knowledge reach more people</h2>
                                    <p className="mt-2 text-[14px] text-[#EBDDC9]">Your gift funds classes, lectures and learning materials.</p>
                                    <div className="mt-5 flex flex-wrap gap-2">
                                        <Link href={home?.hero?.primaryButtonLink || '/get-involved/donate'} className="rounded-full bg-white px-5 py-2.5 text-[14px] font-bold text-brand-brown-dark hover:bg-brand-gold hover:text-white transition-colors">Donate</Link>
                                        <Link href="/get-involved/volunteer" className="rounded-full border border-white/40 px-5 py-2.5 text-[14px] font-semibold hover:bg-white/10 transition-colors">Volunteer</Link>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Latest row */}
                        {(loading || feed.length > 0) && (
                        <div className="mt-10 md:mt-14 pt-8 border-t border-brand-brown-dark/10">
                            <div className="flex items-center justify-between gap-4">
                                <h2 className="font-agency text-[28px] md:text-[36px] leading-none">Latest on the platform</h2>
                                <div className="hidden md:flex gap-2">
                                    <button type="button" onClick={() => scrollRow(-1)} aria-label="Scroll back" className="w-10 h-10 rounded-full border border-brand-brown-dark/15 flex items-center justify-center hover:bg-brand-brown-dark hover:text-white transition-colors"><ArrowLeft className="w-4 h-4" /></button>
                                    <button type="button" onClick={() => scrollRow(1)} aria-label="Scroll forward" className="w-10 h-10 rounded-full border border-brand-brown-dark/15 flex items-center justify-center hover:bg-brand-brown-dark hover:text-white transition-colors"><ArrowRight className="w-4 h-4" /></button>
                                </div>
                            </div>
                            <div ref={rowRef} className="mt-5 -mx-5 md:mx-0 flex gap-3 md:gap-5 overflow-x-auto snap-x snap-mandatory scroll-pl-5 md:scroll-pl-0 px-5 md:px-0 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                                {loading ? [1, 2, 3].map((i) => <div key={i} className="snap-start shrink-0 w-[64%] md:w-[23%] aspect-[4/5] rounded-[20px] bg-brand-sand animate-pulse" />) : feed.map(({ key, href, title, image, tag, Icon, date }) => {
                                    const t = textProps(title, 'font-lato');
                                    return (
                                        <Link key={key} href={href} className="group snap-start shrink-0 w-[64%] sm:w-[40%] md:w-[23%]">
                                            <span className="relative block aspect-square rounded-[20px] overflow-hidden bg-brand-sand">
                                                {image ? <Image src={image} alt="" fill sizes="(max-width: 768px) 64vw, 25vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]" /> : <span className="absolute inset-0 flex items-center justify-center text-brand-brown/40"><Icon className="w-8 h-8" /></span>}
                                            </span>
                                            <span dir={t.dir} lang={t.lang} className={`block mt-3 text-[15px] font-bold leading-snug line-clamp-2 group-hover:text-brand-gold transition-colors ${t.className}`}>{title}</span>
                                            <span className="mt-2 flex items-center gap-2 text-[12px] text-brand-brown">
                                                <span className="inline-flex items-center gap-1 rounded-full bg-brand-sand px-2 py-0.5 font-semibold"><Icon className="w-3 h-3" />{tag}</span>
                                                {date && <span>{shortDate(date)}</span>}
                                            </span>
                                        </Link>
                                    );
                                })}
                            </div>
                            <div className="mt-5 flex gap-4 text-[14px] font-bold">
                                <Link href="/media" className="hover:text-brand-gold">All media →</Link>
                                <Link href="/blogs" className="hover:text-brand-gold">All writing →</Link>
                            </div>
                        </div>
                        )}

                        {/* Events */}
                        {show('showEvents') && !loading && upcomingEvents.length > 0 && (
                        <div className="mt-10 pt-8 border-t border-brand-brown-dark/10 md:grid md:grid-cols-[0.9fr_2.4fr] md:gap-10">
                            <h2 className="font-agency text-[26px] md:text-[30px] leading-none">Coming up</h2>
                            <ul className="mt-4 md:mt-0 grid gap-3 md:grid-cols-2">
                                {upcomingEvents.map((ev) => {
                                    const d = toDate(ev.date);
                                    return (
                                        <li key={ev.id} className="flex items-center gap-4 rounded-[18px] bg-[#F6F2EC] p-3.5">
                                            <span className="w-12 shrink-0 text-center">
                                                <span className="block font-agency text-[24px] leading-none">{d ? d.getDate() : '–'}</span>
                                                <span className="block text-[11px] uppercase tracking-wider text-brand-brown">{d ? d.toLocaleString('en-US', { month: 'short' }) : ''}</span>
                                            </span>
                                            <span className="min-w-0">
                                                <span className="block text-[15px] font-bold leading-snug">{ev.title}</span>
                                                <span className="mt-0.5 flex items-center gap-1 text-[13px] text-brand-brown"><MapPin className="w-3.5 h-3.5" />{ev.location || 'Venue to be announced'}{ev.time ? ` · ${ev.time}` : ''}</span>
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                        )}
                    </div>
                </div>

                {/* CLOSE */}
                <section className="px-5 pt-14 pb-16 md:pt-20 md:pb-20">
                    <div className="max-w-6xl mx-auto md:grid md:grid-cols-2 md:gap-14 md:items-center">
                        <div>
                            <p lang="ar" dir="rtl" className="font-arabic text-[26px] md:text-[34px] leading-[1.6] text-brand-gold text-right md:text-left">قل هل يستوي الذين يعلمون والذين لا يعلمون</p>
                            <p className="mt-2 text-[14px] text-brand-brown">“Are those who know equal to those who do not know?” Az-Zumar 39:9</p>
                        </div>
                        <div className="mt-8 md:mt-0 rounded-[24px] bg-brand-brown-dark p-6 md:p-8">
                            <h2 className="font-agency text-[26px] text-white">Get new lessons by email</h2>
                            <div className="mt-4"><NewsletterForm source="homepage" /></div>
                        </div>
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    );
}
