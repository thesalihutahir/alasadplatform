"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { collection, query } from 'firebase/firestore';
import { onSnapshot } from '@/lib/adminReads';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useModal } from '@/context/ModalContext';
import { usersAction, adminPost } from '@/lib/adminApi';
import { LIMITS, ROLE, STATUS, SEAT_STATUSES, PRIMARY_ADMIN_UID } from '@/lib/roles';
import PageHeader from '@/components/admin/PageHeader';
import Overlay from '@/components/admin/Overlay';
import {
    UserPlus, ShieldCheck, Shield, Lock, Mail, RefreshCw, Ban, RotateCcw, UserX, Loader2, X, Copy, Check, Database,
} from 'lucide-react';

const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);
const fmt = (t) => (ms(t) ? new Date(ms(t)).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }) : '—');

const STATUS_STYLE = {
    active: 'bg-green-50 text-green-700 border-green-200',
    invited: 'bg-blue-50 text-blue-700 border-blue-200',
    suspended: 'bg-amber-50 text-amber-700 border-amber-200',
    revoked: 'bg-red-50 text-red-600 border-red-200',
};

const normalise = (d, id) => {
    const role = [ROLE.SUPER, ROLE.ADMIN].includes(d.role) ? d.role : ROLE.ADMIN; // legacy roles count as Admin
    const status = d.status || (d.active === false ? STATUS.SUSPENDED : STATUS.ACTIVE);
    return { id, ...d, role, status, isPrimary: id === PRIMARY_ADMIN_UID || d.isPrimary === true };
};

