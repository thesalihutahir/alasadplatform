"use client";

// Admin notifications (the bell in the web admin and in the Admin app).
// Nothing extra is stored: the list is built from records admins can already read.
// "Seen" is kept on each device as one timestamp: anything newer than it is unread.
//
// Sources (newest 20 of each, last 30 days, newest first, at most 40 items):
//   message   contact_messages  status 'New'          createdAt    all admins   -> /admin/messages
//   partner   partners          status 'New'          submittedAt  all admins   -> /admin/partners
//   volunteer volunteers        status 'Pending'      submittedAt  Super Admins -> /admin/volunteers
//   donation  donations         status 'Pending'      createdAt    Super Admins -> /admin/donations (needs verifying)
//   donation  donations         status 'Success'      createdAt    Super Admins -> /admin/donations
//   activity  audit_logs        by another admin      createdAt    all admins   -> opens the activity details modal
// Item: { id: '<type>:<docId>', type, title, body, at (ms), href?, entry? (activity only) }

import { collection, query, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getDocs } from '@/lib/adminReads';
import { getAudit } from '@/lib/adminApi';
import { can } from '@/lib/permissions';

const DAYS = 30;
const PER_SOURCE = 20;
const MAX_ITEMS = 40;

const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : t instanceof Date ? t.getTime() : Number(t) || 0);
const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`;
const clip = (s, n = 90) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

async function recent(col, timeField) {
    try {
        const snap = await getDocs(query(collection(db, col), orderBy(timeField, 'desc'), limit(PER_SOURCE)));
        return snap.docs.map((d) => ({ id: d.id, ...d.data(), _at: ms(d.data()[timeField]) }));
    } catch {
        return []; // not allowed or offline: leave this source out
    }
}

export async function loadAdminNotifications(user) {
    const since = Date.now() - DAYS * 864e5;
    const isSuper = can(user, 'finance.read');
    const jobs = [
        recent('contact_messages', 'createdAt').then((rows) => rows.filter((r) => r.status === 'New').map((r) => ({
            id: `message:${r.id}`, type: 'message', at: r._at, href: '/admin/messages',
            title: `New message from ${r.fullName || 'a visitor'}`, body: clip(r.subject || r.message),
        }))),
        recent('partners', 'submittedAt').then((rows) => rows.filter((r) => r.status === 'New').map((r) => ({
            id: `partner:${r.id}`, type: 'partner', at: r._at, href: '/admin/partners',
            title: `Partnership inquiry: ${r.organization || 'an organisation'}`, body: clip(r.message || r.type),
        }))),
        getAudit({ pageSize: 15 }).then((res) => (res.entries || []).filter((e) => e.actorUid !== user?.uid).map((e) => ({
            id: `activity:${e.id}`, type: 'activity', at: e.createdAt, entry: e,
            title: e.summary || e.action, body: e.actorName || '',
        }))).catch(() => []),
    ];
    if (isSuper) {
        jobs.push(recent('volunteers', 'submittedAt').then((rows) => rows.filter((r) => r.status === 'Pending').map((r) => ({
            id: `volunteer:${r.id}`, type: 'volunteer', at: r._at, href: '/admin/volunteers',
            title: `Volunteer application: ${r.fullName || 'new applicant'}`, body: clip(r.department || r.availability),
        }))));
        jobs.push(recent('donations', 'createdAt').then((rows) => rows.filter((r) => r.status === 'Pending' || r.status === 'Success').map((r) => ({
            id: `donation:${r.id}`, type: 'donation', at: r._at, href: '/admin/donations',
            title: r.status === 'Pending' ? `Donation to verify: ${naira(r.amount)}` : `New donation: ${naira(r.amount)}`,
            body: clip(`${r.donorName || 'Anonymous'}${r.fundTitle ? ` · ${r.fundTitle}` : ''}`),
        }))));
    }
    const lists = await Promise.all(jobs);
    return lists.flat().filter((n) => n.at >= since).sort((a, b) => b.at - a.at).slice(0, MAX_ITEMS);
}

const seenKey = (uid) => `aef-admin-notifications-seen:${uid || 'me'}`;
export function getSeenAt(uid) {
    try { return Number(localStorage.getItem(seenKey(uid))) || 0; } catch { return 0; }
}
export function markAllSeen(uid, at = Date.now()) {
    try { localStorage.setItem(seenKey(uid), String(at)); } catch { /* private mode */ }
}
