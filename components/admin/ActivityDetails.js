"use client";

import { InfoSheet } from '@/components/admin/kit';

/**
 * Activity log entry details, shown as a modal (bottom sheet on phones, centred on larger screens).
 * Used by Admin › Activity Log and the dashboard's "Recent activity" list. The Admin app shows the
 * same fields in the same order.
 */
export const ACTIVITY_CATEGORY_LABEL = {
    auth: 'Sign-in', content: 'Content', media: 'Media', admin: 'Administrators',
    settings: 'Settings', finance: 'Finance', security: 'Security', system: 'System',
};
export const ACTIVITY_OUTCOME_LABEL = { success: 'Success', denied: 'Denied', failed: 'Failed' };
export const ACTIVITY_ROLE_LABEL = { primary: 'Primary Super Admin', super_admin: 'Super Admin', admin: 'Admin', system: 'System' };

export const activityTime = (ms) => new Date(ms).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Africa/Lagos' });

export default function ActivityDetails({ entry, onClose }) {
    if (!entry) return null;
    const e = entry;
    const outcome = ACTIVITY_OUTCOME_LABEL[e.outcome] || 'Success';
    const role = ACTIVITY_ROLE_LABEL[e.actorRole] || e.actorRole;
    const changes = e.changes && typeof e.changes === 'object' ? Object.entries(e.changes) : [];
    return (
        <InfoSheet
            open
            onClose={onClose}
            kicker={`Activity · ${ACTIVITY_CATEGORY_LABEL[e.category] || 'System'}`}
            title={e.summary || e.action || 'Activity'}
            chips={[outcome]}
            facts={[
                { label: 'When (WAT)', value: activityTime(e.createdAt), wide: true },
                { label: 'Person', value: e.actorName, wide: !role },
                { label: 'Role', value: role },
                { label: 'Email', value: e.actorEmail, wide: true },
                { label: 'Action', value: e.action },
                { label: 'Outcome', value: outcome },
                { label: 'Item', value: e.entityTitle, wide: true },
                { label: 'Reason', value: e.reason, wide: true },
                { label: 'IP address', value: e.ip, wide: true },
                { label: 'Device', value: e.userAgent, wide: true },
            ]}
        >
            {changes.length > 0 && (
                <div className="bg-white rounded-2xl px-3.5 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">What changed</p>
                    <ul className="space-y-2">
                        {changes.map(([field, c]) => (
                            <li key={field} className="rounded-xl bg-[#F8F6F2] p-3 text-xs">
                                <p className="mb-1 font-bold text-[#432e16]">{field}</p>
                                <p className="break-words text-red-600/80 line-through decoration-red-300">{String(c?.from ?? '—')}</p>
                                <p className="break-words text-green-700">{String(c?.to ?? '—')}</p>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </InfoSheet>
    );
}
