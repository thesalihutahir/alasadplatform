"use client";

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getAudit } from '@/lib/adminApi';
import PageHeader from '@/components/admin/PageHeader';
import {
    Activity, LogIn, FileText, Image as ImageIcon, ShieldCheck, Settings, Wallet, ShieldAlert, Cpu, Search,
    Loader2, X, Download, CheckCircle2, XCircle, AlertTriangle, ChevronRight,
} from 'lucide-react';

const CATEGORIES = {
    auth: { label: 'Sign-in', icon: LogIn, color: 'bg-blue-50 text-blue-600' },
    content: { label: 'Content', icon: FileText, color: 'bg-emerald-50 text-emerald-600' },
    media: { label: 'Media', icon: ImageIcon, color: 'bg-purple-50 text-purple-600' },
    admin: { label: 'Administrators', icon: ShieldCheck, color: 'bg-amber-50 text-amber-700' },
    settings: { label: 'Settings', icon: Settings, color: 'bg-slate-100 text-slate-600' },
    finance: { label: 'Finance', icon: Wallet, color: 'bg-green-50 text-green-700' },
    security: { label: 'Security', icon: ShieldAlert, color: 'bg-red-50 text-red-600' },
    system: { label: 'System', icon: Cpu, color: 'bg-gray-100 text-gray-500' },
};
const OUTCOMES = {
    success: { label: 'Success', icon: CheckCircle2, cls: 'bg-green-50 text-green-700 border-green-200' },
    denied: { label: 'Denied', icon: XCircle, cls: 'bg-red-50 text-red-600 border-red-200' },
    failed: { label: 'Failed', icon: AlertTriangle, cls: 'bg-amber-50 text-amber-700 border-amber-200' },
};
const RANGES = [
    { id: 'all', label: 'All time', ms: 0 }, { id: 'day', label: 'Last 24 hours', ms: 864e5 },
    { id: 'week', label: 'Last 7 days', ms: 7 * 864e5 }, { id: 'month', label: 'Last 30 days', ms: 30 * 864e5 },
];
const abs = (ms) => new Date(ms).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Africa/Lagos' });
function relative(ms) {
    const d = Date.now() - ms;
    if (d < 60e3) return 'Just now';
    if (d < 3600e3) return `${Math.floor(d / 60e3)} min ago`;
    if (d < 86400e3) return `${Math.floor(d / 3600e3)} h ago`;
    if (d < 7 * 86400e3) return `${Math.floor(d / 86400e3)} d ago`;
    return new Date(ms).toLocaleDateString('en-NG', { dateStyle: 'medium', timeZone: 'Africa/Lagos' });
}
const ROLE_LABEL = { primary: 'Primary Super Admin', super_admin: 'Super Admin', admin: 'Admin', system: 'System' };

