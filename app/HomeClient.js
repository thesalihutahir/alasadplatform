"use client";

import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import NewsletterForm from '@/components/NewsletterForm';
import { useHomeData, textProps, shortDate, toDate } from '@/lib/homeData';
import { ArrowRight, MonitorPlay, ClipboardList, Newspaper, Users, Play, Mic, Headphones, MapPin } from 'lucide-react';

const tint = 'bg-[#FBF1E4]'; // soft gold tint, used for the airy shapes

const quickLinks = [
    { href: '/media', label: 'Media', note: 'Lectures, podcasts and audio', Icon: MonitorPlay },
    { href: '/programs', label: 'Programs', note: 'Our work in the community', Icon: ClipboardList },
    { href: '/blogs', label: 'Blogs', note: 'Articles and news', Icon: Newspaper },
    { href: '/about', label: 'About', note: 'Our story and mission', Icon: Users },
];

function TwoTone({ first, second, as: Tag = 'h2', className = '' }) {
    return (
        <Tag className={`font-agency leading-[1.08] ${className}`}>
            <span className="block text-brand-brown-dark">{first}</span>
            <span className="block text-brand-gold">{second}</span>
        </Tag>
    );
}

export default function HomePage() {
    const { home, show, loading, latestUpdates, latestAudios, latestVideo, latestPodcast, featuredProgram, upcomingEvents } = useHomeData();

    const media = [
        latestVideo && { key: 'v', href: `/media/videos/${latestVideo.id}`, title: latestVideo.title, image: latestVideo.thumbnail, kind: 'Video', Icon: Play },
        latestPodcast && { key: 'p', href: `/media/podcasts/play/${latestPodcast.id}`, title: latestPodcast.title, image: latestPodcast.thumbnail, kind: 'Podcast', Icon: Mic },
        latestAudios[0] && { key: 'a', href: `/media/audios/play/${latestAudios[0].id}`, title: latestAudios[0].title, image: latestAudios[0].thumbnail, kind: 'Audio', Icon: Headphones },
    ].filter(Boolean);
    const showMedia = (show('showLectures') || show('showAudios')) && (loading || media.length > 0);

    return (
        <div className="min-h-screen flex flex-col bg-white font-lato text-brand-brown-dark overflow-x-hidden">
            <Header />
            <main className="flex-grow">
                {home?.ticker?.enabled && home.ticker.text && (
                    <div role="region" aria-label="Announcement" className="bg-brand-brown-dark text-white text-center text-[13px] py-2.5 px-4">
                        {home.ticker.link ? <Link href={home.ticker.link} className="font-semibold hover:text-brand-gold">{home.ticker.text} →</Link> : <span className="font-semibold">{home.ticker.text}</span>}
                    </div>
                )}

                {/* HERO */}
                <section className="relative px-5 pt-10 pb-14 md:pt-20 md:pb-24">
                    <div className={`absolute left-0 top-0 h-[62%] md:h-full w-[88%] md:w-[58%] ${tint} rounded-br-[48px] md:rounded-br-[80px]`} aria-hidden="true" />
                    <div className="relative max-w-6xl mx-auto md:grid md:grid-cols-[1.05fr_1fr] md:items-center md:gap-14">
                        <div>
                            <TwoTone as="h1" first="Explore the" second="Al‑Asad Platform." className="text-[42px] md:text-[64px]" />
                            <p className="mt-4 max-w-sm text-[15px] md:text-[17px] leading-relaxed text-brand-brown">Lectures, programs and reading from Al-Asad Education Foundation, gathered in one calm place.</p>
                            <div className="mt-7 flex flex-wrap items-center gap-5">
                                <Link href="/media" className="rounded-full bg-brand-gold px-6 py-3 text-[14px] font-bold text-white shadow-[0_8px_20px_-8px_rgba(209,118,0,0.7)] hover:bg-brand-brown-dark transition-colors">Start exploring</Link>
                                <Link href={home?.hero?.primaryButtonLink || '/get-involved/donate'} className="inline-flex items-center gap-1.5 text-[14px] font-bold text-brand-brown-dark hover:text-brand-gold">Donate <ArrowRight className="w-4 h-4" /></Link>
                            </div>
                        </div>
                        <div className="relative mt-10 md:mt-0 ml-8 md:ml-0">
                            <div className={`absolute -right-5 md:-right-16 top-10 bottom-[-28px] left-10 ${tint} rounded-l-[40px]`} aria-hidden="true" />
                            <div className="relative aspect-[5/4] md:aspect-[4/5] rounded-[28px] md:rounded-[36px] overflow-hidden bg-brand-sand shadow-[0_24px_50px_-28px_rgba(67,46,22,0.55)]">
                                <Image src={home?.hero?.image || '/images/heroes/home-main-hero.webp'} alt={home?.hero?.imageAlt || 'Al-Asad Education Foundation'} fill priority sizes="(max-width: 768px) 90vw, 45vw" className="object-cover object-top" />
                            </div>
                        </div>
                    </div>
                </section>

                {/* WHERE TO START */}
                <section className="px-5 py-14 md:py-20">
                    <div className="max-w-5xl mx-auto text-center">
                        <TwoTone first="Learn something new today." second="Choose where to start." className="text-[28px] md:text-[40px]" />
                    </div>
                    <div className={`relative max-w-5xl mx-auto mt-8 rounded-[32px] ${tint} px-4 py-8 md:px-10 md:py-12`}>
                        <ul className="grid grid-cols-2 md:grid-cols-4 gap-y-8 gap-x-4">
                            {quickLinks.map(({ href, label, note, Icon }) => (
                                <li key={href}>
                                    <Link href={href} className="group flex flex-col items-center text-center">
                                        <span className="w-14 h-14 rounded-full bg-white flex items-center justify-center text-brand-gold shadow-[0_6px_16px_-8px_rgba(67,46,22,0.35)] group-hover:bg-brand-gold group-hover:text-white transition-colors"><Icon className="w-6 h-6" strokeWidth={1.6} /></span>
                                        <span className="mt-3 font-agency text-[20px] text-brand-brown-dark group-hover:text-brand-gold transition-colors">{label}</span>
                                        <span className="mt-0.5 text-[13px] leading-snug text-brand-brown max-w-[16ch]">{note}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                {/* MEDIA */}
                {showMedia && (
                <section className="py-14 md:py-20">
                    <div className="px-5 max-w-6xl mx-auto text-center">
                        <TwoTone first="Fresh from the library." second="Press play." className="text-[28px] md:text-[40px]" />
                    </div>
                    <div className="mt-8 flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-pl-5 px-5 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-3 md:gap-8 md:overflow-visible md:max-w-6xl md:mx-auto">
                        {loading ? [1, 2, 3].map((i) => <div key={i} className="snap-start shrink-0 w-[72%] md:w-auto aspect-[4/5] rounded-[28px] bg-brand-sand animate-pulse" />) : media.map(({ key, href, title, image, kind, Icon }, i) => {
                            const t = textProps(title, 'font-agency');
                            return (
                                <Link key={key} href={href} className={`group snap-start shrink-0 w-[72%] md:w-auto ${i === 1 ? 'md:mt-12' : ''}`}>
                                    <span className={`relative block aspect-[4/5] overflow-hidden bg-brand-brown-dark ${i === 1 ? 'rounded-[28px] rounded-tl-[64px]' : 'rounded-[28px]'}`}>
                                        {image && <Image src={image} alt="" fill sizes="(max-width: 768px) 75vw, 33vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]" />}
                                        <span className="absolute bottom-4 left-4 w-12 h-12 rounded-full bg-white flex items-center justify-center text-brand-gold group-hover:bg-brand-gold group-hover:text-white transition-colors"><Icon className={`w-5 h-5 ${kind === 'Video' ? 'fill-current ml-0.5' : ''}`} /></span>
                                    </span>
                                    <span className="block mt-4 px-1 text-[13px] text-brand-brown">{kind}</span>
                                    <span dir={t.dir} lang={t.lang} className={`block px-1 mt-0.5 text-[20px] leading-snug text-brand-brown-dark line-clamp-2 group-hover:text-brand-gold transition-colors ${t.className}`}>{title}</span>
                                </Link>
                            );
                        })}
                    </div>
                    <div className="mt-4 text-center">
                        <Link href="/media" className="inline-block rounded-full bg-brand-gold px-6 py-3 text-[14px] font-bold text-white hover:bg-brand-brown-dark transition-colors">Browse all media</Link>
                    </div>
                </section>
                )}

                {/* WHO WE ARE: offset image and card */}
                <section className="px-5 py-14 md:py-24">
                    <div className="relative max-w-6xl mx-auto md:grid md:grid-cols-12 md:items-center">
                        <div className="relative md:col-span-7 md:row-start-1 aspect-[4/3] rounded-[28px] overflow-hidden bg-brand-sand">
                            <Image src="/images/heroes/programs-overview-hero.webp" alt="Members of the community gathered together" fill sizes="(max-width: 768px) 100vw, 60vw" className="object-cover" />
                        </div>
                        <div className={`relative -mt-12 mx-4 md:mx-0 md:mt-0 md:col-span-6 md:col-start-7 md:row-start-1 md:-ml-6 rounded-[28px] ${tint} p-6 md:p-10`}>
                            <TwoTone first="Rooted in the Qur'an." second="Built for the community." className="text-[26px] md:text-[34px]" />
                            <p className="mt-4 text-[15px] leading-relaxed text-brand-brown">Expanding access to knowledge through Qur&apos;an-centered and community driven education that nurtures both mind and soul.</p>
                            <div className="mt-6 flex flex-wrap gap-3">
                                <Link href="/about" className="rounded-full bg-brand-gold px-5 py-2.5 text-[14px] font-bold text-white hover:bg-brand-brown-dark transition-colors">Our story</Link>
                                <Link href="/programs" className="rounded-full bg-white px-5 py-2.5 text-[14px] font-bold text-brand-brown-dark hover:text-brand-gold transition-colors">Our programs</Link>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ACTIVE PROGRAM */}
                {!loading && featuredProgram && (
                <section className="px-5 pb-14 md:pb-20">
                    <Link href={`/programs/${featuredProgram.id}`} className="group max-w-6xl mx-auto flex items-center gap-4 md:gap-8 rounded-[28px] border border-brand-brown-dark/10 p-3 md:p-4 hover:border-brand-gold/40 transition-colors">
                        <span className="relative w-24 h-24 md:w-40 md:h-28 shrink-0 rounded-[20px] overflow-hidden bg-brand-sand">
                            <Image src={featuredProgram.coverImage || '/hero.jpg'} alt="" fill sizes="160px" className="object-cover" />
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-semibold text-brand-gold">Now running</span>
                            <span {...textProps(featuredProgram.title, 'font-agency')} className={`block mt-0.5 text-[20px] md:text-[26px] leading-tight ${textProps(featuredProgram.title, 'font-agency').className}`}>{featuredProgram.title}</span>
                        </span>
                        <ArrowRight className="hidden md:block w-5 h-5 mr-4 text-brand-brown group-hover:text-brand-gold" />
                    </Link>
                </section>
                )}

                {/* UPDATES */}
                {show('showUpdates') && (loading || latestUpdates.length > 0) && (
                <section className="px-5 pb-14 md:pb-24">
                    <div className="max-w-6xl mx-auto">
                        <div className="text-center"><TwoTone first="Stories and updates." second="From the foundation." className="text-[28px] md:text-[40px]" /></div>
                        <div className="mt-8 grid gap-6 md:grid-cols-3 md:gap-8">
                            {loading ? [1, 2, 3].map((i) => <div key={i} className="h-64 rounded-[28px] bg-brand-sand animate-pulse" />) : latestUpdates.map((item) => {
                                const t = textProps(item.title, 'font-agency');
                                return (
                                    <Link key={item.id} href={`/blogs/read/${item.id}?type=${item.type}`} className="group flex md:block items-center gap-4">
                                        <span className="relative block w-28 md:w-full shrink-0 aspect-square md:aspect-[16/10] rounded-[22px] overflow-hidden bg-brand-sand">
                                            {item.image && <Image src={item.image} alt="" fill sizes="(max-width: 768px) 112px, 33vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />}
                                        </span>
                                        <span className="block min-w-0 md:mt-4">
                                            <span className="block text-[13px] text-brand-brown">{shortDate(item.date)}</span>
                                            <span dir={t.dir} lang={t.lang} className={`block mt-1 text-[19px] md:text-[22px] leading-snug line-clamp-3 group-hover:text-brand-gold transition-colors ${t.className}`}>{item.title}</span>
                                        </span>
                                    </Link>
                                );
                            })}
                        </div>
                        <div className="mt-8 text-center"><Link href="/blogs" className="inline-flex items-center gap-1.5 text-[14px] font-bold text-brand-brown-dark hover:text-brand-gold">Read more stories <ArrowRight className="w-4 h-4" /></Link></div>
                    </div>
                </section>
                )}

                {/* EVENTS */}
                {show('showEvents') && !loading && upcomingEvents.length > 0 && (
                <section className="px-5 pb-14 md:pb-24">
                    <div className={`max-w-6xl mx-auto rounded-[32px] ${tint} p-6 md:p-10 md:grid md:grid-cols-[1fr_2fr] md:gap-10`}>
                        <TwoTone first="Coming up." second="Join us." className="text-[28px] md:text-[36px]" />
                        <ul className="mt-6 md:mt-0 space-y-3">
                            {upcomingEvents.map((ev) => {
                                const d = toDate(ev.date);
                                return (
                                    <li key={ev.id} className="flex items-center gap-4 rounded-[20px] bg-white p-3.5">
                                        <span className="w-14 h-14 shrink-0 rounded-2xl bg-brand-gold text-white flex flex-col items-center justify-center">
                                            <span className="font-agency text-[22px] leading-none">{d ? d.getDate() : '–'}</span>
                                            <span className="text-[11px] uppercase tracking-wider">{d ? d.toLocaleString('en-US', { month: 'short' }) : ''}</span>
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
                </section>
                )}

                {/* CLOSE */}
                <section className="px-5 pb-16 md:pb-24">
                    <div className="max-w-3xl mx-auto text-center">
                        <p lang="ar" dir="rtl" className="font-arabic text-[26px] md:text-[36px] leading-[1.6] text-brand-gold">قل هل يستوي الذين يعلمون والذين لا يعلمون</p>
                        <p className="mt-2 text-[14px] text-brand-brown">“Are those who know equal to those who do not know?” Az-Zumar 39:9</p>
                    </div>
                    <div className="max-w-3xl mx-auto mt-10 rounded-[32px] bg-brand-brown-dark px-6 py-10 md:px-12 md:py-12 text-center">
                        <h2 className="font-agency leading-[1.08] text-[28px] md:text-[36px]"><span className="block text-white">Never miss a lesson.</span><span className="block text-brand-gold">Join the newsletter.</span></h2>
                        <div className="mt-6"><NewsletterForm source="homepage" /></div>
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    );
}
