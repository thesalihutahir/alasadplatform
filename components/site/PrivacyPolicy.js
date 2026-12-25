"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { db } from '@/lib/firebase';
import { doc } from 'firebase/firestore';
import { getDoc } from '@/lib/publicReads';

/**
 * The privacy policy (website, Al-Asad app and Admin app), approved by the owner on 25 Dec 2026.
 * Written for the Nigeria Data Protection Act 2023 and Google Play. Address and email come from
 * Contact settings (general_settings/contact_info), so they stay the same as on the Contact page.
 */
export const PRIVACY_UPDATED = '25 December 2026';
const CAC = 'CAC/IT/8168079';
const FALLBACK_EMAIL = 'info@alasadfoundation.org';

const COLLECT = [
    ['Send a message on the contact page', 'Name, email, subject, message', 'To reply to you'],
    ['Apply to volunteer', 'Name, phone, email, country, state, location, department, availability, skills', 'To review your application and contact you'],
    ['Ask to partner with us', 'Organisation, contact name, email, phone, country, partnership type, message', 'To discuss the partnership'],
    ['Subscribe to the newsletter', 'Email address', 'To send the newsletter (until you unsubscribe)'],
    ['Donate, on the website or in the app', 'Name (optional), email, phone (optional), amount, note', 'To process the gift, send a receipt and keep accounts'],
    ['Comment on a video, audio, podcast, book or article', 'The name you type and your comment', 'To show your comment to others'],
];

const PROVIDERS = [
    ['Google Firebase', 'Stores our database and sends notifications'],
    ['Vercel', 'Hosts the website'],
    ['Cloudflare', 'Stores our video files and protects our forms from spam'],
    ['Resend', 'Sends our emails'],
    ['Paystack', 'Processes donations'],
    ['Meta (Facebook, Instagram)', 'Carries our live broadcasts and posts'],
    ['Google (YouTube)', 'Carries our live broadcasts and plays some videos'],
];

