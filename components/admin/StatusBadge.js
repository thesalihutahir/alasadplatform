const STYLES = {
    Published: 'bg-green-50 text-green-700 border-green-200',
    Active: 'bg-green-50 text-green-700 border-green-200',
    Draft: 'bg-gray-100 text-gray-600 border-gray-200',
    Scheduled: 'bg-blue-50 text-blue-700 border-blue-200',
    Trashed: 'bg-red-50 text-red-600 border-red-200',
    Upcoming: 'bg-amber-50 text-amber-700 border-amber-200',
    Completed: 'bg-gray-100 text-gray-600 border-gray-200',
};

export default function StatusBadge({ status, publishAt }) {
    const label = status || 'Published';
    const when = label === 'Scheduled' && publishAt
        ? ` · ${new Date(typeof publishAt.toMillis === 'function' ? publishAt.toMillis() : publishAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' })}`
        : '';
    return (
        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${STYLES[label] || STYLES.Draft}`}>
            {label}{when}
        </span>
    );
}
