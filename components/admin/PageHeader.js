import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

/** Consistent page title, description, breadcrumbs and a right-aligned action area. */
export default function PageHeader({ title, description, crumbs = [], children }) {
    return (
        <div className="ui-rise mb-5">
            {crumbs.length > 0 && (
                <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1 text-xs text-gray-400">
                    {crumbs.map((c, i) => (
                        <span key={c.label} className="flex items-center gap-1">
                            {c.href ? <Link href={c.href} className="hover:text-[#d17600]">{c.label}</Link> : <span className="text-gray-500">{c.label}</span>}
                            {i < crumbs.length - 1 && <ChevronRight className="h-3 w-3" aria-hidden="true" />}
                        </span>
                    ))}
                </nav>
            )}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="hidden lg:block font-agency text-[34px] leading-tight text-[#432e16]">{title}</h1>
                    {description && <p className="mt-0.5 max-w-2xl text-[13px] text-gray-500">{description}</p>}
                </div>
                {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
            </div>
        </div>
    );
}
