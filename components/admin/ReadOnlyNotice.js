import { Eye } from 'lucide-react';

export default function ReadOnlyNotice({ children = 'You have view-only access to this section. Changes can only be made by a Super Admin.' }) {
    return (
        <div role="note" className="mb-6 flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
            <Eye className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
            <span>{children}</span>
        </div>
    );
}
