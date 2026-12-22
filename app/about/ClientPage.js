"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { PersonCard, EmptyState } from '@/components/site/detail';
import Typeset from '@/components/site/Typeset';
import { DarkHero, SectionTitle } from '@/components/site/ui';
import { db } from '@/lib/firebase';
import { collection, query, orderBy, where, doc } from 'firebase/firestore';
import { getDocs, getDoc } from '@/lib/publicReads';
import { ABOUT_LANGS, mergeAbout, paragraphs, partnerList } from '@/lib/aboutContent';
import { Quote, Target, Eye, Heart, Book, Star, Users, Loader2, GraduationCap, Radio, HandHeart, MapPin, CalendarDays, BadgeCheck, Sparkles, ExternalLink } from 'lucide-react';

// Section labels for the translated part of the page.
const LABELS = {
    en: { story: 'Our story', mission: 'Our mission', vision: 'Our vision', work: 'What we do', est: 'Established', where: 'Based in', reg: 'Registered', photos: 'Moments' },
    ha: { story: 'Labarinmu', mission: 'Manufarmu', vision: 'Hangen nesanmu', work: 'Abin da muke yi', est: 'An kafa', where: 'Muna', reg: 'Rajista', photos: 'Hotuna' },
    ar: { story: 'قصتنا', mission: 'رسالتنا', vision: 'رؤيتنا', work: 'ما نقوم به', est: 'التأسيس', where: 'المقر', reg: 'التسجيل', photos: 'لقطات' },
};
const PILLAR_ICONS = [GraduationCap, Radio, HandHeart, Sparkles, Heart, Star];

const values = [
    { title: 'Iman (Faith)', text: 'Our work is grounded in sincere belief in Allah and adherence to the Qur’an and Sunnah.', icon: Heart },
    { title: '‘Ilm (Knowledge)', text: 'We uphold authentic learning, scholarly discipline and intellectual honesty.', icon: Book },
    { title: 'Ihsan (Excellence)', text: 'We strive for excellence in teaching, organisation and service, as an act of worship.', icon: Star },
    { title: 'Khidmah (Service)', text: 'We exist to serve individuals and communities with compassion and responsibility.', icon: Users },
];