export default function ActivityLogPage() {
    const { can } = useAuth();
    const isAll = can('audit.read');
    const [filters, setFilters] = useState({ category: '', outcome: '', range: 'all', q: '' });
    const [debouncedQ, setDebouncedQ] = useState('');
    const [entries, setEntries] = useState([]);
    const [cursor, setCursor] = useState(null);
    const [loading, setLoading] = useState(true);
    const [more, setMore] = useState(false);
    const [error, setError] = useState('');
    const [open, setOpen] = useState(null);

    useEffect(() => { const t = setTimeout(() => setDebouncedQ(filters.q.trim()), 350); return () => clearTimeout(t); }, [filters.q]);

    const params = useMemo(() => {
        const r = RANGES.find((x) => x.id === filters.range);
        return { category: filters.category, outcome: filters.outcome, q: debouncedQ, from: r?.ms ? Date.now() - r.ms : '', pageSize: 25 };
    }, [filters.category, filters.outcome, filters.range, debouncedQ]);

    const load = useCallback(async (next) => {
        next ? setMore(true) : setLoading(true);
        setError('');
        try {
            const res = await getAudit({ ...params, cursor: next || '' });
            setEntries((prev) => (next ? [...prev, ...res.entries] : res.entries));
            setCursor(res.nextCursor);
        } catch (e) { setError(e.message); }
        finally { setLoading(false); setMore(false); }
    }, [params]);

    useEffect(() => { load(null); }, [load]);

    const exportCsv = () => {
        const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const rows = [['Time (WAT)', 'Person', 'Role', 'Action', 'Item', 'Outcome', 'Details', 'IP'],
            ...entries.map((e) => [abs(e.createdAt), e.actorName, ROLE_LABEL[e.actorRole] || e.actorRole, e.action, e.entityTitle, e.outcome, e.summary, e.ip])];
        const blob = new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = `activity-log-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
        URL.revokeObjectURL(a.href);
    };

    return (
        <div className="space-y-6 pb-20">
            <PageHeader title="Activity Log"
                description={isAll ? 'A tamper-resistant record of what administrators did, when, and the outcome. Entries are written by the server and cannot be edited or deleted.' : 'Your own recent activity. Super Admins can see everyone\u2019s activity.'}>
                {isAll && <button onClick={exportCsv} disabled={!entries.length} className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40"><Download className="h-4 w-4" aria-hidden="true" />Export CSV</button>}
            </PageHeader>

            <div className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                    <label htmlFor="audit-search" className="sr-only">Search activity</label>
                    <input id="audit-search" placeholder="Search by person, item or action…" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })}
                        className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#d17600]/40" />
                </div>
                {[['category', 'All categories', Object.entries(CATEGORIES).map(([k, v]) => [k, v.label])],
                  ['outcome', 'Any outcome', Object.entries(OUTCOMES).map(([k, v]) => [k, v.label])],
                  ['range', null, RANGES.map((r) => [r.id, r.label])]].map(([key, all, opts]) => (
                    <div key={key}>
                        <label htmlFor={`f-${key}`} className="sr-only">{key}</label>
                        <select id={`f-${key}`} value={filters[key]} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
                            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#d17600]/40 lg:w-auto">
                            {all && <option value="">{all}</option>}
                            {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </select>
                    </div>
                ))}
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                {loading ? (
                    <div className="space-y-3 p-5" aria-busy="true">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-gray-100" />)}</div>
                ) : error ? (
                    <p role="alert" className="p-8 text-center text-sm text-red-600">{error}</p>
                ) : !entries.length ? (
                    <div className="p-14 text-center"><Activity className="mx-auto mb-3 h-10 w-10 text-gray-300" aria-hidden="true" /><p className="text-sm text-gray-500">No activity matches these filters.</p></div>
                ) : (
                    <ul className="divide-y divide-gray-100">
                        {entries.map((e) => {
                            const cat = CATEGORIES[e.category] || CATEGORIES.system;
                            const out = OUTCOMES[e.outcome] || OUTCOMES.success;
                            const Icon = cat.icon; const OutIcon = out.icon;
                            return (
                                <li key={e.id}>
                                    <button onClick={() => setOpen(e)} className="flex w-full items-center gap-4 p-4 text-left hover:bg-gray-50 focus:outline-none focus-visible:bg-gray-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d17600]/40">
                                        <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${cat.color}`}><Icon className="h-5 w-5" aria-hidden="true" /><span className="sr-only">{cat.label}</span></span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-semibold text-[#432e16]">{e.summary || e.action}</span>
                                            <span className="mt-0.5 block truncate text-xs text-gray-500">{e.actorName}<span className="text-gray-300"> · </span>{ROLE_LABEL[e.actorRole] || e.actorRole}</span>
                                        </span>
                                        <span className={`hidden items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold sm:inline-flex ${out.cls}`}><OutIcon className="h-3 w-3" aria-hidden="true" />{out.label}</span>
                                        <time dateTime={new Date(e.createdAt).toISOString()} title={abs(e.createdAt)} className="w-24 flex-shrink-0 text-right text-xs text-gray-400">{relative(e.createdAt)}</time>
                                        <ChevronRight className="h-4 w-4 flex-shrink-0 text-gray-300" aria-hidden="true" />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
                {cursor && !loading && (
                    <div className="border-t border-gray-100 p-4 text-center">
                        <button onClick={() => load(cursor)} disabled={more} className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-5 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-50">
                            {more && <Loader2 className="h-4 w-4 animate-spin" />}Load older activity
                        </button>
                    </div>
                )}
            </div>
            <p className="text-center text-[11px] text-gray-400">Times are shown in West Africa Time (WAT).</p>

            {open && (
                <div className="fixed inset-0 z-[90] flex justify-end bg-black/40" role="dialog" aria-modal="true" aria-label="Activity details" onClick={() => setOpen(null)}>
                    <div className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl" onClick={(ev) => ev.stopPropagation()}>
                        <div className="mb-5 flex items-center justify-between">
                            <h2 className="font-agency text-2xl text-[#432e16]">Activity details</h2>
                            <button onClick={() => setOpen(null)} aria-label="Close" className="rounded-lg p-1 text-gray-400 hover:bg-gray-100"><X className="h-5 w-5" /></button>
                        </div>
                        <p className="mb-5 text-sm text-gray-700">{open.summary}</p>
                        <dl className="space-y-3 text-sm">
                            {[['When', abs(open.createdAt)], ['Person', `${open.actorName}${open.actorEmail ? ` (${open.actorEmail})` : ''}`], ['Role', ROLE_LABEL[open.actorRole] || open.actorRole],
                              ['Action', open.action], ['Item', open.entityTitle || '—'], ['Outcome', (OUTCOMES[open.outcome] || OUTCOMES.success).label], ['Reason', open.reason], ['IP address', open.ip], ['Device', open.userAgent]]
                                .filter(([, v]) => v).map(([k, v]) => (
                                    <div key={k} className="grid grid-cols-3 gap-2"><dt className="text-xs font-bold uppercase tracking-wider text-gray-400">{k}</dt><dd className="col-span-2 break-words text-gray-700">{v}</dd></div>
                                ))}
                        </dl>
                        {open.changes && Object.keys(open.changes).length > 0 && (
                            <div className="mt-6">
                                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-400">What changed</h3>
                                <ul className="space-y-2">
                                    {Object.entries(open.changes).map(([field, c]) => (
                                        <li key={field} className="rounded-xl bg-gray-50 p-3 text-xs">
                                            <p className="mb-1 font-bold text-[#432e16]">{field}</p>
                                            <p className="break-words text-red-600/80 line-through decoration-red-300">{String(c.from ?? '—')}</p>
                                            <p className="break-words text-green-700">{String(c.to ?? '—')}</p>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
