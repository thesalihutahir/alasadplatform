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
import { mergeChairman, chairmanText, CHAIRMAN_LABELS } from '@/lib/chairmanContent';
import { Target, Eye, Heart, Book, Star, Users, Loader2, GraduationCap, Radio, HandHeart, MapPin, CalendarDays, BadgeCheck, Sparkles, ExternalLink } from 'lucide-react';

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
    const [chairman, setChairman] = useState(() => mergeChairman(null));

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
        getDoc(doc(db, 'general_settings', 'chairman')).then((s) => { if (s.exists()) setChairman(mergeChairman(s.data())); }).catch(() => {});
        getDoc(doc(db, 'general_settings', 'partners')).then((s) => { if (s.exists()) setPartners(partnerList(s.data())); }).catch(() => {});
    }, []);

    const t = about[lang];
    const chair = chairmanText(chairman, lang);
    const chairRtl = chair.lang === 'ar';
    const chairLabel = CHAIRMAN_LABELS[lang] || CHAIRMAN_LABELS.en;
    const L = LABELS[lang];
    const dir = ABOUT_LANGS.find((l) => l.id === lang)?.dir || 'ltr';
    const rtl = dir === 'rtl';
    const textFont = rtl ? 'font-arabic' : 'font-lato'; // Arabic long text: Amiri (Tajawal only for headings)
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
                            <Typeset key={lang + t.story} lang={lang} dir={dir} className={`space-y-3 ${rtl ? 'text-[18px] md:text-[19px] leading-[1.85]' : 'text-[15px] md:text-[16px] leading-[1.7]'} text-gray-700 ${textFont}`}>
                                {paragraphs(t.story).map((p, i) => <p key={i}>{p}</p>)}
                            </Typeset>
                            <div className="mt-5 flex flex-wrap gap-2" dir={dir}>
                                <Fact icon={CalendarDays} label={L.est} value={t.established} rtl={rtl} />
                                <Fact icon={MapPin} label={L.where} value={t.location} rtl={rtl} />
                                <Fact icon={BadgeCheck} label={L.reg} value={about.registration} rtl={rtl} latin />
                            </div>
                        </div>
                    </section>

                    {/* Mission and vision */}
                    <section className="px-5 md:px-8 mt-4 max-w-4xl mx-auto grid md:grid-cols-2 gap-3">
                        <div data-reveal className="bg-brand-brown-dark text-white rounded-[22px] p-5 md:p-6 relative overflow-hidden">
                            <div className="absolute -top-10 -right-10 w-36 h-36 bg-brand-gold/15 rounded-full blur-2xl" />
                            <span className="relative w-10 h-10 rounded-xl bg-white/10 text-brand-gold flex items-center justify-center mb-3"><Eye className="w-5 h-5" /></span>
                            <h3 className={`relative ${headFont} text-[22px] md:text-[26px] mb-1.5`}>{L.vision}</h3>
                            <Typeset as="p" key={lang + t.vision} lang={lang} dir={dir} className={`relative ${rtl ? 'text-[17.5px] leading-[1.85]' : 'text-[14.5px] leading-relaxed'} text-white/80 ${textFont}`}>{t.vision}</Typeset>
                        </div>
                        <div data-reveal className="bg-white rounded-[22px] p-5 md:p-6">
                            <span className="w-10 h-10 rounded-xl bg-brand-gold/10 text-brand-gold flex items-center justify-center mb-3"><Target className="w-5 h-5" /></span>
                            <h3 className={`${headFont} text-[22px] md:text-[26px] text-brand-brown-dark mb-1.5`}>{L.mission}</h3>
                            <Typeset as="p" key={lang + t.mission} lang={lang} dir={dir} className={`${rtl ? 'text-[17.5px] leading-[1.85]' : 'text-[14.5px] leading-relaxed'} text-gray-600 ${textFont}`}>{t.mission}</Typeset>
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
                                        <Typeset as="p" key={lang + p.text} lang={lang} dir={dir} className={`${rtl ? 'text-[16px] leading-[1.8]' : 'text-[13px] leading-relaxed'} text-gray-500 ${textFont}`}>{p.text}</Typeset>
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

                {/* Chairman's message (Admin > Settings > Chairman's Message) */}
                <section id="chairman" className="px-5 md:px-8 mt-8 max-w-4xl mx-auto scroll-mt-24">
                    <article data-reveal className="rounded-[24px] overflow-hidden bg-white">
                        <header className="relative overflow-hidden bg-brand-brown-dark text-white p-5 md:p-8">
                            <span className="absolute -right-14 -top-14 w-48 h-48 rounded-full border-[20px] border-brand-gold/15" aria-hidden="true" />
                            <div className="relative flex items-center gap-4 md:gap-6">
                                <span className="relative shrink-0 w-[92px] h-[112px] md:w-[136px] md:h-[164px] rounded-[18px] overflow-hidden bg-white/10 ring-2 ring-brand-gold/50">
                                    <Image src={chairman.photo} alt={chairman.name} fill sizes="(max-width:768px) 92px, 136px" className="object-cover object-top" />
                                </span>
                                <div className="min-w-0">
                                    <p className={`text-brand-gold font-bold ${lang === 'ar' ? 'font-tajawal text-[13px]' : 'text-[10.5px] uppercase tracking-[0.2em]'}`} dir={lang === 'ar' ? 'rtl' : undefined}>{chairLabel.kicker}</p>
                                    <h2 className="font-agency text-[22px] md:text-[30px] leading-[1.1] mt-1">{chairman.name}</h2>
                                    <p className="text-[12.5px] md:text-[13.5px] text-white/65 mt-1">{chairman.role}</p>
                                </div>
                            </div>
                            {chair.quote && (
                                <blockquote dir={chairRtl ? 'rtl' : 'ltr'} className={`relative mt-5 md:mt-7 border-brand-gold ${chairRtl ? 'border-r-2 pr-4 text-right' : 'border-l-2 pl-4'}`}>
                                    <p className={chairRtl ? 'font-arabic text-[20px] md:text-[24px] leading-[1.8] text-white/95' : 'font-agency text-[19px] md:text-[25px] leading-snug text-white/95'}>&ldquo;{chair.quote}&rdquo;</p>
                                </blockquote>
                            )}
                        </header>
                        <div className="p-5 md:p-8">
                            <Typeset lang={chair.lang} dir={chairRtl ? 'rtl' : 'ltr'}
                                className={`space-y-3 ${chairRtl ? 'font-arabic text-[18px] md:text-[19px] leading-[1.85]' : 'text-[14.5px] md:text-[15.5px] leading-[1.7]'} text-gray-600`}>
                                {paragraphs(chair.message).map((para, i) => <p key={i}>{para}</p>)}
                            </Typeset>
                            {chairman.signature && (
                                <p lang="ar" dir="rtl" className="font-arabic text-[22px] md:text-[26px] text-brand-gold mt-5 pt-4 border-t border-gray-100 text-right">{chairman.signature}</p>
                            )}
                        </div>
                    </article>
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

function Fact({ icon: Icon, label, value, rtl, latin }) {
    if (!value) return null;
    return (
        <span className={`inline-flex items-center gap-2 h-9 ps-2.5 pe-3 rounded-full bg-brand-sand ${rtl ? 'font-tajawal text-[13px]' : 'text-[12px]'}`}>
            <Icon className="w-4 h-4 text-brand-gold shrink-0" />
            <span className="text-gray-400 font-bold">{label}</span>
            <bdi dir={latin ? 'ltr' : undefined} className={`font-bold text-brand-brown-dark ${latin ? 'font-lato text-[12px]' : ''}`}>{value}</bdi>
        </span>
    );
}