const H = ({ children }) => <h3 className="font-agency text-xl md:text-2xl text-brand-brown-dark mt-8 mb-3">{children}</h3>;
const Bullet = ({ children }) => (
    <li className="flex items-start gap-3 bg-brand-sand/10 p-3 rounded-lg">
        <div className="w-1.5 h-1.5 rounded-full bg-brand-gold mt-2 flex-shrink-0"></div>
        <span>{children}</span>
    </li>
);
const Table = ({ head, rows }) => (
    <div className="my-4 overflow-x-auto rounded-xl border border-gray-100">
        <table className="w-full text-left text-[13px] md:text-sm not-prose">
            <thead className="bg-brand-sand/40 text-brand-brown-dark">
                <tr>{head.map((h) => <th key={h} className="px-3 py-2.5 font-bold">{h}</th>)}</tr>
            </thead>
            <tbody>
                {rows.map((r) => (
                    <tr key={r[0]} className="border-t border-gray-100 align-top">
                        {r.map((c, i) => <td key={i} className={`px-3 py-2.5 ${i === 0 ? 'font-bold text-brand-brown-dark' : ''}`}>{c}</td>)}
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);

export default function PrivacyPolicy() {
    const [info, setInfo] = useState({ address: '', email: '' });
    useEffect(() => {
        getDoc(doc(db, 'general_settings', 'contact_info'))
            .then((s) => { if (s.exists()) { const d = s.data(); setInfo({ address: d.address || '', email: d.email || '' }); } })
            .catch(() => {});
    }, []);
    const email = (info.email || FALLBACK_EMAIL).split(/[\s,;]+/)[0];
    const mail = <a href={`mailto:${email}`} className="font-bold text-brand-gold hover:underline">{email}</a>;

    return (
        <div className="typeset prose prose-brown max-w-none text-sm md:text-base leading-relaxed text-gray-600">
            <p className="text-[13px] text-gray-500">Last updated: {PRIVACY_UPDATED}</p>

            <H>Who we are</H>
            <p>
                Al-Asad Education Foundation (“we”) runs the website alasadfoundation.org, the Al-Asad app and the Al-Asad Admin app.
                We decide how your personal data is used, so under the Nigeria Data Protection Act 2023 (NDPA) we are its data controller.
                Registration: {CAC}. Address: {info.address ? <span className="whitespace-pre-line">{info.address}</span> : <>as shown on our <Link href="/contact" className="font-bold text-brand-gold hover:underline">Contact page</Link></>}.
                Privacy questions: {mail}.
            </p>

            <H>What we collect and why</H>
            <Table head={['When you', 'We collect', 'Why']} rows={COLLECT} />
            <p>
                We keep this information only while it is useful for the purpose above, and staff delete it when it is no longer needed.
                You can ask us to delete it at any time (see “Your rights”). Donation records may be kept longer where the law requires accounts to be kept.
                Card details are entered on Paystack’s secure page; we never see or store them.
                We do not use advertising or tracking cookies on the website.
            </p>

            <H>The Al-Asad app</H>
            <ul className="list-none space-y-3 pl-0">
                <Bullet><b>No account needed.</b> You can use every part of the app without signing in.</Bullet>
                <Bullet><b>Notifications.</b> To send you new lectures and live alerts, the app gets a notification code for your phone from Google (Firebase Cloud Messaging). It identifies the phone, not you. You can turn notifications off in your phone’s settings at any time.</Bullet>
                <Bullet><b>Downloads stay on your phone.</b> Audio, videos and books you download, your listening progress, your saved items and your likes are stored only on your phone. Deleting the app deletes them.</Bullet>
                <Bullet><b>Lives and videos.</b> Live broadcasts play from Facebook and some videos from YouTube. When you watch them, Facebook or YouTube may collect data under their own privacy policies.</Bullet>
                <Bullet><b>Error reports.</b> If the app (or the Admin app) runs into an error, it may send us a short technical report: the app version, the Android version and the error message. It contains no name, contact details or location. Reports are deleted after 90 days.</Bullet>
                <Bullet><b>Comments and donations</b> in the app work the same way as on the website. Donations are processed by Paystack.</Bullet>
            </ul>

            <H>The Admin app and our live broadcasts</H>
            <p>
                The Admin app is only for the foundation’s staff. It uses the staff member’s work account (name, email, role), a notification code for admin alerts,
                a sign-in code sent by email where two-step sign-in is on, and a record of actions in the activity log.
                It uses the camera and microphone only while a staff member is recording or broadcasting. Recordings stay on that phone until the staff member uploads them.
                During our public lives on Facebook, staff can see the viewer count and the public comments people post there, and may reply as the foundation’s Page.
            </p>

            <H>Who helps us</H>
            <p>We use these service providers, and only for the purposes above:</p>
            <Table head={['Provider', 'What they do for us']} rows={PROVIDERS} />
            <p>
                Some of these providers store data outside Nigeria. We use them only under contracts that protect your data, as the NDPA requires.
                We never sell your data or share it for advertising. We share it with authorities only when the law requires it.
            </p>

            <H>Our legal basis</H>
            <p>We use your data because you asked us to (replying, processing a donation), because you agreed (newsletter, notifications), or because the law requires it (donation records).</p>

            <H>Your rights</H>
            <p>Under the NDPA you may ask us to:</p>
            <ul className="list-none space-y-3 pl-0">
                <Bullet>show you the data we hold about you, and give you a copy;</Bullet>
                <Bullet>correct it;</Bullet>
                <Bullet>delete it;</Bullet>
                <Bullet>stop using it, or object to how we use it;</Bullet>
                <Bullet>withdraw your consent at any time, for example by unsubscribing.</Bullet>
            </ul>
            <p>
                Write to {mail} or use our <Link href="/contact" className="font-bold text-brand-gold hover:underline">contact page</Link>. We reply within 30 days.
                If you are unhappy with our answer, you can complain to the Nigeria Data Protection Commission at ndpc.gov.ng.
            </p>

            <H>Children</H>
            <p>Our content is for all ages. Our forms and donations are for adults. If you are under 18, please ask a parent or guardian to send forms or donations for you.</p>

            <H>Keeping data safe</H>
            <p>
                Only approved staff can see personal data, each with their own account. Every staff action is logged, and all connections are encrypted.
                If a breach puts your data at risk, we will tell the Nigeria Data Protection Commission within 72 hours, and tell you if you are affected.
            </p>

            <H>Changes</H>
            <p>We will update this page when anything changes and show the date at the top.</p>
        </div>
    );
}