export default function AboutPage() {
    const [leaders, setLeaders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [about, setAbout] = useState(() => mergeAbout(null));
    const [partners, setPartners] = useState([]);
    const [lang, setLang] = useState('en');

    useEffect(() => {
        const load = async () => {
            try {
                const q = query(collection(db, 'leadership_members'), where('visibility', '==', 'Visible'), orderBy('order', 'asc'));
                const snapshot = await getDocs(q);
                setLeaders(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
            } catch (error) {
                console.error('Error fetching leadership:', error);
            } finally {
                setLoading(false);
            }
        };
        load();
        getDoc(doc(db, 'general_settings', 'about')).then((s) => { if (s.exists()) setAbout(mergeAbout(s.data())); }).catch(() => {});
        getDoc(doc(db, 'general_settings', 'partners')).then((s) => { if (s.exists()) setPartners(partnerList(s.data())); }).catch(() => {});
    }, []);

    const t = about[lang];
    const L = LABELS[lang];
    const dir = ABOUT_LANGS.find((l) => l.id === lang)?.dir || 'ltr';
    const rtl = dir === 'rtl';
    const textFont = rtl ? 'font-tajawal' : 'font-lato';
    const headFont = rtl ? 'font-tajawal font-bold' : 'font-agency';

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato overflow-x-hidden text-brand-brown-dark">
            <Header />

            <main className="flex-grow pb-10">
                <DarkHero image="/images/heroes/about-hero.webp" badge="About us" title={about.en.tagline} subtitle="Al-Asad Education Foundation, Katsina" />

                {/* Language switch (English by default) */}
                <div className="px-5 md:px-8 mt-4 max-w-4xl mx-auto">
                    <div role="tablist" aria-label="Language" className="flex bg-white p-1 rounded-full">
                        {ABOUT_LANGS.map((l) => (
                            <button key={l.id} role="tab" type="button" aria-selected={lang === l.id} onClick={() => setLang(l.id)}
                                className={`ui-press flex-1 h-10 rounded-full text-[13px] font-bold transition-colors ${l.id === 'ar' ? 'font-tajawal text-[14px]' : ''} ${lang === l.id ? 'bg-brand-brown-dark text-white' : 'text-gray-500 hover:text-brand-brown-dark'}`}>
                                {l.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div key={lang} dir={dir} lang={lang} className="ui-rise">
                    {/* Story */}
                    <section className="px-5 md:px-8 mt-6 max-w-4xl mx-auto">
                        <div className="bg-white rounded-[22px] p-5 md:p-8">
                            <p className="text-brand-gold text-[11px] font-bold tracking-[0.2em] uppercase mb-1">{L.story}</p>
                            <h2 className={`${headFont} text-[26px] md:text-4xl leading-tight text-brand-brown-dark mb-4`}>{t.tagline}</h2>
                            <Typeset key={lang + t.story} lang={lang} dir={dir} className={`space-y-3 text-[15px] md:text-[16px] leading-[1.7] text-gray-700 ${textFont}`}>
                                {paragraphs(t.story).map((p, i) => <p key={i}>{p}</p>)}
                            </Typeset>
                            <div className="mt-5 flex flex-wrap gap-2" dir="ltr">
                                <Fact icon={CalendarDays} label={L.est} value={about.established} />
                                <Fact icon={MapPin} label={L.where} value={about.location} />
                                <Fact icon={BadgeCheck} label={L.reg} value={about.registration} />
                            </div>
                        </div>
                    </section>

                    {/* Mission and vision */}
                    <section className="px-5 md:px-8 mt-4 max-w-4xl mx-auto grid md:grid-cols-2 gap-3">
                        <div data-reveal className="bg-brand-brown-dark text-white rounded-[22px] p-5 md:p-6 relative overflow-hidden">
                            <div className="absolute -top-10 -right-10 w-36 h-36 bg-brand-gold/15 rounded-full blur-2xl" />
                            <span className="relative w-10 h-10 rounded-xl bg-white/10 text-brand-gold flex items-center justify-center mb-3"><Eye className="w-5 h-5" /></span>
                            <h3 className={`relative ${headFont} text-[22px] md:text-[26px] mb-1.5`}>{L.vision}</h3>
                            <Typeset as="p" key={lang + t.vision} lang={lang} dir={dir} className={`relative text-[14.5px] leading-relaxed text-white/80 ${textFont}`}>{t.vision}</Typeset>
                        </div>
                        <div data-reveal className="bg-white rounded-[22px] p-5 md:p-6">
                            <span className="w-10 h-10 rounded-xl bg-brand-gold/10 text-brand-gold flex items-center justify-center mb-3"><Target className="w-5 h-5" /></span>
                            <h3 className={`${headFont} text-[22px] md:text-[26px] text-brand-brown-dark mb-1.5`}>{L.mission}</h3>
                            <Typeset as="p" key={lang + t.mission} lang={lang} dir={dir} className={`text-[14.5px] leading-relaxed text-gray-600 ${textFont}`}>{t.mission}</Typeset>
                        </div>
                    </section>

                    {/* What we do */}
                    <section className="px-5 md:px-8 mt-8 max-w-4xl mx-auto">
                        <h2 className={`${headFont} text-[23px] md:text-3xl text-brand-brown-dark mb-3`}>{L.work}</h2>
                        <div className="grid sm:grid-cols-3 gap-3">
                            {t.pillars.map((p, i) => {
                                const Icon = PILLAR_ICONS[i % PILLAR_ICONS.length];
                                return (
                                    <div key={i} data-reveal className="bg-white rounded-[22px] p-4 md:p-5">
                                        <span className="w-10 h-10 rounded-xl bg-brand-sand text-brand-gold flex items-center justify-center mb-3"><Icon className="w-5 h-5" /></span>
                                        <h3 className={`text-[15px] font-bold text-brand-brown-dark mb-1 ${rtl ? 'font-tajawal' : ''}`}>{p.title}</h3>
                                        <Typeset as="p" key={lang + p.text} lang={lang} dir={dir} className={`text-[13px] leading-relaxed text-gray-500 ${textFont}`}>{p.text}</Typeset>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                </div>

                {/* Photos (added by Super Admins) */}
                {about.photos.length > 0 && (
                    <section className="mt-8 max-w-4xl mx-auto">
                        <h2 className="px-5 md:px-8 font-agency text-[23px] md:text-3xl text-brand-brown-dark mb-3">{LABELS.en.photos}</h2>
                        <div className="flex gap-3 overflow-x-auto no-scrollbar px-5 md:px-8 snap-x">
                            {about.photos.map((p, i) => (
                                <figure key={i} className="snap-start shrink-0 w-[78%] sm:w-[46%] bg-white rounded-[22px] p-2">
                                    <span className="relative block aspect-[4/3] rounded-2xl overflow-hidden bg-brand-sand">
                                        <Image src={p.url} alt={p.caption || 'Al-Asad Foundation'} fill sizes="(max-width:640px) 80vw, 420px" className="object-cover" />
                                    </span>
                                    {p.caption && <figcaption className="px-1.5 pt-2 pb-1 text-[12.5px] text-gray-500">{p.caption}</figcaption>}
                                </figure>
                            ))}
                        </div>
                    </section>
                )}

                {/* Chairman's message */}
                <section className="px-5 md:px-8 mt-8 max-w-4xl mx-auto">
                    <div className="bg-white rounded-[22px] overflow-hidden grid md:grid-cols-5">
                        <div className="relative md:col-span-2 h-[300px] md:h-auto bg-brand-brown-dark">
                            <Image src="/images/chairman/sheikh2.webp" alt="Sheikh Goni Dr. Muneer Ja‘afar Katsina" fill sizes="(max-width:768px) 100vw, 360px" className="object-cover object-top" />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                            <div className="absolute bottom-4 left-4 right-4 text-white">
                                <p className="font-agency text-[22px] leading-none mb-1">Sheikh Goni Dr. Muneer</p>
                                <p className="text-[10.5px] uppercase tracking-widest text-brand-gold font-bold">Chairman</p>
                            </div>
                        </div>
                        <div className="md:col-span-3 p-5 md:p-7 relative">
                            <Quote className="absolute top-4 right-4 w-12 h-12 text-brand-sand rotate-180" />
                            <h3 className="font-agency text-[23px] md:text-3xl text-brand-brown-dark mb-3 relative">From the Chairman</h3>
                            <div className="space-y-3 text-[14.5px] leading-relaxed text-gray-600 italic relative">
                                <p>&ldquo;Islamic education is not merely the transfer of information, it is the cultivation of hearts, minds and conduct.&rdquo;</p>
                                <p>&ldquo;Al-Asad Education Foundation was established with the conviction that true reform begins with sound knowledge, sincere intention and consistent action. Our efforts have remained focused on teaching Islam with depth, balance and relevance, while addressing the real needs of people and communities.&rdquo;</p>
                                <p>&ldquo;Education should inspire responsibility, humility and service, not arrogance or division. Our work is a trust, and we remain committed to fulfilling it with integrity and excellence, seeking the pleasure of Allah above all.&rdquo;</p>
                            </div>
                            <p lang="ar" dir="rtl" className="font-arabic text-2xl text-brand-brown-dark/80 mt-4 pt-4 border-t border-gray-100">الشيخ منير جعفر</p>
                        </div>
                    </div>
                </section>

                {/* Qur'an verse */}
                <section className="px-5 md:px-8 mt-4 max-w-4xl mx-auto">
                    <figure data-reveal className="text-center rounded-[22px] bg-white/60 px-5 py-7 md:py-10">
                        <blockquote>
                            <p lang="ar" dir="rtl" className="font-arabic text-[26px] md:text-4xl text-brand-gold leading-relaxed mb-3">قُلْ هَلْ يَسْتَوِي الَّذِينَ يَعْلَمُونَ وَالَّذِينَ لَا يَعْلَمُونَ</p>
                            <p className="font-agency text-[17px] md:text-xl text-brand-brown-dark/90">&ldquo;Say, &lsquo;Are those who know equal to those who do not know?&rsquo;&rdquo;</p>
                        </blockquote>
                        <figcaption className="text-brand-brown/70 text-[12px] italic mt-2">The Holy Qur&apos;an, Surah Az-Zumar (39:9)</figcaption>
                    </figure>
                </section>

                {/* Values */}
                <section className="px-5 md:px-8 mt-8 max-w-4xl mx-auto">
                    <div className="bg-brand-brown-dark rounded-[22px] p-5 md:p-7 text-white">
                        <p className="text-brand-gold text-[11px] font-bold tracking-[0.2em] uppercase mb-1">Our values</p>
                        <h2 className="font-agency text-[23px] md:text-3xl mb-4">The values we live by</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {values.map((val) => {
                                const Icon = val.icon;
                                return (
                                    <div key={val.title} className="flex items-start gap-3 bg-white/5 rounded-2xl p-3.5">
                                        <span className="w-9 h-9 rounded-xl bg-white/10 text-brand-gold flex items-center justify-center shrink-0"><Icon className="w-[18px] h-[18px]" /></span>
                                        <div className="min-w-0">
                                            <h3 className="text-[14px] font-bold mb-0.5">{val.title}</h3>
                                            <p className="text-[12.5px] text-white/60 leading-relaxed">{val.text}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* Leadership */}
                <section className="px-5 md:px-8 mt-8 max-w-4xl mx-auto">
                    <SectionTitle title="Our leadership" size="sm" subtitle="Scholars, educators and professionals who lead with accountability to Allah and to the communities we serve." className="mb-3" />
                    {loading ? (
                        <div className="flex justify-center items-center h-40"><Loader2 className="w-8 h-8 animate-spin text-brand-gold" /></div>
                    ) : leaders.length > 0 ? (
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                            {leaders.map((leader) => (
                                <PersonCard key={leader.id} image={leader.image} name={leader.name} role={leader.position} bio={leader.bio} />
                            ))}
                        </div>
                    ) : (
                        <EmptyState icon={Users} title="Coming soon" text="Leadership profiles are being updated." />
                    )}
                </section>

                {/* Partners: hidden until Super Admins add at least one */}
                {partners.length > 0 && (
                    <section className="px-5 md:px-8 mt-8 max-w-4xl mx-auto">
                        <SectionTitle title="Our partners" size="sm" subtitle="Organisations we work with." className="mb-3" />
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {partners.map((p) => {
                                const inner = (
                                    <>
                                        <span className="relative w-full h-16 flex items-center justify-center">
                                            {p.logo ? <Image src={p.logo} alt={p.name} fill sizes="200px" className="object-contain" />
                                                : <span className="w-14 h-14 rounded-full bg-brand-sand text-brand-gold font-agency text-[22px] flex items-center justify-center">{p.name.slice(0, 1)}</span>}
                                        </span>
                                        <span className="block mt-3 text-[13px] font-bold text-brand-brown-dark leading-snug line-clamp-2">{p.name}</span>
                                        {p.url && <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-bold text-brand-gold">Visit <ExternalLink className="w-3 h-3" /></span>}
                                    </>
                                );
                                return p.url
                                    ? <a key={p.id || p.name} href={p.url} target="_blank" rel="noopener noreferrer" data-reveal className="ui-lift bg-white rounded-[22px] p-4 text-center">{inner}</a>
                                    : <div key={p.id || p.name} data-reveal className="bg-white rounded-[22px] p-4 text-center">{inner}</div>;
                            })}
                        </div>
                    </section>
                )}

                {/* Closing */}
                <section className="px-5 md:px-8 mt-10 max-w-3xl mx-auto text-center">
                    <div className="w-12 h-1 bg-brand-gold mx-auto mb-5 rounded-full" />
                    <p dir={dir} className={`${headFont} text-[22px] md:text-[30px] text-brand-brown-dark leading-snug`}>&ldquo;{t.closing}&rdquo;</p>
                </section>
            </main>

            <Footer />
        </div>
    );
}

function Fact({ icon: Icon, label, value }) {
    if (!value) return null;
    return (
        <span className="inline-flex items-center gap-2 h-9 pl-2 pr-3 rounded-full bg-brand-sand text-[12px]">
            <Icon className="w-4 h-4 text-brand-gold" />
            <span className="text-gray-400 font-bold">{label}</span>
            <span className="font-bold text-brand-brown-dark">{value}</span>
        </span>
    );
}