export default function AdminUsersPage() {
    const { user, isPrimary } = useAuth();
    const { showConfirm, showSuccess, showError } = useModal();
    const [admins, setAdmins] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState('');
    const [showInvite, setShowInvite] = useState(false);
    const [invite, setInvite] = useState({ displayName: '', email: '', role: ROLE.ADMIN });
    const [inviteResult, setInviteResult] = useState(null);
    const [migration, setMigration] = useState(null);

    useEffect(() => {
        const unsub = onSnapshot(query(collection(db, 'users')), (snap) => {
            setAdmins(snap.docs.map((d) => normalise(d.data(), d.id)));
            setLoading(false);
        }, () => setLoading(false));
        return () => unsub();
    }, []);

    const sorted = useMemo(() => [...admins].sort((a, b) =>
        (b.isPrimary - a.isPrimary) || (a.role === b.role ? 0 : a.role === ROLE.SUPER ? -1 : 1) || (a.displayName || '').localeCompare(b.displayName || '')), [admins]);

    const seats = useMemo(() => {
        const held = admins.filter((a) => a.isPrimary || SEAT_STATUSES.includes(a.status));
        return {
            supers: Math.max(1, held.filter((a) => a.role === ROLE.SUPER).length),
            admins: held.filter((a) => a.role === ROLE.ADMIN && !a.isPrimary).length,
        };
    }, [admins]);
    const superFull = seats.supers >= LIMITS.SUPER_TOTAL;
    const adminFull = seats.admins >= LIMITS.ADMIN_TOTAL;

    const run = async (key, payload, successMsg) => {
        setBusy(key);
        try {
            const res = await usersAction(payload);
            if (successMsg) showSuccess({ title: 'Done', message: successMsg });
            return res;
        } catch (e) {
            showError({ title: 'Could not complete that', message: e.message });
            return null;
        } finally { setBusy(''); }
    };

    const submitInvite = async (e) => {
        e.preventDefault();
        const res = await run('invite', { action: 'invite', ...invite });
        if (res) { setInviteResult(res); setInvite({ displayName: '', email: '', role: ROLE.ADMIN }); }
    };

    const confirmAction = (a, action, copy) => showConfirm({
        title: copy.title, message: copy.message, type: copy.danger ? 'danger' : 'success', confirmText: copy.confirm,
        onConfirm: () => run(`${action}-${a.id}`, { action, uid: a.id, role: copy.role }, copy.done),
    });

    const resend = async (a) => {
        const res = await run(`resend-${a.id}`, { action: 'resend', uid: a.id });
        if (res) setInviteResult({ ...res, email: a.email });
    };

    const runMigration = () => showConfirm({
        title: 'Run data migration?',
        message: 'This prepares existing content for the new admin system: it marks existing media as Published, links items to their series/shows/playlists by ID, and copies homepage settings to the public location. It is safe to run more than once.',
        type: 'success', confirmText: 'Run migration',
        onConfirm: async () => {
            setBusy('migrate');
            try { setMigration((await adminPost('/api/admin/migrate', {})).report); }
            catch (e) { showError({ message: e.message }); }
            finally { setBusy(''); }
        },
    });

    const canActOn = (a) => {
        if (a.isPrimary || a.id === user.uid) return false;
        if (a.role === ROLE.SUPER && !isPrimary) return false;
        return true;
    };

    return (
        <div className="space-y-8 pb-20">
            <PageHeader title="Admins & Roles" description="Invite and manage the people who can sign in to this admin panel. Every change here is recorded in the Activity Log.">
                <button onClick={() => { setInviteResult(null); setShowInvite(true); }}
                    className="flex items-center gap-2 rounded-xl bg-[#432e16] px-5 py-3 text-sm font-bold text-white shadow-lg hover:bg-[#d17600]">
                    <UserPlus className="h-4 w-4" aria-hidden="true" /> Invite administrator
                </button>
            </PageHeader>

            {/* Seats */}
            <div className="grid gap-4 sm:grid-cols-2">
                {[
                    { label: 'Super Admins', used: seats.supers, max: LIMITS.SUPER_TOTAL, note: 'Includes the primary account. Only the primary Super Admin can appoint these.' },
                    { label: 'Admins', used: seats.admins, max: LIMITS.ADMIN_TOTAL, note: 'Day-to-day content managers. Pending and suspended people still count toward the limit.' },
                ].map((c) => (
                    <div key={c.label} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                        <p className="text-xs font-bold uppercase tracking-wider text-gray-400">{c.label}</p>
                        <p className="mt-1 font-agency text-4xl text-[#432e16]">{c.used}<span className="text-xl text-gray-400"> / {c.max}</span></p>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
                            <div className={`h-full rounded-full ${c.used >= c.max ? 'bg-amber-500' : 'bg-[#d17600]'}`} style={{ width: `${(c.used / c.max) * 100}%` }} />
                        </div>
                        <p className="mt-2 text-xs text-gray-500">{c.note}</p>
                    </div>
                ))}
            </div>

            {/* List */}
            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                {loading ? (
                    <div className="space-y-3 p-6" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-gray-100" />)}</div>
                ) : (
                    <ul className="divide-y divide-gray-100">
                        {sorted.map((a) => {
                            const actions = canActOn(a);
                            const isBusy = busy.endsWith(a.id);
                            return (
                                <li key={a.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center">
                                    <div className="flex min-w-0 flex-1 items-center gap-4">
                                        <div className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${a.role === ROLE.SUPER ? 'bg-[#432e16]' : 'bg-[#d17600]'}`} aria-hidden="true">
                                            {(a.displayName || a.email || '?').charAt(0).toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="flex flex-wrap items-center gap-2 font-bold text-[#432e16]">
                                                {a.displayName || a.email}
                                                {a.id === user.uid && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-500">You</span>}
                                                {a.isPrimary && <span className="flex items-center gap-1 rounded-full bg-[#432e16] px-2 py-0.5 text-[10px] font-bold text-white"><Lock className="h-3 w-3" aria-hidden="true" />Primary · permanent</span>}
                                            </p>
                                            <p className="truncate text-xs text-gray-500">{a.email}</p>
                                            <p className="mt-0.5 text-[11px] text-gray-400">
                                                {a.status === STATUS.INVITED ? `Invited ${fmt(a.invitedAt)}${a.invitedBy?.name ? ` by ${a.invitedBy.name}` : ''}` : `Last sign-in: ${fmt(a.lastLoginAt)}`}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${a.role === ROLE.SUPER ? 'border-[#432e16]/20 bg-[#432e16]/5 text-[#432e16]' : 'border-[#d17600]/30 bg-[#d17600]/5 text-[#d17600]'}`}>
                                            {a.role === ROLE.SUPER ? <ShieldCheck className="h-3 w-3" aria-hidden="true" /> : <Shield className="h-3 w-3" aria-hidden="true" />}
                                            {a.role === ROLE.SUPER ? 'Super Admin' : 'Admin'}
                                        </span>
                                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize ${STATUS_STYLE[a.status] || STATUS_STYLE.active}`}>{a.status}</span>
                                    </div>
                                    {actions && a.status !== STATUS.REVOKED && (
                                        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                                            {isBusy && <Loader2 className="h-4 w-4 animate-spin text-[#d17600]" aria-label="Working" />}
                                            {a.status === STATUS.INVITED && (
                                                <button onClick={() => resend(a)} disabled={!!busy} className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-50"><Mail className="h-3.5 w-3.5" aria-hidden="true" />Resend invite</button>
                                            )}
                                            {isPrimary && a.status !== STATUS.SUSPENDED && (
                                                <button disabled={!!busy || (a.role === ROLE.ADMIN && superFull) || (a.role === ROLE.SUPER && adminFull)}
                                                    onClick={() => confirmAction(a, 'setRole', a.role === ROLE.ADMIN
                                                        ? { title: 'Promote to Super Admin?', message: `${a.displayName || a.email} will get full access to every administrative function, including managing Admins.`, confirm: 'Promote', role: ROLE.SUPER, done: 'Promoted to Super Admin.' }
                                                        : { title: 'Demote to Admin?', message: `${a.displayName || a.email} will lose access to finance, settings, inboxes and administrator management.`, confirm: 'Demote', role: ROLE.ADMIN, done: 'Demoted to Admin.', danger: true })}
                                                    className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                                                    title={(a.role === ROLE.ADMIN && superFull) ? 'All Super Admin seats are taken' : (a.role === ROLE.SUPER && adminFull) ? 'All Admin seats are taken' : undefined}>
                                                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />{a.role === ROLE.ADMIN ? 'Make Super Admin' : 'Make Admin'}
                                                </button>
                                            )}
                                            {a.status === STATUS.SUSPENDED ? (
                                                <button onClick={() => confirmAction(a, 'reactivate', { title: 'Reactivate access?', message: `${a.displayName || a.email} will be able to sign in again.`, confirm: 'Reactivate', done: 'Access restored.' })}
                                                    disabled={!!busy} className="flex items-center gap-1.5 rounded-lg border border-green-200 px-3 py-1.5 text-xs font-bold text-green-700 hover:bg-green-50 disabled:opacity-50"><RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />Reactivate</button>
                                            ) : (
                                                <button onClick={() => confirmAction(a, 'suspend', { title: 'Suspend this administrator?', message: `${a.displayName || a.email} will be signed out immediately and cannot sign in until you reactivate them. They keep their seat.`, confirm: 'Suspend', done: 'Administrator suspended.', danger: true })}
                                                    disabled={!!busy} className="flex items-center gap-1.5 rounded-lg border border-amber-200 px-3 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-50 disabled:opacity-50"><Ban className="h-3.5 w-3.5" aria-hidden="true" />Suspend</button>
                                            )}
                                            <button onClick={() => confirmAction(a, 'revoke', { title: 'Revoke access permanently?', message: `${a.displayName || a.email} will be signed out and their account disabled. This frees their seat. You can invite them again later.`, confirm: 'Revoke access', done: 'Access revoked.', danger: true })}
                                                disabled={!!busy} className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"><UserX className="h-3.5 w-3.5" aria-hidden="true" />Revoke</button>
                                        </div>
                                    )}
                                    {!actions && !a.isPrimary && a.id !== user.uid && a.role === ROLE.SUPER && (
                                        <p className="text-[11px] text-gray-400 lg:max-w-[12rem] lg:text-right">Only the primary Super Admin can manage Super Admins.</p>
                                    )}
                                </li>
                            );
                        })}
                        {!sorted.length && <li className="p-10 text-center text-sm text-gray-400">No administrators yet.</li>}
                    </ul>
                )}
            </div>

            {isPrimary && (
                <div className="rounded-2xl border border-dashed border-[#d17600]/40 bg-[#d17600]/5 p-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2 className="flex items-center gap-2 font-agency text-xl text-[#432e16]"><Database className="h-5 w-5 text-[#d17600]" aria-hidden="true" />Data migration</h2>
                            <p className="mt-1 max-w-xl text-sm text-gray-600">Run once after the admin upgrade goes live. It prepares existing content (publish status, series/show/playlist links, public homepage settings). Safe to run again.</p>
                        </div>
                        <button onClick={runMigration} disabled={busy === 'migrate'} className="flex items-center justify-center gap-2 rounded-xl bg-[#d17600] px-5 py-3 text-sm font-bold text-white hover:bg-[#432e16] disabled:opacity-60">
                            {busy === 'migrate' && <Loader2 className="h-4 w-4 animate-spin" />}Run migration
                        </button>
                    </div>
                    {migration && (
                        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4" role="status">
                            {[['Status set to Published', migration.statusBackfilled], ['Items linked by ID', migration.relationsLinked], ['Settings copied', migration.settingsCopied.length], ['Legacy admins updated', migration.legacyAdmins]].map(([k, v]) => (
                                <div key={k} className="rounded-xl bg-white p-3"><dt className="text-[11px] text-gray-500">{k}</dt><dd className="font-agency text-2xl text-[#432e16]">{v}</dd></div>
                            ))}
                        </dl>
                    )}
                </div>
            )}

            {/* Invite dialog */}
            {showInvite && (
                <Overlay label="Invite administrator" onClose={() => (busy === 'invite' ? null : setShowInvite(false))}>
                    <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 id="invite-title" className="font-agency text-2xl text-[#432e16]">Invite administrator</h2>
                            <button onClick={() => setShowInvite(false)} aria-label="Close" className="rounded-lg p-1 text-gray-400 hover:bg-gray-100"><X className="h-5 w-5" /></button>
                        </div>
                        {inviteResult ? (
                            <div className="space-y-4" role="status">
                                <p className="rounded-xl bg-green-50 p-4 text-sm text-green-800">
                                    {inviteResult.emailSent
                                        ? <>An email with a link to set a password has been sent to <strong>{inviteResult.email || 'the invitee'}</strong>. The invitation becomes active the first time they sign in.</>
                                        : <>The invitation was created, but the email could not be sent automatically. Share this one-time link with them directly:</>}
                                </p>
                                {inviteResult.inviteLink && <CopyBox value={inviteResult.inviteLink} />}
                                <button onClick={() => setShowInvite(false)} className="w-full rounded-xl bg-[#432e16] py-3 text-sm font-bold text-white hover:bg-[#d17600]">Done</button>
                            </div>
                        ) : (
                            <form onSubmit={submitInvite} className="space-y-4">
                                <div>
                                    <label htmlFor="inv-name" className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#432e16]">Full name</label>
                                    <input id="inv-name" required maxLength={80} value={invite.displayName} onChange={(e) => setInvite({ ...invite, displayName: e.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#d17600]/40" />
                                </div>
                                <div>
                                    <label htmlFor="inv-email" className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#432e16]">Email address</label>
                                    <input id="inv-email" type="email" required value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#d17600]/40" />
                                </div>
                                <fieldset>
                                    <legend className="mb-2 text-xs font-bold uppercase tracking-wider text-[#432e16]">Role</legend>
                                    <div className="space-y-2">
                                        <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${invite.role === ROLE.ADMIN ? 'border-[#d17600] bg-[#d17600]/5' : 'border-gray-200'} ${adminFull ? 'opacity-50' : ''}`}>
                                            <input type="radio" name="role" disabled={adminFull} checked={invite.role === ROLE.ADMIN} onChange={() => setInvite({ ...invite, role: ROLE.ADMIN })} className="mt-1" />
                                            <span><span className="block text-sm font-bold text-[#432e16]">Admin</span><span className="text-xs text-gray-500">Manages articles, media, programs, events, galleries and comments. No finance, settings or administrator access.{adminFull && ' (All 3 seats are taken.)'}</span></span>
                                        </label>
                                        <label className={`flex items-start gap-3 rounded-xl border p-3 ${invite.role === ROLE.SUPER ? 'border-[#d17600] bg-[#d17600]/5' : 'border-gray-200'} ${(!isPrimary || superFull) ? 'opacity-50' : 'cursor-pointer'}`}>
                                            <input type="radio" name="role" disabled={!isPrimary || superFull} checked={invite.role === ROLE.SUPER} onChange={() => setInvite({ ...invite, role: ROLE.SUPER })} className="mt-1" />
                                            <span><span className="block text-sm font-bold text-[#432e16]">Super Admin</span><span className="text-xs text-gray-500">Full access, including finance, settings and inviting Admins. {!isPrimary ? 'Only the primary Super Admin can appoint Super Admins.' : superFull ? 'All 3 seats are taken.' : ''}</span></span>
                                        </label>
                                    </div>
                                </fieldset>
                                <button type="submit" disabled={busy === 'invite' || (invite.role === ROLE.ADMIN && adminFull)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#432e16] py-3 text-sm font-bold text-white hover:bg-[#d17600] disabled:opacity-50">
                                    {busy === 'invite' && <Loader2 className="h-4 w-4 animate-spin" />}Send invitation
                                </button>
                            </form>
                        )}
                    </div>
                </Overlay>
            )}
        </div>
    );
}

function CopyBox({ value }) {
    const [copied, setCopied] = useState(false);
    return (
        <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 p-2">
            <input readOnly value={value} aria-label="Invitation link" onFocus={(e) => e.target.select()} className="min-w-0 flex-1 bg-transparent px-2 text-xs text-gray-600 focus:outline-none" />
            <button type="button" onClick={async () => { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                className="flex items-center gap-1 rounded-lg bg-[#432e16] px-3 py-2 text-xs font-bold text-white hover:bg-[#d17600]">
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copied ? 'Copied' : 'Copy'}
            </button>
        </div>
    );
}
