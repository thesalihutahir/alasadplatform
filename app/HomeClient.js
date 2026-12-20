"use client";

import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import NewsletterForm from '@/components/NewsletterForm';
import { useHomeData, textProps, shortDate, toDate } from '@/lib/homeData';
import { ArrowRight, ArrowUpRight, Play, Mic, Headphones, MapPin } from 'lucide-react';

const quickLinks = [
    { href: '/media', label: 'Media' },
    { href: '/programs', label: 'Programs' },
    { href: '/blogs', label: 'Blogs' },
    { href: '/about', label: 'About' },
];

const programs = [
    { href: '/programs/educational-support', title: 'Educational Support', note: 'Learning for every age', image: '/images/heroes/programs-educational-support-hero.webp' },
    { href: '/programs/community-development', title: 'Community Development', note: 'Stronger neighbourhoods', image: '/images/heroes/programs-community-development-hero.webp' },
    { href: '/programs/training-and-innovation', title: 'Training & Innovation', note: 'Skills for tomorrow', image: '/images/heroes/programs-training-innovation-hero.webp' },
];

export default function HomePage() {
    const { home, show, loading, latestUpdates, latestAudios, latestVideo, latestPodcast, featuredProgram, upcomingEvents } = useHomeData();

    const mediaItems = [
        latestVideo && { key: 'v', href: `/media/videos/${latestVideo.id}`, title: latestVideo.title, kind: 'Video', Icon: Play },
        latestPodcast && { key: 'p', href: `/media/podcasts/play/${latestPodcast.id}`, title: latestPodcast.title, kind: 'Podcast', Icon: Mic },
        latestAudios[0] && { key: 'a', href: `/media/audios/play/${latestAudios[0].id}`, title: latestAudios[0].title, kind: 'Audio', Icon: Headphones },
    ].filter(Boolean);
    const mediaImage = latestVideo?.thumbnail || latestPodcast?.thumbnail || '/images/heroes/media-overview-hero.webp';

    return (
        <div className="min-h-screen flex flex-col bg-[#F4F1EC] font-lato text-brand-brown-dark">
            <Header />
            <main className="flex-grow">
                {home?.ticker?.enabled && home.ticker.text && (
                    <div role="region" aria-label="Announcement" className="bg-brand-brown-dark text-white text-center text-[13px] py-2.5 px-4">
                        {home.ticker.link ? <Link href={home.ticker.link} className="font-semibold hover:text-brand-gold">{home.ticker.text} →</Link> : <span className="font-semibold">{home.ticker.text}</span>}
                    </div>
                )}

                {/* HERO: framed photograph */}
                <section className="px-2.5 pt-2.5 md:px-4 md:pt-4">
                    <div className="relative h-[78svh] min-h-[500px] max-h-[720px] rounded-[26px] md:rounded-[32px] overflow-hidden bg-brand-brown-dark">
                        <Image src={home?.hero?.image || '/images/heroes/home-main-hero.webp'} alt={home?.hero?.imageAlt || 'Al-Asad Education Foundation'} fill sizes="100vw" priority className="object-cover object-top" />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#1c130a]/90 via-[#1c130a]/30 to-[#1c130a]/20" />
                        <div className="relative h-full flex flex-col justify-end px-5 pb-5 md:px-12 md:pb-10">
                            <h1 className="font-agency text-white text-[44px] leading-[0.98] md:text-[76px] max-w-[11ch]">Explore the Al‑Asad Platform</h1>
                            <p className="mt-3 max-w-md text-[15px] md:text-[17px] leading-relaxed text-white/80">Lectures, programs and reading from Al-Asad Education Foundation, in one place.</p>

                            {/* Pill bar */}
                            <nav aria-label="Explore" className="mt-6 md:mt-8 flex items-center gap-1 rounded-full bg-white p-1.5 shadow-[0_8px_24px_-10px_rgba(0,0,0,0.45)] md:max-w-2xl">
                                <div className="flex-1 grid grid-cols-4">
                                    {quickLinks.map((l) => (
                                        <Link key={l.href} href={l.href} className="text-center rounded-full py-2.5 text-[13px] md:text-[15px] font-semibold text-brand-brown-dark hover:bg-brand-sand transition-colors">{l.label}</Link>
                                    ))}
                                </div>
                                <Link href={home?.hero?.primaryButtonLink || '/get-involved/donate'} className="shrink-0 rounded-full bg-brand-brown-dark px-4 md:px-7 py-2.5 text-[13px] md:text-[15px] font-bold text-white hover:bg-brand-gold transition-colors">Donate</Link>
                            </nav>
                        </div>
                    </div>
                </section>

                {/* STATEMENT */}
                <section className="px-5 pt-14 pb-10 md:px-12 md:pt-24 md:pb-16">
                    <div className="max-w-6xl mx-auto md:grid md:grid-cols-[1fr_2fr] md:gap-16">
                        <p className="text-[13px] text-brand-brown/80 leading-relaxed mb-4 md:mb-0 max-w-[22ch]">Qur&apos;an-centred, community-driven education.</p>
                        <p className="text-[22px] leading-[1.35] md:text-[32px] md:leading-[1.3] text-brand-brown-dark">To be a leading force in transforming education through Qur&apos;an values, excellence in learning, and empowerment of communities.</p>
                    </div>
                </section>

                {/* PROGRAMS: swipe row */}
                <section className="pb-14 md:pb-24 md:px-12">
                    <div className="flex gap-3 md:gap-5 overflow-x-auto snap-x snap-mandatory scroll-pl-5 px-5 md:px-0 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-w-6xl md:mx-auto md:grid md:grid-cols-3 md:overflow-visible">
                        {programs.map((p) => (
                            <Link key={p.href} href={p.href} className="group snap-start shrink-0 w-[78%] md:w-auto">
                                <span className="relative block aspect-[4/3] rounded-[20px] overflow-hidden bg-brand-sand">
                                    <Image src={p.image} alt="" fill sizes="(max-width: 768px) 80vw, 33vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
                                </span>
                                <span className="mt-3 flex items-start justify-between gap-3">
                                    <span>
                                        <span className="block font-agency text-[22px] leading-tight">{p.title}</span>
                                        <span className="block text-[13px] text-brand-brown/80 mt-0.5">{p.note}</span>
                                    </span>
                                    <ArrowUpRight className="w-5 h-5 mt-1 text-brand-brown/60 group-hover:text-brand-gold transition-colors" />
                                </span>
                            </Link>
                        ))}
                    </div>
                    <div className="mt-6 flex justify-center">
                        <Link href="/programs" className="rounded-full bg-brand-brown-dark px-6 py-3 text-[14px] font-semibold text-white hover:bg-brand-gold transition-colors">All programs</Link>
                    </div>
                </section>

                {/* MEDIA: dark band with photo and floating cards */}
                {(show('showLectures') || show('showAudios')) && (loading || mediaItems.length > 0) && (
                <section className="bg-brand-brown-dark text-white px-5 py-14 md:px-12 md:py-24">
                    <div className="max-w-6xl mx-auto md:grid md:grid-cols-[1fr_1.2fr] md:gap-16 md:items-center">
                        <div>
                            <h2 className="font-agency text-[34px] leading-[1.05] md:text-[52px] max-w-[14ch]">Listen, watch and learn, wherever you are</h2>
                            <p className="mt-4 text-[15px] leading-relaxed text-[#e9dccb]/80 max-w-sm">Lectures, podcasts and audio lessons, added every week.</p>
                            <Link href="/media" className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-[14px] font-semibold text-brand-brown-dark hover:bg-brand-gold hover:text-white transition-colors">Open the media library <ArrowRight className="w-4 h-4" /></Link>
                        </div>
                        <div className="relative mt-10 md:mt-0">
                            <div className="relative aspect-[4/3] rounded-[22px] overflow-hidden bg-[#2d1f0f]">
                                <Image src={mediaImage} alt="" fill sizes="(max-width: 768px) 100vw, 55vw" className="object-cover opacity-90" />
                            </div>
                            <ul className="relative -mt-16 md:mt-0 md:absolute md:-left-12 md:bottom-8 space-y-2 px-3 md:px-0 md:w-[320px]">
                                {loading ? [1, 2].map((i) => <li key={i} className="h-[68px] rounded-2xl bg-white/90 animate-pulse" />) : mediaItems.map(({ key, href, title, kind, Icon }) => {
                                    const t = textProps(title, 'font-lato');
                                    return (
                                        <li key={key}>
                                            <Link href={href} className="group flex items-center gap-3 rounded-2xl bg-white p-3 text-brand-brown-dark shadow-[0_10px_30px_-12px_rgba(0,0,0,0.5)]">
                                                <span className="w-10 h-10 shrink-0 rounded-full bg-brand-sand flex items-center justify-center group-hover:bg-brand-gold group-hover:text-white transition-colors"><Icon className="w-4 h-4" /></span>
                                                <span className="min-w-0">
                                                    <span className="block text-[12px] text-brand-brown/80">{kind}</span>
                                                    <span dir={t.dir} lang={t.lang} className={`block text-[15px] font-semibold leading-snug truncate ${t.className}`}>{title}</span>
                                                </span>
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    </div>
                </section>
                )}

                {/* UPDATES: quiet list */}
                {show('showUpdates') && (loading || latestUpdates.length > 0) && (
                <section className="px-5 py-14 md:px-12 md:py-24">
                    <div className="max-w-6xl mx-auto">
                        <div className="flex items-end justify-between mb-6">
                            <h2 className="font-agency text-[30px] md:text-[44px] leading-none">Latest writing</h2>
                            <Link href="/blogs" className="text-[14px] font-semibold text-brand-brown hover:text-brand-gold">View all</Link>
                        </div>
                        <ul className="border-t border-brand-brown-dark/15">
                            {loading ? [1, 2, 3].map((i) => <li key={i} className="h-24 border-b border-brand-brown-dark/15 animate-pulse" />) : latestUpdates.map((item) => {
                                const t = textProps(item.title, 'font-agency');
                                return (
                                    <li key={item.id} className="border-b border-brand-brown-dark/15">
                                        <Link href={`/blogs/read/${item.id}?type=${item.type}`} className="group flex items-center gap-4 py-4 md:py-5">
                                            <span className="relative w-20 h-20 md:w-28 md:h-20 shrink-0 rounded-xl overflow-hidden bg-brand-sand">
                                                {item.image && <Image src={item.image} alt="" fill sizes="112px" className="object-cover" />}
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block text-[12px] text-brand-brown/80">{item.category || item.displayCategory} · {shortDate(item.date)}</span>
                                                <span dir={t.dir} lang={t.lang} className={`block mt-1 text-[19px] md:text-[24px] leading-snug line-clamp-2 group-hover:text-brand-gold transition-colors ${t.className}`}>{item.title}</span>
                                            </span>
                                            <ArrowUpRight className="hidden md:block w-5 h-5 text-brand-brown/50 group-hover:text-brand-gold" />
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                </section>
                )}

                {/* ACTIVE PROGRAM + EVENTS (only when present) */}
                {!loading && (featuredProgram || (show('showEvents') && upcomingEvents.length > 0)) && (
                <section className="px-5 pb-14 md:px-12 md:pb-24">
                    <div className="max-w-6xl mx-auto grid gap-3 md:grid-cols-2 md:gap-5">
                        {featuredProgram && (
                            <Link href={`/programs/${featuredProgram.id}`} className="group relative min-h-[260px] rounded-[22px] overflow-hidden bg-brand-brown-dark text-white flex items-end">
                                <Image src={featuredProgram.coverImage || '/hero.jpg'} alt="" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover opacity-70 transition-transform duration-700 group-hover:scale-[1.03]" />
                                <span className="relative p-5 md:p-7">
                                    <span className="block text-[12px] text-white/75">Now running</span>
                                    <span {...textProps(featuredProgram.title, 'font-agency')} className={`block mt-1 text-[26px] leading-tight ${textProps(featuredProgram.title, 'font-agency').className}`}>{featuredProgram.title}</span>
                                </span>
                            </Link>
                        )}
                        {show('showEvents') && upcomingEvents.length > 0 && (
                            <div className="rounded-[22px] bg-white p-5 md:p-7">
                                <h2 className="font-agency text-[24px]">Coming up</h2>
                                <ul className="mt-3 divide-y divide-brand-brown-dark/10">
                                    {upcomingEvents.map((ev) => {
                                        const d = toDate(ev.date);
                                        return (
                                            <li key={ev.id} className="flex gap-4 py-3">
                                                <span className="w-12 shrink-0 text-center">
                                                    <span className="block font-agency text-[24px] leading-none">{d ? d.getDate() : '–'}</span>
                                                    <span className="block text-[11px] uppercase tracking-wider text-brand-brown/80">{d ? d.toLocaleString('en-US', { month: 'short' }) : ''}</span>
                                                </span>
                                                <span className="min-w-0">
                                                    <span className="block text-[15px] font-semibold leading-snug">{ev.title}</span>
                                                    <span className="mt-0.5 flex items-center gap-1 text-[13px] text-brand-brown/80"><MapPin className="w-3.5 h-3.5" />{ev.location || 'Venue to be announced'}{ev.time ? ` · ${ev.time}` : ''}</span>
                                                </span>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}
                    </div>
                </section>
                )}

                {/* CLOSE */}
                <section className="px-2.5 pb-2.5 md:px-4 md:pb-4">
                    <div className="rounded-[26px] md:rounded-[32px] bg-white px-5 py-14 md:py-20 text-center">
                        <p lang="ar" dir="rtl" className="font-arabic text-[26px] md:text-[38px] leading-[1.6] text-brand-gold">قل هل يستوي الذين يعلمون والذين لا يعلمون</p>
                        <p className="mt-2 text-[14px] text-brand-brown/80">“Are those who know equal to those who do not know?” Az-Zumar 39:9</p>
                        <div className="mx-auto mt-10 max-w-md">
                            <h2 className="font-agency text-[26px] md:text-[32px]">Stay connected</h2>
                            <p className="mt-2 mb-5 text-[14px] text-brand-brown/80">New lectures, programs and ways to help, by email.</p>
                            <div className="rounded-2xl bg-brand-brown-dark p-4 md:p-5"><NewsletterForm source="homepage" /></div>
                        </div>
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    );
}
