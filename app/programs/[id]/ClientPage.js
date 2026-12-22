"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { DetailHeader, ActionPair, PrimaryAction, SecondaryAction, InfoStrip, ShareButton, DetailBody, Panel, RelatedRow, Prose } from '@/components/site/detail';
import Loader from '@/components/Loader';
// Firebase
import { db } from '@/lib/firebase';
import { doc, collection, query, where, limit } from 'firebase/firestore';
import { getDoc, getDocs } from '@/lib/publicReads';

import { 
    Calendar, 
    MapPin, 
    Users, 
    ArrowLeft, 
    CheckCircle, 
    Share2, 
    Copy,
    Check,
    Heart
} from 'lucide-react';

export default function ProgramDetailsPage({ initial = null }) {
    const params = useParams();
    const router = useRouter();
    const id = params?.id;

    const [program, setProgram] = useState(initial); // loaded on the server for search engines
    const [relatedPrograms, setRelatedPrograms] = useState([]);
    const [loading, setLoading] = useState(!initial);

    // Share State
    const [copied, setCopied] = useState(false);

    // Helper: Format Date
    const formatDate = (timestamp) => {
        if (!timestamp) return 'N/A';
        const date = timestamp.toDate ? timestamp.toDate() : (typeof timestamp.seconds === 'number' ? new Date(timestamp.seconds * 1000) : new Date(timestamp));
        if (isNaN(date.getTime())) return 'N/A';
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' });
    };

    // 1. Fetch Program Data
    useEffect(() => {
        const fetchData = async () => {
            if (!id) return;
            try {
                // A. Main Program
                const docRef = doc(db, "programs", id);
                const docSnap = (initial && initial.id === id) ? { id, exists: () => true, data: () => initial } : await getDoc(docRef);

                if (docSnap.exists()) {
                    const data = { id: docSnap.id, ...docSnap.data() };
                    setProgram(data);

                    // B. Fetch Related (Same Category, Active, Not current)
                    const q = query(
                        collection(db, "programs"),
                        where("category", "==", data.category),
                        where("status", "==", "Active"),
                        limit(3)
                    );
                    const relatedSnap = await getDocs(q);
                    const related = relatedSnap.docs
                        .map(d => ({ id: d.id, ...d.data() }))
                        .filter(p => p.id !== id); 

                    setRelatedPrograms(related);
                } else {
                    router.push('/programs'); 
                }
            } catch (error) {
                console.error("Error details:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [id, router, initial]);

    // 2. Share Functionality
    const handleShare = async () => {
        const shareData = {
            title: program.title,
            text: program.excerpt,
            url: window.location.href,
        };

        if (navigator.share) {
            try {
                await navigator.share(shareData);
            } catch (err) {
                console.log('Share canceled');
            }
        } else {
            // Fallback: Copy to Clipboard
            navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    if (loading) return <div className="h-screen flex items-center justify-center bg-white"><Loader size="lg" /></div>;
    if (!program) return null; 

    return (
        <div className="min-h-screen flex flex-col bg-brand-sand font-lato">
            <Header />

            <main className="flex-grow">
                <DetailHeader backHref="/programs" backLabel="Programs"
                    cover={program.coverImage || '/fallback.webp'} coverShape="wide"
                    chips={[program.category, program.status]}
                    title={program.title}
                    meta={program.excerpt || null}>
                    {program.status === 'Active' && (
                        <ActionPair>
                            <PrimaryAction icon={Heart} href="/get-involved/donate">Support this</PrimaryAction>
                            <SecondaryAction icon={Users} href="/get-involved/volunteer">Volunteer</SecondaryAction>
                        </ActionPair>
                    )}
                </DetailHeader>

                <InfoStrip facts={[
                    { icon: MapPin, label: program.location },
                    { icon: Users, label: program.beneficiaries },
                    { icon: Calendar, label: formatDate(program.createdAt) },
                ]}>
                    <ShareButton title={program.title} />
                </InfoStrip>

                <DetailBody
                    main={
                        <Panel title="About this program">
                            <Prose text={program.content || program.excerpt} />
                        </Panel>
                    }
                    side={<>
                        {relatedPrograms.length > 0 && (
                            <Panel title="Similar programs">
                                <div className="space-y-1">
                                    {relatedPrograms.map((related) => (
                                        <RelatedRow key={related.id} href={`/programs/${related.id}`} image={related.coverImage || '/fallback.webp'} title={related.title} meta={related.status} />
                                    ))}
                                </div>
                            </Panel>
                        )}
                        <section data-reveal className="rounded-[22px] bg-brand-brown-dark text-white p-5 md:p-6">
                            <h2 className="font-agency text-[21px] md:text-2xl">Join the team</h2>
                            <p className="text-[13px] text-white/70 mt-1 mb-4">Your time and skills can make a difference.</p>
                            <Link href="/get-involved/volunteer" className="ui-press flex items-center justify-center h-11 rounded-full bg-white text-brand-brown-dark text-[13px] font-bold hover:bg-brand-gold hover:text-white transition-colors">Volunteer now</Link>
                        </section>
                    </>}
                />
            </main>
            <Footer />
        </div>
    );
}
